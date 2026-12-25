// People metrics on the HR screen and in 1:1s: market salary, flight risk, performance.
import { clamp } from './rng';
import type { Employee, GameState } from './state';
import { noPath, toSenior } from './careers';
import { priceIndex } from './market';
import { yr } from './calendar';
import rolesJson from '../content/legacy/ROLES.json';

interface Role { r: string; s: [number, number]; k: [number, number] }
const ROLES = rolesJson as unknown as Role[];

/** Pay on the labour market rises every January like prices (audit 2026-12-24 PH-16). */
export const wageIndex = (month: number): number => priceIndex((yr(month) - 1) * 12 + 1);
/** Market salary for this role at this skill, rounded to 1,000 (legacy `mktSal`). */
export const marketSalary = (p: Employee, month = 1): number => { const x = baseSalary(p); return ROLES.some((r) => r.r === p.r) ? Math.round((x * wageIndex(month)) / 1000) * 1000 : x; };
function baseSalary(p: Employee): number {
  const ro = ROLES.find((x) => x.r === p.r);
  if (!ro) return p.s;
  // a Junior past the role's range is paid half-way to a Senior (PH-03)
  if (p.r === 'Junior Developer' && p.k > ro.k[1]) return Math.round((ro.s[1] + ROLES.find((x) => x.r === 'Senior Developer')!.s[0]) / 2000) * 1000;
  return Math.round((ro.s[0] + (ro.s[1] - ro.s[0]) * (clamp(p.k, ro.k[0], ro.k[1]) - ro.k[0] + 0.5) / (ro.k[1] - ro.k[0] + 1)) / 1000) * 1000;
}

/** Flight-risk points: low morale, underpaid, job-hopper trait, high skill, idle (legacy `flight`), no career path. */
export const flightRisk = (s: GameState, p: Employee): number =>
  (p.m < 45 ? 2 : p.m < 60 ? 1 : 0) + (p.s < marketSalary(p, s.month) * 0.7 ? 2 : p.s < marketSalary(p, s.month) * 0.9 ? 1 : 0) + (p.tr === 'ย้ายงานบ่อย' ? 1 : 0) + (p.k >= 4 ? 1 : 0) + (!p.as && s.month - ((p.h as number) || 0) > 2 ? 1 : 0) + (noPath(s, p) ? 1 : 0);

/** Highest skill a person can reach in the role; a Junior who gets to 4 is a Senior (audit 2026-12-24 PH-03). */
export const PROMOTE = 4;
/** Most experience one month gives, whatever is combined: work, coaching and the quarter's investment (audit 2026-12-25 PH2-01). */
export const MONTH_XP = 3;
/** One more skill point. Returns what happened, or null at the top of the scale. */
export function growSkill(s: GameState, p: Employee): { senior: boolean } | null {
  if (p.k >= 5) return null;
  p.k++;
  if (p.k >= 5) s.grown = 1;
  const senior = p.r === 'Junior Developer' && p.k >= PROMOTE;
  if (senior) toSenior(p);
  return { senior };
}
/** Chance per month that a person hands in their notice, by flight-risk level (PH-04). */
export const QUIT = [0, 0.01, 0.03, 0.08] as const;
/** Paid under this share of the market, a person is as good as gone, however happy (audit 2026-12-25 PH2-01). */
export const UNDERPAID = { share: 0.6, quit: 0.18 };
const quitChance = (s: GameState, p: Employee) => (p.s < marketSalary(p, s.month) * UNDERPAID.share ? UNDERPAID.quit : QUIT[flightLevel(flightRisk(s, p))]!);
/** Chance that anyone resigns this month, and who: the unhappy ones first. */
export function pickLeaver(s: GameState, rng: () => number): Employee | null {
  const c = s.team.filter((p) => !p.leaving).map((p) => ({ p, x: quitChance(s, p) }));
  if (!c.some((v) => v.x)) return null;
  if (rng() >= 1 - c.reduce((a, v) => a * (1 - v.x), 1)) return null;
  let at = rng() * c.reduce((a, v) => a + v.x, 0);
  return (c.find((v) => (at -= v.x) < 0) ?? c.at(-1))?.p ?? null;
}

/** Performance 0-100: skill 60%, billable share 25%, effort 15% (legacy `perf`). */
export const performance = (p: Employee): number => {
  const tm = p.tm as number | undefined, bm = (p.bm as number | undefined) || 0;
  return Math.round(p.k / 5 * 60 + (tm ? bm / tm : 0) * 25 + (p.m >= 60 ? 15 : p.m >= 45 ? 8 : 0));
};

/** Flight-risk label index 1..3 (ต่ำ/กลาง/สูง). */
export const flightLevel = (f: number) => (f >= 3 ? 3 : f >= 2 ? 2 : 1);
