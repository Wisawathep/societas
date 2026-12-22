// Review of a game that ended in bankruptcy (review 2026-12-22 U13): where the money went. Only
// reads the state; what the player skipped comes from the blind spots the game already tracks.
import type { HistRow, Receivable } from './finance';
import type { Deal } from './projects';
import type { GameState } from './state';

const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);

/** `proj`: work that cost more than it earned. `fine`: late penalties. `fixed`: running costs above
 * the gross profit of all work. `recv`: billed, not paid yet. `bond`: guarantees still locked. */
export type DrainKind = 'proj' | 'fine' | 'fixed' | 'recv' | 'bond';
export interface Drain { k: DrainKind; amount: number; id?: string; earned?: number; spent?: number }

/** Money drains, largest first. */
export function cashDrains(s: GameState): Drain[] {
  const out: Drain[] = [];
  let lost = 0, fines = 0;
  for (const d of s.deals as unknown as Deal[]) {
    if (!d.proj) continue;
    const spent = num(d.proj.cost), earned = num(d.proj.rec);
    lost += Math.max(0, spent - earned); fines += num(d.fineT);
    out.push({ k: 'proj', id: d.id, amount: spent - earned, earned, spent }, { k: 'fine', id: d.id, amount: num(d.fineT) });
  }
  const H = s.hist as HistRow[], sum = (f: (h: HistRow) => number) => H.reduce((a, h) => a + num(f(h)), 0);
  // projects that lost money and penalties have their own rows: do not count them here again
  const gross = Math.max(0, sum((h) => h.rev) - sum((h) => h.dc) + lost), fixed = sum((h) => h.cost) - sum((h) => h.dc) - fines;
  out.push({ k: 'fixed', amount: fixed - gross, earned: gross, spent: fixed });
  out.push({ k: 'recv', amount: (s.recv as Receivable[]).reduce((a, r) => a + num(r.a), 0) }, { k: 'bond', amount: num(s.bonds) });
  return out.filter((d) => d.amount > 0).sort((a, b) => b.amount - a.amount);
}
