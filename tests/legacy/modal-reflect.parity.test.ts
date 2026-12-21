// The reflection after a decision and the Five Forces result are React views now
// (src/ui/modals.tsx reflect, five). Today's reflect / fiveDo with the new modal() run against
// the build before the port (legacy/index.v10.html) in the same jsdom realm: same pop-ups, same
// state, the continue button still runs what comes next, and no React errors.
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick } from '../../src/engine/rng';

const NEW_SRC = [fnSource('08-modal.js', 'modal'), fnSource('17-choices-with-risk-advisor.js', 'reflect'), fnSource('25-hybrid-business-sim-virtual-company.js', 'fiveDo')].join('\n');
type Side = { reflect(e: any, then: () => void): void; fiveDo(): void };
const FF = ['rivalry', 'entry', 'subst', 'buyer', 'supplier'];

describe('reflection and Five Forces pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  Object.assign(L.ev('window'), { __E: ENGINE });
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {reflect,fiveDo}})()`);
  const OLD = L.ev<Side>('({reflect,fiveDo})');
  const base = L.getS(), r = mulberry32(56);
  const reset = (s: any) => {
    L.setS(JSON.parse(JSON.stringify(s))); realm.sync();
    L.ev('document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML="";CONT=null');
  };
  const state = (mode: string) => ({
    ...JSON.parse(JSON.stringify(base)), month: 1 + Math.floor(r() * 20), ap: Math.floor(r() * 4),
    profile: { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: 'dev', fund: 'save', len: 0, focus: 'gov', mode },
    plans: [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }],
    team: [{ id: 'p0', n: 'คน0', r: 'Senior Developer', k: 3, s: 50000, m: 70, tr: '', h: 1, tm: 3, as: '' }],
  });

  it('reflection: the pop-up, then its button', () => {
    let shown = 0;
    for (let i = 0; i < 60; i++) {
      const s = state(pick(r, ['guided', 'real', 'blind']));
      const e = { title: pick(r, ['ส่งข้อเสนอ: คลินิก', 'ยื่นซอง e-Bidding <ระบบ> & "สารบรรณ"']), score: Math.floor(r() * 101), why: pick(r, ['', 'สั้น', 'ลูกค้าเสียรายได้ "เดือนละ" 150,000 <ราคา> & คืนทุน']),
        dims: ['เข้าใจปัญหา', 'หาข้อมูลพอ', 'ผลกระทบการเงิน', 'ประเมินความเสี่ยง', 'อธิบายเหตุผลได้'].map((n) => [n, Math.floor(r() * 3), pick(r, ['รู้ Pain จริง', 'กำไร < 10% & "เสี่ยง"'])]) };
      const run = (x: Side) => {
        reset(s); let ran = 0;
        x.reflect(e, () => { ran++; });
        const h = realm.mbox();
        if (L.ev('document.querySelector("#mbox [data-act=cont]")')) L.ev('document.querySelector("#mbox [data-act=cont]").click()');
        expect(realm.errors).toEqual([]);
        return { h, ran, open: L.ev<boolean>('document.getElementById("modal").classList.contains("open")') };
      };
      const a = run(OLD), b = run(NEW);
      expect(b, `reflect ${i}`).toEqual(a);
      expect(a.ran).toBe(1);
      if (a.h.includes('สะท้อนการตัดสินใจ')) shown++;
    }
    expect(shown).toBeGreaterThan(20);
  }, 60_000); // ~120 legacy renders: too slow for the 5 s default under load

  it('Five Forces: every market, random answers', () => {
    const segs = new Set<string>();
    for (let i = 0; i < 45; i++) {
      const s = { ...state(pick(r, ['guided', 'real'])), ap: 3 }, seg = pick(r, ['govs', 'sme', 'corp']), ans = FF.map(() => pick(r, ['1', '2', '3', '3', '']));
      const run = (x: Side) => {
        reset(s);
        L.ev(`(()=>{let f=document.getElementById('ffTest');if(f)f.remove();f=document.createElement('div');f.id='ffTest';
          f.innerHTML='<select id="ffSeg"><option value="${seg}" selected>${seg}</option></select>'+${JSON.stringify(FF)}.map((k,i)=>'<input id="ff-'+k+'" value="'+${JSON.stringify(ans)}[i]+'">').join('');
          document.body.appendChild(f)})()`);
        x.fiveDo();
        L.ev('document.getElementById("ffTest").remove()');
        expect(realm.errors).toEqual([]);
        return { h: realm.mbox(), S: JSON.parse(JSON.stringify(L.getS())) };
      };
      const a = run(OLD), b = run(NEW);
      expect(b, `five ${seg} ${ans}`).toEqual(a);
      if (a.h.includes('Five Forces')) segs.add(seg);
    }
    expect([...segs].sort()).toEqual(['corp', 'govs', 'sme']);
  }, 60_000);
});
