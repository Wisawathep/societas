// Slot I/O on top of the artifact DB. Same documents as the legacy build, so the new build
// opens existing saves and the legacy build can still open saves written by the new one.
import type { Db } from './claude';
import { META_PATH, NSLOT, parseState, readSummary, slotPath, toDoc, type SlotDoc, type SlotSummary } from '../engine/save';
import type { GameState } from '../engine/state';

export type SlotList = Record<number, SlotSummary | null | { err: true }>;

export async function listSlots(db: Db): Promise<{ cur: number; slots: SlotList }> {
  let cur = 1;
  try {
    const m = await db.doc<{ cur: number }>(META_PATH).get();
    const c = m.exists ? Number(m.data().cur) : 1;
    if (c >= 1 && c <= NSLOT) cur = c;
  } catch { /* keep slot 1 */ }
  const slots: SlotList = {};
  await Promise.all(Array.from({ length: NSLOT }, async (_, i) => {
    try {
      const sn = await db.doc<SlotDoc>(slotPath(i + 1)).get();
      slots[i + 1] = sn.exists ? readSummary(sn.data()) : null;
    } catch { slots[i + 1] = { err: true }; }
  }));
  return { cur, slots };
}

export async function loadSlot(db: Db, n: number): Promise<GameState | null> {
  const sn = await db.doc<SlotDoc>(slotPath(n)).get();
  return sn.exists ? parseState(sn.data().state) : null;
}

/** Serialised writer: never runs two writes at once and always ends with the latest state. */
export function createSaver(db: Db, onNote: (t: string) => void = () => {}) {
  let busy = false;
  let pending: { n: number; s: GameState } | null = null;
  const run = async (): Promise<void> => {
    if (busy || !pending) return;
    busy = true;
    const { n, s } = pending; pending = null;
    try { await db.doc<SlotDoc>(slotPath(n)).set(toDoc(s)); onNote(`บันทึกลงสล็อต ${n} แล้ว · เดือน ${s.month}`); }
    catch (e) { onNote(`บันทึกไม่สำเร็จ: ${(e as Error).message ?? e}`); }
    busy = false;
    if (pending) await run();
  };
  return {
    save(n: number, s: GameState) { if (!s.profile) return; pending = { n, s: structuredClone(s) }; void run(); },
    async idle() { while (busy || pending) { await run(); await new Promise((r) => setTimeout(r, 20)); } },
    useSlot(n: number) { return db.doc(META_PATH).set({ cur: n, at: Date.now() }); },
  };
}
