// Cut-ins moved from legacy 26-screens.js to src/ui/CutIn.tsx. The state diff (legacy watchCut)
// and the band markup (legacy nextCut) must match the build before the port (legacy/index.v10.html).
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildOracle } from './oracle-build';
import { cutDiff, CutBand, type Cut, type CutSnap } from '../../src/ui/CutIn';
import { mulberry32, pick } from '../../src/engine/rng';

describe('cut-ins match the v10 build', async () => {
  const L = await buildOracle('v10');
  const CLIENTS = L.ev<Record<string, { type?: string }>>('CLIENTS');
  const projName = L.ev<(id: string) => string>('projName');
  const type = (id: string) => (CLIENTS[id] || {}).type;
  const base = L.getS() as Record<string, unknown>;

  it('which cut-ins a state change queues (legacy watchCut)', () => {
    const r = mulberry32(7), ids = Object.keys(CLIENTS);
    let n = 0;
    for (let game = 0; game < 40; game++) {
      L.ev('CT=1;CQ.length=0;LSTG=null'); // CT set: queue without showing
      let snap: CutSnap | null = null, pid = 0;
      const s = JSON.parse(JSON.stringify(base));
      s.profile = r() < 0.1 ? null : { name: 'Co', color: 'red' };
      s.month = 1; s.cash = 100000; s.over = false;
      s.deals = ids.filter(() => r() < 0.7).map((id) => ({ id, stage: 'lead' }));
      s.team = [{ id: 'p' + pid++, n: 'คนแรก' }];
      for (let step = 0; step < 12; step++) {
        if (step) {
          s.month += r() < 0.7 ? 1 : 0;
          for (const d of s.deals) {
            if (r() < 0.3) d.stage = pick(r, ['lead', 'qual', 'won', 'lost']);
            if (r() < 0.15) d.doneM = r() < 0.8 ? s.month : '';
            if (r() < 0.1) d.nogo = r() < 0.5 ? 1 : 0;
          }
          if (r() < 0.25) s.deals.push({ id: pick(r, ids), stage: pick(r, ['lead', 'won']) });
          if (r() < 0.3) s.team.push(...Array.from({ length: 1 + Math.floor(r() * 2) }, () => ({ id: r() < 0.5 ? 'p' + pid++ : pid++, n: 'คน' + pid })));
          if (r() < 0.2 && s.team.length) s.team.splice(Math.floor(r() * s.team.length), 1);
          if (r() < 0.15) { s.over = !s.over; s.cash = r() < 0.6 ? -5000 : 5000; }
        }
        L.setS(JSON.parse(JSON.stringify(s)));
        L.ev<() => void>('watchCut')();
        const old = L.ev<Cut[]>('CQ.splice(0)');
        const neu = cutDiff(snap, s, type, projName);
        snap = neu.snap;
        expect(neu.cuts.slice(0, 3), `game ${game} step ${step}`).toEqual(old);
        n += old.length;
      }
    }
    expect(n).toBeGreaterThan(50);
    L.ev('CT=null;LSTG=null');
  });

  it('the band for every kind (legacy nextCut)', () => {
    const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
      for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
      return d.innerHTML}`)(h);
    const COLORS = L.ev<Record<string, string>>('COLORS');
    for (const color of [undefined, ...Object.keys(COLORS)]) for (const k of ['win', 'gov', 'lose', 'deliver', 'hire', 'broke', 'x']) for (const sub of ['โครงการ <A>', '']) {
      L.setS({ ...base, profile: { name: 'Co', color } } as never);
      L.ev('clearTimeout(CT);CT=null;CQ.length=0');
      L.ev<(...a: string[]) => void>('cutin')(k, 'หัวข้อ "' + k + '"', sub);
      const old = L.ev<string>('document.getElementById("cutin").innerHTML');
      L.ev('clearTimeout(CT);CT=null;CQ.length=0');
      const tie = (color && COLORS[color]) || 'var(--hot)';
      expect(norm(renderToStaticMarkup(createElement(CutBand, { k, t: 'หัวข้อ "' + k + '"', s: sub, tie }))), `${color} ${k}`).toBe(norm(old));
    }
  });
});
