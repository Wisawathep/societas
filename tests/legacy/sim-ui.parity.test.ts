// Side Story project-sim screens are React (src/ui/side/Sim.tsx). Random BA projects run through
// the build before the port (legacy/index.v10.html: simStart, simAct, simItem, simAns,
// simEndWeek, ssRender with simView / simBrief / simEnd); after each move every tab of the React
// screen for the same state must match the legacy markup, and so must the brief and the debrief.
import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { oneWord } from './oracle';
import { buildOracle } from './oracle-build';
import { SideBody, type SideSnap } from '../../src/ui/side/SideStory';
import { content } from '../../src/content/side';
import { mulberry32 } from '../../src/engine/rng';

describe('project-sim screens match the v10 build', async () => {
  const L = await buildOracle('v10');
  const { SIMS } = content();
  L.ev('scrollTo=()=>{};ssSave=()=>{}');
  // the PDPA fact was corrected after v10 (review finding S15): give the old build today's text
  L.ev<(t: string) => void>("(t)=>{SIMS.ba_p1.needs.find(n=>n.id==='n9').f=t}")((SIMS.ba_p1 as unknown as { needs: { id: string; f: string }[] }).needs.find((n) => n.id === 'n9')!.f);
  const norm = (h: string) => L.ev<(h: string) => string>(`(h)=>{const d=document.createElement('div');d.innerHTML=h;
    d.querySelectorAll('#ssToast,.sndw').forEach(e=>e.remove());
    const walk=n=>{for(const c of [...n.childNodes]){if(c.nodeType===3&&!c.textContent.trim()&&(c.previousSibling||c.nextSibling))c.remove();else if(c.nodeType===1)walk(c)}};walk(d);
    for(const e of d.querySelectorAll('*')){const at=[...e.attributes].map(a=>[a.name,a.value]).sort();for(const [n] of at)e.removeAttribute(n);for(const [n,v] of at)e.setAttribute(n,v)}
    d.normalize();return d.innerHTML}`)(h);
  const snap = (): SideSnap => ({
    ...L.ev<() => SideSnap>('()=>JSON.parse(JSON.stringify({SS,view:SSV,ov:SSOV,ch:SSCH,roles:SSR,order:SSORDER,sim:{S:SIM,tab:SIMT,res:SIMR,acts:SACT}}))')(),
    sims: SIMS as unknown as SideSnap['sims'],
  });
  const check = (what: string) => {
    L.ev('ssRender()');
    const old = L.ev<string>('document.getElementById("v-side").innerHTML');
    // audit 2026-12-25 SS2-06, SS2-07: the last week's report and the ending without LINE reminders are new
    // audit 2026-12-24 SS-10: two score lines now say how they are counted
    const now = oneWord(norm(renderToStaticMarkup(createElement(SideBody, { S: snap() }))))
      .replace(/<section class="pan"><h2><span class="ptitle">รายงานสัปดาห์ที่ \d+<\/span><\/h2>.*?<\/section>/, '').replace(SIMS.ba_p1!.tx.endCore!.t, SIMS.ba_p1!.tx.end[2]!)
      .replace('ค้นพบภายในสัปดาห์ 3 ได้เต็ม สัปดาห์ 4-5 ได้ครึ่ง และใช้หลายเทคนิค', 'ค้นพบก่อนสัปดาห์ 6 และใช้หลายเทคนิค').replace('และทุกคนยังไว้ใจคุณตอนจบ', 'ไม่มีใครต่อต้าน');
    expect(now, what).toBe(norm(old));
  };

  it('brief, every tab after random moves, debrief', () => {
    const r = mulberry32(3);
    L.ev('SSON=true;SSRDY=true;SS={v:1,best:{},cards:[],cur:null,runs:0};SSOV=null;SIM=null;SIMR=null');
    const D = SIMS.ba_p1 as unknown as { st: { id: string }[] };
    const acts = ['iv', 'observe', 'doc', 'survey', 'workshop', 'proto', 'prior', 'refine'];
    let ends = 0, checks = 0;
    for (let game = 0; game < 10; game++) {
      L.ev('SSV={v:"simbrief",r:"ba",id:"ba_p1"}'); check('brief');
      L.ev('simStart("ba_p1")');
      L.ev<(s: number) => void>('(s)=>{SIM.rs=s}')(1000 + game);
      const pEnd = 0.15 + r() * 0.25;
      for (let guard = 0; guard < 300 && L.ev<string>('SSV.v') === 'sim'; guard++) {
        const x = r();
        if (x < pEnd) L.ev('simEndWeek()');
        else if (x < pEnd + 0.3) {
          const a = acts[Math.floor(r() * acts.length)]!;
          L.ev<(a: string, b?: string) => void>('simAct')(a, a === 'iv' ? D.st[Math.floor(r() * D.st.length)]!.id : undefined);
        } else if (x < pEnd + 0.65) {
          const ids = L.ev<string[]>('SIM.order');
          L.ev<(a: string, id: string) => void>('simItem')(['story', 'ac', 'cut', 'story'][Math.floor(r() * 4)]!, ids[Math.floor(r() * ids.length)]!);
        } else {
          const pend = L.ev<{ id: string; opts: [string][] }[]>('SIM.mail.filter(m=>!m.done&&m.opts)');
          if (pend.length) { const m = pend[Math.floor(r() * pend.length)]!; L.ev<(i: string, v: string) => void>('simAns')(m.id, m.opts[Math.floor(r() * m.opts.length)]![0]); }
        }
        if (L.ev<string>('SSV.v') !== 'sim') break;
        const tabs = ['dash', 'st', 'bl', 'mail', 'log'];
        for (const t of tabs) { L.ev<(t: string) => void>('(t)=>{SIMT=t}')(t); check(`game ${game} move ${guard} tab ${t}`); checks++; }
        if (r() < 0.2) L.ev('SIMR=null');
      }
      expect(L.ev<string>('SSV.v')).toBe('simend');
      check(`game ${game} debrief`); ends++;
      L.ev('SSV={v:"role",r:"ba"}'); check('role page after a project');
      L.ev('SSV={v:"home",r:null}'); check('home after a project');
    }
    expect(ends).toBe(10);
    expect(checks).toBeGreaterThan(150);
  }, 120_000);
});
