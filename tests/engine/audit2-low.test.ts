// Fixes of the second logic audit (2026-12-25), round 5: the small ones.
import { describe, expect, it } from 'vitest';
import {
  CFG, EVENTS, LIB, bidQuality, closeFilings, drawEvent, factorInvoice, forecast, fresh, growSkill, invoiceLeft, maPoints, negotiationOptions, newClose, oneOnOne, parseState, quarterId, runProjects,
  runningMa, salesPower, scoreOutcomes, signMa, splitPace, wants, wipFactor, xevTable, billMaintenance, type Client, type Deal, type EventEnv, type GameState,
} from '../../src/engine';
import { QUIZ, askQuestion } from '../../src/engine/quiz';

const person = (id: string, o: object = {}) => ({ id, n: id, r: 'Senior Developer', s: 90000, k: 4, m: 80, tr: '', h: 0, as: '', ...o });
const co = (o: object = {}): GameState => ({ ...fresh(), month: 7, cash: 2_000_000, profile: { name: 'T', office: 'wfh', ceo: 'fin', fund: 'save' }, team: [person('a')], ma: [], ...o }) as unknown as GameState;
const C: Record<string, Client> = {
  clinic: { type: 'priv', name: 'คลินิก: ระบบ', who: 'คุณเอ', budget: 500000, pay: 1 } as never,
  startup: { type: 'priv', name: 'สตาร์ทอัพ: แอป', who: 'คุณซี', budget: 600000, pay: 1 } as never,
  gov: { type: 'gov', name: 'เทศบาล: ระบบ', who: 'ผอ.', budget: 2000000, pay: 1 } as never,
};
const client = (id: string) => C[id]!;
const won = (id: string, o: Partial<Deal> = {}): Deal => ({ id, stage: 'won', price: 500000, term: '30/40/30', wonM: 6, ko: { acc: 1 }, facts: [], ...o, proj: { done: 0, effort: 60, q: 80, start: 6, planM: 9, rec: 0, ms: [], cost: 0, debt: 0, ...(o.proj ?? {}) } }) as Deal;
const env = (r = 0) => ({ rng: () => r, client, projName: (id: string) => id, money: String, rp() {}, repAdj() {}, repAll: () => 80, xcost() {}, learn() {}, addRecv() {}, log() {}, genClient() {}, dirOn: () => false, portAdd() {}, outc() {} }) as unknown as EventEnv & Parameters<typeof runProjects>[2];
const X = (s: GameState, r = 0) => xevTable(() => s, env(r));

describe('people', () => {
  it('a Junior who becomes a Senior still wants the same career (PH2-09)', () => {
    for (let i = 0; i < 60; i++) {
      const p = person('x', { n: 'คน' + i, r: 'Junior Developer', k: 3 }) as never as GameState['team'][number], w = wants(p);
      growSkill(co(), p); expect([p.r, wants(p)]).toEqual(['Senior Developer', w]);
    }
  });
  it('old saves: a Junior with skill 5 is a Senior (PH2-14)', () => {
    const s = parseState(JSON.stringify(co({ v: 2, team: [person('a', { r: 'Junior Developer', k: 5, odd: 1 }), person('b', { r: 'Junior Developer', k: 3 })] })))!;
    expect(s.team.map((p) => p.r)).toEqual(['Senior Developer', 'Junior Developer']); expect(s.team[0]!.odd).toBe(1);
  });
  it('a small team that worked overtime this month was not "just full" (PH2-10)', () => {
    const ops = (o: Partial<Deal>) => { let x = 0; scoreOutcomes(co({ deals: [won('clinic', o)] }), 100, (k, v) => { if (k === 'ops') x = v; }); return x; };
    expect([ops({}), ops({ otM: 7 }), ops({ otM: 6 })]).toEqual([80, 55, 80]);
  });
  it('who has resigned is not poached, promoted or sent on leave (PH2-11)', () => {
    const s = co({ month: 20, team: [person('a', { k: 5, leaving: 21 }), person('b', { k: 3 })] });
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) { const t = structuredClone(s); drawEvent(t, { rng: () => (i + 0.5) / 40, client }, {}); if (t.poachId) seen.add(String(t.poachId)); }
    expect([...seen].filter((x) => x === 'a')).toEqual([]);
    expect(X(co({ month: 20, team: Array.from({ length: 4 }, (_, i) => person('p' + i, { leaving: 21 })) })).promote!.c()).toBeFalsy();
  });
  it('a raise can fit very well: the pay before it counts (PH2-14)', () => {
    const go = (o: object) => { const s = co({ team: [person('a', o)] }); return oneOnOne(s, s.team[0]!, 'pay', String, () => {}).fit; };
    expect([go({ m: 40, s: 40000 }), go({ m: 80, s: 40000 })]).toEqual([70, 55]);
  });
  it('looking after the code library takes time from selling too (PH2-14)', () => {
    const s = co({ team: [person('a', { r: 'Account Manager', as: 'sales' })] });
    expect(salesPower(s)).toBe(2); s.libOwn = 'a'; expect(salesPower(s)).toBeCloseTo(2 * (1 - LIB.time));
  });
});

describe('projects', () => {
  it('a paused project slows nobody down (PH2-14)', () => {
    const D = [won('clinic'), won('startup'), won('gov')];
    expect(wipFactor(co({ deals: D }))).toBeLessThan(1);
    expect(wipFactor(co({ deals: [D[0], D[1], { ...D[2], paused: 1 }] }))).toBe(1);
  });
  it('a paid contract starts after the free months given away (PH2-14)', () => {
    const d = won('clinic', { freeMa: 3, doneM: 7 }), s = co({ deals: [d], ma: [{ id: 'clinic', fee: 0, pts: 0.9, until: 10, w: true }], team: [] }), m = signMa(s, d, false);
    expect([m.from, m.until, m.pts]).toEqual([11, 22, maPoints(60, false)]);
    expect([7, 10, 11].map((x) => runningMa(s, x).includes(m))).toEqual([false, false, true]);
    const c = newClose(s); billMaintenance(s, c, env() as never); expect(c.rev).toBe(0);
    s.month = 11; billMaintenance(s, c, env() as never); expect(c.rev).toBeCloseTo(m.fee);
    // the forecast agrees: nothing before month 12, when the first bill is paid
    s.month = 9; const F = (x: GameState) => forecast(x, 5).map((r) => r.end), none = F({ ...s, ma: [] } as GameState);
    expect(F(s).map((v, i) => Math.round(v - none[i]!) > 0)).toEqual([false, false, false, true, true]);
    const now = signMa(co({ deals: [d] }), won('clinic'), true); expect([now.from, now.until]).toEqual([undefined, 18]);
  });
  it('idle time given to delivered systems is not free for the quarter split as well (PH2-14)', () => {
    const s = (pts: number) => co({ team: [person('a', { as: 'clinic' }), person('b')], deals: [won('clinic')], ma: pts ? [{ id: 'x', fee: 0, pts, until: 20 }] : [], org: { prio: { q: quarterId(7), i: 30, e: 0 } } });
    const x = { i: 30, e: 0 };
    expect([splitPace(s(0), x), splitPace(s(100), x)]).toEqual([1, 0.7]);
  });
});

describe('sales, government and events', () => {
  it('a bid without extra effort can fail the technical pass mark; with it nothing changed (SG2-06)', () => {
    const s = co({ profile: { name: 'T', focus: 'sme' }, port: [{ ok: true, trust: true, v: 1e6 }] }), d = { facts: ['1', '2', '3', '4', '5', '6'], way: 'self' };
    expect([bidQuality(s, d, undefined, 0) < CFG.TECH_PASS, bidQuality(s, d, undefined, 1)]).toEqual([true, 52 + 12 + 15 + 4]);
  });
  it('no trade for a deposit the offer already has (SG2-07)', () => {
    const b = { rw: 3, others: 0, sc: 1, lv: '', adj: 0 }, ks = (id: string, term: string) => negotiationOptions(co(), { id, term, price: 5e5, ask: 0.1, facts: [] } as unknown as Deal, client(id), b).map((o) => o[0]);
    expect(ks('startup', '50/50')).not.toContain('trade'); expect(ks('startup', '30/40/30')).toContain('trade'); expect(ks('clinic', '50/50')).not.toContain('trade');
  });
  it('subcontracting takes developers, and the reference it promises is there (EV2-03)', () => {
    const s = co({ team: [person('pm', { r: 'Project Manager (PM)' }), person('ux', { r: 'UX/UI Designer' }), person('d1')] });
    expect(X(s).subcon!.c()).toBe(false);
    s.team.push(person('d2', { r: 'Junior Developer' }) as never); expect(X(s).subcon!.c()).toBe(true);
    X(s).subcon!.fx.nego!({ k: 'subcon' });
    expect((s.sub as { ids: string[] }).ids).toEqual(['d1', 'd2']);
    expect(s.port).toMatchObject([{ n: EVENTS.xev.subcon!.w!.ref, ok: true, trust: false }]);
  });
  it('an agency does not recommend us for a fee (EV2-04)', () => {
    const done = { done: 60, q: 90 } as never;
    expect(X(co({ deals: [won('gov', { proj: done })] })).referral!.c()).toBe(false);
    const s = co({ deals: [won('gov', { proj: done }), won('clinic', { proj: done })] }); expect([X(s).referral!.c(), X(s).referral!.t!()]).toEqual([true, 'clinic']);
  });
  it('break-even answers differ by 10% at least (EV2-05)', () => {
    const f5 = QUIZ.find((t) => t.k === 'f5')!, s = co();
    for (let g = 15; g <= 80; g++) {
      const q = askQuestion(s, f5, { costPt: 9000, gm: g, seg: {} }, () => 0.3)!, n = (x: string) => Number(x.replace(/[^0-9]/g, '')), v = q.opts.map((o) => n(o[0])), a = n(q.a);
      expect(a).toBeGreaterThan(90_000);
      expect(v.length, `GM ${g}`).toBe(4); expect(v.filter((x) => x !== a && Math.abs(x / a - 1) < 0.09), `GM ${g}`).toEqual([]);
    }
  });
});

describe('money', () => {
  it('an invoice sold to a factor counts only for what is still to come (FN2-07)', () => {
    const r = { id: 'clinic', l: 'x', a: 485000, v: 35000, m: 9, no: 3 }, s = co({ recv: [r] }), v = { no: 3, net: 485000 };
    expect(invoiceLeft(s, v)).toEqual({ a: 485000, sold: false });
    factorInvoice(s, r); expect(invoiceLeft(s, v)).toEqual({ a: r.a, sold: true }); expect(r.a).toBeLessThan(485000);
  });
  it('late charges on social security are not called non-deductible (TX2-01)', () => {
    const line = (k: string) => {
      const c = { lines: [] as [string, number][], cost: 0, learn: [] };
      closeFilings(co({ taxd: { by: 'office', list: [{ id: 'x', k, m: 3, amt: 5_000, due: 5, late: 1, st: 'todo' }], paid: [] } }), c as never);
      return c.lines.find((x) => x[0].includes('ในนี้เป็นเงินเพิ่ม'))![0].includes('หักเป็นรายจ่ายทางภาษีไม่ได้');
    };
    expect([line('sso'), line('pnd1')]).toEqual([false, true]);
  });
});
