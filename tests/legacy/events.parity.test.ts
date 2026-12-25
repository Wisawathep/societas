// Event parity: the build just before events moved (legacy/index.v10.html) runs its own
// runEvent/evChoose/XEV; the same realm then runs today's src/legacy/game/13-events.js with
// ENGINE.xevTable/baseEvent (src/engine/events.ts + src/content/events.json). For every event
// and every choice on random companies, the whole game state, the event modal and the result
// modal must match, except the wording and order of the choices (see choices()). The pop-ups are React views now (src/ui/modals.tsx event/evResult): compared
// with reactInRealm().mbox().
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildOracle, clashPrelude, fnSource, reactInRealm, type BuildOracle } from './oracle-build';
import { EVENTS, baseEvent, baseText, xevTable } from '../../src/engine/events';
import { drawEvent } from '../../src/engine/month';
import * as ENGINE from '../../src/engine';
import { mulberry32, pick, type Rng } from '../../src/engine/rng';

const FILE13 = readFileSync(new URL('../../src/legacy/game/13-events.js', import.meta.url), 'utf8');
const XENV = "{rng:rnd,client:id=>CLIENTS[id],projName:id=>projName(id),money:n=>B(n),rp:x=>rp(x),repAdj:(x,s,w,v)=>repAdj(x,s,w,v),xcost:(l,a,p)=>xcost(l,a,p),learn:k=>learn(k),addRecv:(d,p,l,m)=>addRecv(d,p,l,m),genClient:(i,k)=>genClient(i,k),addLead:id=>addLead(id),blkSet:w=>blkSet(w),invPaid:r=>invPaid(r),abandon:(d,w)=>abandon(d,w),repAll:()=>repAll()}";

const ROLES = ['Project Manager (PM)', 'Business Analyst (BA)', 'System Analyst (SA)', 'Junior Developer', 'Senior Developer', 'DevOps Engineer', 'QA Engineer', 'Account Manager'];
const IDS = ['clinic', 'gov', 'factory', 'startup', 'district'];

/** A random company that makes most event conditions true some of the time. */
function company(r: Rng, base: any) {
  const s = JSON.parse(JSON.stringify(base));
  const ri = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  s.month = ri(3, 40);
  s.cash = ri(-200000, 3000000);
  s.ap = ri(0, 10);
  s.equity = r() < 0.3 ? 0.2 : 0;
  s.profile = { name: 'ParityCo', color: '#e0001b', office: 'cowork', ceo: pick(r, ['dev', 'sales', 'fin']), fund: 'save', len: 0, focus: 'gov' };
  s.plans = [{ strat: 'diff', gm: 40, rev: 400000, swot: {}, v: 1, m: 1 }];
  s.team = Array.from({ length: ri(2, 8) }, (_, i) => ({ id: 'p' + i, n: 'คน' + i, r: pick(r, ROLES), k: ri(1, 5), s: ri(20, 90) * 1000, m: ri(20, 95), tr: '', h: 1, tm: ri(1, 30), as: '' }));
  const ids = IDS.filter(() => r() < 0.7);
  s.deals = ids.map((id) => {
    const st = pick(r, ['won', 'won', 'won', 'proposed', 'lead']);
    const effort = ri(20, 60), d: any = { id, stage: st, price: ri(3, 30) * 100000, facts: Array.from({ length: ri(0, 6) }, (_, i) => 'f' + i), qs: [], meet: 1, wonM: ri(1, 10), term: pick(r, ['30/40/30', '50/50']) };
    if (st === 'proposed') d.decide = s.month + ri(-1, 2);
    if (st === 'won') {
      d.proj = { done: r() < 0.4 ? effort : ri(0, effort - 1), effort, q: ri(40, 95), start: s.month - ri(0, 6), planM: ri(2, 6), cost: r() < 0.3 ? d.price * 0.9 : ri(0, d.price / 2), ot: r() < 0.3, ms: [], rec: ri(0, d.price), debt: ri(0, 5) };
      if (r() < 0.4) d.ko = { acc: r() < 0.5 ? 'x' : '', scope: r() < 0.5 ? 'x' : '' };
      if (id === 'gov' || id === 'district') d.fineT = r() < 0.5 ? d.price * 0.12 : 0;
      if (r() < 0.3) d.crs = [{ m: 1, v: 'crq', e: 4 }];
    }
    return d;
  });
  for (const p of s.team) if (r() < 0.6 && s.deals.some((d: any) => d.stage === 'won')) p.as = pick<any>(r, s.deals.filter((d: any) => d.stage === "won")).id;
  s.recv = Array.from({ length: ri(0, 4) }, (_, i) => ({ id: pick(r, ids.length ? ids : IDS), l: 'ลูกค้า: งวดที่ ' + i, a: ri(1, 9) * 50000, v: 3500, wht: 1500, m: s.month + ri(-1, 3), no: 'INV' + i }));
  s.inv = s.recv.map((x: any) => ({ no: x.no, st: 'open' }));
  s.ma = s.deals.filter((d: any) => d.proj && d.proj.done >= d.proj.effort && r() < 0.5).map((d: any) => ({ id: d.id, fee: 20000, pts: 1, until: s.month + 6 }));
  s.years = r() < 0.5 ? [{ y: 1, pf: ri(-500000, 2000000) }] : [];
  s.leads = r() < 0.5 ? ['factory'] : [];
  s.poachId = s.team[0].id;
  if (r() < 0.5) { s.rb = { govs: 75, corp: 75, sme: 75, talent: 60, bank: 60 }; s.rm = []; }
  s.brokerId = 'gov';
  if (!s.deals.some((d: any) => d.id === 'gov')) s.deals.push({ id: 'gov', stage: 'bid', price: 2000000, facts: [] });
  if (!s.deals.some((d: any) => d.id === 'startup')) s.deals.push({ id: 'startup', stage: 'won', price: 600000, wonM: 1, facts: [], proj: { done: 5, effort: 30, q: 70 } });
  return s;
}

// event pop-ups are React views since the pop-up port: today's modal() and evMail() draw them
const POPUP_SRC = [fnSource('08-modal.js', 'modal'), fnSource('25-hybrid-business-sim-virtual-company.js', 'evMail'), fnSource('27-business-knowledge-compendium-applied-to.js', 'probeDo')].join('\n');
type Side = { runEvent(): void; evChoose(k: string, v: string): void; probeDo(k: string): void; XEV: any };
let realm: Awaited<ReturnType<typeof reactInRealm>>;

async function setup() {
  const L = await buildOracle('v10');
  realm ??= await reactInRealm(L);
  // AI client generation is async in the game; record calls instead so both sides stay in step
  L.ev("genClient=(a,k)=>{S.gc=(S.gc||[]).concat([[a,k??null]])}");
  // legacy names that collide with engine exports are renamed in the bundle, so eval sees the
  // engine's version (outflow(s)); give the new code the legacy zero-argument form
  (L.ev('window') as any).__E = ENGINE;
  const NEW = L.ev<Side>(`(()=>{const ENGINE=window.__E,UI=window.__UI;const XENV=${XENV};${POPUP_SRC}\nconst XEV=ENGINE.xevTable(()=>S,XENV);${clashPrelude(Object.keys(ENGINE))}\n\n${FILE13}\n;return {runEvent,evChoose,probeDo,XEV}})()`);
  const OLD = L.ev<Side>('({runEvent,evChoose,probeDo,XEV})');
  return { L, NEW, OLD };
}

/**
 * The choices are reworded and shuffled on purpose (review 2026-12-22 H2, LG-19; tests/engine/events.test.ts):
 * keep only which choices are offered, and which one the probe points to.
 */
function choices(html: string): string {
  const vs: string[] = [], label: Record<string, string> = {};
  return html.replace(/<button[^>]*data-act="ev"[^>]*>.*?<\/button>/gs, (b) => {
    const v = /data-v="([^"]*)"/.exec(b)![1]!;
    vs.push(v); label[/<b>(.*?)<\/b>/s.exec(b)![1]!] = v;
    return '';
  }).replace(/แนวทาง "(.*?)" น่าจะ/, (_, l: string) => `แนวทาง "${label[l]}" น่าจะ`) + vs.sort().join();
}
const snap = (L: BuildOracle) => {
  expect(realm.errors).toEqual([]);
  return JSON.parse(JSON.stringify({ S: L.getS(), modal: choices(realm.mbox()) }));
};

/** Income that now reaches the P&L (review 2026-12-22 LG-06): what the legacy result should have been. */
const REWORDED: Record<string, [string, string]> = {
  'startupcash/pause': ['งานหยุด คุณไม่เสียต้นทุนเพิ่มกับงานนี้', EVENTS.base.startupcash!.r.pause!],
  'estimate/tell': ['ลูกค้าไม่พอใจเล็กน้อย แต่ยอมแบ่งเฟส งานเพิ่ม 10%', 'ลูกค้าไม่พอใจเล็กน้อย แต่ยอมตัดงานบางส่วนไปเฟสหน้า เหลืองานเพิ่ม 10% จาก 20%'], // audit 2026-12-24 PH-19
  'estimate/cut': ['ตารางดูทันขึ้น', 'ข้ามการทดสอบไปครึ่งหนึ่ง งานเพิ่มแค่ 10% จาก 20% ตารางดูทันขึ้น'],
  'subcon/accept': ['(ตั้งสถานะคนที่ไปเป็นช่วยขาย เพื่อไม่ให้นับเป็นคนว่าง)', 'คนที่ไปถูกล็อกไว้กับงานนี้จนครบกำหนด แล้วจึงกลับมาว่าง'],
};
/**
 * Results that changed on purpose (review 2026-12-22 M2-M6, L7): the same change to the company,
 * other words. Compared without the pop-up, the log and the mail. Staying after an offer depends on
 * morale now (M16), so those two choices are only in tests/engine/content-rules.test.ts.
 */
const OTHER_WORDS = new Set(['poach/let', 'burnout/rest', 'burnout/bonus', 'burnout/push', 'cr/free', 'late/wait', 'late/call', 'investor/honest', 'investor/spin']);
/** Choices that now do what they say, and rules that pick the right project or invoice (audit 2026-12-24 EV-13, EV-10, EV-07, EV-09, EV-21, FN-17, PH-04; tests/engine/audit-rules.test.ts). */
const OTHER_RULE = new Set(['poach/counter', 'poach/talk', 'resign/counter', 'ipask/sell', 'sunk/nego', 'acquire/calc', 'acquire/quick', 'acquire/decline', 'cr/crq', 'cr/free', 'cr/later', 'late/fact', 'investor/raise', 'ipask/give', 'undercut/bundle', 'leavereq/shift', 'referral/fee', 'pocask/paid', 'pdpa/fix', 'uatdelay/push', 'uatdelay/clause', 'uatdelay/wait', 'estimate/absorb',
  'resign/let', 'leavereq/approve', // audit 2026-12-25 EV2-02: weekend work is the late project's only (tests/engine/audit2-money.test.ts)
  'subcon/accept', 'subcon/nego', // EV2-03: tests/engine/audit2-low.test.ts
  'weekend/pay', 'weekend/comp', 'weekend/none']); // PH-25 and EV-20: tests/engine/audit-low.test.ts
/** Events that happen in other cases now (audit 2026-12-24 EV-03, EV-08, EV-10, EV-20, R11): today's rule picks the case, the effects still match. */
const OTHER_CASE = new Set(['undercut', 'weekend', 'estimate', 'uatdelay', 'sunk', 'promote', 'leavereq', 'resign',
  'subcon', 'referral']); // developers only, private clients only (audit 2026-12-25 EV2-03, EV2-04)
function sameOutcome(k: string, v: string, a: any, b: any, note: string) {
  const id = `${k}/${v}`, bare = ({ S: { log, mail, ...S } }: any) => S;
  if (k === 'burnout') expect(bare(b.shown), note).toEqual(bare(a.shown)); // names a person of the team
  else if (k !== 'investor') /* another offer now: audit 2026-12-25 FN2-01 */ expect(b.shown, `${note} shown`).toEqual(a.shown);
  if (OTHER_WORDS.has(id)) expect(bare(b.after), note).toEqual(bare(a.after));
  else expect(b.after, note).toEqual(a.after);
}
/** Also the paused project that can start again, and the subcontract that locks its people (LG-14, LG-15). */
function booked(k: string, v: string, before: any, a: { shown?: any; after: any }) {
  if (k === 'estimate') { a.shown = JSON.parse(JSON.stringify(a.shown).replaceAll('ที่ประเมิน 40%', 'ที่ประเมิน 20%')); a.after = JSON.parse(JSON.stringify(a.after).replaceAll('ที่ประเมิน 40%', 'ที่ประเมิน 20%')); }
  // the story fits the moment it happens in (audit 2026-12-24 EV-20)
  if (k === 'late' || k === 'investor') a = JSON.parse(JSON.stringify(a).replaceAll('งวดที่ครบกำหนดยังไม่เข้า ฝ่ายบัญชีลูกค้าบอกว่า \\"รอรอบจ่ายเดือนหน้า', 'ฝ่ายบัญชีลูกค้าบอกว่างวดที่ใกล้ครบกำหนดจะจ่ายไม่ทัน \\"ต้องรอรอบจ่ายถัดไป').replaceAll('ครึ่งปีแล้ว ผลเป็น', 'ครึ่งปีที่ผ่านมา ผลเป็น'));
  const w = REWORDED[`${k}/${v}`];
  if (w) a.after = JSON.parse(JSON.stringify(a.after).replaceAll(w[0], w[1]));
  if (k === 'startupcash' && v === 'pause') a.after.S.deals.find((x: any) => x.id === 'startup').pausedM = before.month;
  const S = a.after.S, sold = S.recv.length > before.recv.length;
  if (k === 'ipask' && v === 'sell' && sold) {
    const d = S.deals.find((x: any) => x.id === S.recv[S.recv.length - 1].id);
    d.crV = (d.crV || 0) + d.price * 0.1;
  }
  if (k === 'pocask' && v === 'paid' && sold) S.pendRev = [[EVENTS.xev.pocask!.w!.recv!, 150000]];
  return a;
}

function play(L: BuildOracle, side: { runEvent(): void; evChoose(k: string, v: string): void }, s: any, ev: any, v: string, seed: number) {
  L.setS(JSON.parse(JSON.stringify(s)));
  L.getS().event = JSON.parse(JSON.stringify(ev));
  realm.sync();
  L.ev("document.getElementById('mbox').innerHTML='';document.getElementById('modal').classList.remove('open')");
  L.seed(seed);
  side.runEvent();
  const shown = snap(L);
  side.evChoose(ev.k, v);
  return { shown, after: snap(L) };
}

describe('events match the build before the port (legacy/index.v10.html)', () => {
  it('every long-play event: condition, target, text and each choice', async () => {
    const { L, NEW, OLD } = await setup();
    const base = L.getS();
    const r = mulberry32(5);
    let runs = 0;
    for (const k of Object.keys(EVENTS.xev)) {
      if (k === 'govcr') continue; // new event (review 2026-12-22 LG-16; tests/engine/money-rules.test.ts)
      let hits = 0;
      for (let n = 0; n < 400 && hits < 6; n++) {
        const s = company(r, base);
        L.setS(JSON.parse(JSON.stringify(s)));
        const TAB = OTHER_CASE.has(k) ? NEW : OLD;
        const okOld = !!TAB.XEV[k].c();
        L.setS(JSON.parse(JSON.stringify(s)));
        expect(!!NEW.XEV[k].c(), `${k} condition`).toBe(okOld);
        if (!okOld) continue;
        hits++;
        // target (some targets mark the deal, so compare state too)
        const seed = 1000 + n;
        L.setS(JSON.parse(JSON.stringify(s))); L.seed(seed);
        const ev: any = { k }; if (TAB.XEV[k].t) ev.t = TAB.XEV[k].t();
        const sOld = JSON.stringify(L.getS());
        L.setS(JSON.parse(JSON.stringify(s))); L.seed(seed);
        const ev2: any = { k }; if (NEW.XEV[k].t) ev2.t = NEW.XEV[k].t();
        expect(ev2, `${k} target`).toEqual(ev);
        expect(JSON.stringify(L.getS())).toBe(sOld);
        const s1 = JSON.parse(sOld);
        for (const [v] of EVENTS.xev[k]!.o) {
          if (OTHER_RULE.has(`${k}/${v}`)) continue;
          if (k === 'sunk' && v === 'stop') continue; // closes the contract in full now (LG-13; tests/engine/money-rules.test.ts)
          const a = booked(k, v, s1, play(L, OLD, s1, ev, v, seed + 7)) as ReturnType<typeof play>, b = play(L, NEW, s1, ev, v, seed + 7);
          expect(b.shown, `${k} shown`).toEqual(a.shown);
          expect(b.after, `${k}/${v}`).toEqual(a.after);
          runs++;
        }
      }
      expect(hits, `${k} never happened in the random companies`).toBeGreaterThan(0);
    }
    expect(runs).toBeGreaterThan(150);
  }, 120_000);

  it('the eight base events: text and each choice', async () => {
    const { L, NEW, OLD } = await setup();
    const base = L.getS();
    const r = mulberry32(9);
    for (const k of Object.keys(EVENTS.base)) {
      for (let n = 0; n < 12; n++) {
        const s = company(r, base);
        if (k === 'late') s.recv = s.recv.filter((x: any) => x.id !== 'startup'); // never about a startup's invoice now (R10)
        if (k === 'cr') s.deals = s.deals.filter((d: any) => d.id !== 'district'); // private clients only now (LG-16)
        for (const [v] of EVENTS.base[k]!.o) {
          if (OTHER_RULE.has(`${k}/${v}`)) continue;
          const a = booked(k, v, s, play(L, OLD, s, { k }, v, 77 + n)) as ReturnType<typeof play>, b = play(L, NEW, s, { k }, v, 77 + n);
          sameOutcome(k, v, a, b, `${k}/${v}`);
        }
      }
    }
  }, 120_000);

  it('the Cynefin probe on Complex events, then each choice', async () => {
    const { L, NEW, OLD } = await setup();
    const base = L.getS();
    const r = mulberry32(21);
    const complex = Object.keys(L.ev<Record<string, string[]>>('EVTAG')).filter((k) => L.ev<(k: string) => boolean>('isCx')(k) && (EVENTS.xev[k] || EVENTS.base[k]));
    expect(complex.length).toBeGreaterThan(4);
    const probe = (side: Side, s: any, ev: any, v: string, seed: number) => {
      L.setS(JSON.parse(JSON.stringify(s)));
      L.getS().event = JSON.parse(JSON.stringify(ev)); L.getS().ap = 5; L.getS().profile.mode = 'guided';
      realm.sync();
      L.ev("document.getElementById('mbox').innerHTML='';document.getElementById('modal').classList.remove('open')");
      L.seed(seed);
      side.runEvent(); side.probeDo(ev.k);
      const shown = snap(L);
      delete shown.S.probe.v; // which choice the probe pointed to: kept since review F8
      side.evChoose(ev.k, v);
      return { shown, after: snap(L) };
    };
    let n = 0;
    for (const k of complex) {
      for (let i = 0; i < 40 && n < 200; i++) {
        const s = company(r, base);
        L.setS(JSON.parse(JSON.stringify(s)));
        const TAB = OTHER_CASE.has(k) ? NEW : OLD;
        if (EVENTS.xev[k] && !TAB.XEV[k].c()) continue;
        L.setS(JSON.parse(JSON.stringify(s))); L.seed(i);
        const ev: any = { k }; if (EVENTS.xev[k] && TAB.XEV[k].t) ev.t = TAB.XEV[k].t();
        const s1 = JSON.parse(JSON.stringify(L.getS()));
        for (const [v] of (EVENTS.xev[k] ?? EVENTS.base[k])!.o) {
          if (OTHER_RULE.has(`${k}/${v}`)) continue;
          const a = booked(k, v, s1, probe(OLD, s1, ev, v, 300 + i)) as ReturnType<typeof probe>, b = probe(NEW, s1, ev, v, 300 + i);
          expect(a.shown.modal, `${k} probe shown`).toContain('ผลการทดลองเล็กๆ');
          sameOutcome(k, v, a, b, `${k}/${v} probe`);
          n++;
        }
        break;
      }
    }
    expect(n).toBeGreaterThan(10);
  }, 120_000);

  it('the monthly draw picks the same event with either table', async () => {
    const { L, NEW, OLD } = await setup();
    const base = L.getS();
    const r = mulberry32(13);
    for (let n = 0; n < 300; n++) {
      const s = company(r, base);
      const rng = L.ev('rnd'), client = L.ev<any>('(id)=>CLIENTS[id]');
      const same = (x: object) => Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'govcr' && !OTHER_CASE.has(k)));
      L.setS(JSON.parse(JSON.stringify(s))); L.seed(n);
      drawEvent(L.getS(), { rng, client }, same(OLD.XEV));
      const a = JSON.stringify(L.getS());
      L.setS(JSON.parse(JSON.stringify(s))); L.seed(n);
      drawEvent(L.getS(), { rng, client }, same(NEW.XEV));
      expect(JSON.stringify(L.getS())).toBe(a);
    }
  }, 120_000);
});
