// Law and market realism fixed after the whole-game audit of 2026-12-24, round 4. Ids: PH, FN, SG, EV, TX.
import { describe, expect, it } from 'vitest';
import { DIRECT_AWARD_MAX, FACTORING, HR, OD_DEPOSIT, OT_COST, TM_CAP, annualPay, balanceSheet, baseEvent, bonusFade, canFactor, candidate, clientBudget, closeFilings, collectReceivables, deliveryV, drawEvent, factorInvoice, flightRisk, fresh, funds,
  gainExperience, inFocus, lateCharges, marketSalary, mulberry32, newClose, nextPhase, odLimit, openOdDeposit, projectV, qaCapacity, releaseFinished, resetMonth, rollInbound, runProjects, segment, severance, wageIndex, xevTable,
  type Client, type Deal, type EventEnv, type GameState, type Receivable } from '../../src/engine';

const person = (id: string, o: object = {}) => ({ id, n: id, r: 'Senior Developer', s: 60000, k: 4, m: 80, tr: '', h: 0, as: '', ...o });
const co = (o: object = {}): GameState => ({ ...fresh(), month: 6, cash: 2_000_000, profile: { name: 'T', office: 'wfh', ceo: 'fin', fund: 'save' }, team: [person('a')], ma: [], ...o }) as unknown as GameState;
const C: Record<string, Client> = { clinic: { type: 'priv', name: 'คลินิก: ระบบ', who: 'คุณเอ', budget: 500000, pay: 1 } as never, startup: { type: 'priv', name: 'x', who: 'x', budget: 1, pay: 1 } as never };
const won = (o: object = {}, p: object = {}): Deal => ({ id: 'clinic', stage: 'won', price: 500000, term: '50/50', wonM: 5, ko: { acc: 1 }, facts: [], ...o, proj: { done: 0, effort: 40, q: 100, start: 5, planM: 9, rec: 0, ms: [], cost: 0, ...p } }) as unknown as Deal;
const penv = (r = 0) => ({ rng: () => r, client: (id: string) => C[id], projName: (id: string) => id, dirOn: () => false, repAdj() {}, portAdd() {}, outc() {}, learn() {}, log() {} }) as never;
const env = (r: number, rp: number[] = []): EventEnv => ({ rng: () => r, client: (id: string) => C[id], projName: (id: string) => id, money: (n: number) => String(Math.round(n)), rp: (x: number) => { rp.push(x); }, repAdj() {}, xcost() {}, learn() {}, addRecv() {}, genClient() {}, addLead() {}, blkSet() {}, invPaid() {}, abandon() {}, repAll: () => 60 }) as never;

describe('labour law and pay', () => {
  it('dismissal pays this month, one more pay period and the severance (PH-09, LPA s.17, s.118)', () => {
    expect(severance(co({ month: 8 }), person('a', { h: 1, s: 100_000 }) as never)).toMatchObject({ ten: 7, sev: 1, tot: 300_000 });
  });

  it('overtime costs 1.5 times the hourly wage (FN-14, LPA s.61)', () => {
    expect(OT_COST).toBe(0.375);
    const run = (ot: boolean) => { const s = co({ team: [person('a', { as: 'clinic' }), person('b', { as: 'clinic' })], deals: [won({}, { ot })] }); return runProjects(s, newClose(s), penv()).otCost; };
    expect([run(false), run(true)]).toEqual([0, 45_000]);
  });

  it('market pay rises 4% every January, so no raise means falling behind (PH-16)', () => {
    expect([wageIndex(1), wageIndex(12)]).toEqual([1, 1]);
    expect(wageIndex(13)).toBeCloseTo(1.04, 6);
    const p = person('a') as never as GameState['team'][number]; p.s = marketSalary(p, 1);
    expect(marketSalary(p, 49)).toBeGreaterThan(p.s * 1.14);
    expect(flightRisk(co({ month: 49, team: [{ ...p, as: 'x' }] }), { ...p, as: 'x' })).toBeGreaterThan(flightRisk(co({ month: 1, team: [{ ...p, as: 'x' }] }), { ...p, as: 'x' }));
    const ask = (m: number) => candidate(mulberry32(4), [], String, m).s;
    expect(ask(61)).toBeGreaterThan(ask(1) * 1.15);
  });

  it('a bonus never leaves morale lower than no bonus (PH-10)', () => {
    const play = (b: number) => {
      const s = co({ team: [person('a', { m: 97 }), person('b', { m: 50 })] });
      annualPay(s, 5, b, () => {}, () => {}); s.team.push(person('new', { m: 60 }) as never);
      for (let i = 0; i < 5; i++) { s.month++; bonusFade(s); }
      return s.team.map((p) => Math.round(p.m));
    };
    expect(play(2)).toEqual(play(0));
    const old = co({ bonusFade: { m: 5, a: 12 } }); bonusFade(old); // a save from before
    expect(old.team[0]!.m).toBe(76);
  });

  it('the month of delivery counts as experience (PH-13)', () => {
    const d = won({}, { done: 40 }), s = co({ team: [person('a', { as: 'clinic' }), person('b')], deals: [d] });
    releaseFinished(s, [d]); gainExperience(s, { log() {} });
    expect(s.team.map((p) => [p.as, p.xp ?? 0])).toEqual([['', 1], ['', 0]]);
  });

  it('candidates keep different names for years (PH-14)', () => {
    expect(new Set(HR.names).size).toBe(HR.names.length);
    const s = co({ used: [] }), r = mulberry32(5); let same = 0;
    for (let m = 0; m < 60; m++) {
      s.market = Array.from({ length: 5 }, () => candidate(r, s.used as string[], String)); resetMonth(s);
      if ((s.market as { n: string }[]).some((c) => c.n === HR.fallbackName)) same++;
    }
    expect(same).toBe(0);
  });
});

describe('banks and invoices', () => {
  it('a fixed deposit opens a line of its own size; older lines keep theirs (FN-15)', () => {
    const s = co({ cash: 400_000 });
    expect(openOdDeposit(s)).toBe(true);
    expect([odLimit(s), funds(s), s.bonds]).toEqual([OD_DEPOSIT, 400_000, OD_DEPOSIT]);
    expect(odLimit(co({ od: true, odCollat: 250_000 }))).toBe(500_000);
  });

  it('a factor pays 80% now, less a fee that grows with the wait, and the rest when the client pays (EV-21, FN-16)', () => {
    const inv = (m: number): Receivable => ({ id: 'clinic', l: 'งวด', a: 100_000, v: 7_000, wht: 3_000, m });
    const fee = (m: number) => { const s = co(); return factorInvoice(s, inv(m)).fee; };
    expect(fee(9)).toBeGreaterThan(fee(7));
    const r = inv(8), s = co({ cash: 0, recv: [r] }), x = factorInvoice(s, r);
    expect(s.cash).toBe(100_000 * FACTORING.advance - x.fee);
    expect(canFactor(r)).toBe(false);
    s.month = 8; collectReceivables(s, newClose(s));
    expect(s.cash).toBe(107_000 - x.fee);
    expect([s.vatDue, s.whtCredit]).toEqual([7_000, 3_000]);
  });

  it('T&M bills the work added after signing, up to its cap; a fixed price does not (SG-11, PH-17)', () => {
    const run = (type: string, effort: number) => { const d = won({ type }, { done: effort - 0.1, effort, e0: 40, ms: [0, 1] }), s = co({ team: [person('a', { as: 'clinic' })], deals: [d], recv: [] }), c = newClose(s); runProjects(s, c, penv()); return Math.round(Number(d.crV) || 0); };
    expect([run('fixed', 44), run('tm', 40), run('tm', 44), run('tm', 60)]).toEqual([0, 0, 50_000, 500_000 * TM_CAP]);
  });
});

describe('government and market', () => {
  it('a direct award never passes 500,000 THB (SG-08)', () => {
    const r = mulberry32(6);
    for (let i = 0; i < 300; i++) {
      expect(clientBudget([200_000, 500_000], 'govs', 1 + (i % 100), 1.25, r)).toBeLessThanOrEqual(DIRECT_AWARD_MAX);
      expect(nextPhase({ type: 'govs', budget: 480_000, options: [{ effort: 16 }] }, r).budget).toBeLessThanOrEqual(DIRECT_AWARD_MAX);
    }
    expect(clientBudget([900_000, 2_800_000], 'corp', 60, 1.25, () => 1)).toBeGreaterThan(2_800_000);
  });

  it('a small business stays one when budgets grow, and a startup focus counts small businesses (EV-15, SG-13)', () => {
    const sme = { type: 'priv', budget: 1_200_000, seg: 'sme' } as never as Client;
    expect([segment(sme), segment({ ...sme, seg: undefined })]).toEqual(['sme', 'corp']);
    expect([inFocus('st', sme), inFocus('st', { ...sme, seg: 'corp' }), inFocus('priv', sme), inFocus('gov', { ...sme, type: 'govs' })]).toEqual([true, false, true, true]);
  });

  it('marketing in a month with no room for a lead works in the next (EV-14)', () => {
    const s = co({ month: 2 }), on = { rng: () => 1, dirOn: (k: string) => k === 'mkt' }, off = { rng: () => 1, dirOn: () => false };
    rollInbound(s, on); expect(s.mktDue).toBe(1);
    s.month = 3; rollInbound(s, off); expect(s.mktDue).toBeUndefined();
  });

  it('a late return hurts the team and agencies, and PND.50 is fined twice 2,000 (TX-03)', () => {
    expect(lateCharges({ k: 'pnd50', amt: 0, late: 1 }).fine).toBe(4_000);
    const s = co({ taxd: { by: 'self', list: [{ id: 'x', k: 'pnd1', m: 3, amt: 5_000, due: 5, late: 1, st: 'todo' }], paid: [] } });
    closeFilings(s, { lines: [], cost: 0, learn: [] });
    expect(s.team[0]!.m).toBe(75);
  });
});

describe('events and forecasts', () => {
  it('a client can turn a change request down, and does past 30% of the contract (EV-07)', () => {
    const run = (r: number, crV = 0) => { const d = won({ crV }), s = co({ deals: [d], recv: [] }); baseEvent(s, 'cr', 'crq', env(r)); return [d.proj!.effort, (s.recv as unknown[]).length]; };
    expect([run(0.9), run(0.1), run(0.9, 160_000)]).toEqual([[46, 1], [40, 0], [40, 0]]);
    const s = co({ deals: [won()], evSeen: { cr: 5 } });
    drawEvent(s, { rng: () => 0.3, client: (id: string) => C[id] } as never, {});
    expect((s.event as { k: string } | null)?.k).not.toBe('cr');
  });

  it('extra money is not free any more: a pilot takes time, asking to be paid for the code annoys (EV-07)', () => {
    const d = won({}, { done: 10 }), s = co({ deals: [d], recv: [] }), rp: number[] = [];
    xevTable(() => s, env(0)).pocask!.fx.paid!({ k: 'pocask' }); expect(d.proj!.done).toBe(8);
    xevTable(() => s, env(0.99, rp)).ipask!.fx.sell!({ k: 'ipask', t: 'clinic' }); expect(rp).toEqual([-2]);
  });

  it('a company with cash is worth at least its equity (EV-09)', () => {
    const s = co({ month: 24, cash: 12_000_000 }); xevTable(() => s, env(0)).acquire!.b({ k: 'acquire', t: 'x' });
    expect(s.acqPre).toBe(balanceSheet(s, (id) => C[id]).eq);
  });

  it('the investor looks at the results every half year (FN-17)', () => {
    const at = (month: number) => { const s = co({ month, equity: 0.2, team: [] }); drawEvent(s, { rng: () => 0.99, client: () => undefined } as never, {}); return (s.event as { k: string } | null)?.k === 'investor'; };
    expect([5, 6, 7, 12, 18, 24, 25].map(at)).toEqual([false, false, true, true, true, true, false]); // not in month 6 and 7 both (audit 2026-12-25 FN2-01)
  });

  it('the finish date knows that QA has to test the work (PH-08)', () => {
    const team = [person('a', { as: 'clinic', k: 5 }), person('b', { as: 'clinic', k: 5 }), person('q', { r: 'QA Engineer', k: 1, as: 'clinic' })], d = won(), s = co({ team, deals: [d] });
    expect(projectV(s, d)).toBeGreaterThan(qaCapacity(s, d));
    expect(deliveryV(s, d, C.clinic!)).toBe(qaCapacity(s, d));
  });
});
