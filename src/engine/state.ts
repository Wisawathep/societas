// Game state. Version 2 is the legacy save format (JSON in saves/slotN.state); the new build
// reads and writes the same shape so existing saves keep working. Fields not yet ported are
// kept as-is through the index signature and must survive a load/save round trip.
import { CFG } from './config';

export interface Employee { id: string; n: string; r: string; k: number; s: number; m: number; as?: string; [k: string]: unknown }
export interface Profile { name: string; color?: string; ceo?: string; len?: number | null; [k: string]: unknown }

export interface GameState {
  v: 2;
  profile: Profile | null;
  month: number; cash: number; ap: number; rep: number;
  od: boolean; odUsed: number; free: number; freeUsed: boolean; over: boolean;
  team: Employee[]; deals: Record<string, unknown>[]; leads: unknown[];
  sched: Record<string, unknown>; recv: unknown[]; bonds: number;
  log: { m: number; t: string }[]; cards: string[]; queue: string[]; managed: unknown[];
  event: unknown; market: unknown[]; loan: number; equity: number; hist: unknown[];
  fin: { rev: number; cost: number; cin: number; cout: number };
  used: string[];
  [legacy: string]: unknown;
}

/** Same as legacy `fresh()`. */
export const fresh = (): GameState => ({
  v: 2, profile: null, month: 1, cash: 0, ap: CFG.AP, rep: 50, od: false, odUsed: 0, free: 0, freeUsed: false, over: false,
  team: [], deals: [], leads: [], sched: {}, recv: [], bonds: 0, log: [], cards: [], queue: [], managed: [], event: null,
  market: [], loan: 0, equity: 0, hist: [], fin: { rev: 0, cost: 0, cin: 0, cout: 0 }, used: [],
});
