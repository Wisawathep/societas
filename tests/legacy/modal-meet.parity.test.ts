// The client meeting and its SPIN summary are React views now (src/ui/modals.tsx meet, meetEnd;
// the scene with portraits is still legacy HTML inside). Today's meet / drawMeet / ask / endMeet
// with the new modal() run against the build before the port (legacy/index.v10.html) in the same
// jsdom realm, offline (suggested questions): the room after every answer, the summary, the
// state. Plus the room as drawn with the AI on (typed questions). No React errors.
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import * as AI from '../../src/ai';
import { mulberry32, pick } from '../../src/engine/rng';

const F = '09-meeting-ai-client.js';
const NEW_SRC = [fnSource('08-modal.js', 'modal'), fnSource(F, 'meet'), fnSource(F, 'drawMeet'), fnSource(F, 'ask'), fnSource(F, 'endMeet')].join('\n');
type Side = { meet(id: string): void; ask(q: string): Promise<void>; endMeet(): Promise<void> };
const IDS = ['clinic', 'factory', 'startup', 'district'];

describe('client meeting pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  Object.assign(L.ev('window'), { __E: ENGINE, __AI: AI });
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI,AI=window.__AI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {meet,ask,endMeet}})()`);
  const OLD = L.ev<Side>('({meet,ask,endMeet})');
  const CLIENTS = L.ev<Record<string, any>>('CLIENTS'), base = L.getS(), r = mulberry32(59);
  const company = () => {
    const s = JSON.parse(JSON.stringify(base));
    s.month = 1 + Math.floor(r() * 20); s.ap = pick(r, [1, 6, 9]);
    s.profile = { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: pick(r, ['dev', 'sales', 'fin']), fund: 'save', len: 0, focus: 'gov', mode: pick(r, ['guided', 'real']) };
    s.plans = [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }];
    s.team = [{ id: 'p0', n: 'คน0', r: pick(r, ['Senior Developer', 'Account Manager']), k: 3, s: 50000, m: 70, tr: '', h: 1, tm: 3, as: '' }];
    s.deals = IDS.map((id) => ({ id, stage: pick(r, ['lead', 'qual', 'met']), facts: Object.keys(CLIENTS[id].facts).filter(() => r() < 0.3), meet: 0 }));
    return s;
  };
  const reset = (s: any) => {
    L.setS(JSON.parse(JSON.stringify(s))); realm.sync();
    L.ev('M=null;sample=null;db=null;Date.now=()=>1767225600000;document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""');
  };

  // audit 2026-12-25 UI2-08: no question box without the AI, and no reproach when nothing was left to ask
  const plain = (h: string) => h.replace(/<form.*?<\/form>/, '').replace(/<div class="note">(คำถามแนะนำ \(กดเพื่อใช้\)|ถามครบทุกเรื่องแล้ว[^<]*)<\/div>/, '').replace(/<p>(ยังไม่ได้ถามผลกระทบ|รู้ผลกระทบและมูลค่าจาก)[^<]*<\/p>/, '');

  it('offline: suggested questions until the end, then the summary', async () => {
    let ended = 0;
    for (let i = 0; i < 30; i++) {
      const s = company(), id = pick(r, IDS), picks = Array.from({ length: 6 }, () => r());
      const run = async (x: Side) => {
        reset(s); L.seed(i);
        const shown: string[] = [];
        x.meet(id); shown.push(realm.mbox());
        for (const p of picks) {
          const chips = L.ev<string[]>('[...document.querySelectorAll("#mbox [data-act=chip]")].map(b=>b.dataset.q)');
          if (!chips.length) break;
          await x.ask(p < 0.15 ? 'คำถามนอกเรื่อง' : chips[Math.floor(p * chips.length)]!); shown.push(realm.mbox());
        }
        if (L.ev('M')) { await x.endMeet(); shown.push(realm.mbox()); }
        expect(realm.errors).toEqual([]);
        return { shown, S: JSON.parse(JSON.stringify(L.getS())) };
      };
      const a = await run(OLD), b = await run(NEW);
      expect(b.shown.every((h) => !h.includes('id="qin"'))).toBe(true);
      expect(b.shown.map(plain), `meeting ${i} ${id}`).toEqual(a.shown.map(plain));
      expect(b.S, `state ${i}`).toEqual(a.S);
      if (a.shown.some((h) => h.includes('สรุปหลังประชุม'))) ended++;
    }
    expect(ended).toBeGreaterThan(15);
  }, 60_000); // ~200 legacy renders: too slow for the 5 s default under load

  it('with the AI on: the room with the question box', () => {
    for (let i = 0; i < 12; i++) {
      const s = company(), id = pick(r, IDS);
      const run = (x: Side) => { reset(s); L.ev('sample={}'); L.seed(i); x.meet(id); const h = realm.mbox(); L.ev('M=null;sample=null'); expect(realm.errors).toEqual([]); return h; };
      const a = run(OLD), b = run(NEW);
      expect(b, `ai room ${i}`).toBe(a);
    }
  }, 60_000);
});
