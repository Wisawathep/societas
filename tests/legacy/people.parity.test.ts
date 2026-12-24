// Market salary, flight risk and performance vs legacy on random staff.
import { describe, expect, it } from 'vitest';
import { legacy } from './oracle';
import { flightRisk, marketSalary, performance } from '../../src/engine/people';
import { fresh } from '../../src/engine/state';
import { mulberry32, pick } from '../../src/engine/rng';

const L = legacy();
// PM and BA earn more now (audit 2026-12-24 PH-24)
const ROLES = ['System Analyst (SA)', 'Junior Developer', 'Senior Developer', 'DevOps Engineer', 'QA Engineer', 'UX/UI Designer', 'Account Manager', 'Old Role'];

describe('people metrics match legacy', () => {
  it('on 2000 random employees', () => {
    const r = mulberry32(7);
    for (let k = 0; k < 2000; k++) {
      const s: any = fresh();
      s.month = 1 + Math.floor(r() * 12); // market pay rises every January since (audit 2026-12-24 PH-16)
      const p: any = { id: 'p', n: 'p', r: pick(r, ROLES), k: 1 + Math.floor(r() * 5), s: 15000 + Math.floor(r() * 120) * 1000, m: Math.floor(r() * 101), tr: pick(r, ['', 'ย้ายงานบ่อย', 'สายเร็ว']), h: Math.floor(r() * s.month), as: pick(r, ['', 'clinic', 'train']) };
      if (r() < 0.7) { p.tm = 1 + Math.floor(r() * 20); p.bm = Math.floor(r() * p.tm); }
      s.team = [p];
      // a Junior at skill 3 earns half-way to a Senior and is one at 4, and pay under 70% of the market counts double (audit 2026-12-24 PH-03, PH-04)
      if (p.r === 'Junior Developer') p.k = Math.min(p.k, 2);
      p.s = Math.max(p.s, Math.ceil(marketSalary(p) * 0.7));
      L.setS(JSON.parse(JSON.stringify(s)));
      const lp = L.getS().team[0];
      expect(marketSalary(p)).toBe(L.mktSal(lp));
      expect(flightRisk(s, p)).toBe(L.flight(lp));
      expect(performance(p)).toBe(L.perf(lp));
    }
  });
});
