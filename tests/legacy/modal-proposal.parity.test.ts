// The proposal form and the "deal lost" pop-up are React views now (src/ui/modals.tsx proposal,
// propLost). Today's propose / sendProp / resolveProp with the new modal() run against the build
// before the port (legacy/index.v10.html) in the same jsdom realm: same form, same live margin
// hint and WBS while the player changes scope and price, same state after sending, and no React
// errors. (Negotiation pop-ups: negotiation.parity.test.ts.)
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, reactInRealm } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick, type Rng } from '../../src/engine/rng';

const P = '10-proposal.js', K = '27-business-knowledge-compendium-applied-to.js';
const NEW_SRC = [
  fnSource('08-modal.js', 'modal'), fnSource(P, 'propose'), fnSource(P, 'sendProp'), fnSource(P, 'resolveProp'), fnSource(P, 'negModal'),
  fnSource(K, 'batna'), fnSource(K, 'batnaData'),
].join('\n');
const NAMES = ['propose', 'sendProp', 'resolveProp'] as const;
type Side = Record<(typeof NAMES)[number], (...a: any[]) => any>;
const ROLES = ['Project Manager (PM)', 'Business Analyst (BA)', 'Junior Developer', 'Senior Developer', 'UX/UI Designer', 'Account Manager'];
const IDS = ['clinic', 'factory', 'startup', 'district']; // gov is e-Bidding: no proposal

function company(r: Rng, base: any, CLIENTS: Record<string, any>) {
  const s = JSON.parse(JSON.stringify(base));
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  s.month = ri(1, 30); s.cash = ri(-100000, 3000000); s.ap = ri(2, 6);
  s.profile = { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: pick(r, ['dev', 'sales', 'fin']), fund: 'save', len: 0, focus: pick(r, ['gov', 'priv', 'st']), mode: pick(r, ['guided', 'real', 'blind']) };
  s.plans = [{ strat: pick(r, ['diff', 'cost', 'focus']), gm: pick(r, [30, 40, 55]), rev: 400000, swot: {}, v: 1, m: 1 }];
  s.team = Array.from({ length: ri(1, 7) }, (_, i) => ({ id: 'p' + i, n: 'คน' + i, r: pick(r, ROLES), k: ri(1, 5), s: ri(20, 90) * 1000, m: ri(30, 95), tr: '', h: 1, tm: 3, as: pick(r, ['', 'sales']) }));
  s.deals = IDS.map((id) => {
    const c = CLIENTS[id], facts = Object.keys(c.facts).filter(() => r() < 0.5);
    return { id, stage: 'discovery', price: 0, facts, qs: [], meet: 1, waited: r() < 0.5 };
  });
  return s;
}

describe('proposal pop-ups match the v10 build', async () => {
  const L = await buildOracle('v10');
  const realm = await reactInRealm(L);
  Object.assign(L.ev('window'), { __E: ENGINE });
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {${NAMES.join(',')}}})()`);
  const OLD = L.ev<Side>(`({${NAMES.join(',')}})`);
  // set a form field the way a player does: React tracks values, so go through the prototype setter
  const set = L.ev<(id: string, v: string) => void>(`(id,v)=>{const e=document.getElementById(id),P=Object.getPrototypeOf(e);Object.getOwnPropertyDescriptor(P,'value').set.call(e,v);
    e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))}`);
  const run = async (side: Side, s: any, seed: number, f: (x: Side) => any) => {
    L.setS(JSON.parse(JSON.stringify(s))); realm.sync();
    L.ev('document.getElementById("modal").classList.remove("open");document.getElementById("mbox").innerHTML=""');
    L.seed(seed); const out = await f(side);
    expect(realm.errors).toEqual([]);
    return { out, html: realm.mbox(), S: JSON.parse(JSON.stringify(L.getS())) };
  };
  const CLIENTS = L.ev<Record<string, any>>('CLIENTS'), base = L.getS();
  const r = mulberry32(53);
  const states = Array.from({ length: 40 }, () => company(r, base, CLIENTS));

  it('the form, its live hint and WBS, then sending it', async () => {
    let sent = 0;
    for (const [i, s] of states.entries()) {
      const id = pick(r, IDS), d = s.deals.find((x: any) => x.id === id), c = CLIENTS[id];
      const opts = (c.options as any[]).filter((o) => !o.need || d.facts.includes(o.need));
      const o = pick(r, opts), price = String(Math.round(c.budget * (0.6 + r() * 0.9) / 10000) * 10000);
      const useRec = r() < 0.4, why = pick(r, ['', 'สั้น', 'ลูกค้าเสียรายได้เดือนละ 150,000 ราคานี้คืนทุนใน 5 เดือน']);
      const term = pick(r, c.type === 'govs' ? ['0/50/50'] : ['30/40/30', '50/50', '0/50/50']), type = pick(r, ['fixed', 'tm']);
      const ip = c.type === 'govs' ? 'client' : pick(r, ['client', 'keep']);
      const f = async (x: Side) => {
        x.propose(id);
        const shown = [realm.mbox()];
        if (!L.ev('document.getElementById("pOpt")')) return shown;
        set('pOpt', o.id); shown.push(realm.mbox());
        set('pPrice', price); shown.push(realm.mbox());
        // React draws a click's update in a microtask (the player sees it right away)
        if (useRec) { L.ev('document.getElementById("pRec").click()'); await Promise.resolve(); shown.push(realm.mbox(), L.ev('document.getElementById("pPrice").value')); }
        set('pTerm', term); set('pType', type); set('pIP', ip); set('pWhy', why);
        x.sendProp(id);
        return shown;
      };
      const a = await run(OLD, s, i, f), b = await run(NEW, s, i, f);
      expect(b.out, `form ${id}`).toEqual(a.out);
      expect(b, `sent ${id}`).toEqual(a);
      if (a.out.length > 1) sent++;
    }
    expect(sent).toBeGreaterThan(25);
  }, 60_000); // ~80 legacy renders: too slow for the 5 s default under load

  it('the client decides: lost (with the rival bid) or conditions', async () => {
    let lost = 0, neg = 0;
    for (const [i, s] of states.entries()) {
      const id = pick(r, ['clinic', 'factory', 'startup', 'district']), c = CLIENTS[id];
      const d = s.deals.find((x: any) => x.id === id);
      Object.assign(d, { stage: 'proposed', opt: pick(r, c.options as any[]).id, price: Math.round(c.budget * (0.6 + r() * 0.9)), term: pick(r, ['30/40/30', '50/50']), estCost: r() < 0.7 ? Math.round(r() * 900) * 1000 : 0, decide: s.month });
      const ch = pick(r, [undefined, 0.02, 0.5, 0.95]);
      const f = (x: Side) => x.resolveProp(L.getS().deals.find((y: any) => y.id === id), ch);
      const a = await run(OLD, s, 300 + i, f), b = await run(NEW, s, 300 + i, f);
      expect(b, `decide ${id} ${ch}`).toEqual(a);
      if (a.html.includes('ดีลหลุด')) lost++; else neg++;
    }
    expect(lost).toBeGreaterThan(5);
    expect(neg).toBeGreaterThan(5);
  }, 60_000);
});
