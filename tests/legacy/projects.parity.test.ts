// Velocity helpers vs the legacy build on random teams and project portfolios.
// The full project month step is covered by the active bot games in e2e/parity.spec.ts.
import { describe, expect, it } from 'vitest';
import { legacy } from './oracle';
import { activeDeals, avgMorale, costPerPoint, newcomer, projectV, qaCapacity, teamV, wipFactor } from '../../src/engine/projects';
import { fresh } from '../../src/engine/state';
import { portfolioCount } from '../../src/engine/reputation';
import { mulberry32, pick } from '../../src/engine/rng';

const L = legacy();
const ROLES = ['Project Manager (PM)', 'Business Analyst (BA)', 'System Analyst (SA)', 'Junior Developer', 'Senior Developer', 'DevOps Engineer', 'QA Engineer', 'UX/UI Designer', 'Account Manager'];
const TR = ['', 'สายเร็ว', 'ละเอียด', 'สอนเก่ง'];

describe('project velocity matches legacy', () => {
  it('on 300 random companies', () => {
    const r = mulberry32(11);
    for (let k = 0; k < 300; k++) {
      const s: any = fresh();
      s.month = 1 + Math.floor(r() * 30);
      s.profile = { name: 'X', ceo: pick(r, ['dev', 'sales', 'fin']), office: 'cowork' };
      const ids = ['clinic', 'gov', 'factory', 'startup', 'district'].slice(0, 1 + Math.floor(r() * 5));
      s.deals = ids.map((id) => ({ id, stage: r() < 0.85 ? 'won' : 'proposed', price: 500000, proj: { done: Math.floor(r() * 40), effort: 40, q: 70, ot: r() < 0.2 } }));
      s.team = Array.from({ length: 1 + Math.floor(r() * 9) }, (_, i) => ({ id: 'p' + i, n: 'p' + i, r: pick(r, ROLES), k: 1 + Math.floor(r() * 5), s: 40000, m: Math.floor(r() * 100), tr: pick(r, TR), h: r() < 0.2 ? s.month : 0, as: pick(r, [...ids, '', 'train', 'sales']) }));
      for (const p of s.team) if (p.r === 'Junior Developer') p.k = Math.min(p.k, 2); // a skilled Junior gets no beginner's bonus on top (audit 2026-12-24 PH-03)
      s.asSnap = Object.fromEntries(s.team.map((p: any) => [p.id, r() < 0.3 ? pick(r, ids) : p.as]));
      s.managed = r() < 0.3 ? [ids[0]] : [];
      s.rest = r() < 0.2; s.freeTo = r() < 0.3 ? ids[0] : null; s.free = s.freeTo ? 6 : 0;
      L.setS(JSON.parse(JSON.stringify(s)));
      expect(teamV(s)).toBe(L.teamV());
      expect(wipFactor(s)).toBe(L.wipF());
      expect(avgMorale(s)).toBe(L.avgM());
      expect(costPerPoint(s)).toBe(L.costPt());
      s.port = Array.from({ length: Math.floor(r() * 5) }, () => ({ ok: r() < 0.6 })); L.getS().port = JSON.parse(JSON.stringify(s.port));
      expect(portfolioCount(s)).toBe(L.portN());
      expect(activeDeals(s).map((d) => d.id)).toEqual(L.actDeals().map((d: any) => d.id));
      const LS = L.getS();
      for (const [i, d] of s.deals.entries()) {
        if (!d.proj) continue;
        expect(qaCapacity(s, d)).toBe(L.qaCap(LS.deals[i]) * (d.proj.ot ? 1.25 : 1)); // testers do overtime too (audit 2026-12-25 PH2-08)
        for (const [j, p] of s.team.entries()) expect(newcomer(s, p, d)).toBe(L.nc(LS.team[j], LS.deals[i]));
        if (d.stage === 'won' && d.proj.done < d.proj.effort) expect(projectV(s, d)).toBe(L.projV(LS.deals[i]));
      }
    }
  });
});
