// Review 2026-12-22 U13: the game-over review names where the cash went, each baht once.
import { describe, expect, it } from 'vitest';
import { cashDrains } from '../../src/engine/over';
import { fresh, type GameState } from '../../src/engine/state';

const co = (over: Record<string, unknown>): GameState => ({ ...fresh(), deals: [], hist: [], recv: [], bonds: 0, ...over }) as GameState;

describe('cashDrains', () => {
  it('lists drains largest first and leaves out what cost nothing', () => {
    const d = cashDrains(co({
      deals: [{ id: 'good', proj: { cost: 100, rec: 300 } }, { id: 'bad', proj: { cost: 500, rec: 200 } }, { id: 'lead' }],
      recv: [{ a: 150 }, { a: 50 }], bonds: 90,
    }));
    expect(d.map((x) => [x.k, x.amount])).toEqual([['proj', 300], ['recv', 200], ['bond', 90]]);
    expect(d[0]).toMatchObject({ id: 'bad', earned: 200, spent: 500 });
  });

  it('counts a project loss and a late fine in their own rows only, not again as running costs', () => {
    // revenue 200, direct cost 500, total cost 760 = 500 direct + 60 fine + 200 running costs
    const d = cashDrains(co({ deals: [{ id: 'bad', fineT: 60, proj: { cost: 500, rec: 200 } }], hist: [{ m: 1, rev: 200, dc: 500, cost: 760 }] }));
    expect(d.map((x) => [x.k, x.amount])).toEqual([['proj', 300], ['fixed', 200], ['fine', 60]]);
  });

  it('running costs count only above the gross profit of the work, and old rows without dc are fine', () => {
    expect(cashDrains(co({ hist: [{ m: 1, rev: 500, dc: 200, cost: 450 }] }))).toEqual([]);
    expect(cashDrains(co({ hist: [{ m: 1, rev: 0, cost: 250 }] }))).toMatchObject([{ k: 'fixed', amount: 250 }]);
  });

  it('does not change the state', () => {
    const s = co({ deals: [{ id: 'bad', proj: { cost: 5, rec: 2 } }], recv: [{ a: 1 }] }), before = JSON.stringify(s);
    cashDrains(s);
    expect(JSON.stringify(s)).toBe(before);
  });
});
