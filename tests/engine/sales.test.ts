import { describe, expect, it } from 'vitest';
import { discountAsk, evaluateBids, proposalChance, smeGpAllowed, winChance, type WinInput } from '../../src/engine/sales';
import { mulberry32 } from '../../src/engine/rng';

describe('sales rules', () => {
  it('proposal chance: fit, price vs budget and knowing the client matter; far over budget collapses', () => {
    const base = { fit: 0.8, price: 900000, budget: 1000000, facts: 4, factsTotal: 6, termPen: 0 };
    expect(proposalChance(base)).toBeCloseTo(0.12 + 0.36 + 0.3 + 0.2 * 4 / 6, 10);
    expect(proposalChance({ ...base, price: 1_100_000 })).toBeLessThan(proposalChance(base));
    expect(proposalChance({ ...base, price: 2_000_000 })).toBeLessThan(0.1);
    expect(proposalChance({ ...base, fit: 0, facts: 0, price: 5_000_000, termPen: 0.12 })).toBeGreaterThan(0);
  });
  const deal: WinInput = { fit: 0.95, price: 1e6, budget: 1e6, facts: 5, factsTotal: 6, termPen: 0, type: 'sme', knowsValue: true, strat: 'diff', inFocus: false, rep: 0, newMarket: false, bonus: 0 };
  const ch = (over: Partial<WinInput>) => winChance({ ...deal, ...over });
  it('a price over the budget costs win chance, and most of it at 150% (review 2026-12-22 LG-02, audit 2026-12-25 BL2-03)', () => {
    expect(ch({ price: 1.1e6 })).toBeLessThan(ch({}));
    expect(ch({ price: 1.1e6 })).toBeGreaterThan(ch({}) * 0.65);
    expect(ch({ price: 1.3e6 })).toBeLessThan(ch({}) * 0.7);
    expect(ch({ price: 1.5e6 })).toBeLessThan(0.1);
    // knowing the value of the problem makes a price above the budget easier to accept
    expect(ch({ price: 1.12e6, knowsValue: false })).toBeLessThan(ch({ price: 1.12e6 }));
    // charging more is not a free win: the expected income peaks near the budget
    const best = [0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5].map((p) => [p, p * ch({ price: p * 1e6 })]).sort((a, b) => b[1]! - a[1]!)[0]![0];
    expect(best).toBeGreaterThanOrEqual(0.9);
    expect(best).toBeLessThanOrEqual(1.1);
  });
  it('a scope that misses the pain is worth less than the budget (review 2026-12-22 LG-03)', () => {
    const plain = { knowsValue: false, strat: 'cost' }, basic = ch({ ...plain, fit: 0.55 });
    expect(basic).toBeLessThan(ch(plain) * 0.7);
    expect(basic).toBeGreaterThan(0.3); // a beginner's default proposal still has a fair chance
    expect(ch({ ...plain, fit: 0.55, price: 0.88e6 })).toBeGreaterThan(basic * 1.3);
  });
  it('direct government work over the budget almost never wins', () => {
    expect(ch({ type: 'govs', price: 1.01e6 })).toBe(0.02);
  });
  it('SME-GP preference: contracts up to 500M THB, whatever the size of the company (review 2026-12-22 H3)', () => {
    expect(smeGpAllowed(0, 2e6)).toBe(true);
    expect(smeGpAllowed(499e6, 1e6)).toBe(true);
    expect(smeGpAllowed(499e6, 2e6)).toBe(false);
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
