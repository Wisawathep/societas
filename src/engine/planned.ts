// Costs (and subcontract income) the company already committed to, for the cash forecast (audit
// 2026-12-24 FN-08): the growth investment, a freelancer booked this month, training courses, AI
// tools on running projects and a signed subcontract.
import { CFG } from './config';
import type { Inflow } from './finance';
import { SCHOOL, SAAS, type Growth } from './growth';
import { activeDeals } from './projects';
import { aiFee } from './work';
import type { GameState } from './state';

/** Money out per month (negative = in) for the next `n` months. `left` = months a project still runs. */
export function plannedCash(s: GameState, n: number, left: (id: string) => number): Inflow[] {
  const out: Inflow[] = [], add = (i: number, a: number) => { if (a && i >= 0 && i < n) out.push({ m: s.month + i, a }); };
  if (s.freeUsed) add(0, CFG.FREELANCE);
  for (const p of s.team) if (p.as === 'train') for (let i = 0; i < 2 - (Number(p.tp) || 0); i++) add(i, 8000);
  for (const d of activeDeals(s)) for (let i = 0; i < Math.min(n, left(d.id)); i++) add(i, aiFee(s, d));
  const g = s.growth as Growth | null | undefined;
  if (g) for (let i = 0; i < n; i++) {
    const age = s.month + i - g.m;
    // income of a product already on sale stays at today's level; one not launched yet is not counted on
    if (g.k === 'pdev') add(i, age < SAAS.months ? SAAS.invest : -Math.round(g.mrr ?? 0) * (1 - SAAS.cloud));
    if (g.k === 'div') add(i, !g.mrr && age < SCHOOL.months ? SCHOOL.setup : SCHOOL.fixed - Math.round(g.mrr ?? 0) * (1 - SCHOOL.trainers));
  }
  const sub = s.sub as { fee: number; until: number; ids?: string[] } | null | undefined, ids = sub?.ids ?? [];
  if (sub) {
    const fee = ids.length ? (sub.fee * ids.filter((id) => s.team.some((p) => p.id === id)).length) / ids.length : sub.fee;
    for (let i = 0; s.month + i <= sub.until; i++) add(i + 1, -fee * (1 - CFG.WHT_PRIVATE)); // billed one month, paid the next
  }
  return out;
}
