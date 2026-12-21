// Company documents and the monthly quiz are React views now (src/ui/DocPaper.tsx via
// src/ui/modals.tsx doc; quiz, quizAns). Today's docView / quiz / qAns with the new modal() run
// against the build before the port (legacy/index.v10.html) in the same jsdom realm: every kind of
// document on random companies (text with < & " ' to check escaping), every quiz answer. Same
// pop-ups, same state, no React errors.
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick, type Rng } from '../../src/engine/rng';

const F = '25-hybrid-business-sim-virtual-company.js';
const NEW_SRC = [fnSource('08-modal.js', 'modal'), fnSource(F, 'docView'), fnSource(F, 'quiz'), fnSource(F, 'qAns')].join('\n');
type Side = { docView(k: string, id?: string): void; quiz(): void; qAns(i: number): void };
const IDS = ['clinic', 'gov', 'factory', 'startup', 'district'];
const TXT = ['', 'ลูกค้า <สำคัญ> & "ด่วน"', "it's ok"];

function company(r: Rng, base: any, CLIENTS: Record<string, any>) {
  const s = JSON.parse(JSON.stringify(base));
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  s.month = ri(2, 30); s.cash = ri(0, 3e6); s.ap = 5;
  s.profile = { name: pick(r, ['ParityCo', 'บริษัท <ก> & "ข"']), vision: pick(r, TXT), color: '#e0001b', office: pick(r, ['wfh', 'cowork', 'office']), ceo: pick(r, ['dev', 'sales', 'fin']), fund: pick(r, ['save', 'loan', 'angel']), len: 0, focus: pick(r, ['gov', 'priv', 'st']), mode: 'guided' };
  const sw = () => (r() < 0.5 ? { s: pick(r, TXT), w: pick(r, TXT), o: '', t: pick(r, TXT) } : {});
  s.plans = [{ strat: 'diff', gm: 40, rev: 400000, swot: sw(), v: 1, m: 1 }, { strat: pick(r, ['cost', 'focus']), gm: ri(20, 60), rev: ri(2, 9) * 1e5, swot: sw(), v: 2, m: 5, reason: pick(r, TXT) }];
  s.team = Array.from({ length: ri(1, 5) }, (_, i) => ({ id: 'p' + i, n: pick(r, ['คน' + i, '<ก>' + i]), r: 'Senior Developer', k: 3, s: 50000, m: 70, tr: '', h: 1, tm: 3, as: pick(r, ['', ...IDS]) }));
  s.deals = IDS.map((id) => {
    const c = CLIENTS[id], keys = Object.keys(c.facts || c.tor || {});
    return { id, stage: pick(r, ['proposed', 'won']), wonM: ri(1, s.month), price: ri(3, 30) * 1e5, term: c.type === 'gov' ? 'gov' : pick(r, ['30/40/30', '50/50', '0/50/50']), type: pick(r, ['fixed', 'tm']), why: pick(r, TXT),
      opt: c.options && r() < 0.8 ? pick(r, c.options as any[]).id : undefined, facts: keys.filter(() => r() < 0.5), pbond: r() < 0.5 ? 50000 : 0,
      ko: Object.fromEntries(['scope', 'acc', 'comm', 'risk', 'pre'].map((k) => [k, r() < 0.5])), proj: r() < 0.8 ? { done: 3, effort: ri(10, 60), q: 70, start: 1, planM: ri(2, 8), ms: [], rec: 0 } : undefined };
  });
  s.inv = Array.from({ length: 3 }, (_, i) => ({ no: i + 1, id: pick(r, IDS), l: pick(r, ['งวดมัดจำ', 'งวด <สุดท้าย>']), base: ri(1, 9) * 1e5, vat: ri(1, 9) * 7000, wht: ri(1, 9) * 3000, net: ri(1, 9) * 1e5, im: ri(1, 10), due: ri(2, 12), cur: 3, st: pick(r, ['open', 'paid', 'bad']), pm: ri(2, 12) }));
  s.hist = Array.from({ length: 4 }, (_, i) => ({ m: i + 1, rev: ri(0, 9) * 1e5, dc: ri(0, 4) * 1e5, cost: ri(3, 9) * 1e5, cin: ri(0, 9) * 1e5, cash: ri(0, 3e6) }));
  s.years = [{ y: 1, rev: 4e6, cost: 3e6, pf: ri(-5, 9) * 1e5, tax: 1e4, cash: 1e6, team: 4, rep: 55 }];
  return s;
}

describe('documents and quiz pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  Object.assign(L.ev('window'), { __E: ENGINE });
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {docView,quiz,qAns}})()`);
  const OLD = L.ev<Side>('({docView,quiz,qAns})');
  const CLIENTS = L.ev<Record<string, any>>('CLIENTS'), base = L.getS(), r = mulberry32(61);
  const run = (x: Side, s: any, seed: number, f: (x: Side) => string[]) => {
    L.setS(JSON.parse(JSON.stringify(s))); realm.sync();
    L.ev('QZ=null;document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""');
    L.seed(seed); const shown = f(x);
    expect(realm.errors).toEqual([]);
    return { shown, S: JSON.parse(JSON.stringify(L.getS())) };
  };

  it('every kind of document', () => {
    const kinds = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const s = company(r, base, CLIENTS);
      const docs: [string, string?][] = [['profile'], ['plan', '1'], ['plan', '2'], ['inv', '1'], ['inv', '3'], ['mr', '2'], ['yr', '1'], ...IDS.flatMap((id) => (id === 'gov' ? ['tor', 'con', 'ko'] : ['req', 'prop', 'con', 'ko']).map((k) => [k, id] as [string, string]))]; // the kinds docList offers per client
      const f = (x: Side) => docs.map(([k, id]) => { L.ev('document.getElementById("mbox").innerHTML=""'); x.docView(k, id); return realm.mbox(); });
      const a = run(OLD, s, i, f), b = run(NEW, s, i, f);
      expect(b, `docs ${i}`).toEqual(a);
      a.shown.forEach((h, j) => { if (h.includes('paper')) kinds.add(docs[j]![0]); });
    }
    expect([...kinds].sort()).toEqual(['con', 'inv', 'ko', 'mr', 'plan', 'profile', 'prop', 'req', 'tor', 'yr']);
  }, 60_000); // ~700 documents: too slow for the 5 s default under load

  it('the monthly quiz and each answer', () => {
    for (let i = 0; i < 30; i++) {
      const s = company(r, base, CLIENTS), v = Math.floor(r() * 4);
      s.quiz = Array.from({ length: Math.floor(r() * 8) }, (_, j) => ({ m: j, c: 'fin', k: 'f' + j, ok: true }));
      const f = (x: Side) => { x.quiz(); const q = realm.mbox(); x.qAns(v); return [q, realm.mbox()]; };
      const a = run(OLD, s, i, f), b = run(NEW, s, i, f);
      expect(b, `quiz ${i}`).toEqual(a);
      expect(a.shown[0]).toContain('แบบทดสอบประจำเดือน');
    }
  }, 60_000);
});
