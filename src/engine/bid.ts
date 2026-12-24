// The technical score of our own e-Bidding proposal, for the result and for the form before it is sent.
import { domainBid, type DomainClient } from './domain';
import { orgEffects } from './org';
import type { Deal } from './projects';
import { refMax } from './reputation';
import { balanceSheet } from './balance';
import { odLimit, paidUpCapital } from './finance';
import type { Rng } from './rng';
import { govQuality } from './sales';
import type { GameState } from './state';

/** Score with `qual` extra effort on the proposal (audit 2026-12-24 SG-06: the form shows it, 70 is the pass mark). */
export function bidQuality(s: GameState, d: Pick<Deal, 'facts'> & { way?: unknown }, c: DomainClient | undefined, qual: number): number {
  const has = (r: string) => s.team.some((p) => p.r === r);
  return govQuality({ qual, facts: d.facts?.length ?? 0, govFocus: s.profile?.focus === 'gov', sa: has('System Analyst (SA)'), pm: has('Project Manager (PM)'), ux: has('UX/UI Designer'),
    hasReference: refMax(s) > 0 || d.way === 'jv', // the partner's work counts too (audit 2026-12-24 SG-18)
    org: orgEffects(s).gov }) + domainBid(s, c);
}

/**
 * Facts found by reading the TOR: 6 topics on the first reading, 3 later. The hidden work in the
 * annexes has its own 50% chance each time (audit 2026-12-24 SG-14: the first reading never found it).
 */
export function readTor(d: Deal, tor: Readonly<Record<string, unknown>>, rng: Rng): string[] {
  const facts = (d.facts ??= []), left = Object.keys(tor).filter((k) => !facts.includes(k));
  const mig = left.includes('mig') && rng() < 0.5;
  const got = left.filter((k) => k !== 'mig').slice(0, d.stage === 'tor' ? 6 : 3).concat(mig ? ['mig'] : []);
  facts.push(...got);
  d.stage = 'prep';
  return got;
}

/** Paid-up capital a young company must show, by budget (guide to circular W124). */
const CAPITAL: [over: number, need: number][] = [[1_000_000, 1_000_000], [5_000_000, 2_000_000]];

/**
 * Financial standing for an e-Bidding (audit 2026-12-24 SG-17), '' when the company passes. After its
 * first accounts the company needs positive equity; before them, paid-up capital by budget. A credit
 * line of a quarter of the budget serves instead. In a joint venture the lead partner shows it.
 */
export function standing(s: GameState, budget: number, way: string, client: Parameters<typeof balanceSheet>[1], money: (n: number) => string): string {
  if (way === 'jv' || (s.od && odLimit(s) - s.odUsed >= budget / 4)) return '';
  if (s.month > 12) return balanceSheet(s, client).eq > 0 ? '' : `มูลค่าสุทธิของกิจการติดลบ ยื่นเองไม่ได้ ต้องร่วมค้า หรือมีวงเงินสินเชื่ออย่างน้อย ${money(budget / 4)}`;
  const need = CAPITAL.reduce((a, [over, n]) => (budget > over ? n : a), 0);
  return paidUpCapital(s) >= need ? '' : `งานนี้ต้องมีทุนชำระแล้ว ${money(need)} แต่บริษัทมี ${money(paidUpCapital(s))} ต้องร่วมค้า หรือมีวงเงินสินเชื่ออย่างน้อย ${money(budget / 4)}`;
}
