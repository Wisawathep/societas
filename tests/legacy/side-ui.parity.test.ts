// Side Story screens are React (src/ui/side/SideStory.tsx SideBody). Random playthroughs of
// every chapter run through the build before the port (legacy/index.v10.html: ssStart, ssProbe,
// ssPick, ssNext, ssRender); after each step the React screen for the same state must match the
// legacy markup (options sorted by their index, as the build now shuffles them, finding S1, and without the "unlocked by what you found" badge, finding H2): home, every role page, brief, scenes, results, chapter end, card overlay.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { oneWord } from './oracle';
import { buildOracle } from './oracle-build';
import { SideBody, type SideSnap } from '../../src/ui/side/SideStory';
import { mulberry32 } from '../../src/engine/rng';

describe('Side Story screens match the v10 build', async () => {
  const L = await buildOracle('v10');
  const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
    d.querySelectorAll('#ssToast,.sndw').forEach(e=>e.remove());
    d.querySelectorAll('.ssnew').forEach(b=>b.remove());
    d.querySelectorAll('.ssopts').forEach(b=>b.append(...[...b.children].sort((x,y)=>x.dataset.n-y.dataset.n)));
    const walk=n=>{for(const c of [...n.childNodes]){if(c.nodeType===3&&!c.textContent.trim()&&(c.previousSibling||c.nextSibling))c.remove();else if(c.nodeType===1)walk(c)}};walk(d);
    for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
    d.normalize();return d.innerHTML}`)(h);
  const snap = () => L.ev<() => SideSnap>('()=>JSON.parse(JSON.stringify({SS,view:SSV,ov:SSOV,ch:SSCH,roles:SSR,order:SSORDER,sims:typeof SIMS==="undefined"?{}:SIMS}))')();
  const check = (what: string) => {
    L.ev('ssRender()');
    const old = L.ev<string>('document.getElementById("v-side").innerHTML');
    expect(oneWord(norm(renderToStaticMarkup(createElement(SideBody, { S: snap() })))), what).toBe(norm(old));
  };
  L.ev('SSON=true;SSRDY=true;SS={v:1,best:{},cards:[],cur:null,runs:0};SSV={v:"home",r:null};SSOV=null');

  it('home, role pages, random playthroughs of every chapter, card overlay', () => {
    const r = mulberry32(5);
    check('home');
    const order = L.ev<string[]>('SSORDER'), chapters = L.ev<Record<string, { role: string; probes: { id: string }[] }>>('SSCH');
    for (const role of order) { L.ev<(r: string) => void>('(r)=>{SSV={v:"role",r}}')(role); check('role ' + role); }
    let steps = 0;
    for (const id of Object.keys(chapters)) for (let k = 0; k < 2; k++) {
      L.ev<(id: string) => void>('ssStart')(id); check(id + ' brief');
      L.ev('SS.cur.ph="scene"');
      for (let guard = 0; guard < 40 && L.ev<string>('SSV.v') === 'play'; guard++) {
        const ph = L.ev<string>('SS.cur.ph');
        if (ph === 'res') { if (r() < 0.2) { L.ev('SSOV=SS.cur.last.k||null'); check(id + ' card'); L.ev('SSOV=null'); } L.ev('ssNext()'); }
        else if (r() < 0.35) {
          const left = chapters[id]!.probes.map((p) => p.id).filter((p) => !L.ev<string[]>('SS.cur.f').includes(p));
          if (left.length) L.ev<(p: string) => void>('ssProbe')(left[Math.floor(r() * left.length)]!); else L.ev('ssPick(0)');
        } else {
          const n = L.ev<number>('ssOpts(SSCH[SS.cur.ch].sc[SS.cur.i],SS.cur).length');
          L.ev<(n: number) => void>('ssPick')(Math.floor(r() * n));
        }
        check(`${id} step ${guard}`); steps++;
      }
      expect(L.ev<string>('SSV.v')).toBe('end');
      check(id + ' end');
      L.ev<(r: string) => void>('(r)=>{SSV={v:"role",r}}')(chapters[id]!.role); check('role after ' + id);
    }
    L.ev('SSV={v:"home",r:null}'); check('home after all');
    expect(steps).toBeGreaterThan(100);
  }, 120_000);
});
