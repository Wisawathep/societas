// Costs (and subcontract income) the company already committed to, for the cash forecast (audit
// 2026-12-24 FN-08): the growth investment, a freelancer booked this month, training courses, AI
// tools on running projects, a signed subcontract, this month's overtime and directives, development
// courses and the yearly OD guarantee (the last four: audit 2026-12-25 FN2-02).
import { CFG } from './config';
import { COURSE_FEE, PLAN_NEED, hrd, idpOf, planGain } from './careers';
import { forecast, toolsCost, type ForecastRow, type Inflow } from './finance';
import { odGuarantee } from './government';
import { SCHOOL, SAAS, type Growth } from './growth';
import { OT_COST, activeDeals, milestones, netPrice, type Client, type Deal } from './projects';
import { whtRate } from './tax';
import { aiFee, deliveryV } from './work';
import type { GameState } from './state';

/** Money out per month (negative = in) for the next `n` months. `left` = months a project still runs. */
export function plannedCash(s: GameState, n: number, left: (id: string) => number): Inflow[] {
  const out: Inflow[] = [], add = (i: number, a: number) => { if (a && i >= 0 && i < n) out.push({ m: s.month + i, a }); };
  if (s.freeUsed) add(0, CFG.FREELANCE);
  for (const p of s.team) if (p.as === 'train') for (let i = 0; i < 2 - (Number(p.tp) || 0); i++) add(i, 8000);
  const act = activeDeals(s).filter((d) => !d.paused), pay = (d: Deal) => s.team.reduce((a, p) => a + (p.as === d.id ? p.s : 0), 0);
  for (const d of act) {
    for (let i = 0; i < Math.min(n, left(d.id)); i++) add(i, aiFee(s, d));
    if (d.proj!.ot) add(0, pay(d) * OT_COST); // overtime is asked for one month at a time
  }
  const dir = s.dir as { m: number; ks: string[] } | undefined, on = (k: string) => dir?.m === s.month && dir.ks.includes(k);
  add(0, (on('crunch') ? act.reduce((a, d) => a + pay(d), 0) * 0.15 : 0) + (on('mkt') ? 15_000 : 0) + (on('hunt') ? 10_000 : 0) + (on('review') ? 3_000 : 0)
    + (on('keep') ? 2_000 * s.team.length : 0) - (on('cut') ? Math.round(toolsCost(s) * 0.3) : 0));
  const from = Math.max(0, (hrd(s)?.from ?? s.month) - s.month); // plans start counting the month after the system opens
  for (const p of s.team) {
    const i = idpOf(p);
    if (i?.course && !i.done) for (let k = 0; k < Math.ceil((PLAN_NEED - i.pts) / Math.max(0.1, planGain(s, p, act))); k++) add(from + k, COURSE_FEE);
  }
  for (let i = 0; i < n; i++) add(i, odGuarantee(s, s.month + i));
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

/**
 * The 6-month cash forecast of the finance screens: signed money in and out, plus the instalments
 * the running projects should reach. Overtime, a freelancer, a managed project and a rest month
 * change this month's speed only, and a paused project earns nothing (audit 2026-12-25 FN2-02).
 */
export function cashForecast(s: GameState, n: number, client: (id: string) => Client): ForecastRow[] {
  const plain: GameState = { ...s, managed: [], free: 0, freeTo: undefined, rest: 0 }, est: Inflow[] = [], left: Record<string, number> = {};
  for (const d of activeDeals(s)) {
    if (d.paused) { left[d.id] = 0; continue; }
    const p = d.proj!, c = client(d.id), first = Math.max(0.5, deliveryV(s, d, c)), later = Math.max(0.5, deliveryV(plain, { ...d, proj: { ...p, ot: false } }, c));
    const months = (points: number) => (points <= 0 ? 0 : points <= first ? 1 : 1 + Math.ceil((points - first) / later));
    left[d.id] = months(p.effort - p.done);
    milestones(d, c).forEach(([th, pct], i) => {
      if (pct && !(p.ms ?? []).includes(i))
        est.push({ m: s.month + Math.max(0, months(th * p.effort - p.done) - 1) + (c.pay || 1), a: netPrice(d.price, c) * pct * (1 - whtRate(c.type, !!d.ewht, s.month) + CFG.VAT) });
    });
  }
  return forecast(s, n, est, plannedCash(s, n, (id) => left[id] ?? 0));
}
