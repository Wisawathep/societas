// Save-slot I/O: big saves are packed, failed reads are never taken for empty slots
// (review 2026-12-22 F1, F2, F3).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { gunzip64, gzip64, hopeless, readDoc, stateText, timed, writeSlot } from '../../src/platform/saves';
import { docBytes, readSummary, SAVE_MAX, summarize } from '../../src/engine/save';
import { fresh } from '../../src/engine/state';
import { mulberry32 } from '../../src/engine/rng';
import type { Db } from '../../src/platform/claude';

const fakeDb = () => {
  const docs: Record<string, any> = {};
  const db = { doc: (p: string) => ({ set: async (v: unknown) => { if (docBytes(v) > SAVE_MAX) throw Object.assign(new Error('too big'), { code: 'invalid_argument' }); docs[p] = JSON.parse(JSON.stringify(v)); } }) } as unknown as Db;
  return { docs, db };
};
const company = (mails: number) => ({
  ...fresh(), profile: { name: 'บริษัท ใหญ่' }, month: 40, someFutureField: { keep: ['me', 1] },
  mail: Array.from({ length: mails }, (_, i) => ({ id: 'm' + i, body: `สรุปเดือน ${i} รายได้ ${i * 7919} ฿ `.repeat(12) })),
}) as any;

describe('writeSlot', () => {
  it('keeps the plain format while the save fits', async () => {
    const { db, docs } = fakeDb(), s = company(5);
    await writeSlot(db, 2, s, summarize(s, 9));
    expect(docs['saves/slot2']).toEqual({ state: JSON.stringify(s), month: 40, sum: summarize(s, 9), at: 9 });
  });

  it('packs a save over the 256 KiB limit without losing a field (F1)', async () => {
    const { db, docs } = fakeDb(), s = company(500);
    expect(docBytes({ state: JSON.stringify(s) })).toBeGreaterThan(SAVE_MAX);
    await writeSlot(db, 1, s, summarize(s, 9));
    const d = docs['saves/slot1'];
    expect(d.state).toBeUndefined();
    expect(readSummary(d)).toMatchObject({ name: 'บริษัท ใหญ่', month: 40 });
    expect(JSON.parse((await stateText(d))!)).toEqual(JSON.parse(JSON.stringify(s)));
  });

  it('writes the state as it was when saving started', async () => {
    const { db, docs } = fakeDb(), s = company(500), p = writeSlot(db, 1, s, summarize(s, 9));
    s.month = 99;
    await p;
    expect(JSON.parse((await stateText(docs['saves/slot1']))!).month).toBe(40);
  });

  it('reports a save that is too big even when packed as hopeless', async () => {
    const r = mulberry32(1), s = company(1);
    s.noise = Array.from({ length: 60000 }, () => r());
    const e = await writeSlot(fakeDb().db, 1, s, summarize(s, 9)).catch((x) => x);
    expect(hopeless(e)).toBe(true);
    expect(hopeless(new Error('offline'))).toBe(false);
    expect(hopeless({ code: 'unavailable' })).toBe(false);
  });

  it('gzip text round trip', async () => {
    for (const t of ['', 'ก'.repeat(50000), '{"a":"😀"}']) expect(await gunzip64(await gzip64(t))).toBe(t);
  });
});

describe('readDoc', () => {
  const seq = (...r: (object | Error)[]) => ({ doc: () => ({ get: async () => { const x = r.shift()!; if (x instanceof Error) throw x; return x; } }) }) as unknown as Db;
  const found = { exists: true, data: () => ({}) }, none = { exists: false, data: () => undefined };
  it('tries twice, then says it does not know', async () => {
    expect(await readDoc(seq(new Error('x'), found), 'p', 0)).toBe(found);
    expect(await readDoc(seq(new Error('x'), new Error('x')), 'p', 0)).toBe('err');
    expect(await readDoc(seq(none), 'p', 0)).toBe(none);
  });
  it('an empty answer from the cache is not an empty document', async () => {
    const cached = { ...none, metadata: { fromCache: true } };
    expect(await readDoc(seq(cached, found), 'p', 0)).toBe(found);
    expect(await readDoc(seq(cached, cached), 'p', 0)).toBe('err');
  });
});

describe('timed: a DB that does not answer (review 2026-12-22 F6)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  /** Writes land only when `land(i)` is called. */
  const slow = () => {
    const calls: { v: unknown; ok: () => void }[] = [], store: { v?: unknown } = {};
    const op = (v: unknown) => new Promise<void>((r) => { calls.push({ v, ok: () => { store.v = v; r(); } }); });
    const never = () => new Promise<never>(() => {});
    const col = () => ({ where: () => col(), orderBy: () => col(), limit: () => col(), get: never });
    const db = { doc: () => ({ get: never, set: op, delete: () => op(undefined) }), collection: col } as unknown as Db;
    return { calls, store, db: timed(db, 1000)! };
  };
  const code = (p: Promise<unknown>) => p.then(() => 'ok', (e) => e.code);

  it('no DB stays no DB', () => { expect(timed(null)).toBeNull(); expect(timed(undefined)).toBeNull(); });

  it('reads, writes, deletes and queries fail after the limit', async () => {
    const { db } = slow(), d = db.doc('a/b');
    const all = Promise.all([d.get(), d.set({}), d.delete(), db.collection('m').orderBy('at', 'desc').limit(5).get()].map(code));
    await vi.advanceTimersByTimeAsync(1000);
    expect(await all).toEqual(['timeout', 'timeout', 'timeout', 'timeout']);
  });

  it('an unanswered read is "unknown" at once, not tried twice', async () => {
    const r = readDoc(slow().db, 'p');
    await vi.advanceTimersByTimeAsync(1000);
    expect(await r).toBe('err');
  });

  it('a write that lands late does not replace a newer one', async () => {
    const { db, calls, store } = slow(), d = db.doc('saves/slot1');
    const a = code(d.set('old'));
    await vi.advanceTimersByTimeAsync(1000);
    expect(await a).toBe('timeout');
    const b = code(d.set('new'));
    calls[1]!.ok();
    expect(await b).toBe('ok');
    calls[0]!.ok();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.v).toBe('old');
    calls[2]!.ok(); // the newest, written again
    expect(store.v).toBe('new');
    await vi.advanceTimersByTimeAsync(5000);
    expect(calls).toHaveLength(3);
  });
});
