// Fixes of the second logic audit (2026-12-25), round 2: choices that always paid, or never did.
import { describe, expect, it } from 'vitest';
import {
  SAAS, aiMonth, carePoints, contractNeed, fresh, fullV, growthMonth, maPoints, negotiate, newDefects, orgPace, processOverhead, projectV, qaCapacity, startContract, testedV, winChance,
  type Client, type Deal, type GameState, type WinInput,
} from '../../src/engine';
import CLIENTS from '../../src/content/legacy/CLIENTS.json';
import { mulberry32 } from '../../src/engine/rng';

const person = (id: string, o: object = {}) => ({ id, n: id, r: 'Senior Developer', s: 90000, k: 4, m: 80, tr: '', h: 0, as: '', ...o });
const co = (o: object = {}): GameState => ({ ...fresh(), month: 7, cash: 2_000_000, profile: { name: 'T', office: 'wfh', ceo: 'fin', fund: 'save' }, team: [person('a')], ma: [], ...o }) as unknown as GameState;
const clinic = { type: 'priv', name: 'คลินิก: ระบบ', who: 'คุณเอ', budget: 500000, pay: 1 } as never as Client;
const won = (id: string, o: Partial<Deal> = {}): Deal => ({ id, stage: 'won', price: 500000, term: '30/40/30', wonM: 6, ko: { acc: 1 }, facts: [], ...o, proj: { done: 0, effort: 60, q: 80, start: 6, planM: 9, rec: 0, ms: [], cost: 0, debt: 0, ...(o.proj ?? {}) } }) as Deal;
const offer: WinInput = { fit: 1, price: 1_000_000, budget: 1_000_000, type: 'priv', facts: 6, factsTotal: 6, knowsValue: true, termPen: 0, strat: 'diff', inFocus: true, rep: 0, newMarket: false, bonus: 0 } as WinInput;
const at = (o: Partial<WinInput>) => winChance({ ...offer, ...o });

describe('proposals', () => {
  it('asking more than the budget no longer pays by itself (BL2-03)', () => {
    for (const cost of [0.4, 0.5, 0.6]) for (const p of [1.1, 1.17, 1.3]) expect((p - cost) * at({ price: p * 1e6 }), `${cost} ${p}`).toBeLessThan((1 - cost) * at({}) * 1.03);
  });
  it('the chance never sticks to the ceiling: price and people still count for a company with every bonus (SG2-01)', () => {
    const best = { bonus: 0.6, rep: 0.12 };
    expect(at(best)).toBeLessThan(0.95);
    expect(at({ ...best, price: 800_000 })).toBeGreaterThan(at(best)); expect(at({ ...best, price: 1_100_000 })).toBeLessThan(at(best) * 0.85);
    expect(at({ bonus: 0.1 }) - at({})).toBeGreaterThan(at({ bonus: 0.5 }) - at({ bonus: 0.4 }));
    expect(at({ rep: -0.1 })).toBeLessThan(at({}));
  });
  it('a refused trade ends at the discount the client asked for, or without the deal (SG2-02)', () => {
    const play = (seq: number[]) => { const d = { id: 'clinic', price: 100, term: '30/40/30', facts: [], ask: 0.2, stage: 'proposed' } as unknown as Deal; const r = negotiate(co(), d, clinic, 'trade', () => seq.shift()!, () => ({ adj: 0 }) as never); return [r.out, d.price, d.stage]; };
    expect(play([0.1])).toEqual(['win', 95, 'proposed']); expect(play([0.9, 0.9])).toEqual(['win', 80, 'proposed']); expect(play([0.9, 0.1])).toEqual(['lost', 100, 'lost']);
  });
  it('the first tender pays per point what the generated ones do (SG2-03)', () => {
    const g = CLIENTS.gov as { budget: number; eff: number; hid: number };
    expect(g.budget / 1.07 / (g.eff + g.hid)).toBeGreaterThan(27_000);
  });
});

describe('testing capacity (PH2-03, PH2-08)', () => {
  const team = [person('a', { k: 5 }), person('b', { k: 5 }), person('q', { r: 'QA Engineer', k: 2 })];
  it('the promised date and the quarter split know that QA has to test the work', () => {
    const s = co({ team: team.map((p) => ({ ...p })), deals: [{ ...won('clinic'), stage: 'proposed', opt: 'x', type: 'fixed', proj: undefined }] }), d = s.deals[0] as unknown as Deal;
    startContract(s, d, { ...clinic, options: [{ id: 'x', effort: 60, fit: 1 }] } as never, () => 0.9, { repAdj() {}, news() {}, learn() {}, addRecv() {}, money: String, lib: 1, dcPt: 10000, strategy: 'diff', ewhtOn: false });
    const cap = qaCapacity(s, d); expect(projectV(s, d)).toBeGreaterThan(cap);
    expect(d.proj!.planM).toBeGreaterThanOrEqual(Math.ceil(d.proj!.effort / cap));
    expect(testedV(s, d, 100)).toBe(cap); expect(fullV(s, d, clinic)).toBe(cap);
    expect(contractNeed(s)).toBeCloseTo(d.proj!.effort / d.proj!.planM! / cap, 6);
  });
  it('overtime helps the testers too', () => {
    const d = won('clinic'), s = co({ team: team.map((p) => ({ ...p, as: 'clinic' })), deals: [d] }), cap = qaCapacity(s, d);
    d.proj!.ot = true; expect(qaCapacity(s, d)).toBeCloseTo(cap * 1.25, 9);
  });
});

describe('what runs beside the projects', () => {
  it('a maintenance contract takes care in proportion to the system (PH2-05, BL2-05)', () => {
    expect([maPoints(18, false), maPoints(18, true), maPoints(200, false), maPoints(200, true)]).toEqual([0.3, 0.5, 1, 1.5]);
    expect(maPoints(40, false)).toBe(carePoints(40));
  });
  it('processes cost less once they are habits, and a systematic company is faster (BL2-06)', () => {
    const org = (lv: number, a: number) => ({ lv, hist: [], p: Object.fromEntries(['kickoff', 'quality', 'numbers', 'people', 'goals'].map((k) => [k, { m: 1, own: 'a', a }])) });
    const s = (lv: number, a: number) => co({ team: [1, 2, 3, 4].map((i) => person('p' + i)), org: org(lv, a) });
    expect(processOverhead(s(1, 0))).toBeCloseTo(0.05, 9); expect(processOverhead(s(1, 100))).toBeCloseTo(0.01, 9);
    expect(orgPace(s(1, 0))).toBeLessThan(1); expect(orgPace(s(3, 70))).toBeGreaterThan(1); expect(orgPace(s(5, 100))).toBeGreaterThan(1.1);
  });
  it('checking pays: unchecked work leaks more, and an AI assistant helps experts less (BL2-08)', () => {
    const d = won('clinic'), s = (k: number) => co({ team: [person('a', { as: 'clinic', k }), person('b', { as: 'clinic', k })], deals: [d] }), none = { out: 0, made: 0, cap: 0, reviewed: 0, raw: 0, wait: 0 };
    d.proj!.ctl = [0, 0, 0]; expect(newDefects(s(4), d, 0, 60, none, false)).toBeGreaterThan(2.5); delete d.proj!.ctl;
    d.proj!.ai = 1; d.proj!.ship = true; expect(aiMonth(s(2), d, 0, 10).out - 10).toBeGreaterThan(1.8 * (aiMonth(s(5), d, 0, 10).out - 10));
  });
  it('an own SaaS product can fail at launch and can lose money (FN2-06)', () => {
    let dead = 0, loss = 0; const N = 1000;
    for (let i = 0; i < N; i++) {
      const r = mulberry32(i), s = co({ month: 1, mkt: { sme: 1 }, growth: { k: 'pdev', m: 1, mrr: 0 } }); let pf = 0;
      for (let m = 0; m < 36; m++, s.month++) { const c = { lines: [], rev: 0, cost: 0, cin: 0, cout: 0, dc: 0, learn: [] }; growthMonth(s, c as never, r); pf += c.rev - c.cost; }
      if (!s.growth) dead++; if (pf < 0) loss++;
    }
    expect(dead / N).toBeCloseTo(SAAS.fail, 1); expect(loss / N).toBeGreaterThan(0.4); expect(loss / N).toBeLessThan(0.9);
  });
});
