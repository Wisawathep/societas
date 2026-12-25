// HR parity: the build before the port (legacy/index.v10.html) against today's legacy HR
// functions, which now call ENGINE (src/engine/hr.ts + src/content/hr.json), both run in the
// same jsdom realm. Compares the whole state and the modal for candidates, offers, interviews,
// dismissal, one-on-ones and the annual pay review. Pop-ups moved to React views are compared
// with reactInRealm().mbox().
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildOracle, clashPrelude, reactInRealm, type BuildOracle } from './oracle-build';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick, type Rng } from '../../src/engine/rng';

const GAME = new URL('../../src/legacy/game/', import.meta.url);
const file = (f: string) => readFileSync(new URL(f, GAME), 'utf8');

/** Source of a top-level `function name(` in a legacy file (brace matching). */
function fnSource(src: string, name: string): string {
  const a = src.indexOf(`function ${name}(`);
  if (a < 0) throw new Error(name);
  let i = src.indexOf('{', a), depth = 0;
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && --depth === 0) break; }
  return src.slice(a, i + 1);
}
const constSource = (src: string, name: string) => { const a = src.indexOf(`const ${name}=`); return src.slice(a, src.indexOf('\n', a)); };

const NEW_SRC = [
  fnSource(file('08-modal.js'), 'modal'), // pop-ups are React views since the pop-up port
  fnSource(file('04-company-profile-options.js'), 'genCand'),
  ...['hire', 'interview', 'fire'].map((n) => fnSource(file('24-company-setup.js'), n)),
  fnSource(file('25-hybrid-business-sim-virtual-company.js'), 'oneone'),
  fnSource(file('27-business-knowledge-compendium-applied-to.js'), 'ooDo'),
  fnSource(file('27-business-knowledge-compendium-applied-to.js'), 'bscRows'),
  ...['annualReview', 'annualDo'].map((n) => fnSource(file('14-long-play-events-each-grounded-in-a-lear.js'), n)),
  constSource(file('32-reputation-no-single-score-hidden-per-gr.js'), 'hireNo'),
].join('\n');
const NAMES = ['genCand', 'hire', 'interview', 'fire', 'oneone', 'ooDo', 'annualReview', 'annualDo', 'hireNo'];
type Side = Record<string, (...a: any[]) => any>;

const ROLES = ['Project Manager (PM)', 'Business Analyst (BA)', 'Junior Developer', 'Senior Developer', 'DevOps Engineer', 'QA Engineer', 'Account Manager'];

let realm: Awaited<ReturnType<typeof reactInRealm>>;

async function setup() {
  const L = await buildOracle('v10');
  realm ??= await reactInRealm(L);
  L.ev('Date.now=()=>1800000000000');
  (L.ev('window') as any).__E = ENGINE;
  // legacy names that clash with engine exports are renamed in the bundle: shadow them here
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;${clashPrelude(Object.keys(ENGINE))}\n\n${NEW_SRC}\n;return {${NAMES.join(',')}}})()`);
  const OLD = L.ev<Side>(`({${NAMES.join(',')}})`);
  // v10 with today's longer list of names (audit 2026-12-24 PH-14)
  const old = OLD.genCand!, names = L.ev<string[]>('NAMES');
  void old; names.splice(0, names.length, ...ENGINE.HR.names);
  return { L, NEW, OLD };
}

function company(r: Rng, base: any) {
  const s = JSON.parse(JSON.stringify(base));
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  s.month = ri(2, 12); s.cash = ri(0, 3_000_000); s.ap = ri(1, 10);
  // the first year only: market pay rises every January since (audit 2026-12-24 PH-16)
  s.profile = { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: 'dev', fund: 'save', len: 0, focus: 'gov', mode: pick(r, ['guided', 'real', 'blind']) };
  s.plans = [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }];
  s.deals = [{ id: 'clinic', stage: 'won', price: 900000, facts: [], proj: { done: 5, effort: 30, q: 70, ot: r() < 0.5 } }];
  s.team = Array.from({ length: ri(1, 7) }, (_, i) => ({ id: 'p' + i, n: 'คน' + i, r: pick(r, ROLES), k: ri(1, 5), s: ri(15, 110) * 1000, m: ri(20, 95), tr: pick(r, ['', 'ย้ายงานบ่อย', 'สอนเก่ง']), h: ri(0, s.month), tm: 3, as: pick(r, ['', 'clinic', 'train', 'sales']) }));
  if (r() < 0.5) { s.rb = { govs: 50, corp: 50, sme: 50, talent: ri(20, 80), bank: 50 }; s.rm = []; }
  s.years = [{ y: 1, rev: 3e6, cost: 2.5e6, pf: ri(-500000, 900000), tax: 0, cash: s.cash, team: s.team.length, rep: 50, cards: 3 }];
  // a year before it (the review compares with last year), sometimes from an old save without tax and with rep 0
  if (r() < 0.5) s.years.unshift(r() < 0.5 ? { y: 0, rev: 2e6, cost: 2.1e6, pf: -100000, tax: 0, cash: 800000, team: 3, rep: 40, cards: 1 } : { y: 0, rev: 2e6, cost: 2.1e6, pf: -100000, cash: 800000, team: 3, rep: 0, cards: 1 });
  s.used = [];
  return s;
}

const snap = (L: BuildOracle) => {
  expect(realm.errors).toEqual([]);
  return JSON.parse(JSON.stringify({ S: L.getS(), modal: realm.mbox() }));
};
function both(L: BuildOracle, OLD: Side, NEW: Side, s: any, seed: number, act: (side: Side) => void, strip: (o: any) => void = () => {}) {
  const out = [OLD, NEW].map((side) => { L.setS(JSON.parse(JSON.stringify(s))); realm.sync(); L.ev('CANDN=0'); L.ev("document.getElementById('mbox').innerHTML='';document.getElementById('modal').classList.remove('open')"); L.seed(seed); act(side); return snap(L); });
  // what the bonus added is kept per person now (audit 2026-12-24 PH-10; tests/engine/audit-law.test.ts)
  for (const p of out[1].S.team) delete p.bf;
  for (const o of out) strip(o);
  expect(out[1]).toEqual(out[0]);
}

describe('HR matches the build before the port (legacy/index.v10.html)', () => {
  it('candidates, offers and interviews', async () => {
    const { L, NEW, OLD } = await setup();
    const r = mulberry32(3), base = L.getS();
    for (let n = 0; n < 60; n++) {
      const s = company(r, base);
      both(L, OLD, NEW, s, n, (x) => { const S = L.getS(); for (let i = 0; i < 5; i++) S.market.push(x.genCand!(S.used)); },
        (o) => { for (const c of o.S.market) delete c.s; }); // asking pay stays inside the role's range, which is higher for BA and PM (audit 2026-12-24 PH-24)
      L.setS(JSON.parse(JSON.stringify(s))); L.ev('CANDN=0'); L.seed(n);
      const withMarket = JSON.parse(JSON.stringify({ ...s, market: Array.from({ length: 4 }, () => OLD.genCand!(L.getS().used)), used: L.getS().used }));
      for (const o of [0.9, 1, 1.1]) for (const c of withMarket.market) both(L, OLD, NEW, withMarket, n * 7, (x) => x.hire!(c.id, o));
      both(L, OLD, NEW, withMarket, n, (x) => x.interview!(withMarket.market[0].id));
      expect(NEW.hireNo!()).toBe(OLD.hireNo!());
    }
  }, 120_000);

  it('dismissal with severance', async () => {
    const { L, NEW, OLD } = await setup();
    const r = mulberry32(4), base = L.getS();
    for (let n = 0; n < 60; n++) {
      const s = company(r, base);
      both(L, OLD, NEW, s, n, (x) => { x.fire!(s.team[0].id); L.ev("document.getElementById('fGo').onclick()"); },
        // one more month of pay is due now (audit 2026-12-24 PH-09; tests/engine/audit-law.test.ts)
        (o) => { o.modal = ''; for (const k of ['cash', 'pend', 'log', 'fin']) delete o.S[k]; });
    }
  }, 120_000);

  it('one-on-ones: concerns, options and every response', async () => {
    const { L, NEW, OLD } = await setup();
    const r = mulberry32(5), base = L.getS();
    for (let n = 0; n < 60; n++) {
      const s = company(r, base);
      for (const p of s.team) if (p.r === 'Junior Developer') p.k = Math.min(p.k, 2); // a skilled Junior has another market salary now (audit 2026-12-24 PH-03)
      for (const p of s.team) if (/\((PM|BA)\)/.test(p.r)) p.r = 'QA Engineer'; // PM and BA earn more now (PH-24)
      const p = pick(r, s.team as { id: string; m: number; s: number }[]);
      both(L, OLD, NEW, s, n, (x) => x.oneone!(p.id));
      if (p.m < 50 && p.s < 200_000) p.m = 50; // how well a raise fits an unhappy, underpaid person: audit 2026-12-25 PH2-14, tests/engine/audit2-low.test.ts
      for (const v of ['pay', 'chal', 'coach', 'support']) both(L, OLD, NEW, s, n, (x) => { x.oneone!(p.id); x.ooDo!({ dataset: { v } }, p.id); },
        (o) => { for (const q of o.S.team) { delete q.xp; delete q.xpC; } }); // coaching counts inside the monthly limit (audit 2026-12-25 PH2-01; tests/engine/audit2-money.test.ts)
    }
  }, 120_000);

  it('annual pay review: every raise and bonus', async () => {
    const { L, NEW, OLD } = await setup();
    const r = mulberry32(6), base = L.getS();
    for (let n = 0; n < 24; n++) {
      const s = company(r, base);
      s.cash += 5_000_000; // a bonus the company cannot pay is not offered (audit 2026-12-25 FN2-05)
      both(L, OLD, NEW, s, n, (x) => x.annualReview!(), 
        (o) => { o.modal = o.modal.replace(' class="kvt"', '').replace(/· การ์ดความรู้ \d+/, ''); }); // readable on a phone, same card count as the table above it (audit 2026-12-25 UI2-01, UI2-18) // the review pop-up itself
      for (const raise of [0, 3, 5, 8]) for (const bonus of [0, 0.5, 1, 2]) {
        both(L, OLD, NEW, s, n, (x) => {
          x.annualReview!();
          L.ev(`document.querySelector('input[name=aRaise][value="${raise}"]').checked=true;document.querySelector('input[name=aBonus][value="${bonus}"]').checked=true`);
          x.annualDo!();
        });
      }
    }
  }, 120_000);
});
