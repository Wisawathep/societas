import { describe, expect, it } from 'vitest';
import { discountAsk, evaluateBids, proposalChance } from '../../src/engine/sales';
import { mulberry32 } from '../../src/engine/rng';

describe('sales rules', () => {
  it('proposal chance: fit, price vs budget and knowing the client matter; far over budget collapses', () => {
    const base = { fit: 0.8, price: 900000, budget: 1000000, facts: 4, factsTotal: 6, termPen: 0 };
    expect(proposalChance(base)).toBeCloseTo(0.12 + 0.36 + 0.3 + 0.2 * 4 / 6, 10);
    expect(proposalChance({ ...base, price: 1_100_000 })).toBeLessThan(proposalChance(base));
    expect(proposalChance({ ...base, price: 2_000_000 })).toBeLessThan(0.1);
    expect(proposalChance({ ...base, fit: 0, facts: 0, price: 5_000_000, termPen: 0.12 })).toBeGreaterThan(0);
  });
  it('discount ask falls as the segment trusts us more', () => {
    expect([30, 50, 65, 80].map(discountAsk)).toEqual([0.2, 0.15, 0.1, 0.08]);
  });
  it('e-Bidding: below the technical pass mark never wins; cheating never wins', () => {
    for (let k = 0; k < 200; k++) {
      expect(evaluateBids({ price: 1, budget: 2e6, nComp: 3, w: 1, q0: 60, cheat: false, sme: true }, mulberry32(k)).won).toBe(false);
      expect(evaluateBids({ price: 1, budget: 2e6, nComp: 3, w: 1, q0: 95, cheat: true, sme: true }, mulberry32(k)).won).toBe(false);
    }
  });
  it('e-Bidding: price-only tender, lowest passing price wins', () => {
    const r = evaluateBids({ price: 1_000_000, budget: 2e6, nComp: 4, w: 1, q0: 90, cheat: false, sme: false }, mulberry32(3));
    expect(r.won).toBe(true);
    expect(r.bi).toBe(0);
  });
});
