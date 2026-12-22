// Reputation panels (legacy repHTML, sigHTML, bankLine, repEvid -> src/ui/Reputation.tsx and
// src/engine/reputation.ts sigSum, sigLast, refMax, repEvidence) must match the build before the
// port (legacy/index.v10.html) for random reputation states.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildOracle } from './oracle-build';
import { Reputation } from '../../src/ui/Reputation';
import { refMax, repEvidence, sigLast, sigSum, REP_SEG_NAMES, REP_VOICES } from '../../src/engine/reputation';
import type { GameState } from '../../src/engine/state';
import { mulberry32, pick } from '../../src/engine/rng';

describe('reputation panels match the v10 build', async () => {
  const L = await buildOracle('v10');
  const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
    const walk=n=>{for(const c of [...n.childNodes]){if(c.nodeType===3&&!c.textContent.trim()&&(c.previousSibling||c.nextSibling))c.remove();else if(c.nodeType===1)walk(c)}};walk(d);
    for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
    d.normalize();return d.innerHTML.replace(/&nbsp;/g,' ')}`)(h); // the baht sign has a no-break space now (review 2026-12-22 U11)
  const base = L.getS() as Record<string, unknown>;

  it('content is unchanged', () => {
    expect(REP_SEG_NAMES).toEqual(L.ev('RSEG'));
    expect(REP_VOICES).toEqual(L.ev('RVOICE'));
  });

  it('random reputation states', () => {
    const r = mulberry32(23), segs = ['govs', 'corp', 'sme', 'talent', 'bank', 'all'];
    for (let i = 0; i < 80; i++) {
      const month = 1 + Math.floor(r() * 40);
      const ev = () => ({ m: Math.max(1, month - Math.floor(r() * 30)), s: pick(r, segs), x: Math.round((r() - 0.45) * 40), w: 'เหตุ <' + Math.floor(r() * 99) + '>', sev: pick(r, [0, 0, 1, 2]) });
      const s = {
        ...base, month, cash: Math.round((r() - 0.2) * 3e6), od: r() < 0.3 ? { lim: 1 } : null, govRef: r() < 0.3 ? 2e6 : 0, rep: 30 + Math.floor(r() * 50),
        team: Array.from({ length: Math.floor(r() * 6) }, (_, j) => ({ id: 'p' + j, n: 'x', r: 'QA Engineer', k: 3, s: 40000, m: 30 + Math.floor(r() * 60) })),
        profile: { name: 'Co', color: 'red', mode: pick(r, ['guided', 'real', 'blind']) },
        rb: r() < 0.2 ? undefined : { govs: 40, corp: 45, sme: 50, talent: 55, bank: 45 },
        rm: Array.from({ length: Math.floor(r() * 12) }, ev),
        port: Array.from({ length: Math.floor(r() * 5) }, () => ({ n: 'งาน "A"', who: 'คุณ B', seg: pick(r, ['govs', 'corp', 'sme']), v: Math.round(r() * 5e6), m: Math.ceil(r() * month), ok: r() < 0.7, late: r() < 0.3, ab: r() < 0.2, trust: r() < 0.5, sat: pick(r, ['fan', 'ok', 'bad']) })),
        news: r() < 0.3 ? [] : Array.from({ length: Math.floor(r() * 11) }, () => ({ m: Math.ceil(r() * month), k: pick(r, ['rev', 'news']), t: 'ข่าว & รีวิว', st: 1 + Math.floor(r() * 5) })),
        sig: r() < 0.2 ? undefined : Object.fromEntries(['inb', 'ref', 'warn', 'ask', 'apps'].filter(() => r() < 0.7).map((k) => [k, Array.from({ length: 1 + Math.floor(r() * 4) }, () => [Math.ceil(r() * month), k === 'ask' ? pick(r, [0.08, 0.15, 0.2]) : 1 + Math.floor(r() * 3)])])),
        blk: r() < 0.2 ? { until: month + pick(r, [-1, 5]), why: 'ทิ้งงาน', m: 1 } : null,
      };
      L.setS(JSON.parse(JSON.stringify(s)));
      const old = L.ev<() => string>('repHTML')(); // repInit first, as the company page did
      const g = L.getS() as unknown as GameState;
      for (const k of ['inb', 'ref', 'warn', 'ask', 'apps', 'none']) {
        expect(sigSum(g, k, 3)).toBe(L.ev<(k: string, n: number) => number>('sigSum')(k, 3));
        expect(sigLast(g, k)).toEqual(L.ev<(k: string) => unknown>('sigLast')(k));
      }
      expect(refMax(g)).toBe(L.ev<() => number>('refMax')());
      for (const k of segs) expect(repEvidence(g, k)).toEqual(L.ev<(k: string) => unknown>('repEvid')(k));
      const blind = (g.profile as unknown as { mode: string }).mode === "blind";
      expect(norm(renderToStaticMarkup(createElement(Reputation, { s: g, blind }))), `state ${i}`).toBe(norm(old));
    }
  }, 60_000);
});
