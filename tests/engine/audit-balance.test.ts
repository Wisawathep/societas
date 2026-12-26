// Balance fixed after the whole-game audit of 2026-12-24, round 3. Ids: BL, SG, PH (docs in the audit report).
import { describe, expect, it } from 'vitest';
import { PLAN_ROOM, billMaintenance, budgetGrowth, carePoints, drawEvent, flightRisk, fresh, growSkill, inboundChance, marketSalary, mulberry32, negotiate, negotiationOptions, newClose, nextPhase, phase2Offers,
  pickLeaver, priceIndex, projectV, runProjects, scopeEffort, startContract, startupBust, tenderEffort, tradeTerm, trustCap, winChance, bidQuality, govQuality,
  type Client, type Deal, type GameState, type Ma, type WinInput } from '../../src/engine';

const person = (id: string, o: object = {}) => ({ id, n: id, r: 'Senior Developer', s: 90000, k: 4, m: 80, tr: '', h: 0, as: '', ...o });
const co = (o: object = {}): GameState => ({ ...fresh(), month: 6, cash: 2_000_000, profile: { name: 'T', office: 'wfh', ceo: 'fin', fund: 'save' }, team: [person('a')], ma: [], ...o }) as unknown as GameState;
const C: Record<string, Client> = {
  clinic: { type: 'priv', name: 'คลินิก: ระบบ', who: 'คุณเอ', budget: 500000, pay: 1 } as never, factory: { type: 'priv', name: 'โรงงาน: ระบบ', who: 'คุณบี', budget: 1_800_000, pay: 1 } as never,
  startup: { type: 'priv', name: 'สตาร์ทอัพ: แอป', who: 'คุณแพร', budget: 500000, pay: 1 } as never,
};
const won = (id: string, o: Partial<Deal> = {}): Deal => ({ id, stage: 'won', price: 500000, term: '30/40/30', wonM: 6, ko: { acc: 1 }, facts: [], ...o, proj: { done: 0, effort: 60, q: 80, start: 6, planM: 9, rec: 0, ms: [], cost: 0, ...(o.proj ?? {}) } }) as Deal;
const env = (r = 0.99) => ({ rng: () => r, client: (id: string) => C[id], projName: (id: string) => id, dirOn: () => false, repAdj() {}, portAdd() {}, outc() {}, learn() {}, log() {} }) as never;
const offer: WinInput = { fit: 0.95, price: 1_000_000, budget: 1_000_000, type: 'priv', facts: 6, factsTotal: 6, knowsValue: true, termPen: 0, strat: 'diff', inFocus: true, rep: 0, newMarket: false, bonus: 0 } as WinInput;

describe('sales', () => {
  it('a perfect offer at the budget is likely, not certain, and a lower price helps a little (SG-02)', () => {
    const at = winChance(offer), low = winChance({ ...offer, price: 800_000 }), dump = winChance({ ...offer, price: 400_000 });
    expect(at).toBeGreaterThan(0.65); expect(at).toBeLessThan(0.85);
    expect(low).toBeGreaterThan(at + 0.05);
    expect(dump).toBeLessThan(low);
  });

  it('a segment that does not trust us hardly buys, whatever the offer; nobody calls either (BL-02)', () => {
    const best = { ...offer, price: 800_000, bonus: 0.4 };
    expect(winChance({ ...best, trust: 0 })).toBe(0.25);
    expect(winChance({ ...best, trust: 50 })).toBeGreaterThan(0.9); // near the ceiling, never on it (audit 2026-12-25 SG2-01)
    for (let t = 1; t <= 100; t++) expect(trustCap(t)).toBeGreaterThanOrEqual(trustCap(t - 1));
    const rep = (x: number) => co({ month: 9, rb: { govs: x, corp: x, sme: x, talent: 50, bank: 50 }, rm: [] });
    expect(inboundChance(rep(0), () => false)).toBeLessThan(inboundChance(rep(50), () => false) / 3);
  });

  it('a discount buys at most a 30% deposit from a big client, and can be refused (SG-01)', () => {
    const d = (term: string) => ({ id: 'factory', price: 1_800_000, term, facts: [], ask: 0.1 }) as unknown as Deal;
    expect([tradeTerm(d('0/50/50'), C.factory!), tradeTerm(d('30/40/30'), C.factory!), tradeTerm(d('30/40/30'), C.clinic!)]).toEqual(['30/40/30', null, '50/50']);
    const b = { lv: 'กลาง', adj: 0 } as never, keys = (term: string) => negotiationOptions(co(), d(term), C.factory!, b).map((o) => o[0]);
    expect(keys('0/50/50')).toContain('trade'); expect(keys('30/40/30')).not.toContain('trade');
    const play = (v: string, r: number) => { const x = d('0/50/50'); negotiate(co({ deals: [x] }), x, C.factory!, v, () => r, () => b); return [Math.round(x.price), x.term, x.scopeCut ?? 0]; };
    expect(play('trade', 0)).toEqual([1_710_000, '30/40/30', 0]);
    expect(play('scope', 0)).toEqual([1_620_000, '0/50/50', 0.1]);
    expect(play('trade', 0.99)).toEqual([1_620_000, '0/50/50', 0]);
    expect(play('scope', 0.99)).toEqual([1_620_000, '0/50/50', 0]);
  });

  it('the bid form shows the technical score the committee will use (SG-06)', () => {
    const s = co({ profile: { name: 'T', office: 'wfh', ceo: 'fin', fund: 'save', focus: 'gov' } }), d = { facts: ['req', 'crit'] };
    expect(bidQuality(s, d, undefined, 1)).toBe(govQuality({ qual: 1, facts: 2, govFocus: true, sa: false, pm: false, ux: false, hasReference: false, org: 0 }));
    expect(bidQuality(s, d, undefined, 1)).toBeGreaterThan(bidQuality(s, d, undefined, 0));
  });
});

describe('jobs and prices over the years', () => {
  it('budgets keep growing with wages for ten years instead of jumping 80% and stopping (BL-04)', () => {
    expect(priceIndex(1)).toBe(1);
    expect(priceIndex(121)).toBeCloseTo(Math.pow(1.04, 10), 6);
    expect(budgetGrowth(25)).toBeLessThan(1.5);
    for (let m = 2; m <= 120; m++) expect(budgetGrowth(m)).toBeGreaterThan(budgetGrowth(m - 1));
  });

  it('the basic scope is not half the work for the full price (BL-01)', () => {
    const e = scopeEffort(1_000_000, 1);
    expect(e.basic / e.fit).toBeCloseTo(0.7, 1);
    expect(e.over).toBeGreaterThan(e.fit * 2);
  });

  it('a tender pays for the hidden work as well (SG-03)', () => {
    const r = mulberry32(1);
    for (let k = 0; k < 50; k++) { const t = tenderEffort(3_000_000, 1, r), pt = 3_000_000 / 1.07 / (t.eff + t.hid); expect(pt).toBeGreaterThan(26_000); expect(pt).toBeLessThan(30_000); }
  });

  it('the price per point of a returning client never runs away (SG-05)', () => {
    const r = mulberry32(2);
    for (let k = 0; k < 30; k++) {
      let c: { budget: number; options: { effort: number }[]; rate0?: number } = { budget: 1_800_000, options: [{ effort: 75 }, { effort: 32 }] };
      const first = c.budget / 75;
      for (let n = 0; n < 6; n++) { c = nextPhase(c, r) as never; if (c.budget > 60_000) expect(c.budget / Math.max(...c.options.map((o) => o.effort))).toBeLessThan(first * 1.25); }
    }
  });

  it('a returning client pays the prices of the year, at the rate of its first job (BL-04)', () => {
    const r = mulberry32(3), at = (month: number) => {
      let x = 0; for (let k = 0; k < 200; k++) { const c = nextPhase({ budget: 1_800_000, options: [{ effort: 60 }] }, r, month, 1); x += c.budget / c.options[0]!.effort / 200; } return x;
    };
    expect(at(1) / 30_000).toBeCloseTo(1.02, 1);
    expect(at(97) / at(1)).toBeCloseTo(priceIndex(97), 1);
    // over a chain of phases the rate keeps to 1.2 times the first job's in today's money, with no price rise counted twice
    let c: Parameters<typeof nextPhase>[0] = { budget: 1_800_000, options: [{ effort: 60 }] };
    for (let m = 13; m <= 109; m += 12) { c = nextPhase(c, r, m, 1); if (c.budget > 60_000) expect(c.budget / c.options[0]!.effort).toBeLessThan(30_000 * priceIndex(m) * 1.25); }
    // an old save: the rate of the first job is there, its month is not
    expect(nextPhase({ budget: 600_000, rate0: 30_000, options: [{ effort: 20 }] }, () => 1, 60, 60).budget).toBeLessThanOrEqual(30_000 * 1.2 * 22);
  });
  it('a direct award at the limit buys less work, not cheaper work (BL-04)', () => {
    const c = nextPhase({ type: 'govs', budget: 480_000, options: [{ effort: 16 }] }, () => 1, 97, 1);
    expect(c.budget).toBe(500_000);
    expect(c.budget / c.options[0]!.effort).toBeGreaterThan(30_000 * priceIndex(97) * 0.95);
  });

  it('no next phase from a client whose problem was not solved (BL-01)', () => {
    const d = won('clinic', { doneM: 1, fit: 0.55, proj: { done: 60 } as never }), got: string[] = [];
    const run = (fit: number) => { got.length = 0; d.fit = fit; phase2Offers(co({ deals: [d] }), { rng: () => 0, dirOn: () => false }, (x) => got.push(x.id)); return got.length; };
    expect([run(0.55), run(0.95)]).toEqual([0, 1]);
  });

  it('the startup can close down on any payment terms (SG-04)', () => {
    const d = won('startup', { wonM: 1, term: '50/50' });
    expect(startupBust(co({ deals: [d], recv: [] }), { rng: () => 0, client: (id: string) => C[id] } as never, [])).toBe(true);
  });
});

describe('people', () => {
  it('a Junior who reaches skill 4 is a Senior and costs like one (PH-03)', () => {
    const s = co(), p = person('j', { r: 'Junior Developer', k: 2, s: 30000 }) as never as GameState['team'][number];
    const pay = marketSalary(p);
    expect(growSkill(s, p)).toEqual({ senior: false });
    expect([p.r, p.k]).toEqual(['Junior Developer', 3]);
    const mid = marketSalary(p); expect(mid).toBeGreaterThan(pay);
    expect(growSkill(s, p)).toEqual({ senior: true });
    expect([p.r, p.k]).toEqual(['Senior Developer', 4]);
    expect(marketSalary(p)).toBeGreaterThan(mid);
    expect(flightRisk(s, p)).toBeGreaterThanOrEqual(3); // paid like a beginner
    p.k = 5; expect(growSkill(s, p)).toBeNull();
  });

  it('a skilled Junior gets no beginner bonus on speed (PH-03)', () => {
    const v = (r: string) => projectV(co({ team: [person('a', { r, k: 3, as: 'clinic' })], deals: [won('clinic')] }), won('clinic'));
    expect(v('Junior Developer')).toBeLessThanOrEqual(v('Senior Developer'));
  });

  it('unhappy people resign, happy ones do not (PH-04)', () => {
    const team = [person('ok', { k: 3 }), person('sad', { k: 3, m: 20, s: 65000 }), person('ok2', { k: 3 })].map((p) => ({ ...p, as: 'clinic' }));
    const s = co({ team, deals: [won('clinic')] }), n: Record<string, number> = {}, r = mulberry32(3);
    for (let i = 0; i < 3000; i++) { const p = pickLeaver(s, r); if (p) n[p.id] = (n[p.id] ?? 0) + 1; }
    expect(n.sad! / 3000).toBeGreaterThan(0.05); expect(n.sad! / 3000).toBeLessThan(0.11);
    expect((n.ok ?? 0) + (n.ok2 ?? 0)).toBeLessThan(n.sad! / 2);
    drawEvent(s, { rng: () => 0, client: (id: string) => C[id] } as never, { resign: { c: () => true } } as never);
    expect((s.event as { k: string } | null)?.k).toBe('resign');
    s.month++; s.event = null; drawEvent(s, { rng: () => 0, client: (id: string) => C[id] } as never, { resign: { c: () => true } } as never);
    expect((s.event as { k: string } | null)?.k).not.toBe('resign'); // not two months in a row
  });
});

describe('delivered systems and promised dates', () => {
  it('looking after systems slows every project by the same share, and idle people do it first (PH-07)', () => {
    const run = (ma: number, idle: boolean) => {
      const s = co({ team: [person('a', { as: 'clinic' }), person('b', { as: 'factory' }), ...(idle ? [person('c')] : [])], deals: [won('clinic'), won('factory')], ma: ma ? [{ id: 'x', fee: 0, pts: ma, until: 30, w: true }] : [] });
      runProjects(s, newClose(s), env()); return s.deals.map((d) => (d as unknown as Deal).proj!.done);
    };
    const free = run(0, false), slow = run(3, false);
    expect(slow[0]! / free[0]!).toBeCloseTo(slow[1]! / free[1]!, 6);
    expect(slow[0]).toBeGreaterThan(0); expect(slow[0]).toBeLessThan(free[0]!);
    expect(run(3, true)).toEqual(run(0, true));
  });

  it('care nobody did is not paid (PH-07)', () => {
    const s = co({ team: [], deals: [{ id: 'clinic', stage: 'won', price: 500000 }], recv: [], ma: [{ id: 'clinic', fee: 10000, pts: 1, until: 30 }] }), c = newClose(s);
    runProjects(s, c, env()); billMaintenance(s, c, env());
    expect([(s.ma as Ma[])[0]!.miss, (s.ma as Ma[])[0]!.bad, c.rev, (s.recv as unknown[]).length]).toEqual([1, 1, 0, 0]);
  });

  it('a small warranty takes less time than a big one (PH-07, BL-03)', () => {
    expect([carePoints(8), carePoints(40), carePoints(200)]).toEqual([0.2, 0.6, 1]);
  });

  it('the promised date counts the work already signed and leaves room (BL-03)', () => {
    const plan = (busy: Deal[]) => {
      const d = { id: 'clinic', stage: 'proposed', price: 500000, term: '0/50/50', facts: [], effort: 30 } as unknown as Deal, s = co({ deals: [...busy, d] });
      startContract(s, d, C.clinic as never, () => 0.99, { lib: 1, strategy: 'cost', dcPt: 1, addRecv() {}, learn() {}, repAdj() {}, news() {}, money: String } as never); return d.proj!.planM!;
    };
    expect(PLAN_ROOM).toBeGreaterThan(1.1);
    expect(plan([won('factory')])).toBeGreaterThan(plan([]) * 2);
  });
});
