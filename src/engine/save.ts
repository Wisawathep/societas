// Save format, compatible with the legacy build:
//   saves/slot1..5 = { state: JSON.stringify(GameState), month, sum: SlotSummary, at }
//     or, when that would pass the DB limit, { pack: base64 gzip of the JSON, month, sum, at }
//   saves/meta     = { cur: slot number in use }
// Pure (no DB access) so it can be tested; src/platform/saves.ts does the I/O.
import roleMap from '../content/legacy/ROLE_MAP.json';
import type { Employee, GameState } from './state';
import { toSenior } from './careers';
import { PROMOTE } from './people';

export const NSLOT = 5;
export const slotPath = (n: number) => `saves/slot${n}`;
export const META_PATH = 'saves/meta';

export interface SlotSummary { name: string; month: number; cash: number; over: boolean; len: number | null; color: string; at: number }
export interface SlotDoc { state: string; month: number; sum: SlotSummary; at: number }

/** The artifact DB refuses a document over 256 KiB of JSON. */
export const SAVE_MAX = 256 * 1024;
export const docBytes = (doc: unknown): number => new TextEncoder().encode(JSON.stringify(doc)).length;

const ROLE_MAP = roleMap as Record<string, string>;

export const summarize = (s: GameState, now = Date.now()): SlotSummary => {
  const p = s.profile;
  return { name: p?.name ?? '', month: s.month, cash: Math.round(s.cash || 0), over: !!s.over, len: p?.len ?? null, color: p?.color ?? '', at: now };
};

export const toDoc = (s: GameState, now = Date.now()): SlotDoc => {
  const sum = summarize(s, now);
  return { state: JSON.stringify(s), month: s.month, sum, at: sum.at };
};

/** Legacy `migrate`: rename old role names on team and market. */
const migrateRoles = (x: { team?: { r: string; k: number }[]; market?: { r: string; k: number }[] }) => {
  for (const p of [...(x.team ?? []), ...(x.market ?? [])]) {
    if (p.r === 'Mid Developer') p.r = p.k >= 4 ? 'Senior Developer' : 'Junior Developer';
    else { const to = ROLE_MAP[p.r]; if (to) p.r = to; }
  }
};

/** Parse a slot doc's state; null when empty, corrupt, an old v1 save, or never started. */
export const parseState = (raw: string | undefined | null): GameState | null => {
  if (!raw) return null;
  let s: GameState;
  try { s = JSON.parse(raw); } catch { return null; }
  if (!s || s.v !== 2 || !s.profile) return null;
  migrateRoles(s as never);
  // Juniors who grew past the role before the PH-03 rule are Seniors too (audit 2026-12-25 PH2-14)
  for (const p of (s.team ?? []) as Employee[]) if (p.r === 'Junior Developer' && p.k >= PROMOTE) toSenior(p);
  if (!s.plans) s.plans = [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }];
  return s;
};

/** Legacy `slotRead`: summary from a doc, rebuilt from the state for very old docs. */
export const readSummary = (doc: Partial<SlotDoc> | null): SlotSummary | null => {
  if (!doc) return null;
  if (doc.sum) return doc.sum;
  const s = parseState(doc.state);
  return s ? { ...summarize(s, doc.at ?? 0) } : null;
};
