// Customer understanding brief (src/engine/brief.ts): sorting what is known about a client into
// fact, inference, assumption and open question, confirming it, and the small cost of a hidden guess.
import { describe, expect, it } from 'vitest';
import { BRIEF, LABELS, briefRight, briefRows, briefWin, canBrief, confirmBrief, sortBrief, toConfirm, wrongGuesses, type BriefDeal, type Label } from '../../src/engine/brief';
import { SECTIONS, domainMonth } from '../../src/engine/domain';
import type { GameState } from '../../src/engine/state';
import CLIENTS from '../../src/content/legacy/CLIENTS.json';

const c = (CLIENTS as any).clinic, all = Object.keys(c.facts);
const co = (x: object = {}) => ({ month: 3, ap: 10, over: false, profile: { name: 'ก' }, team: [], deals: [], cards: [], queue: [], ...x }) as unknown as GameState;
const deal = (facts: string[] = [], x: object = {}): BriefDeal => ({ id: 'clinic', stage: 'met', facts: [...facts], ...x });
const right = (s: GameState, d: BriefDeal) => Object.fromEntries(briefRows(s, d, c).map((r) => [r.k, r.a]));
const allFact = (s: GameState, d: BriefDeal) => Object.fromEntries(briefRows(s, d, c).map((r) => [r.k, 'fact' as Label]));
const studied = { f: { health: { s: [...SECTIONS], n: 0 } }, ba: {} };

describe('customer understanding brief', () => {
  it('statements are stable, unique, and labelled by where they come from, whatever is known', () => {
    for (const f of [[], ['pain'], ['process', 'dm'], all]) {
      const s = co(), d = deal(f), r = briefRows(s, d, c);
      expect(briefRows(s, d, c)).toEqual(r);
      expect(new Set(r.map((x) => x.k)).size).toBe(r.length);
      expect(r.filter((x) => x.a === 'fact').every((x) => f.includes(x.k))).toBe(true);
      expect(r.filter((x) => x.a !== 'fact').some((x) => f.includes(x.k))).toBe(false);
      expect(r.some((x) => x.a === 'guess') && r.some((x) => x.a === 'ask')).toBe(true);
      expect(r.length).toBeGreaterThanOrEqual(3); expect(r.length).toBeLessThanOrEqual(6);
      for (const x of r) { expect(LABELS[x.a]).toBeTruthy(); expect(x.t).not.toMatch(/undefined|\{k\}/); }
    }
  });
  it('knowing the business gives an inference about the pain until the client tells it', () => {
    expect(briefRows(co({ dom: studied }), deal(['process']), c).find((x) => x.a === 'infer')?.t).toContain('นัดหมาย');
    expect(briefRows(co({ dom: studied }), deal(['pain']), c).find((x) => x.a === 'infer')?.k).toBe('more');
  });
  it('only after a meeting, only once, all labels needed, not for e-Bidding', () => {
    const s = co(), d = deal(['pain']), l = right(s, d);
    expect(canBrief(deal([], { stage: 'qual' }), c)).toBe(false);
    expect(canBrief(d, { ...c, type: 'gov' })).toBe(false);
    expect(sortBrief(s, d, c, {})).toBe(false);
    expect(sortBrief(s, d, c, l)).toBe(true);
    expect(sortBrief(s, d, c, l)).toBe(false);
    expect(s.ap).toBe(10);
    expect(briefWin(d)).toBeCloseTo(BRIEF.win * d.br!.r.length);
    expect(briefWin(deal())).toBe(0);
  });
  it('a follow-up settles the open points, but not what the player took for a fact', () => {
    const s = co(), d = deal(['pain']);
    sortBrief(s, d, c, right(s, d));
    const want = toConfirm(d, c);
    expect(want).toHaveLength(2);
    expect(confirmBrief(s, d, c)).toEqual(want);
    expect(d.facts).toEqual(['pain', ...want]); expect(s.ap).toBe(9);
    expect(confirmBrief(s, d, c)).toEqual([]);
    const bad = deal(['pain']); sortBrief(s, bad, c, allFact(s, bad));
    expect(briefRight(bad)).toBe(1); expect(toConfirm(bad, c)).toEqual([]);
  });
  it('hidden guesses can be wrong; a right brief has none', () => {
    let none = 0, wrong = 0;
    for (let i = 0; i < 60; i++) {
      const s = co({ profile: { name: 'บ' + i } }), ok = deal(['pain']), bad = deal(['pain']);
      sortBrief(s, ok, c, right(s, ok)); sortBrief(s, bad, c, allFact(s, bad));
      expect(wrongGuesses(s, ok, c)).toBe(0);
      const n = wrongGuesses(s, deal(), c); expect(n).toBeLessThanOrEqual(BRIEF.max);
      none += n; wrong += wrongGuesses(s, bad, c);
      expect(wrongGuesses(s, deal(all), c)).toBe(0);
    }
    expect(none).toBeGreaterThan(0); expect(wrong).toBeGreaterThan(0);
  });
  it('a wrong guess adds a little work once, halfway; older contracts are left alone', () => {
    const run = (x: object) => {
      const s = co({ dom: studied, deals: [{ id: 'clinic', stage: 'won', facts: all, price: 1, wonM: 3, proj: { effort: 40, done: 20, q: 80 }, ...x }] }), lines: [string, number][] = [], learnt: string[] = [];
      const e = { client: () => c, projName: (id: string) => id, learn: (k: string) => { learnt.push(k); } };
      domainMonth(s, lines, e); domainMonth(s, lines, e);
      return { effort: (s.deals[0] as any).proj.effort, n: lines.length, learnt };
    };
    expect(run({ da: 2 })).toEqual({ effort: 41.5, n: 1, learnt: ['factguess'] });
    expect(run({ da: 2, proj: { effort: 40, done: 10, q: 80 } }).effort).toBe(40);
    expect(run({ facts: [], wonM: 1 }).effort).toBe(40);
    expect(run({}).effort).toBe(40);
  });
});
