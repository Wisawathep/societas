// Month-end steps outside finance and projects: maintenance billing, morale and utilization,
// bid deadlines, outcome scores, experience growth, the start of the next month (AP, tender
// schedule, leavers, inbound leads, phase-2 offers, per-month flags) and the monthly event
// draw. Ported from legacy `endMonth` in the same order, including every RNG draw, so the
// legacy function now only orchestrates these steps and shows the month summary.
//
// Systems not ported yet (mail, log, learning cards, directives, client catalogue, extra
// events) come in through MonthEnv, so the legacy game passes its own functions and tests
// can pass fakes.
import { CFG } from './config';
import { cal, yr } from './calendar';
import { clamp, type Rng } from './rng';
import { whtRate } from './tax';
import { outflow, type MonthClose, type Receivable, type YearRow } from './finance';
import { burnoutDue, lateInvoice } from './events';
import { investXp } from './org';
import { LIB } from './library';
import { activeDeals, avgMorale, closeOut, misfit, type Client, type Deal, type Ma, projectV, runningMa } from './projects';
import { MONTH_XP, growSkill, pickLeaver } from './people';
import { repSegment } from './reputation';
import type { Employee, GameState } from './state';
import officeJson from '../content/legacy/OFFICE.json';

const OFFICE = officeJson as Record<string, { m: number }>;

export interface MonthEnv {
  rng: Rng;
  client(id: string): Client | undefined;
  /** Directive switched on this month (legacy `dirOn`). */
  dirOn(k: string): boolean;
  repAdj(x: number, who: string, why: string): void;
  outc(k: string, v: number): void;
  log(msg: string): void;
}

type Line = [string, number];
const deals = (s: GameState) => s.deals as unknown as Deal[];
const has = (s: GameState, r: string) => s.team.some((p) => p.r === r);
const deal = (s: GameState, id: string) => deals(s).find((d) => d.id === id);
const num = (x: unknown) => (typeof x === 'number' ? x : 0);
const isGov = (e: MonthEnv, d: Deal) => e.client(d.id)?.type === 'gov';
/** Random whole number a..b, same draw as legacy `ri`. */
export const randInt = (rng: Rng, a: number, b: number) => a + Math.floor(rng() * (b - a + 1));

// ---------- maintenance (MA) ----------

/** Bill every paid MA contract (revenue now, receivable next month) and roll the SLA incident. */
export function billMaintenance(s: GameState, c: MonthClose, e: MonthEnv) {
  for (const m of runningMa(s).filter((x) => x.fee > 0)) {
    const cl = e.client(m.id)!;
    const w = whtRate(cl.type, !!deal(s, m.id)?.ewht, s.month);
    // work nobody did is not paid (audit 2026-12-24 PH-07)
    const fee = m.fee * (1 - num(m.miss));
    if (num(m.miss) > 0.01) c.lines.push([`${cl.who} จ่ายค่า MA แค่ ${Math.round(100 - num(m.miss) * 100)}% เพราะทีมดูแลระบบไม่ครบตามสัญญา`, 0]);
    if (!fee) continue;
    c.rev += fee;
    (s.recv as Receivable[]).push({ id: m.id, l: `${cl.who}: ค่า MA`, a: fee * (1 - w), v: fee * CFG.VAT, wht: fee * w, m: s.month + 1 });
    if (m.sla && e.rng() < 0.2) {
      if (has(s, 'DevOps Engineer')) c.lines.push([`ระบบ ${cl.who} มีปัญหา ทีม DevOps แก้ทันตาม SLA`, 0]);
      else {
        const f = m.fee * 0.1;
        s.cash -= f; c.cost += f;
        e.repAdj(-1, m.id, 'ระบบลูกค้าล่ม แก้ไม่ทัน SLA');
        c.lines.push([`ระบบ ${cl.who} ล่ม แก้ไม่ทัน SLA ถูกหักค่าบริการ 10%`, -f]);
      }
    }
  }
}

// ---------- people ----------

/** Monthly morale change for one person: billable work +1 (OT −8), training +3, sales 0, bench −2. */
export function moraleDelta(s: GameState, p: Employee, act: readonly Deal[]): number {
  const pd = act.find((d) => d.id === p.as);
  const teach = s.team.filter((x) => x.tr === 'สอนเก่ง').length;
  const office = OFFICE[String(s.profile?.office)]?.m ?? 0;
  return (pd ? (pd.proj!.ot ? -8 : 1) : p.as === 'train' ? 3 : p.as === 'sales' ? 0 : -2) + office + teach - (p.tr === 'ย้ายงานบ่อย' ? 2 : 0);
}

/** People on billable work: on a project that moves this month. One with only an account manager stands still (audit 2026-12-25 UI2-02). */
export function billable(s: GameState, act: readonly Deal[]): { busy: number; util: number } {
  const moving = new Set(act.filter((d) => projectV(s, d) > 0).map((d) => d.id)), busy = s.team.filter((p) => moving.has(p.as ?? '')).length;
  return { busy, util: s.team.length ? Math.round((busy / s.team.length) * 100) : 0 };
}
/** Tenure, billable months and morale for everyone; returns utilization. */
export function teamMonth(s: GameState, act: readonly Deal[]): { busy: number; util: number } {
  const ds = s.team.map((p) => moraleDelta(s, p, act)), use = billable(s, act);
  s.team.forEach((p, i) => {
    const pd = act.find((d) => d.id === p.as);
    p.tm = num(p.tm) + 1;
    if (pd) p.bm = num(p.bm) + 1;
    p.m = clamp(p.m + ds[i]!, 0, 100);
  });
  return use;
}

/** OT is per month; people on a finished project go back to the bench. */
export function releaseFinished(s: GameState, act: readonly Deal[]) {
  for (const d of act) {
    if (d.proj!.ot) d.otM = s.month; // the weekend event asks about it next month (audit 2026-12-24 EV-03)
    d.proj!.ot = false;
    if (d.proj!.done >= d.proj!.effort) for (const p of s.team) if (p.as === d.id) { p.as = ''; p.wk = s.month; }
  }
}

/** Work experience: each month on a won deal, the month of delivery too (audit 2026-12-24 PH-13), is 1 XP, plus the quarter's investment in the team; 10 XP = +1 skill (max 5). */
export function gainExperience(s: GameState, e: Pick<MonthEnv, 'log'>) {
  for (const p of s.team) {
    const all = (p.wk === s.month || deals(s).some((d) => d.id === p.as && d.stage === 'won') ? 1 : 0) + investXp(s);
    const got = Math.min(all, p.xpC === s.month ? 1 : MONTH_XP); // coaching gave this month's other points (PH2-01)
    if (!got) continue;
    p.xp = num(p.xp) + got;
    if (num(p.xp) >= 10 && p.k < 5) {
      p.xp = 0;
      const up = growSkill(s, p)!;
      e.log(`${p.n} เก่งขึ้นจากประสบการณ์ทำงานจริง ทักษะเป็น ${p.k}/5${up.senior ? ' ทำงานระดับ Senior แล้ว ควรปรับเงินเดือนให้ใกล้ตลาดก่อนบริษัทอื่นมาชวน' : ''}`);
    }
  }
}

/** People whose notice period ended leave the company. */
export function dropLeavers(s: GameState, e: Pick<MonthEnv, 'log'>) {
  s.team = s.team.filter((p) => {
    if (p.leaving && num(p.leaving) <= s.month) { e.log(`${p.n} ทำงานวันสุดท้ายแล้ว`); return false; }
    return true;
  });
}

/** Bonus morale fades over 3 months (legacy bonusFade). */
export function bonusFade(s: GameState) {
  const b = s.bonusFade as { m: number; a: number } | null | undefined;
  if (!b) return;
  const own = s.team.some((p) => p.bf !== undefined); // older saves have one amount for everyone
  if (s.month - b.m > 3) { s.bonusFade = null; for (const p of s.team) delete p.bf; return; }
  for (const p of s.team) p.m = clamp(p.m - (own ? num(p.bf) : b.a) / 3, 0, 100);
}

// ---------- sales ----------

/** Government bids decided this month (results come from the bid evaluation). */
export const bidsDecided = (s: GameState, e: Pick<MonthEnv, 'client'>) =>
  deals(s).filter((x) => isGov(e as MonthEnv, x) && x.stage === 'bid' && x.decide === s.month);

/** Tenders whose submission deadline passed before the company bid are lost. */
export function missedDeadlines(s: GameState, lines: Line[], e: Pick<MonthEnv, 'client'>, projName: (id: string) => string) {
  for (const x of deals(s).filter((x) => isGov(e as MonthEnv, x) && ['tor', 'prep'].includes(x.stage) && x.close && num(x.close) <= s.month)) {
    x.stage = 'lost'; x.nogo = true;
    lines.push([`หมดเวลายื่นซอง: ${projName(x.id)}`, 0]);
  }
}

/** Chance per month that the startup client closes down while it is at risk. */
export const STARTUP_BUST = 0.12;
/**
 * The startup client may run out of money from 3 months after winning until 3 months after
 * delivery, whatever the payment terms (audit 2026-12-24 SG-04). Then its project, invoices and MA all end (review 2026-12-22
 * LG-22). Returns true in the month it closes down.
 */
export function startupBust(s: GameState, e: Pick<MonthEnv, 'rng' | 'client'>, lines: Line[]): boolean {
  const st = deal(s, 'startup');
  if (!st || st.stage !== 'won' || st.shut) return false;
  if (!st.bust && s.month >= num(st.wonM) + 3 && e.rng() < STARTUP_BUST && s.month <= num(st.doneM ?? s.month) + 3) st.bust = true;
  const c = e.client('startup');
  if (!st.bust || !st.proj || !c) return false;
  st.shut = 1; st.maDone = true;
  if (!st.termd) closeOut(s, st, c, 'หนี้สูญจากสตาร์ทอัพที่ปิดตัว'); // a stopped contract was settled then (audit 2026-12-24 FN-02)
  s.ma = ((s.ma as Ma[] | undefined) ?? []).filter((m) => m.id !== 'startup');
  lines.push([`${c.name}: สตาร์ทอัพปิดตัว งานและสัญญาดูแลระบบจบลง เงินที่ค้างเก็บไม่ได้ ทีมกลับมาว่าง`, 0]);
  return true;
}

/** People on sales count 1 (BA and AM count 2), less the time spent on the code library (audit 2026-12-25 PH2-14), capped at 3; subcontracted staff don't sell. */
export const salesPower = (s: GameState) => {
  const sub = s.sub as { ids?: string[] } | null | undefined;
  return Math.min(3, s.team.filter((p) => p.as === 'sales' && !(sub && (sub.ids ?? []).includes(p.id))).reduce((a, p) => a + (p.r === 'Business Analyst (BA)' || p.r === 'Account Manager' ? 2 : 1) * (s.libOwn === p.id ? 1 - LIB.time : 1), 0));
};

const OPEN = ['lead', 'qual', 'met', 'proposed', 'tor', 'prep', 'bid'];

/** Chance of a new inbound lead: reputation, sales people, age, Q3 budgets, marketing. */
export const inboundChance = (s: GameState, dirOn: (k: string) => boolean) =>
  Math.min(1, 0.2 + Math.max(repSegment(s, 'corp'), repSegment(s, 'sme')) / 31) * // nobody calls a company with a bad name (audit 2026-12-24 BL-02)
  clamp(0.12 + (Math.max(repSegment(s, 'corp'), repSegment(s, 'sme')) - 40) / 200 + salesPower(s) * 0.1 + (s.month > 12 ? 0.06 : 0) + ([7, 8, 9].includes(cal(s.month)) ? 0.08 : 0) + (dirOn('mkt') ? 0.15 : 0) + ((s.growth as { k?: string } | null)?.k === 'pen' ? 0.08 : 0), 0.05, 0.6);

/** Months in which a government-focused company is offered a direct-award job. */
export const GOV_START: readonly number[] = [2, 4, 6, 8, 11];

/** From month 3, with fewer than 4 open deals, a lead may come in by itself. */
export function rollInbound(s: GameState, e: Pick<MonthEnv, 'rng' | 'dirOn'>) {
  const open = deals(s).filter((d) => OPEN.includes(d.stage)).length;
  // marketing paid for in a month with no room for a lead works in the next one (audit 2026-12-24 EV-14)
  const room = s.month > 2 && open < 4, mkt = e.dirOn('mkt');
  const pr = inboundChance(s, (k) => (k === 'mkt' ? mkt || !!s.mktDue : e.dirOn(k)));
  if (room) delete s.mktDue; else if (mkt) s.mktDue = 1;
  if (room && e.rng() < pr) s.inbound = s.inbound || true; // a lead from a market experiment keeps its segment
  // A company set up for government work gets small direct-award jobs early on: e-Bidding pays late
  // and locks the bond, so it cannot live on tenders alone (review 2026-12-22 LG-09)
  if (typeof s.inbound !== 'string' && s.profile?.focus === 'gov' && GOV_START.includes(s.month)) s.inbound = 'govs';
}

/** Delivered clients may ask for phase 2 (10% a month × quality, ×2 with the farming directive). */
export function phase2Offers(s: GameState, e: Pick<MonthEnv, 'rng' | 'dirOn'>, phase2: (d: Deal) => void) {
  for (const d of deals(s).filter((d) => d.stage === 'won' && d.proj && d.proj.done >= d.proj.effort && !d.termd && !d.bust && d.id !== 'gov' && !misfit(d) && num(d.rep2) < 2)) {
    if (!deals(s).some((x) => x.parent === d.id && !['won', 'lost'].includes(x.stage)) && s.month - (d.doneM || s.month) >= 2 && e.rng() < (0.1 * d.proj!.q) / 80 * (e.dirOn('farm') ? 2 : 1)) phase2(d);
  }
}

// ---------- outcome scores ----------

/** Outcome scores (finance runway, utilization, morale) and the low-runway month count. */
/** Everyone booked is no waste in a team of up to 4 that works no overtime (audit 2026-12-24 PH-20); the switch is off again by now, `otM` remembers it (audit 2026-12-25 PH2-10). */
const fullButFine = (s: GameState, util: number) => util > 90 && s.team.length <= 4 && !deals(s).some((d) => d.otM === s.month || d.proj?.ot);

export function scoreOutcomes(s: GameState, util: number, outc: (k: string, v: number) => void) {
  const o = outflow(s), rw = o ? s.cash / o : 9;
  if (rw < 2) s.lowRw = num(s.lowRw) + 1;
  outc('fin', rw >= 3 ? 80 : rw >= 1.5 ? 50 : 20);
  outc('ops', (util >= 60 && util <= 90) || fullButFine(s, util) ? 80 : util >= 40 ? 55 : 30);
  outc('people', avgMorale(s));
}

// ---------- next month ----------

/** Turn the page: next month, fresh action points (one less with the diversification growth). */
export function nextMonth(s: GameState) {
  // what was billed while closing the month carries that month, not the next one (audit 2026-12-24 FN-07)
  for (const r of s.recv as Receivable[]) if (!r.no) r.im ??= s.month;
  s.month++;
  s.ap = CFG.AP - ((s.growth as { k?: string } | null)?.k === 'div' ? 1 : 0);
}

/** Every October, schedule two tenders for the next fiscal year; returns true when one opens now. */
export function tenderDue(s: GameState, rng: Rng): boolean {
  if (cal(s.month) === 10) s.tsched = ((s.tsched as number[]) ?? []).concat([s.month + randInt(rng, 1, 4), s.month + randInt(rng, 5, 9)]);
  const t = (s.tsched as number[] | undefined) ?? [];
  if (!t.includes(s.month)) return false;
  s.tsched = t.filter((m) => m !== s.month);
  return true;
}

/** Per-month CEO flags reset; staffing snapshot for the newcomer (Brooks) rule; bonus fades. */
export function resetMonth(s: GameState) {
  s.managed = []; s.free = 0; s.freeUsed = false; s.freeTo = null; s.rest = false;
  s.asSnap = Object.fromEntries(s.team.map((p) => [p.id, p.as || '']));
  bonusFade(s);
  // names of people who did not join are free again (audit 2026-12-24 PH-14)
  // the year's record shows the company after its last month (audit 2026-12-24 BL-05)
  const Y = cal(s.month) === 1 ? (s.years as YearRow[] | undefined)?.at(-1) : undefined;
  if (Y && Y.y === yr(s.month - 1)) { Y.team = s.team.length; Y.rep = s.rep; }
  s.used = [...s.team, ...((s.market as { n: string }[] | undefined) ?? [])].map((p) => p.n);
}

// ---------- events ----------

/** The investor looks at the results in month 7 and then every half year (audit 2026-12-25 FN2-01: months 6 and 7 both had a meeting). */
export const investorDue = (month: number): boolean => month === 7 || (month >= 12 && month % 6 === 0);

export interface ExtraEvent { c(): unknown; t?(): unknown }
export interface EventPick { k: string; t?: unknown }

/**
 * The month's event (legacy end of endMonth): a forced government-term event, the investor
 * meeting (month 7, then every half year from month 12, with equity), a worn-out team (at most every 3 months; it used to hide
 * everything else, audit 2026-12-24 PH-01), or a 75% draw from every event whose condition holds.
 * Events seen in the last 10 months are skipped. Sets s.event and the flags the event needs.
 */
export function drawEvent(s: GameState, e: Pick<MonthEnv, 'rng' | 'client'>, xev: Readonly<Record<string, ExtraEvent>>) {
  if (s.event) return;
  const pool: string[] = [];
  const star = s.team.filter((p) => !p.leaving).sort((a, b) => b.k - a.k)[0]; // who has resigned is not poached (audit 2026-12-25 PH2-11)
  const st = deal(s, 'startup');
  if (star && s.month >= 3 && !(s.poached && s.month - num(s.poachM) < 12)) pool.push('poach');
  // change requests on government contracts are a different event (govcr; review 2026-12-22 LG-16)
  if (s.month - ((s.evSeen as Record<string, number> | undefined)?.cr ?? -9) >= 3 && deals(s).some((d) => d.stage === 'won' && !e.client(d.id)?.type.startsWith('gov') && d.proj && d.proj.done < d.proj.effort)) pool.push('cr');
  if (lateInvoice(s) && !(has(s, 'Account Manager') && e.rng() < 0.5)) pool.push('late');
  if (st && st.stage === 'won' && !st.evented && !st.bust && !st.termd && s.month >= num(st.wonM) + 2) { pool.push('startupcash'); pool.push('startupcash'); }
  const ds = deal(s, 'district');
  if (ds && ds.stage === 'won' && !ds.evented && s.month >= num(ds.wonM) + 2) pool.push('pdpa');
  const seen = (s.evSeen as Record<string, number> | undefined) ?? {};
  for (const [k, X] of Object.entries(xev)) {
    if (k === 'resign' || seen[k]! > s.month - 10) continue; // resigning depends on the person, below
    try { if (X.c()) pool.push(k); } catch { /* a broken condition never blocks the month */ }
  }
  let leaver: Employee | null = null;
  if (xev.govterm?.c()) { const ev: EventPick = { k: 'govterm' }; s.event = ev; ev.t = xev.govterm.t?.(); }
  else if (s.equity && investorDue(s.month)) s.event = { k: 'investor' };
  else if (xev.resign?.c() && (seen.resign ?? -9) < s.month - 1 && (leaver = pickLeaver(s, e.rng))) { s.event = { k: 'resign', t: leaver.id }; s.evSeen = { ...seen, resign: s.month }; }
  else if (burnoutDue(s)) { s.event = { k: 'burnout' }; s.evSeen = { ...seen, burnout: s.month }; }
  else if (pool.length && e.rng() < 0.75) {
    const k = pool[Math.floor(e.rng() * pool.length)]!;
    const ev: EventPick | null = { k };
    s.event = ev;
    s.evSeen = s.evSeen ?? {};
    (s.evSeen as Record<string, number>)[k] = s.month;
    if (xev[k]?.t) { try { ev.t = xev[k].t!(); } catch { s.event = null; } }
    if (k === 'poach') { s.poached = true; s.poachM = s.month; s.poachId = star!.id; }
    if (k === 'startupcash') st!.evented = true;
    if (k === 'pdpa') ds!.evented = true;
  }
}
