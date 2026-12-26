// The size and price of the work clients bring, over the years (audit 2026-12-24 BL-01, BL-04, SG-03, SG-05).
import { CFG } from './config';
import type { Rng } from './rng';

/** Wages and prices rise 4% a year for the whole game (they used to jump 80% in two years, then stop). */
export const WAGE_GROWTH = 0.04;
export const priceIndex = (month: number): number => Math.pow(1 + WAGE_GROWTH, Math.max(0, month - 1) / 12);
/** Bigger clients find an older company: up to 40% larger jobs after 3 years, paid at the same rate. */
const jobSize = (month: number): number => 1 + Math.min(0.4, Math.max(0, month - 1) / 90);
/** Growth of a new client's budget against the first month. */
export const budgetGrowth = (month: number): number => priceIndex(month) * jobSize(month);

/** Direct awards to one supplier stop at 500,000 THB, VAT included; above it an agency must announce a tender (audit 2026-12-24 SG-08). */
export const DIRECT_AWARD_MAX = 500_000;
/** Budget of a new client: the range of its segment, prices of the year, and this year's demand (1 = normal). */
export function clientBudget(range: readonly number[], seg: string, month: number, demand: number, rng: Rng): number {
  const x = (range[0]! + rng() * (range[1]! - range[0]!)) * (seg === 'govs' ? priceIndex(month) : budgetGrowth(month)) * (1 + (demand - 1) * 0.4);
  return Math.min(seg === 'govs' ? DIRECT_AWARD_MAX : Infinity, Math.round(x / 10_000) * 10_000);
}

/** Work points of the three scopes a client's budget is for; the basic one is not half the work any more. */
export function scopeEffort(budget: number, month: number): { over: number; basic: number; fit: number } {
  const fit = Math.max(8, Math.round((budget * 0.55) / 15000 / priceIndex(month)));
  return { over: Math.round(fit * 2.2), basic: Math.max(5, Math.round(fit * 0.7)), fit };
}

/** What an agency pays per work point, all of the work in the TOR and its annexes included. */
const TENDER_RATE = 28_000;
/** Visible and hidden work points of a tender; the hidden part (15-25% on top) is in the annexes. */
export function tenderEffort(budget: number, month: number, rng: Rng): { eff: number; hid: number } {
  const h = 0.15 + rng() * 0.1, all = budget / (1 + CFG.VAT) / (TENDER_RATE * priceIndex(month)), eff = Math.round(all / (1 + h));
  return { eff, hid: Math.round(eff * h) };
}

interface PhaseClient { type?: string; budget: number; options: { effort: number; [k: string]: unknown }[]; /** Price per point of the first job. */ rate0?: number; /** Month `rate0` was agreed, and month this budget is from. */ rate0M?: number; rateM?: number }
/**
 * A returning client's next phase: budget and work shrink together, and its price per point stays
 * near the first job's, in the prices of the year. It used to stay at the first job's price for
 * ever while wages rose 4% a year, so from year 7, when most work comes from returning clients,
 * nearly every job lost money (audit 2026-12-24 BL-04). `since`: month the last job was signed.
 */
export function nextPhase<C extends PhaseClient>(c: C, rng: Rng, month = 1, since = month): Pick<PhaseClient, 'budget' | 'options' | 'rate0' | 'rate0M' | 'rateM'> {
  const size = 0.5 + rng() * 0.6, rate = 0.95 + rng() * 0.15, full = Math.max(...c.options.map((o) => o.effort));
  const grown = (from: number) => priceIndex(month) / priceIndex(Math.min(from, month));
  const rateM = c.rateM ?? since, rate0 = c.rate0 ?? c.budget / full, rate0M = c.rate0M ?? rateM;
  const efforts = (x: number) => c.options.map((o) => ({ ...o, effort: Math.max(5, Math.round(o.effort * x)) }));
  let options = efforts(size), budget = Math.min(c.budget * size * rate * grown(rateM), rate0 * grown(rate0M) * 1.2 * Math.max(...options.map((o) => o.effort)));
  // the limit for a direct award does not rise with prices: the agency buys less work instead
  if (c.type === 'govs' && budget > DIRECT_AWARD_MAX) { options = efforts(size * DIRECT_AWARD_MAX / budget); budget = DIRECT_AWARD_MAX; }
  return { rate0, rate0M, rateM: month, options, budget: Math.max(50_000, Math.round(budget / 10_000) * 10_000) };
}
