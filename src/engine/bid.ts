// The technical score of our own e-Bidding proposal, for the result and for the form before it is sent.
import { domainBid, type DomainClient } from './domain';
import { orgEffects } from './org';
import type { Deal } from './projects';
import { refMax } from './reputation';
import { govQuality } from './sales';
import type { GameState } from './state';

/** Score with `qual` extra effort on the proposal (audit 2026-12-24 SG-06: the form shows it, 70 is the pass mark). */
export function bidQuality(s: GameState, d: Pick<Deal, 'facts'>, c: DomainClient | undefined, qual: number): number {
  const has = (r: string) => s.team.some((p) => p.r === r);
  return govQuality({ qual, facts: d.facts?.length ?? 0, govFocus: s.profile?.focus === 'gov', sa: has('System Analyst (SA)'), pm: has('Project Manager (PM)'), ux: has('UX/UI Designer'),
    hasReference: refMax(s) > 0, org: orgEffects(s).gov }) + domainBid(s, c);
}
