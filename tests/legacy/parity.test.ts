import { describe, expect, it } from 'vitest';
import { legacy, oneWordIn } from './oracle';
import { bidBond, cit, ewhtOn, severanceMonths, ssoCap, whtRate } from '../../src/engine/tax';
import { cal, mLab, yr } from '../../src/engine/calendar';
import { fresh } from '../../src/engine/state';
import { parseState, summarize } from '../../src/engine/save';

const L = legacy();
const months = Array.from({ length: 120 }, (_, i) => i + 1);

describe('parity with legacy v9.1', () => {
  it('calendar', () => {
    for (const m of months) expect([cal(m), yr(m), mLab(m)]).toEqual([L.cal(m), L.yr(m), L.mLab(m)]);
  });
  it('CIT and bid bond over a range of amounts', () => {
    for (let x = -100_000; x <= 12_000_000; x += 37_337) {
      expect(cit(x)).toBeCloseTo(L.cit(x), 6);
      expect(bidBond(x)).toBeCloseTo(L.bidBond(x), 6);
    }
  });
  it('severance by tenure', () => {
    for (let t = 0; t <= 300; t++) expect(severanceMonths(t)).toBe(L.sevM(t));
  });
  it('SSO cap, e-WHT and WHT rate by month', () => {
    for (const m of months) {
      L.setS({ ...L.fresh(), month: m });
      expect(ssoCap(m)).toBe(L.ssoCap());
      expect(ewhtOn(m)).toBe(L.ewhtOn());
      for (const type of ['priv', 'gov', 'govs', 'corp'])
        for (const e of [true, false]) expect(whtRate(type, e, m)).toBe(L.whtR({ ewht: e }, { type }));
    }
  });
  it('fresh state matches', () => {
    expect(fresh()).toEqual(JSON.parse(JSON.stringify(L.fresh())));
  });
  it('save summary and role migration match', () => {
    const s = { ...fresh(), month: 7, cash: 1234.6, profile: { name: 'BotCo', color: '#e0001b', len: 36 },
      team: [{ id: 'a', n: 'A', r: 'Mid Developer', k: 4, s: 50000, m: 70 }, { id: 'b', n: 'B', r: 'QA Tester', k: 2, s: 30000, m: 70 }] };
    L.setS(JSON.parse(JSON.stringify(s)));
    const { at: _a, ...mine } = summarize(s as never);
    const { at: _b, ...theirs } = L.slotSum();
    expect(mine).toEqual(theirs);
    const parsed = parseState(JSON.stringify(s))!;
    expect(parsed.team.map((p) => p.r)).toEqual(L.migrate(JSON.parse(JSON.stringify(s))).team.map((p: { r: string }) => p.r));
  });
});

describe('sales parity with legacy v9.1', () => {
  it('e-Bidding outcome matches govResult for the same random draws', async () => {
    const { evaluateBids, govQuality } = await import('../../src/engine/sales');
    const { mulberry32 } = await import('../../src/engine/rng');
    let wins = 0;
    for (let k = 0; k < 300; k++) {
      const r = mulberry32(1000 + k);
      const budget = 1_000_000 + Math.floor(r() * 9_000_000), w = [1, 0.7, 0.5][k % 3]!, nComp = 2 + (k % 4);
      const price = Math.round(budget * (0.75 + r() * 0.3)), qualLvl = k % 3, facts = k % 7, gov = k % 2 === 1;
      const id = 'tparity' + k;
      L.CLIENTS[id] = { name: 'หน่วยงานทดสอบ: ระบบ', who: 'ผอ.', type: 'gov', budget, nComp, w, eff: 30, hid: 5, months: 6, reqV: 0, facts: {}, tor: {} };
      L.setS({ ...L.fresh(), month: 5, cash: 1e7, bonds: 1e6, profile: { name: 'P', focus: gov ? 'gov' : 'sme', ceo: 'dev', office: 'cowork', len: 36 }, team: [], deals: [], hist: [], years: [], plans: [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }] });
      const d: any = { id, stage: 'bid', price, qual: qualLvl, facts: Array.from({ length: facts }, (_, i) => 'f' + i), way: 'jv' };
      L.getS().deals.push(d);
      const sme = L.smeGov(price);
      L.seed(77 + k);
      L.govResult(d);
      const q0 = govQuality({ qual: qualLvl, facts, govFocus: gov, sa: false, pm: false, ux: false, hasReference: false }) + (qualLvl ? 0 : 6); // no extra effort on the proposal: 6 points less now (audit 2026-12-25 SG2-06)
      const mine = evaluateBids({ price, budget, nComp, w, q0, cheat: false, sme }, mulberry32(77 + k));
      expect(mine.won, `tender ${k}`).toBe(d.stage === 'won');
      if (mine.won) wins++;
    }
    expect(wins).toBeGreaterThan(20);
    expect(wins).toBeLessThan(280);
  });
});

describe('learning card content matches legacy', () => {
  it('has the same cards and groups in the same order', async () => {
    const { CARDS, CARD_GROUPS } = await import('../../src/content/cards');
    const { CHANGED_CARDS, NEW_CARDS } = await import('./changed-cards');
    expect(Object.keys(CARDS)).toEqual([...Object.keys(L.CARDS), ...Object.keys(NEW_CARDS)]);
    for (const [k, c] of Object.entries(CARDS)) {
      if (k in NEW_CARDS) continue;
      if (k in CHANGED_CARDS) expect(c, `${k} is listed as changed`).not.toEqual(JSON.parse(JSON.stringify(L.CARDS[k])));
      else expect(JSON.parse(JSON.stringify(L.CARDS[k])), k).toEqual(c);
    }
    expect(Object.entries(CARD_GROUPS)).toEqual(Object.entries(L.CGN));
  });
});

describe('personal income tax estimate matches legacy', () => {
  it('for salaries 0-400k a month across the SSO cap years', async () => {
    const { personalIncomeTax } = await import('../../src/engine/tax');
    for (const month of [1, 12, 37, 40, 72, 76, 120]) {
      const s: any = fresh(); s.month = month; L.setS(s);
      for (let sal = 0; sal <= 400000; sal += 1750) expect(personalIncomeTax(sal * 12, month)).toBe(L.pit(sal * 12));
    }
  });
});

describe('weighted pipeline matches legacy wPipe', () => {
  it('on random deal lists', async () => {
    const { weightedPipeline } = await import('../../src/engine/sales');
    const { mulberry32, pick } = await import('../../src/engine/rng');
    const r = mulberry32(11), ids = [...Object.keys(L.CLIENTS), 'gone'];
    const stages = ['lead', 'qual', 'met', 'proposed', 'tor', 'prep', 'bid', 'won', 'lost', 'ko'];
    for (let k = 0; k < 500; k++) {
      const s: any = fresh();
      s.deals = Array.from({ length: Math.floor(r() * 8) }, () => ({ id: pick(r, ids), stage: pick(r, stages), ...(r() < 0.5 ? { price: Math.floor(r() * 5e6) } : {}) }));
      L.setS(JSON.parse(JSON.stringify(s)));
      expect(weightedPipeline(s.deals, L.CLIENTS)).toBeCloseTo(L.wPipe(), 6);
    }
  });
});

describe('Side Story content matches legacy', () => {
  it('roles, chapters, project sims and actions in the same order', async () => {
    const { content } = await import('../../src/content/side');
    // L10: the cards got new sources, so `src` is left out on both sides
    const c = oneWordIn(content()), plain = (x: unknown) => JSON.parse(JSON.stringify(x, (k, v) => (k === 'src' ? undefined : v)));
    // SIMS[id].tx holds the sim texts that were inline in the legacy code (checked by sim.parity.test.ts)
    const noTx = (x: Record<string, object>) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, { ...v, tx: undefined }]));
    // SSCH also holds the story chapters added later (ARCS.json); the legacy chapters come first
    const legacyOnly = (x: Record<string, unknown>) => Object.fromEntries(Object.entries(x).filter(([k]) => k in L.SSCH));
    // review findings S1 and S3 rewrote the texts of the legacy chapters: ids, costs, points,
    // meters, cards and the shape stay as they were
    const TEXT = new Set(['brief', 'l', 'f', 'h', 'say', 'r', 'end']);
    const noText = (x: unknown): unknown => Array.isArray(x) ? x.map(noText)
      : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, TEXT.has(k) && k !== 'cards' ? typeof v : noText(v)])) : x;
    // later fact corrections: who approves a contract change (pm_change card), PDPA consent (S15)
    type Pm = { pm1: { cards: Record<string, { th: string; use: string }> } };
    const card = (x: unknown) => (x as Pm).pm1.cards.pm_change!;
    Object.assign(card(L.SSCH), { th: card(c.SSCH).th, use: card(c.SSCH).use });
    type Ba = { ba_p1: { needs: { id: string; f: string }[] } };
    const n9 = (x: unknown) => (x as Ba).ba_p1.needs.find((n) => n.id === 'n9')!;
    n9(L.SIMS).f = n9(c.SIMS).f;
    // M12, M13, M15, SLA wording: one more probe in the chapters where every probe fitted the time,
    // a third open choice in ops1, and a rollback that only works when it was repaired
    const X = L.SSCH as Record<string, any>, Y = c.SSCH as Record<string, any>;
    for (const id of ['sa1', 'dev1', 'ops1', 'qa1', 'am1']) { expect(Y[id].probes).toHaveLength(X[id].probes.length + 1); X[id].probes.push(Y[id].probes.at(-1)); }
    X.ops1.sc[1].o[0].gets = 'rbfix'; X.ops1.sc[1].o.push(Y.ops1.sc[1].o[3]); X.ops1.sc[2].o[1].need = 'rbfix';
    X.ops1.cards.ops_budget.th = Y.ops1.cards.ops_budget.th;
    X.ux1.sc[2].o[2] = Y.ux1.sc[2].o[2];
    // the work flow map and the raw material of the BA chapters are new (tests/engine/domain.test.ts)
    delete Y.ba1.map; delete Y.ba1.mat;
    // audit 2026-12-24: endings and openings that follow the player's choices (SS-01, SS-02: tests/engine/side-audit.test.ts)
    for (const id of Object.keys(X)) { delete Y[id].endIf; delete Y[id].endAlt; Y[id].sc.forEach((s: { alt?: unknown }, i: number) => { if (!X[id].sc[i].alt) delete s.alt; }); }
    for (const k of ['SSR', 'SSORDER', 'SSCH', 'SIMS', 'SACT'] as const) {
      const v = k === 'SIMS' ? noTx(c[k] as Record<string, object>) : k === 'SSCH' ? legacyOnly(c[k]) : c[k];
      if (k === 'SSCH') expect(noText(plain(v))).toEqual(noText(plain(L[k]))); else expect(plain(v)).toEqual(plain(L[k]));
      expect(Object.keys(v)).toEqual(Object.keys(L[k]));
    }
    expect(Object.keys(c.SSCH).slice(0, 8)).toEqual(Object.keys(L.SSCH));
  });
});
