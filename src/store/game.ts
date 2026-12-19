// Zustand store: holds the current GameState and wires engine actions to UI and saves.
// Game rules never live here; they live in src/engine and take/return plain state.
import { create } from 'zustand';
import { fresh, type GameState } from '../engine/state';
import type { Db } from '../platform/claude';
import { createSaver, listSlots, loadSlot, type SlotList } from '../platform/saves';

export type View = 'title' | 'hq' | 'team' | 'finance' | 'codex';

interface GameStore {
  s: GameState; view: View; slot: number; slots: SlotList; note: string; db: Db | null;
  boot(db: Db | null): Promise<void>;
  go(v: View): void;
  open(n: number): Promise<void>;
  update(f: (s: GameState) => void): void;
}

let saver: ReturnType<typeof createSaver> | null = null;

export const useGame = create<GameStore>((set, get) => ({
  s: fresh(), view: 'title', slot: 1, slots: {}, note: '', db: null,
  async boot(db) {
    if (!db) { set({ note: 'เปิดนอก claude.ai: เล่นได้แต่ไม่บันทึก' }); return; }
    saver = createSaver(db, (note) => set({ note }));
    const { cur, slots } = await listSlots(db);
    set({ db, slot: cur, slots });
  },
  go: (view) => set({ view }),
  async open(n) {
    const db = get().db;
    const s = db ? await loadSlot(db, n) : null;
    if (!s) return;
    await saver?.useSlot(n);
    set({ s, slot: n, view: 'hq', note: `โหลดสล็อต ${n} · เดือน ${s.month}` });
  },
  update(f) {
    const s = structuredClone(get().s);
    f(s);
    set({ s });
    saver?.save(get().slot, s);
  },
}));
