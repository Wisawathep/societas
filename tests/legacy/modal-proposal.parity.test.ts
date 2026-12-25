// The proposal form and the "deal lost" pop-up are React views now (src/ui/modals.tsx proposal,
// propLost). Today's propose / sendProp / resolveProp with the new modal() run against the build
// before the port (legacy/index.v10.html) in the same jsdom realm: same form, same live margin
// hint and WBS while the player changes scope and price, same state after sending, and no React
// errors. Not compared, because they changed on purpose (review 2026-12-22): the price / scope
// warning #pRisk (LG-02, LG-03) and the win chance now kept on the deal as d.ch (LG-07); their rules
// are tested in tests/engine/sales.test.ts. (Negotiation pop-ups: negotiation.parity.test.ts.)
import { describe, expect, it } from 'vitest';
import { buildOracle, clashPrelude, fnSource, noTrade, reactInRealm } from './oracle-build';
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
    L.ev('window.__UI.dropDrafts("")'); // typed answers come back now (audit 2026-12-25 UI2-13)
    L.seed(seed); const out = await f(side);
    expect(realm.errors).toEqual([]);
    return { out, html: noTrade(realm.mbox()), S: JSON.parse(JSON.stringify(L.getS())) };
  };
  // losing with a price above the budget costs more trust now (audit 2026-12-25 BL2-03)
  const noRep = (x: { S: any }) => { for (const k of ['rep', 'rb', 'rm']) delete x.S[k]; };
  const CLIENTS = L.ev<Record<string, any>>('CLIENTS'), base = L.getS();
  const r = mulberry32(53);
  const states = Array.from({ length: 40 }, () => company(r, base, CLIENTS));

  // T&M bills added work now, and agencies do not offer it (audit 2026-12-24 SG-11)
  const noRisk = (h: unknown) => typeof h === 'string' ? h.replace(/<option value="tm">[^<]*<\/option>/, '').replace(/<p class="warn" id="pRisk">[^<]*<\/p>/, '')
    // audit 2026-12-25: 50% deposits only from small clients (BL2-07), WBS days add up (UI2-18), the real reasons for a loss (UI2-17)
    .replace(/<option[^>]*value="50\/50"[^>]*>[^<]*<\/option>/, '').replace(/(<tr><td>[^<]*<\/td><td>)[\d.]+(<\/td><td>[^<]*฿)/g, '$1$2').replace(/(<b>รวม<\/b><\/td><td><b>)[\d.]+/, '$1')
    .replace(/<p class="note">(สาเหตุที่เป็นไปได้|ข้อเสนอนี้ทำมาดีแล้ว)[^<]*<\/p>|<p class="note">สิ่งที่ฉุดข้อเสนอนี้:<\/p><ul class="note">.*?<\/ul>/, '') : h;

  it('the form, its live hint and WBS, then sending it', async () => {
    let sent = 0, risks = 0;
    for (const [i, s] of states.entries()) {
      const id = pick(r, IDS), d = s.deals.find((x: any) => x.id === id), c = CLIENTS[id];
      const opts = (c.options as any[]).filter((o) => !o.need || d.facts.includes(o.need));
      const o = pick(r, opts), price = String(Math.round(c.budget * (0.6 + r() * 0.9) / 10000) * 10000);
      const useRec = r() < 0.4, why = pick(r, ['', 'สั้น', 'ลูกค้าเสียรายได้เดือนละ 150,000 ราคานี้คืนทุนใน 5 เดือน']);
      const term0 = pick(r, c.type === 'govs' ? ['0/50/50'] : ['30/40/30', '50/50', '0/50/50']), term = term0 === '50/50' && c.budget >= ENGINE.BIG_CLIENT ? '30/40/30' : term0, type = c.type === 'govs' ? 'fixed' : pick(r, ['fixed', 'tm']);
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
      const price0 = Number(L.ev('S.deals').find((x: any) => x.id === id).price), sentDeal = b.S.deals.find((x: any) => x.id === id);
      const risk = b.out.some((h: unknown) => String(h).includes('id="pRisk"'));
      if (s.profile.mode === 'blind') expect(risk).toBe(false);
      if (risk) risks++;
      for (const o of [a, b]) { o.out = o.out.map(noRisk); o.html = noRisk(o.html) as string; }
      if (price0) { expect(sentDeal.ch).toBeGreaterThanOrEqual(0.02); expect(sentDeal.ch).toBeLessThanOrEqual(0.95); delete sentDeal.ch; }
      expect(b.out, `form ${id}`).toEqual(a.out);
      // the review of an agency's price leaves VAT out, like the form (audit 2026-12-24 SG-10)
      if (c.type === 'govs') for (const o of [a, b]) { if (o.html.includes('สะท้อนการตัดสินใจ')) o.html = ''; delete o.S.comp; delete o.S.dlog; }
      if (price0 > c.budget) [a, b].forEach(noRep);
      expect(b, `sent ${id}`).toEqual(a);
      if (a.out.length > 1) sent++;
    }
    expect(sent).toBeGreaterThan(25);
    expect(risks).toBeGreaterThan(5);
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
      if (d.price > c.budget) [a, b].forEach(noRep);
      for (const x of [a, b]) x.html = noRisk(x.html) as string;
      expect(b, `decide ${id} ${ch}`).toEqual(a);
      if (a.html.includes('ดีลหลุด')) lost++; else neg++;
    }
    expect(lost).toBeGreaterThan(5);
    expect(neg).toBeGreaterThan(5);
  }, 60_000);

  it('a deferred answer uses the chance worked out when the proposal was sent (LG-07)', async () => {
    const s = states[0], c = CLIENTS.clinic;
    const play = (ch: number, seed: number) => {
      const x = JSON.parse(JSON.stringify(s)), d = x.deals.find((y: any) => y.id === 'clinic');
      Object.assign(d, { stage: 'proposed', opt: c.options[0].id, price: c.budget, term: '30/40/30', estCost: 1, decide: x.month, ch });
      return run(NEW, x, seed, (n) => n.resolveProp(L.getS().deals.find((y: any) => y.id === 'clinic')));
    };
    let hi = 0, lo = 0;
    for (let k = 0; k < 30; k++) {
      if ((await play(0.95, k)).S.deals.find((y: any) => y.id === 'clinic').stage === 'lost') hi++;
      if ((await play(0.02, k)).S.deals.find((y: any) => y.id === 'clinic').stage === 'lost') lo++;
    }
    expect(hi).toBeLessThan(6);
    expect(lo).toBeGreaterThan(24);
  }, 60_000);
});
