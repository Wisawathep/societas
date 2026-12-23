import { describe, expect, it } from 'vitest';
import { addReceivable, netPrice, runProjects, vatIncluded, type Deal, type ProjectEnv } from '../../src/engine/projects';
import { newClose } from '../../src/engine/finance';
import { fresh } from '../../src/engine/state';

describe('project billing', () => {
  it('government prices include VAT; private prices do not (logic.md H1)', () => {
    expect(vatIncluded({ type: 'gov' })).toBe(true);
    expect(vatIncluded({ type: 'govs' })).toBe(true);
    expect(netPrice(2_140_000, { type: 'gov' })).toBeCloseTo(2_000_000, 6);
    expect(netPrice(2_140_000, { type: 'sme' })).toBe(2_140_000);
    const s = fresh();
    s.month = 30; // after e-WHT years, normal WHT
    const d = { id: 'gov', stage: 'won', price: 2_140_000 } as Deal;
    addReceivable(s, d, { type: 'gov', who: 'หน่วยงาน' } as never, 0.3, 'งวดที่ 1', 31);
    const r = (s.recv as { a: number; v: number; wht: number }[])[0]!;
    // the agency pays 30% of the VAT-inclusive price: 600,000 + 42,000 VAT, less 1% WHT on 600,000
    expect(r.v).toBeCloseTo(42000, 6);
    expect(r.a + r.wht).toBeCloseTo(600000, 6);
    expect(r.a + r.v).toBeCloseTo(2_140_000 * 0.3 - r.wht, 6);
  });
});

describe('a scope that misses the real pain (review 2026-12-22 LG-03)', () => {
  const play = (fit: number | undefined, roll: number) => {
    const s = fresh();
    s.month = 3;
    s.team = [{ id: 'a', n: 'A', r: 'Senior Developer', k: 5, s: 60000, m: 80, as: 'clinic', tm: 9 }] as never;
    const d = { id: 'clinic', stage: 'won', price: 500000, wonM: 1, term: '30/40/30', ko: {}, facts: [], ...(fit === undefined ? {} : { fit }), proj: { done: 39.9, effort: 40, q: 90, start: 1, ms: [0], rec: 0 } } as unknown as Deal;
    s.deals = [d] as never;
    let draws = 0;
    const rep: number[] = [];
    const e = { rng: () => (draws++, roll), client: () => ({ name: 'คลินิก', who: 'หมอ', type: 'sme', budget: 500000, facts: {} }), projName: () => 'คลินิก', dirOn: () => false, repAdj: (x: number) => rep.push(x), portAdd() {}, outc() {} } as unknown as ProjectEnv;
    const month = () => { runProjects(s, newClose(s), e); s.month++; };
    month();
    return { d, p: d.proj!, rep, month, draws: () => draws };
  };
  it('may be sent back once at UAT for unpaid rework, then leaves the client unhappy', () => {
    const x = play(0.5, 0.1);
    expect(x.p.effort).toBe(56);
    expect(x.d.doneM).toBeUndefined();
    expect(x.d.price).toBe(500000);
    for (let i = 0; i < 12 && !x.d.doneM; i++) x.month();
    expect(x.d.doneM).toBeGreaterThan(3);
    expect(x.p.effort).toBe(56); // only once
    expect(x.p.q).toBeLessThanOrEqual(60);
    expect(x.rep).toContain(-4);
  });
  it('changes nothing for a scope that fits, and for deals signed before the rule', () => {
    for (const fit of [0.95, undefined]) {
      const x = play(fit, 0.1);
      expect(x.d.doneM).toBe(3);
      expect(x.p.q).toBeGreaterThan(70);
      expect(x.rep).toContain(6);
      expect(x.draws()).toBe(3); // no extra random draw: only the milestone: acceptance and late payment
    }
  });
});
