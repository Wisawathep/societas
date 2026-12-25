// People rules: candidates on the labour market, offers, interviews, dismissal and
// severance, one-on-one conversations (Situational Leadership) and the annual pay review.
// Ported from legacy genCand / hire / interview / fire / oneone / ooOpts / ooDo / annualDo in
// the same order and with the same RNG draws. Text lives in src/content/hr.json.
import { clamp, type Rng } from './rng';
import { randInt } from './month';
import { funds } from './finance';
import { severanceMonths } from './tax';
import { MONTH_XP, marketSalary, wageIndex } from './people';
import { wantLine } from './careers';
import { repSegment } from './reputation';
import type { Employee, GameState } from './state';
import hrJson from '../content/hr.json';
import rolesJson from '../content/legacy/ROLES.json';
import traitsJson from '../content/legacy/TRAITS.json';

export const HR = hrJson as unknown as {
  names: string[]; fallbackName: string;
  fire: { label: string; news: string };
  concerns: Record<string, string>;
  oneOnOne: Record<string, { l: string; h: string; h2?: string; r: string; r2?: string }>;
  annual: { raise: [number, string, string][]; bonus: [number, string, string][]; raiseMorale: Record<string, number>; bonusLabel: string };
};
const ROLES = rolesJson as unknown as { r: string; k: [number, number]; s: [number, number]; p: number }[];
const TRAITS = traitsJson as [string, string][];
const fill = (t: string, v: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));

export interface Candidate { id: string; n: string; r: string; k: number; claim: number; s: number; tr: string; yrs: number; known: boolean }

/**
 * A new person on the labour market: role by market share, real skill, a CV that overstates
 * skill 30% of the time, asking salary from the claimed skill, a trait. `id` gets the random
 * 100..999 part the legacy id used (legacy ids also hold the time and a counter).
 */
export function candidate(rng: Rng, used: string[], id: (n: number) => string, month = 1): Candidate {
  let t = rng() * ROLES.reduce((a, x) => a + x.p, 0);
  const ro = ROLES.find((x) => (t -= x.p) < 0) || ROLES[3]!;
  const k = randInt(rng, ro.k[0], ro.k[1]), claim = Math.min(5, k + (rng() < 0.3 ? 1 : 0));
  const free = HR.names.filter((x) => !used.includes(x));
  const name = free[randInt(rng, 0, free.length - 1)] || HR.fallbackName;
  used.push(name);
  // nobody asks for more than the role pays (audit 2026-12-24 PH-24)
  const s = Math.round((ro.s[0] + ((ro.s[1] - ro.s[0]) * (Math.min(claim, ro.k[1]) - ro.k[0] + rng())) / (ro.k[1] - ro.k[0] + 1)) * wageIndex(month) / 1000) * 1000;
  const cid = id(randInt(rng, 100, 999));
  return { id: cid, n: name, r: ro.r, k, claim, s, tr: TRAITS[randInt(rng, 0, TRAITS.length - 1)]![0], yrs: Math.max(1, k * 2 + randInt(rng, -1, 2)), known: false };
}

/** Chance a candidate turns down an offer below asking (talent reputation). */
export const refuseChance = (s: GameState) => { const t = repSegment(s, 'talent'); return t < 35 ? 0.65 : t < 50 ? 0.5 : t >= 70 ? 0.3 : 0.42; };

export type HireResult = { ok: false; offer: number; c: Candidate } | { ok: true; offer: number; c: Candidate; p: Employee; overstated: boolean };

/** Offer o × asking salary. Below asking the candidate may walk away; either way they leave the market. */
export function hire(s: GameState, id: string, o: number, rng: Rng): HireResult | null {
  const market = s.market as Candidate[];
  const c = market.find((x) => x.id === id);
  if (!c) return null;
  const offer = Math.round((c.s * o) / 1000) * 1000;
  if (o < 1 && rng() < refuseChance(s)) { s.market = market.filter((x) => x !== c); return { ok: false, offer, c }; }
  s.market = market.filter((x) => x !== c);
  const p: Employee = { id: c.id, n: c.n, r: c.r, s: offer, k: c.k, m: o < 1 ? 62 : 72, tr: c.tr, h: s.month };
  s.team.push(p);
  return { ok: true, offer, c, p, overstated: !c.known && c.claim > c.k };
}

/** Interview: the real skill and trait become known. */
export function interview(s: GameState, id: string): Candidate | null {
  const c = (s.market as Candidate[]).find((x) => x.id === id);
  if (c) c.known = true;
  return c ?? null;
}

/**
 * Tenure in months, severance in months of pay (LPA s.118) and the total. Notice given this month
 * ends the job on the next pay day but one (s.17), so without working on, this month's wage and one
 * more are due as well (audit 2026-12-24 PH-09).
 */
/** Months in the company; founders count from month 1. */
export const tenure = (s: GameState, p: Employee): number => s.month - Math.max(1, Number(p.h) || 0);

/** "Look after the team": +7 morale for everyone, twice a month at most (audit 2026-12-24 PH-25). */
export const CARE_MAX = 2;
export const careLeft = (s: GameState): number => { const c = s.care as { m: number; n: number } | undefined; return CARE_MAX - (c?.m === s.month ? c.n : 0); };
export function careTeam(s: GameState) {
  s.care = { m: s.month, n: CARE_MAX - careLeft(s) + 1 };
  for (const p of s.team) p.m = clamp(p.m + 7, 0, 100);
}

export function severance(s: GameState, p: Employee) {
  const ten = tenure(s, p), sev = severanceMonths(ten);
  return { ten, sev, tot: p.s * (sev + 2) };
}

export interface DismissEnv { learn(k: string): void; xcost(label: string, a: number): void; review(k: string): void; repAdj(x: number, who: string, why: string): void }

/** Let someone go: pay, team morale −6, and either a workplace review or word of mouth. */
export function dismiss(s: GameState, p: Employee, rng: Rng, e: DismissEnv) {
  const { ten, tot } = severance(s, p);
  if (ten < 4) e.learn('probation');
  e.xcost(HR.fire.label, tot);
  s.team = s.team.filter((x) => x !== p);
  s.team.forEach((x) => (x.m = clamp(x.m - 6, 0, 100)));
  if (rng() < 0.6) e.review('fire'); else e.repAdj(-2, 'talent', fill(HR.fire.news, { name: p.n }));
  return tot;
}

// ---------- one-on-one ----------

const onOt = (s: GameState, p: Employee) => (s.deals as { id: string; proj?: { ot?: boolean } }[]).find((d) => d.id === p.as && d.proj && d.proj.ot);

/** What the person brings up in a 1:1 (the first is logged). */
export function concerns(s: GameState, p: Employee, money: (n: number) => string): string[] {
  const ms = marketSalary(p, s.month), C = HR.concerns, out: string[] = [];
  if (p.m < 50) out.push(C.tired!);
  if (p.s < ms * 0.9) out.push(fill(C.pay!, { ms: money(ms) }));
  if (!p.as) out.push(C.bench!);
  if (onOt(s, p)) out.push(C.ot!);
  if (p.k < 4) out.push(C.grow!);
  if (p.tr === 'ย้ายงานบ่อย') out.push(C.hopper!);
  if (!out.length) out.push(C.fine!);
  const want = wantLine(s, p);
  if (want) out.push(want);
  return out;
}

/** The leadership styles on offer for this person: [key, label, hint]. */
export function oneOnOneOptions(s: GameState, p: Employee, money: (n: number) => string): [string, string, string][] {
  const ms = marketSalary(p, s.month), O = HR.oneOnOne, out: [string, string, string][] = [];
  if (p.s < ms * 0.95) out.push(['pay', O.pay!.l, fill(O.pay!.h, { gap: money(ms - p.s) })]);
  out.push(['chal', O.chal!.l, p.k >= 4 ? O.chal!.h : O.chal!.h2!]);
  out.push(['coach', O.coach!.l, p.k <= 3 ? O.coach!.h : O.coach!.h2!]);
  if (onOt(s, p) || p.m < 50) out.push(['support', O.support!.l, O.support!.h]);
  return out;
}

/** Apply a 1:1 response. dm = morale change, fit = how well the style fits this person (0-100). */
export function oneOnOne(s: GameState, p: Employee, v: string, money: (n: number) => string, learn: (k: string) => void) {
  p.ooOpen = 0;
  const ms = marketSalary(p, s.month), ot = onOt(s, p), O = HR.oneOnOne;
  let dm = 0, fit = 50, msg = '';
  if (v === 'pay') { fit = p.m < 50 && p.s < ms * 0.9 ? 70 : 55; p.s = ms; dm = 4; msg = fill(O.pay!.r, { name: p.n, ms: money(ms) }); learn('herzberg'); }
  if (v === 'chal') { const ok = p.k >= 4 || (!p.as && p.k >= 3); dm = ok ? 10 : -3; fit = ok ? 90 : 30; msg = fill(ok ? O.chal!.r : O.chal!.r2!, { name: p.n }); learn('drive'); }
  if (v === 'coach') { const ok = p.k <= 3; dm = ok ? 7 : 1; p.xp = (Number(p.xp) || 0) + (ok ? MONTH_XP - 1 : 1); p.xpC = s.month; fit = ok ? 90 : 40; msg = fill(ok ? O.coach!.r : O.coach!.r2!, { name: p.n }); }
  if (v === 'support') { if (ot) ot.proj!.ot = false; const ok = !!ot || p.m < 50; dm = ok ? 8 : 2; fit = ok ? 85 : 45; msg = fill(ok ? O.support!.r : O.support!.r2!, { name: p.n }); }
  p.m = clamp(p.m + dm, 0, 100);
  return { dm, fit, msg };
}

// ---------- annual pay review ----------

/** Raise r% (rounded to 100 baht) and a bonus of b months; morale from both; bonus fades over 3 months. */
export function annualPay(s: GameState, r: number, b: number, xcost: (label: string, a: number) => void, learn: (k: string) => void) {
  const pay = s.team.reduce((a, p) => a + p.s, 0);
  if (pay * b > funds(s)) b = 0; // a bonus the company cannot pay is not given (audit 2026-12-25 FN2-05)
  for (const p of s.team) {
    p.s = Math.round((p.s * (1 + r / 100)) / 100) * 100;
    const m = clamp(p.m + (HR.annual.raiseMorale[String(r)] || 0), 0, 100);
    p.m = clamp(m + b * 6, 0, 100);
    if (b) p.bf = p.m - m; // only what the bonus really added fades again (audit 2026-12-24 PH-10)
  }
  if (b) { xcost(HR.annual.bonusLabel, pay * b); s.bonusFade = { m: s.month, a: b * 6 }; learn('herzberg'); }
  if (r === 0) s.poachM = -99;
  return pay;
}
