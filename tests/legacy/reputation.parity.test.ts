// Reputation memory: random events over 6 years, checked month by month against legacy.
import { describe, expect, it } from 'vitest';
import { legacy } from './oracle';
import { remember, repOverall, repSegment, SEGMENTS, type Segment } from '../../src/engine/reputation';
import { fresh } from '../../src/engine/state';
import { mulberry32, pick } from '../../src/engine/rng';

const L = legacy();
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

describe('reputation matches legacy', () => {
  for (const seed of [1, 2, 3, 4]) {
    it(`random event history ${seed}`, () => {
      const r = mulberry32(seed);
      const s: any = fresh();
      s.profile = { name: 'R', ceo: 'dev', office: 'cowork' };
      s.rep = 30 + Math.floor(r() * 40);
      s.cash = 500000 + r() * 3e6;
      s.team = Array.from({ length: 4 }, (_, i) => ({ id: 'p' + i, n: 'p', r: 'Junior Developer', k: 3, s: 40000, m: 40 + Math.floor(r() * 50) }));
      L.setS(clone(s));
      for (let m = 1; m <= 72; m++) {
        s.month = m; L.getS().month = m;
        if (m === 30 && seed % 2) { s.blk = { until: 54, why: 'x', m: 30 }; L.getS().blk = clone(s.blk); }
        for (let k = 0; k < 1 + Math.floor(r() * 3); k++) {
          const x = Math.round((r() - 0.55) * 24), seg = pick(r, [...SEGMENTS, 'all'] as const) as Segment | 'all', sev = r() < 0.1 ? 2 : undefined;
          remember(s, x, seg, 'เหตุ ' + m, sev);
          L.repAdj(x, seg, 'เหตุ ' + m, sev);
        }
        for (const g of SEGMENTS) expect(repSegment(s, g), `month ${m} ${g}`).toBe(L.repSeg(g));
        expect(repOverall(s)).toBe(L.repAll());
        expect(s.rm.length).toBe(L.getS().rm.length);
      }
    });
  }
});
