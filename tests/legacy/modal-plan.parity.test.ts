// Re-planning the strategy and setting the quarter's OKR are React views now (src/ui/modals.tsx
// replan with PlanForm, okr). Today's replan / okrOpen with the new modal() run against the build
// before the port (legacy/index.v10.html) in the same jsdom realm: same pop-ups, and after the
// player fills them in, legacy replanDo / okrDo save the same state. No React errors.
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick, type Rng } from '../../src/engine/rng';

const K = '27-business-knowledge-compendium-applied-to.js';
const NEW_SRC = [fnSource('08-modal.js', 'modal'), fnSource('20-strategy-screen.js', 'replan'), fnSource(K, 'okrOpen')].join('\n');
type Side = { replan(): void; okrOpen(): void };
const ROLES = ['Project Manager (PM)', 'Junior Developer', 'Senior Developer', 'QA Engineer'];

function company(r: Rng, base: any) {
  const s = JSON.parse(JSON.stringify(base));
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  s.month = ri(1, 30); s.cash = ri(0, 3000000); s.ap = ri(0, 4); s.freeReplan = r() < 0.2 ? s.month : null;
  s.profile = { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: 'dev', fund: 'save', len: 0, focus: 'gov', mode: pick(r, ['guided', 'real']) };
  s.plans = [{ strat: pick(r, ['diff', 'cost', 'focus']), gm: ri(20, 60), rev: ri(2, 9) * 100000, swot: r() < 0.5 ? { s: 'ทีมเร็ว & "เก่ง"', w: '<ไม่มี> ผลงานรัฐ', o: '', t: 'ตัดราคา' } : {}, v: ri(1, 3), m: 1 }];
  s.team = Array.from({ length: ri(1, 6) }, (_, i) => ({ id: 'p' + i, n: 'คน' + i, r: pick(r, ROLES), k: ri(1, 5), s: ri(20, 90) * 1000, m: ri(30, 95), tr: '', h: 1, tm: 3, as: '' }));
  s.hist = Array.from({ length: ri(0, 8) }, () => ({ rev: ri(0, 8) * 100000, dc: ri(0, 4) * 100000 }));
  return s;
}

describe('re-plan and OKR pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  Object.assign(L.ev('window'), { __E: ENGINE });
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {replan,okrOpen}})()`);
  const OLD = L.ev<Side>('({replan,okrOpen})');
  const set = L.ev<(sel: string, v: string) => void>(`(sel,v)=>{const e=document.querySelector(sel);if(!e)return;const P=Object.getPrototypeOf(e);Object.getOwnPropertyDescriptor(P,'value').set.call(e,v);
    e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}`);
  const run = (side: Side, s: any, f: (x: Side) => string) => {
    L.setS(JSON.parse(JSON.stringify(s))); realm.sync();
    L.ev('document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""');
    L.seed(1); const h = f(side);
    expect(realm.errors).toEqual([]);
    return { h, S: JSON.parse(JSON.stringify(L.getS())) };
  };
  const base = L.getS(), r = mulberry32(57);
  const states = Array.from({ length: 40 }, () => company(r, base));

  it('re-plan: the form, then saving it', () => {
    let shown = 0;
    for (const [i, s] of states.entries()) {
      const st = pick(r, ['diff', 'cost', 'focus']), gm = String(pick(r, [10, 45, 95])), rev = String(pick(r, [300000, 800000])), why = pick(r, ['', 'สั้น', 'รายได้ต่ำกว่าแผน 30% สามเดือนติด']);
      const f = (x: Side) => {
        x.replan(); const h = realm.mbox();
        if (!L.ev('document.getElementById("rpWhy")')) return h;
        L.ev(`document.querySelector('input[name=pStrat][value=${st}]').checked=true`);
        set('#pGm', gm); set('#pRev', rev); set('#sww', 'ยังไม่มีผลงาน'); set('#rpWhy', why);
        L.ev('replanDo()');
        return h;
      };
      const a = run(OLD, s, f), b = run(NEW, s, f);
      expect(b, `replan ${i}`).toEqual(a);
      if (a.h.includes('ปรับแผนกลยุทธ์')) shown++;
    }
    expect(shown).toBeGreaterThan(15);
  }, 60_000); // ~80 legacy renders: too slow for the 5 s default under load

  it('OKR: the form, then setting it', () => {
    for (const [i, s] of states.entries()) {
      const ks = ['rev', 'gm', 'win', 'pipe', 'ma', 'skill'].filter(() => r() < 0.45), obj = pick(r, ['เติบโตอย่างมีกำไร', 'เงินสดมั่นคง']), tg = String(pick(r, [0, 3, 1500000])), setTg = r() < 0.5;
      const f = (x: Side) => {
        x.okrOpen(); const h = realm.mbox();
        set('#okO', obj);
        for (const k of ks) L.ev(`document.querySelector('input[name=okr][value=${k}]').checked=true`);
        if (ks[0] && setTg) set('#okt-' + ks[0], tg);
        L.ev('okrDo()');
        return h;
      };
      const a = run(OLD, s, f), b = run(NEW, s, f);
      expect(b, `okr ${i} ${ks}`).toEqual(a);
      expect(a.h).toContain('ตั้ง OKR');
    }
  }, 60_000);
});
