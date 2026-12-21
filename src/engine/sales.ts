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

/** Chance the client signs a private proposal (legacy resolveProp). */
export function proposalChance(x: ProposalInput): number {
  const r = x.facts / x.factsTotal;
  let ch = clamp(0.12 + 0.45 * x.fit + 0.3 * (x.price / x.budget <= 1 ? 1 : 0.4) + 0.2 * r - x.termPen, 0.05, 0.95);
  const pr = x.price / x.budget;
  if (pr > 1.15) ch *= Math.max(0.06, 1 - (pr - 1.15) * 1.6);
  return ch;
}

/** Discount the client asks for, by how much that segment trusts us (legacy negAsk). */
export const discountAsk = (segmentRep: number): number => (segmentRep >= 75 ? 0.08 : segmentRep >= 60 ? 0.1 : segmentRep >= 45 ? 0.15 : 0.2);

export interface GovQualityInput {
  qual: number; facts: number; govFocus: boolean; sa: boolean; pm: boolean; ux: boolean; hasReference: boolean;
}
/** Our technical score before the cap (legacy q0 in govResult). */
export const govQuality = (x: GovQualityInput): number =>
  52 + x.qual * 12 + Math.min(6, x.facts) * 2.5 + (x.govFocus ? 8 : 0) + (x.sa ? 6 : 0) + (x.pm ? 4 : 0) + (x.ux ? 3 : 0) + (x.hasReference ? 4 : 0);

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
  /** We lost a price-only tender to a big firm within 10% but could not use the SME preference. */
  smeMissed: boolean;
}

/** Evaluate an e-Bidding tender: competitor prices and scores are drawn from rng. */
export function evaluateBids(x: BidInput, rng: Rng): BidResult {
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
  if (!pass[0]) return { all, big, qual, pass, score, bi, W, won: false, smeWin: false, smeMissed: false };
  let won = bi === 0 && !x.cheat, smeWin = false;
  const close = W === 1 && !!big[bi - 1] && x.price <= all[bi]! * (1 + CFG.SME_PREF);
  if (!won && !x.cheat && close && x.sme) { won = true; smeWin = true; }
  const smeMissed = !won && close && !x.sme;
  return { all, big, qual, pass, score, bi, W, won, smeWin, smeMissed };
}

/** Chance to close by pipeline stage (legacy PROB). Stages not listed count as 0. */
export const STAGE_PROB: Readonly<Record<string, number>> = { lead: 0.1, qual: 0.2, met: 0.35, proposed: 0.5, tor: 0.1, prep: 0.2, bid: 0.3 };

interface PipeDeal { id: string; stage: string; price?: number }
/** Weighted pipeline: each open deal's value (price, else the client's budget) × its stage's close chance. */
export const weightedPipeline = (deals: readonly PipeDeal[], clients: Readonly<Record<string, { budget: number } | undefined>>): number =>
  deals.filter((d) => STAGE_PROB[d.stage] && clients[d.id]).reduce((a, d) => a + (d.price || clients[d.id]!.budget) * STAGE_PROB[d.stage]!, 0);

/**
 * MEDDPICC checklist of a deal (legacy `medd`): Metrics, Economic buyer, Decision criteria,
 * Decision process, Paper process, Identify pain, Champion, Competition. Each item is known once
 * Discovery found the matching client facts; Competition also counts after a Five Forces analysis
 * of the client's market segment.
 */
export function meddpicc(d: { facts?: string[]; meet?: number }, c: Client, five: Readonly<Record<string, unknown>>): boolean[] {
  const f = d.facts || [], h = (k: string) => f.includes(k);
  return [
    h('value') || h('impact'),
    h('dm'),
    h('quote') || h('accept') || h('method') || h('change') || (h('pain') && h('value')),
    h('process') || h('deadline'),
    h('credit') || h('money') || h('pdpa') || h('method'),
    h('pain'),
    (d.meet || 0) >= 2 || (h('pain') && h('impact')),
    h('quote') || !!five[segment(c)],
  ];
}
