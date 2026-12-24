// Negotiation parity: the build before the port (legacy/index.v10.html) against today's
// negModal / negotiate / win / batna, which call ENGINE (src/engine/negotiation.ts +
// src/content/negotiation.json), in the same jsdom realm. Every answer on random deals.
// The pop-ups are React views now (src/ui/modals.tsx neg, negWalk, negLost, signed): same markup.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildOracle, clashPrelude, noTrade, reactInRealm, type BuildOracle } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick, type Rng } from '../../src/engine/rng';

const GAME = new URL('../../src/legacy/game/', import.meta.url);
const file = (f: string) => readFileSync(new URL(f, GAME), 'utf8');
function fnSource(src: string, name: string): string {
  const a = src.indexOf(`function ${name}(`);
  if (a < 0) throw new Error(name);
  let i = src.indexOf('{', a), depth = 0;
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && --depth === 0) break; }
  return src.slice(a, i + 1);
}
const NEW_SRC = [...['negModal', 'negotiate', 'win'].map((n) => fnSource(file('10-proposal.js'), n)), ...['batna', 'batnaData'].map((n) => fnSource(file('27-business-knowledge-compendium-applied-to.js'), n)), fnSource(file('08-modal.js'), 'modal')].join('\n');
type Side = Record<string, (...a: any[]) => any>;
const ROLES = ['Project Manager (PM)', 'Business Analyst (BA)', 'Junior Developer', 'Senior Developer', 'Account Manager'];

async function setup() {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  (L.ev('window') as any).__E = ENGINE;
  // legacy names that clash with engine exports are renamed in the bundle: shadow them here
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {negModal,negotiate,win}})()`);
  const OLD = L.ev<Side>('({negModal,negotiate,win})');
  return { L, NEW, OLD, realm };
}

function company(r: Rng, base: any, CLIENTS: Record<string, any>) {
  const s = JSON.parse(JSON.stringify(base));
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  s.month = ri(2, 40); s.cash = ri(-100000, 4_000_000); s.ap = 5;
  s.profile = { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: 'dev', fund: 'save', len: 0, focus: 'gov', mode: pick(r, ['guided', 'real', 'blind']) };
  s.plans = [{ strat: pick(r, ['diff', 'cost']), gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }];
  s.team = Array.from({ length: ri(1, 7) }, (_, i) => ({ id: 'p' + i, n: 'คน' + i, r: pick(r, ROLES), k: ri(1, 5), s: ri(15, 90) * 1000, m: ri(30, 95), tr: '', h: 1, tm: 3, as: pick(r, ['', '', 'sales']) }));
  const id = pick(r, ['clinic', 'factory', 'startup', 'district']), c = CLIENTS[id];
  const o = c.options ? pick(r, c.options as { id: string }[]) : null;
  const d: any = { id, stage: 'proposed', price: Math.round(c.budget * (0.7 + r() * 0.6)), term: pick(r, ['30/40/30', '50/50']), opt: o?.id, facts: r() < 0.5 ? ['value', 'dm'] : ['dm'], qs: [], meet: 1, decide: s.month, estCost: r() < 0.7 ? ri(100, 900) * 1000 : 0, effort: 30 };
  if (r() < 0.3) d.ask = 0.1;
  s.deals = [d, ...(r() < 0.5 ? [{ id: 'gov', stage: 'bid', price: 2_000_000, facts: [] }] : [])];
  s.negCur = id;
  return s;
}

type Realm = Awaited<ReturnType<typeof reactInRealm>>;
const snap = (L: BuildOracle, realm: Realm) => JSON.parse(JSON.stringify({ S: L.getS(), modal: realm.mbox(), errors: realm.errors }));
function both(L: BuildOracle, realm: Realm, OLD: Side, NEW: Side, s: any, seed: number, act: (side: Side) => void) {
  const out = [OLD, NEW].map((side) => { L.setS(JSON.parse(JSON.stringify(s))); realm.sync(); L.ev("document.getElementById('mbox').innerHTML='';document.getElementById('modal').classList.remove('open')"); L.seed(seed); act(side); return snap(L, realm); });
  // signed deals keep how well the scope fits the client's pain (review 2026-12-22 LG-03)
  for (const d of out[1].S.deals) { if (d.stage === 'won' && d.opt) expect(d.fit).toBeGreaterThan(0); delete d.fit; }
  for (const d of out[1].S.deals) if (d.id === 'district') { delete d.due; } // direct awards have a deadline now (audit 2026-12-24 PH-02; tests/engine/audit-rules.test.ts)
  // the promised date leaves room for the work already signed, and trades have other terms and can be refused
  // (audit 2026-12-24 BL-03, SG-01; tests/engine/audit-balance.test.ts)
  for (const o of out) { for (const d of o.S.deals) if (d.proj) delete d.proj.planM; o.modal = noTrade(o.modal); }
  // the words follow the size of the discount (audit 2026-12-24 SG-18)
  for (const o of out) o.modal = o.modal.replace(/ลูกค้ายิ้ม แต่(ราคานี้กินกำไรไปเกือบหมด|ส่วนลด \d+% ออกจากกำไรของงานนี้ทั้งก้อน เพราะงานไม่ได้น้อยลง)/, 'ลูกค้ายิ้ม');
  expect(out[1]).toEqual(out[0]);
}

describe('negotiation matches the build before the port (legacy/index.v10.html)', () => {
  it('the ask, the options and every answer', async () => {
    const { L, NEW, OLD, realm } = await setup();
    const CLIENTS = L.ev('CLIENTS'), r = mulberry32(8), base = L.getS();
    for (let n = 0; n < 120; n++) {
      const s = company(r, base, CLIENTS);
      both(L, realm, OLD, NEW, s, n, (x) => x.negModal!(L.getS().deals[0]));
      for (const v of ['give', 'equity', 'firm', 'walk']) both(L, realm, OLD, NEW, s, n, (x) => { x.negModal!(L.getS().deals[0]); x.negotiate!(v); });
    }
  }, 120_000);
});
