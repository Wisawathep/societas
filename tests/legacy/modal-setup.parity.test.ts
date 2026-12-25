// Founding a company is three React views now (src/ui/Setup.tsx via src/ui/modals.tsx setup1..3).
// Today's setup / planStep / setupTeamStep with the new modal() run against the build before the
// port (legacy/index.v10.html) in the same jsdom realm: the player goes on without a name, then
// fills in each step, changes the plan, picks a team, and opens the company. Same pop-ups at every
// step (incl. the missing-name error and the live team summary), same state, no React errors.
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick } from '../../src/engine/rng';

const F = '24-company-setup.js';
const NEW_SRC = [fnSource('08-modal.js', 'modal'), fnSource(F, 'setup'), fnSource(F, 'planStep'), fnSource(F, 'setupTeamStep')].join('\n');
type Side = { setup(): void };

describe('company setup pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  Object.assign(L.ev('window'), { __E: ENGINE });
  L.ev('Element.prototype.scrollIntoView=function(){}'); // not in jsdom
  // planStep / setupTeamStep are called by name from the onclick handlers: the new ones must win
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {setup,planStep,setupTeamStep}})()`);
  const OLD = L.ev<Side>('({setup,planStep,setupTeamStep})');
  const set = L.ev<(sel: string, v: string) => void>(`(sel,v)=>{const e=document.querySelector(sel);const P=Object.getPrototypeOf(e);Object.getOwnPropertyDescriptor(P,'value').set.call(e,v);
    e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}`);
  const click = (sel: string) => L.ev(`document.querySelector(${JSON.stringify(sel)}).click()`);
  const base = L.getS(), r = mulberry32(58);

  it('all three steps on random choices', () => {
    let opened = 0;
    for (let i = 0; i < 30; i++) {
      const name = pick(r, ['ParityCo', 'บริษัท <ทดสอบ> & "ลูกค้า"']), color = pick(r, ['red', 'teal', 'white']), ceo = pick(r, ['dev', 'sales', 'fin']);
      const focus = pick(r, ['gov', 'priv', 'st']), fund = pick(r, ['save', 'loan', 'angel']), off = pick(r, ['wfh', 'cowork', 'office']), len = pick(r, ['12', '36', '0']);
      const md = pick(r, ['guided', 'real', 'blind']), strat = pick(r, ['diff', 'cost', 'focus']), toggles = Array.from({ length: 12 }, () => r() < 0.3);
      const run = (x: Side) => {
        L.setS(JSON.parse(JSON.stringify(base))); realm.sync();
        L.ev('Date.now=()=>1767225600000;CANDN=0;SETUPP=null;VIEW="title";document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""');
        L.ev('window.__UI.dropDrafts("")'); // typed answers come back now (audit 2026-12-25 UI2-13)
        L.seed(i);
        const shown: string[] = [];
        x.setup(); shown.push(realm.mbox());
        click('#sNext'); shown.push(realm.mbox()); // no name yet
        set('#sName', name);
        for (const [g, v] of [['sColor', color], ['sCeo', ceo], ['sFocus', focus], ['sFund', fund], ['sOff', off], ['sLen', len], ['sMode', md]])
          L.ev(`(document.querySelector('input[name=${g}][value="${v}"]')||{}).checked=true`);
        click('#sNext'); shown.push(realm.mbox());
        L.ev(`document.querySelector('input[name=pStrat][value=${strat}]').checked=true`); set('#pGm', '35'); set('#sws', 'ทีมเร็ว');
        click('#pNext'); shown.push(realm.mbox());
        L.ev<HTMLInputElement[]>('[...document.querySelectorAll("#cands input")]').forEach((e, j) => { if (toggles[j]) e.click(); });
        shown.push(realm.mbox());
        click('#sGo');
        expect(realm.errors).toEqual([]);
        return { shown, S: JSON.parse(JSON.stringify(L.getS())), setupp: L.ev('JSON.stringify(SETUPP)') };
      };
      const a = run(OLD), b = run(NEW);
      b.shown = b.shown.map((h) => h.replace(/<p class="note" id="sGovNote">[^<]*<\/p>/, '')); // new: government work alone does not carry the payroll (audit 2026-12-24 BL-03)
      expect(b.shown, `steps ${i}`).toEqual(a.shown);
      expect(b, `state ${i}`).toEqual(a);
      if (a.S.profile) opened++;
    }
    expect(opened).toBeGreaterThan(10);
  }, 120_000);
});
