// MEDDPICC rules (legacy medd -> ENGINE.meddpicc) and the requirement card on the sales screen
// (legacy reqHTML + meddHTML -> src/ui/Sales.tsx Requirement) must match the build before the
// port (legacy/index.v10.html).
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildOracle } from './oracle-build';
import { meddpicc } from '../../src/engine/sales';
import { Requirement } from '../../src/ui/Sales';
import { mulberry32 } from '../../src/engine/rng';

describe('requirement analysis matches the v10 build', async () => {
  const L = await buildOracle('v10');
  const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
    const walk=n=>{for(const c of [...n.childNodes]){if(c.nodeType===3&&!c.textContent.trim()&&(c.previousSibling||c.nextSibling)&&[c.previousSibling,c.nextSibling].some(x=>x&&x.nodeType===1&&x.tagName==='DIV'))c.remove();else if(c.nodeType===1)walk(c)}};walk(d);
    for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
    d.normalize();return d.innerHTML}`)(h);
  const CLIENTS = L.ev<Record<string, any>>('CLIENTS'); // eslint-disable-line @typescript-eslint/no-explicit-any
  const ids = Object.keys(CLIENTS).filter((id) => CLIENTS[id].facts);
  const base = L.getS() as Record<string, unknown>;

  it('MEDDPICC checklist and the requirement card for random discovery states', () => {
    const r = mulberry32(11);
    let n = 0;
    for (let i = 0; i < 160; i++) {
      const id = ids[i % ids.length]!, c = CLIENTS[id], keys = Object.keys(c.facts);
      const d = { id, stage: 'met', facts: keys.filter(() => r() < [0, 0.3, 0.7, 1][i % 4]!), meet: Math.floor(r() * 4) };
      const five = r() < 0.4 ? { govs: 1, corp: 1, sme: 1 } : r() < 0.5 ? { sme: 1 } : undefined;
      const mode = ['guided', 'real', 'blind'][i % 3];
      L.setS({ ...base, five, profile: { name: 'Co', color: 'red', mode } } as never);
      const old = L.ev<(d: object) => [string, string, string, boolean][]>('medd')(d).map((x) => !!x[3]);
      expect(meddpicc(d, c, five || {}), `${id} ${i}`).toEqual(old);
      expect(L.ev<(d: object) => number>('meddN')(d)).toBe(old.filter(Boolean).length);
      const html = renderToStaticMarkup(createElement(Requirement, { d, c, five: five || {}, guided: mode === 'guided' }));
      expect(norm(html), `${id} ${i}`).toBe(norm(L.ev<(d: object) => string>('reqHTML')(d)));
      n += old.filter(Boolean).length;
    }
    expect(n).toBeGreaterThan(300);
  }, 60_000);
});
