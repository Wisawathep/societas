// Review 2026-12-22 F12 (Side Story writes are tried again), F14 (the slot of a running company)
// and F15 (meeting notes per company).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dropSlot, meetings, queued, slotFor, timed, type SaveState } from '../../src/platform/saves';
import type { Db } from '../../src/platform/claude';

describe('queued writer (F12)', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const setup = () => {
    const x = { state: 1, stored: 0, fail: null as null | { code?: string }, tries: 0, on: [] as SaveState[], again: () => {} };
    const save = queued(async () => { x.tries++; const v = x.state; await Promise.resolve(); if (x.fail) throw x.fail; x.stored = v; }, (k, again) => { x.on.push(k); x.again = again; });
    return { x, save };
  };
  it('tries again until it works and stores the newest state', async () => {
    const { x, save } = setup();
    x.fail = {}; save();
    await vi.advanceTimersByTimeAsync(1500);
    expect(x.on).toEqual(['retry']); // the second failure in a row warns
    x.state = 2; x.fail = null;
    await vi.advanceTimersByTimeAsync(3000);
    expect([x.stored, x.on]).toEqual([2, ['retry', 'ok']]);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(x.tries).toBe(3);
  });
  it('stops when trying again cannot help, until asked', async () => {
    const { x, save } = setup();
    x.fail = { code: 'quota_exceeded' }; save();
    await vi.advanceTimersByTimeAsync(120_000);
    expect([x.tries, x.on]).toEqual([1, ['stuck']]);
    x.fail = null; x.again();
    await vi.advanceTimersByTimeAsync(0);
    expect([x.stored, x.on]).toEqual([1, ['stuck', 'ok']]);
  });
  it('a change during a write is written after it', async () => {
    const { x, save } = setup();
    save(); x.state = 5; save(); save();
    await vi.advanceTimersByTimeAsync(0);
    expect([x.stored, x.tries]).toEqual([5, 2]);
  });
});

describe('slotFor (F14)', () => {
  const co = (run: unknown) => ({ run, profile: {} });
  it('the same company keeps its slot, another one goes to the first free slot', () => {
    expect(slotFor(1, { 1: {} }, co(7), 7, 5)).toBe(1);
    expect(slotFor(1, { 1: {} }, co(8), 7, 5)).toBe(2);
    expect(slotFor(2, { 1: {}, 2: {}, 3: {} }, co(8), 7, 5)).toBe(4);
    expect(slotFor(3, { 1: {} }, null, 7, 5)).toBe(3);
    expect(slotFor(1, { 1: {} }, co(undefined), undefined, 5)).toBe(2);
  });
});

describe('meeting notes (F15)', () => {
  const make = (docs: Record<string, any>) => {
    const q = (f: ((d: any) => boolean)[], ord = false, lim = 1e9): any => ({
      where: (k: string, _: string, v: unknown) => q([...f, (d) => d[k] === v], ord, lim),
      orderBy: () => q(f, true, lim), limit: (n: number) => q(f, ord, n),
      get: async () => ({ docs: Object.entries(docs).filter(([p, d]) => p.startsWith('meetings/') && f.every((g) => g(d)))
        .sort((a, b) => (ord ? b[1].at - a[1].at : 0)).slice(0, lim).map(([p, d]) => ({ exists: true, id: p.slice(9), data: () => d })) }),
    });
    const db = { collection: () => q([]), doc: (p: string) => ({ get: async () => ({ exists: p in docs, data: () => docs[p] }), set: async () => {}, delete: async () => { delete docs[p]; } }) } as unknown as Db;
    return timed(db)!;
  };
  const slot = (run: number) => ({ state: JSON.stringify({ run }) });
  const notes = () => Object.fromEntries(Array.from({ length: 150 }, (_, i) => ['meetings/' + i, { run: i < 90 ? 1 : 2, at: i }]));

  it('the 40 newest of this company, even when others met later', async () => {
    const r = (await meetings<{ run: number; at: number }>(make(notes()), 1))!;
    expect([r.length, r.every((m) => m.run === 1), r[0]!.at]).toEqual([40, true, 89]);
    expect(await meetings(null, 1)).toBeNull();
  });
  it('deleting a slot deletes the notes of that company only', async () => {
    const docs: Record<string, any> = { ...notes(), 'saves/slot1': slot(1), 'saves/slot2': slot(2) };
    await dropSlot(make(docs), 1, 5);
    expect(docs['saves/slot1']).toBeUndefined();
    await vi.waitFor(() => expect(Object.keys(docs).filter((k) => k.startsWith('meetings/'))).toHaveLength(60));
    expect(docs['saves/slot2']).toBeDefined();
  });
  it('notes stay while another slot holds the same company', async () => {
    const docs: Record<string, any> = { ...notes(), 'saves/slot1': slot(1), 'saves/slot3': slot(1) };
    await dropSlot(make(docs), 1, 5);
    await new Promise((r) => setTimeout(r, 20));
    expect(Object.keys(docs).filter((k) => k.startsWith('meetings/'))).toHaveLength(150);
  });
});
