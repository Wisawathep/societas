// Save-slot I/O: big saves are packed, failed reads are never taken for empty slots
// (review 2026-12-22 F1, F2, F3).
import { describe, expect, it } from 'vitest';
import { gunzip64, gzip64, hopeless, readDoc, stateText, writeSlot } from '../../src/platform/saves';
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
