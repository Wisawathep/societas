// Go/No-Go gate, kick-off and new-client pop-ups are React views now (src/ui/modals.tsx: gate,
// kickoff, newClient). Today's qualify/qualChoose, kickoff/kickDo and genClient with the new
// modal() run against the build before the port (legacy/index.v10.html) in the same jsdom
// realm: same pop-up markup, same state afterwards, and no React errors.
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import * as AI from '../../src/ai';
import { mulberry32, pick, type Rng } from '../../src/engine/rng';

const NEW_SRC = [
  fnSource('08-modal.js', 'modal'), fnSource('18-qualification-gate.js', 'qualify'), fnSource('18-qualification-gate.js', 'qualChoose'),
  fnSource('19-kick-off.js', 'kickoff'), fnSource('19-kick-off.js', 'kickDo'), fnSource('22-ai-generated-clients-grounded-in-real-ru.js', 'genClient'),
].join('\n');
const NAMES = ['qualify', 'qualChoose', 'kickoff', 'kickDo', 'genClient'] as const;
type Side = Record<(typeof NAMES)[number], (...a: any[]) => any>;
const ROLES = ['Project Manager (PM)', 'Business Analyst (BA)', 'Junior Developer', 'Senior Developer', 'QA Engineer'];
const IDS = ['clinic', 'gov', 'factory', 'startup', 'district'];

function company(r: Rng, base: any) {
  const s = JSON.parse(JSON.stringify(base));
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  s.month = ri(1, 30); s.cash = ri(-100000, 3000000); s.ap = ri(2, 6);
  s.profile = { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: pick(r, ['dev', 'sales', 'fin']), fund: 'save', len: 0, focus: pick(r, ['gov', 'priv']), /* st counts small businesses too now: audit 2026-12-24 SG-13 */ mode: pick(r, ['guided', 'real', 'blind']) };
  s.plans = [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }];
  s.team = Array.from({ length: ri(1, 6) }, (_, i) => ({ id: 'p' + i, n: 'คน' + i, r: pick(r, ROLES), k: ri(1, 5), s: ri(20, 90) * 1000, m: ri(30, 95), tr: '', h: 1, tm: 3, as: '' }));
  s.deals = IDS.map((id) => ({ id, stage: pick(r, ['lead', 'won']), price: ri(3, 20) * 100000, facts: [], meet: 0, proj: { done: 0, effort: ri(20, 60), q: ri(40, 90), start: s.month, planM: 3, ms: [], rec: 0 } }));
  for (const p of s.team) if (r() < 0.5) p.as = pick(r, IDS);
  return s;
}

describe('gate, kick-off and new-client pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  Object.assign(L.ev('window'), { __E: ENGINE, __AI: AI });
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI,AI=window.__AI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {${NAMES.join(',')}}})()`);
  const OLD = L.ev<Side>(`({${NAMES.join(',')}})`);
  const run = async (side: Side, s: any, seed: number, f: (x: Side) => unknown) => {
    L.setS(JSON.parse(JSON.stringify(s))); realm.sync();
    L.ev('Date.now=()=>1767225600000'); // genClient ids use the clock
    L.ev('document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""');
    L.seed(seed); await f(side);
    expect(realm.errors).toEqual([]);
    return { html: realm.mbox(), S: JSON.parse(JSON.stringify(L.getS())) };
  };
  const base = L.getS();
  const r = mulberry32(51);
  const states = Array.from({ length: 50 }, () => company(r, base));

  it('Go / No-Go: the gate and each answer', async () => {
    let n = 0;
    for (const [i, s] of states.entries()) {
      const id = pick(r, IDS);
      for (const v of ['go', 'nogo']) {
        const f = async (x: Side) => { x.qualify(id); const h = realm.mbox(); x.qualChoose(v); return h; };
        let shownOld = '', shownNew = '';
        const a = await run(OLD, s, i, async (x) => { shownOld = await f(x); }), b = await run(NEW, s, i, async (x) => { shownNew = await f(x); });
        expect(shownNew, `gate ${id}`).toBe(shownOld);
        expect(b, `gate ${id}/${v}`).toEqual(a);
        if (shownOld.includes('Go / No-Go')) n++;
      }
    }
    expect(n).toBeGreaterThan(20);
  }, 60_000); // ~100 legacy renders per test: too slow for the 5 s default under load

  it('kick-off: the pop-up, then the meeting with some topics unticked', async () => {
    for (const [i, s] of states.entries()) {
      const id = pick(r, IDS), drop = IDS.length ? ['scope', 'acc', 'comm', 'risk', 'pre'].filter(() => r() < 0.3) : [];
      const f = (x: Side) => {
        x.kickoff(id);
        const shown = realm.mbox();
        for (const k of drop) L.ev(`document.querySelector('input[name=ko][value=${k}]').checked=false`);
        L.getS().ap = 3; x.kickDo(id);
        return shown;
      };
      let so = '', sn = '';
      const a = await run(OLD, s, i, (x) => { so = f(x); }), b = await run(NEW, s, i, (x) => { sn = f(x); });
      expect(sn, `kickoff ${id}`).toBe(so);
      expect(so).toContain('Kick-off');
      expect(b, `kickoff ${id} drop ${drop}`).toEqual(a);
    }
  }, 60_000); // ~100 legacy renders per test: too slow for the 5 s default under load

  // Fixes a bug, not in the review: since the AI port, genClient's pop-up read an undefined `ok`,
  // so "หาลูกค้าใหม่" added the lead and then threw instead of showing it. The v10 build throws
  // after the same state changes; today's code shows the pop-up.
  it('a new client getting in touch (templates, no AI): same lead, and the pop-up now shows', async () => {
    let n = 0;
    for (const [i, s] of states.entries()) {
      const t = pick(r, [undefined, 'sme', 'corp', 'govs']);
      const onHq = (x: Side) => { L.ev('VIEW="hq"'); return x.genClient(false, t); };
      let err = '';
      const a = await run(OLD, s, 900 + i, async (x) => { try { await onHq(x); } catch (e) { err = String(e); } });
      const b = await run(NEW, s, 900 + i, onHq);
      L.ev('VIEW="title"');
      expect(err).toContain('ok is not defined');
      // the words of the client fit its business now (review 2026-12-22 M8) and it carries its business domain (dom), and its budget and
      // work follow the prices of the year (audit 2026-12-24 BL-01, BL-04): compare the rest
      const words = ({ mail, log, custom, ...S }: any) => ({ ...S, custom: Object.values(custom as Record<string, any>).map(({ name, who, persona, opening, facts, options, dom, budget, seg, ...x }) => ({ ...x, facts: Object.keys(facts), options: options.map(({ name: _, effort: __, ...o }: any) => o) })) });
      expect(words(b.S)).toEqual(words(a.S));
      const c = Object.values(b.S.custom as Record<string, any>)[0];
      expect(b.html).toContain('ลูกค้าใหม่</p>');
      expect(b.html).toContain(c.name);
      expect(b.html).toContain('ไปที่ดีล');
      expect(b.html).not.toContain('สร้างโดย AI');
      n++;
    }
    expect(n).toBe(states.length);
  }, 60_000); // ~100 legacy renders per test: too slow for the 5 s default under load
});
