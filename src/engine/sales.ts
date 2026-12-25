// Sales math: private proposal win chance, the customer's discount ask, and the government
// e-Bidding evaluation (technical pass mark, price/quality scoring, SME 10% preference).
// Ported from legacy resolveProp, negAsk and govResult with the same RNG draws.
import { CFG } from './config';
import { clamp, type Rng } from './rng';
import { segment, type Client } from './projects';

export interface ProposalInput {
  /** How well the chosen scope fits the client's real pain (0..1). */
  fit: number;
  price: number;
  budget: number;
  /** Facts learned about the client / total facts the client has. */
  facts: number;
  factsTotal: number;
  /** Payment-term penalty (TERMS[term].pen). */
  termPen: number;
}

/** Rough chance for a proposal sent before `d.ch` was saved with the deal (legacy resolveProp). */
export function proposalChance(x: ProposalInput): number {
  const r = x.facts / x.factsTotal;
  let ch = clamp(0.12 + 0.45 * x.fit + 0.3 * (x.price / x.budget <= 1 ? 1 : 0.4) + 0.2 * r - x.termPen, 0.05, 0.95);
  const pr = x.price / x.budget;
  if (pr > 1.15) ch *= Math.max(0.06, 1 - (pr - 1.15) * 1.6);
  return ch;
}

/** From this scope fit up, the scope solves the client's real problem. */
export const FIT_OK = 0.7;

/**
 * Highest price (as a share of the stated budget) the client accepts without holding it against
 * us. The budget is a real ceiling: knowing the value of the problem stretches it by 12%, a
 * differentiation strategy by 5%, and a scope that misses the real pain is worth less than the
 * budget (review 2026-12-22 LG-02, LG-03; the legacy build allowed +35% and +15% for any scope).
 */
export const priceTolerance = (fit: number, knowsValue: boolean, strat: string): number =>
  Math.min(1, 0.7 + 0.35 * fit) * (1 + (knowsValue ? 0.12 : 0) + (strat === 'diff' ? 0.05 : 0));

export interface WinInput extends ProposalInput {
  type: string;
  knowsValue: boolean;
  strat: string;
  /** The client is in the segment the company focuses on (focus strategy). */
  inFocus: boolean;
  /** Reputation in the client's segment (legacy repWinAdj). */
  rep: number;
  /** What the client's segment thinks of us, 0..100: caps the chance when it is bad. */
  trust?: number;
  /** Entered this market less than 6 months ago. */
  newMarket: boolean;
  /** Sum of the small bonuses and penalties: CEO background, UX, office, sales people, MEDDPICC, IP terms... */
  bonus: number;
}

/** Below 25 points of reputation a segment hardly hires us, whatever the offer (audit 2026-12-24 BL-02). */
export const trustCap = (trust: number): number => (trust >= 25 ? 0.95 : 0.25 + (0.45 * Math.max(0, trust)) / 25);
/** Cheaper than the budget helps up to 20% below it; under 60% the client doubts we can deliver (SG-02). */
export const priceAppeal = (p: number): number => (p >= 1 ? 0 : 0.1 * Math.min(1, (1 - p) / 0.2)) - Math.max(0, 0.6 - p);

/** Bonuses add up to this much at most, each one worth less than the one before (audit 2026-12-25 SG2-01). */
export const BONUS_MAX = 0.25;
export const softBonus = (b: number): number => (b <= 0 ? b : BONUS_MAX * (1 - Math.exp(-b / BONUS_MAX)));
/** Above 75% the rest of the way to the ceiling gets harder and harder, so price and people keep mattering (SG2-01). */
export const nearCertain = (ch: number): number => (ch <= 0.75 ? ch : 0.75 + 0.2 * (1 - Math.exp(-(ch - 0.75) / 0.2)));
/** Chance lost per share of the price above the budget, while the client still accepts it (BL2-03: it was half of that share, so asking more always paid). */
export const OVER_BUDGET = 3;

/** Chance the client accepts a proposal, worked out once when it is sent (legacy sendProp). */
export function winChance(x: WinInput): number {
  const p = x.price / x.budget, tol = priceTolerance(x.fit, x.knowsValue, x.strat), over = Math.max(0, p - tol);
  // a perfect offer at the budget is about 70-75% before bonuses, so reputation, people and price still count (SG-02)
  let ch = -0.12 + 0.45 * x.fit + 0.3 * Math.max(0, 1 - over * 3) + (0.2 * x.facts) / x.factsTotal - x.termPen + softBonus(x.bonus + x.rep) + priceAppeal(p);
  if (x.strat === 'cost' && p <= 0.9) ch += 0.08;
  if (x.strat === 'focus') ch += x.inFocus ? 0.08 : -0.05;
  ch = nearCertain(Math.max(0.05, ch));
  if (x.newMarket) ch -= 0.05;
  if (p > 1) ch *= 1 - OVER_BUDGET * Math.max(0, Math.min(p, tol) - 1); // asking above the budget has its price
  if (over > 0) ch *= Math.max(0.06, 1 - over * 3);
  if (x.type === 'govs' && p > 1) ch = 0.02;
  return clamp(ch, 0.02, trustCap(x.trust ?? 50));
}

/**
 * THAI SME-GP: the 10% price preference applies while the government contracts won add up to at
 * most 500M THB (rule from 1 Oct 2026; before that the ceiling depended on the size of the
 * business; review 2026-12-22 H3).
 */
export const SME_GP_CAP = 500_000_000;
export const smeGpAllowed = (wonThisYear: number, price: number): boolean => wonThisYear + price <= SME_GP_CAP;

/** Discount the client asks for, by how much that segment trusts us (legacy negAsk). */
export const discountAsk = (segmentRep: number): number => (segmentRep >= 75 ? 0.08 : segmentRep >= 60 ? 0.1 : segmentRep >= 45 ? 0.15 : 0.2);

export interface GovQualityInput {
  qual: number; facts: number; govFocus: boolean; sa: boolean; pm: boolean; ux: boolean; hasReference: boolean;
  /** Points for company-wide standards (org level 3 and up). */
  org?: number;
}
/** Our technical score before the cap (legacy q0 in govResult). */
export const govQuality = (x: GovQualityInput): number =>
  52 + x.qual * 12 + Math.min(6, x.facts) * 2.5 + (x.govFocus ? 8 : 0) + (x.sa ? 6 : 0) + (x.pm ? 4 : 0) + (x.ux ? 3 : 0) + (x.hasReference ? 4 : 0) + (x.org ?? 0);

export interface BidInput {
  price: number; budget: number; nComp: number;
  /** Weight of price in the score (1 = lowest price wins). */
  w: number;
  /** Our technical score from govQuality. */
  q0: number;
  /** We colluded with other bidders (always loses). */
  cheat: boolean;
  /** We qualify for the SME preference this year. */
  sme: boolean;
}
export interface BidResult {
  /** Bid prices: ours first, then competitors. */
  all: number[]; big: boolean[]; qual: number[]; pass: boolean[]; score: number[];
  /** Index of the best score (0 = us). */
  bi: number; W: number; won: boolean; smeWin: boolean;
  /** Our price is so far above the budget that the agency cannot accept it. */
  over: boolean;
  /** Contract price if we win: a price above the budget is negotiated down to it. */
  price: number;
  /** We lost a price-only tender to a big firm within 10% but could not use the SME preference. */
  smeMissed: boolean;
}

/**
 * Our share of a joint venture's price, work and bond. The partner brings the reference, so it is
 * the main partner and must hold the larger part (review 2026-12-22 LG-09, LG-28).
 */
export const JV_SHARE = 0.45;
export const jvShare = (way: unknown): number => (way === 'jv' ? JV_SHARE : 1);

/** Prices up to this share above the budget can still be negotiated down to it (review 2026-12-22 LG-08). */
export const BID_OVER = 0.1;

/** Evaluate an e-Bidding tender: competitor prices and scores are drawn from rng. */
export function evaluateBids(x: BidInput, rng: Rng): BidResult {
  const over = x.price > x.budget * (1 + BID_OVER) + 1, price = Math.min(x.price, x.budget);
  const comp = Array.from({ length: x.nComp }, () => x.budget * (0.82 + rng() * 0.15));
  const big = comp.map(() => rng() < 0.45);
  const W = x.w;
  const all = [x.price, ...comp];
  const qual = [Math.min(98, x.q0), ...comp.map(() => 62 + rng() * 28)];
  const pass = qual.map((q) => q >= CFG.TECH_PASS);
  const min = Math.min(...all.filter((_, i) => pass[i]));
  const score = all.map((p, i) => (pass[i] ? W * 100 * min / p + (1 - W) * qual[i]! : -1));
  let bi = 0;
  score.forEach((s, i) => { if (s > score[bi]!) bi = i; });
  if (!pass[0]) return { all, big, qual, pass, score, bi, W, won: false, smeWin: false, over, price, smeMissed: false };
  let won = bi === 0 && !x.cheat, smeWin = false;
  const close = W === 1 && !!big[bi - 1] && x.price <= all[bi]! * (1 + CFG.SME_PREF);
  if (!won && !x.cheat && close && x.sme) { won = true; smeWin = true; }
  const smeMissed = !won && close && !x.sme;
  if (over) won = smeWin = false;
  return { all, big, qual, pass, score, bi, W, won, smeWin, over, price, smeMissed };
}

/** Chance to close by pipeline stage (legacy PROB). Stages not listed count as 0. */
export const STAGE_PROB: Readonly<Record<string, number>> = { lead: 0.1, qual: 0.2, met: 0.35, proposed: 0.5, tor: 0.1, prep: 0.2, bid: 0.3 };

interface PipeDeal { id: string; stage: string; price?: number; ch?: unknown }
/**
 * Close chance used for the pipeline. A sent proposal counts by what the client thinks of it, in three
 * rough bands, so that the total does not give away the hidden chance of one deal (audit 2026-12-24 SG-12).
 */
export function closeChance(d: PipeDeal): number {
  const base = STAGE_PROB[d.stage] ?? 0;
  if (d.stage !== 'proposed' || typeof d.ch !== 'number') return base;
  return d.ch < 0.4 ? 0.3 : d.ch < 0.7 ? 0.5 : 0.8;
}
/** Weighted pipeline: each open deal's value (price, else the client's budget) × its close chance. */
export const weightedPipeline = (deals: readonly PipeDeal[], clients: Readonly<Record<string, { budget: number } | undefined>>): number =>
  deals.filter((d) => closeChance(d) && clients[d.id]).reduce((a, d) => a + (d.price || clients[d.id]!.budget) * closeChance(d), 0);

/**
 * MEDDPICC checklist of a deal (legacy `medd`): Metrics, Economic buyer, Decision criteria,
 * Decision process, Paper process, Identify pain, Champion, Competition. Each item is known once
 * Discovery found the matching client facts; Competition also counts after a Five Forces analysis
 * of the client's market segment.
 */
const PAPER = ['credit', 'money', 'pdpa', 'method'];
export function meddpicc(d: { facts?: string[]; meet?: number }, c: Client, five: Readonly<Record<string, unknown>>): boolean[] {
  const f = d.facts || [], h = (k: string) => f.includes(k);
  return [
    h('value') || h('impact'),
    h('dm'),
    h('quote') || h('accept') || h('method') || h('change') || (h('pain') && h('value')),
    h('process') || h('deadline'),
    // clients made by the game have no billing fact: who signs off the budget is the paper trail (audit 2026-12-24 SG-16)
    h('credit') || h('money') || h('pdpa') || h('method') || (h('dm') && !!c.facts && !PAPER.some((k) => k in (c.facts as object))),
    h('pain'),
    (d.meet || 0) >= 2 || (h('pain') && h('impact')),
    h('quote') || !!five[segment(c)],
  ];
}
