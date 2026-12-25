// Month-end finance close: receivables, VAT, statutory payments, payroll, office, loans, OD,
// the monthly record and the tax year. Ported from the finance parts of legacy `endMonth`,
// in the same order, so cash ends the month at the same number as the legacy build.
//
// Every function mutates the draft state it is given (callers pass a clone) and writes what
// happened into a MonthClose context: ledger lines for the month summary, P&L totals, and
// learning-card keys to unlock. Project work, reputation, directives and events are later
// port steps; they plug into `closeFinance` through hooks.
import { SAAS, SCHOOL } from './growth';
import { CFG } from './config';
import { cal, yr } from './calendar';
import { cit, ewhtOn, smeEligible, ssoCap } from './tax';
import { OFFICE_FEE, closeFilings, filingCash, heldTotal, taxCosts, taxDesk, withheld } from './taxfile';
import { growSkill } from './people';
import { COURSE_FEE, idpOf } from './careers';
import { activeDeals } from './projects';
import { aiFee } from './work';
import { remember } from './reputation';
import type { Employee, GameState } from './state';
import officeJson from '../content/legacy/OFFICE.json';
import fundJson from '../content/legacy/FUND.json';

export interface Office { t: string; c: number; m: number; rep: number; d: string }
export const OFFICE = officeJson as Record<string, Office>;
export const FUND = fundJson as Record<string, { t: string; cash: number; loan?: number; pay?: number; eq?: number; d: string }>;
const LOAN_PAY = FUND.loan?.pay ?? 30000;

/** Ledger line: label and cash effect (negative = paid out, 0 = note only). Same as legacy. */
export type Line = [label: string, amount: number];

export interface MonthClose {
  lines: Line[];
  /** Revenue recognised this month (accrual). Legacy `mRev`. */
  rev: number;
  /** Expenses this month. Legacy `mCost`. */
  cost: number;
  /** Cash received from customers this month. Legacy `mIn`. */
  cin: number;
  /** Direct cost (people on billable work, freelance). Legacy `mDC`. */
  dc: number;
  /** Learning-card keys this month unlocked, in order. The learning system applies them. */
  learn: string[];
  /** Cash at the start of the close. */
  cash0: number;
}

export const newClose = (s: GameState): MonthClose => ({ lines: [], rev: 0, cost: 0, cin: 0, dc: 0, learn: [], cash0: s.cash });

/** Book an expense: cash out, counted in the month's P&L. Legacy inner `cost()`. */
export const expense = (s: GameState, c: MonthClose, label: string, amount: number) => {
  s.cash -= amount;
  c.cost += amount;
  c.lines.push([label, -amount]);
};

// ---------- recurring costs (legacy off, tools, burn, outflow, odRate) ----------

const has = (s: GameState, role: string) => s.team.some((p) => p.r === role);
const num = (x: unknown): number => (typeof x === 'number' ? x : 0);
const profileStr = (s: GameState, k: string): string | undefined => {
  const v = s.profile?.[k];
  return typeof v === 'string' ? v : undefined;
};

export const officeOf = (s: GameState): Office | undefined => OFFICE[profileStr(s, 'office') ?? ''];
export const officeCost = (s: GameState): number => (s.profile ? officeOf(s)?.c ?? CFG.OFFICE : CFG.OFFICE);
export const toolsCost = (s: GameState): number => CFG.TOOLS - (has(s, 'DevOps Engineer') ? 5000 : 0);
taxCosts(officeCost, toolsCost);
export const employerSso = (p: Pick<Employee, 's'>, month: number): number => Math.min(p.s * CFG.SSO_RATE, ssoCap(month));
/**
 * Input VAT paid each month (review logic.md M6): tools and a co-working service carry VAT;
 * building rent (own office) and working from home do not.
 */
export const inputVat = (s: GameState): number => {
  const office = s.profile ? (s.profile.office as string | undefined) : 'cowork';
  return Math.round((toolsCost(s) + (office === 'cowork' ? officeCost(s) : 0)) * CFG.VAT);
};
/**
 * Employer share of the employee welfare fund (กองทุนสงเคราะห์ลูกจ้าง; review 2026-12-22 LG-29, M11):
 * 10 employees or more, 0.25% of pay from January 2027 (game year 2), 0.5% from 2032 (year 7).
 */
export const welfareFund = (s: Pick<GameState, 'team' | 'month'>): number =>
  s.team.length < CFG.WELFARE_MIN || yr(s.month) < 2 ? 0 : Math.round(s.team.reduce((a, p) => a + p.s, 0) * (yr(s.month) < 7 ? CFG.WELFARE_RATE : CFG.WELFARE_RATE * 2));
/** Yearly audit fee, paid every April from year 2. */
export const auditFee = (s: GameState): number => (s.team.length > 8 ? 60000 : 35000);
/** Monthly fixed outgoings: pay + employer SSO + office + tools, and the accounting office when it files the taxes. */
export const burn = (s: GameState): number =>
  s.team.reduce((a, p) => a + p.s + employerSso(p, s.month), 0) + welfareFund(s) + officeCost(s) + toolsCost(s) + (taxDesk(s)?.by === 'office' ? OFFICE_FEE : 0);
/** What a normal month costs, line by line, for the dashboard (legacy dashFinData; audit 2026-12-24 FN-13 adds what it left out). */
export function monthlyCosts(s: GameState): [string, number][] {
  const g = s.growth as { k: string; m: number; mrr?: number } | null | undefined, age = g ? s.month - g.m : 0;
  return ([
    ['เงินเดือน', s.team.reduce((a, p) => a + p.s, 0)], ['ประกันสังคม', s.team.reduce((a, p) => a + employerSso(p, s.month), 0)], ['กองทุนสงเคราะห์ลูกจ้าง', welfareFund(s)],
    ['ออฟฟิศ', officeCost(s)], ['เครื่องมือ/Cloud', toolsCost(s)], ['สำนักงานบัญชี', taxDesk(s)?.by === 'office' ? OFFICE_FEE : 0],
    ['ค่าคอร์สฝึกอบรม', s.team.filter((p) => p.as === 'train').length * COURSE],
    ['คอร์สตามแผนพัฒนา', s.team.filter((p) => idpOf(p)?.course && !idpOf(p)!.done).length * COURSE_FEE],
    ['เครื่องมือ AI', activeDeals(s).reduce((a, d) => a + (d.paused ? 0 : aiFee(s, d)), 0)],
    ['ผ่อนเงินยืม', Math.min(Math.max(0, s.loan), LOAN_PAY)], ['ดอกเบี้ย OD', s.odUsed * odRate(s)],
    ['ลงทุนสินค้า', g?.k === 'pdev' && age < SAAS.months ? SAAS.invest : 0], ['สถาบันอบรม', g?.k === 'div' ? (age < SCHOOL.months && !g.mrr ? SCHOOL.setup : SCHOOL.fixed) : 0],
  ] as [string, number][]).filter((x) => x[1] > 0);
}
/** Training course, per person and month. */
const COURSE = 8000;
/** What really leaves the company in a normal month: the sum of the lines above (audit 2026-12-25 FN2-03: the runway left out investments, OD interest, courses and AI tools). */
export const outflow = (s: GameState): number => monthlyCosts(s).reduce((a, x) => a + x[1], 0);

/** The OD of this company: what the fixed deposit covers, or the limit with a state guarantee (audit 2026-12-24 FN-15; lines opened earlier keep theirs). */
export const odLimit = (s: GameState): number => num(s.odLim) || CFG.OD_LIMIT;
/** What the company can pay right now: its cash and what is left of the OD. */
export const funds = (s: GameState): number => Math.max(0, s.cash) + (s.od ? Math.max(0, odLimit(s) - s.odUsed) : 0);
/**
 * Pay something between month ends (legacy xcost): out of the cash, then the OD for what is short
 * (audit 2026-12-25 FN2-05: the cash went below zero while the OD stood unused). It joins the
 * month's P&L at the close; `paid` = no cash moves.
 */
export function payNow(s: GameState, label: string, amount: number, paid?: unknown) {
  const a = Math.round(amount);
  if (!paid && a) {
    s.cash -= a;
    const draw = a > 0 && s.od && s.cash < 0 ? Math.min(Math.ceil(-s.cash), Math.max(0, odLimit(s) - s.odUsed)) : 0;
    if (draw) { s.odUsed += draw; s.cash += draw; s.odEver = 1; }
  }
  addCost(s, label, a);
}
/** Lock money away (bid bond), drawing the OD for what cash does not cover. False = not enough, nothing changed (audit 2026-12-24 FN-05). */
export function lockCash(s: GameState, a: number): boolean {
  if (a <= 0) return true;
  if (a > funds(s)) return false;
  const short = Math.ceil(Math.max(0, a - s.cash));
  if (short) s.odEver = 1;
  s.odUsed += short; s.cash += short - a; s.bonds += a;
  return true;
}
/** Fixed deposit a bank asks for before it opens the OD. */
export const OD_DEPOSIT = 250000;
/** Open the OD against a fixed deposit: the money has to be there (audit 2026-12-24, R09). */
export function openOdDeposit(s: GameState): boolean {
  if (s.od || s.cash < OD_DEPOSIT) return false;
  s.cash -= OD_DEPOSIT; s.bonds += OD_DEPOSIT; s.odCollat = OD_DEPOSIT; s.odLim = OD_DEPOSIT; s.od = true;
  return true;
}
/**
 * Losses of earlier years that year `y` can still deduct: each loss lasts 5 accounting years and
 * the oldest is used first (Revenue Code s.65 ter (12); review 2026-12-22 LG-05).
 */
export function lossCarried(years: readonly { y: number; pf: number; tx?: number }[], y: number): number {
  let pool: { y: number; a: number }[] = [];
  for (const Y of years) {
    if (Y.y >= y) break;
    pool = pool.filter((l) => l.y >= Y.y - 5);
    const p = Y.tx ?? Y.pf; // the taxable result: fines are added back (audit 2026-12-24 TX-05)
    if (p < 0) { pool.push({ y: Y.y, a: -p }); continue; }
    let left = p;
    for (const l of pool) { const u = Math.min(l.a, left); l.a -= u; left -= u; }
  }
  return pool.filter((l) => l.y >= y - 5).reduce((a, l) => a + l.a, 0);
}

/**
 * Corporate income tax for the whole game so far (review logic.md M1): closed years as filed,
 * plus this open year's estimate on its own profit, each year on its own SME bands.
 */
export function taxToDate(s: GameState): { closed: number; open: number; credit: number; sme: boolean; loss: number } {
  const years = (s.years as YearRow[] | undefined) ?? [];
  const closed = years.reduce((a, y) => a + y.tax, 0);
  const hist = s.hist as HistRow[], last = hist[hist.length - 1];
  const y = yr(last ? last.m : s.month), done = years.some((x) => x.y === y);
  const H = hist.filter((h) => yr(h.m) === y);
  const sme = smeFor(s, H.reduce((a, h) => a + h.rev, 0));
  const loss = lossCarried(years, done ? y + 1 : y);
  const open = done ? 0 : Math.round(cit(H.reduce((a, h) => a + h.rev - h.cost + num(h.nd), 0) - loss, sme));
  return { closed, open, credit: Math.max(0, num(s.whtCredit) - num(s.whtUsed)), sme, loss };
}

/** Paid-up capital: the founder's money at setup (a family loan is debt, not capital) plus later raises. */
export const paidUpCapital = (s: GameState): number => {
  const F = FUND[profileStr(s, 'fund') ?? ''];
  return (F ? F.cash - (F.loan ?? 0) : 0) + num(s.capIn);
};

/** Whether SME tax rates apply for a year with this revenue (review logic.md M5). */
export const smeFor = (s: GameState, revenue: number): boolean => smeEligible(paidUpCapital(s), revenue);

/** OD interest per month; a finance-background CEO pays half. */
export const odRate = (s: GameState): number => CFG.OD_RATE * (profileStr(s, 'ceo') === 'fin' ? 0.5 : 1);

// ---------- receivables (state.recv) ----------

export interface Receivable { id: string; l: string; a: number; v?: number; wht?: number; m: number; no?: number; /** Month it was billed. */ im?: number; /** Part of it was sold to a factor. */ fac?: number }
interface Invoice { no: number; st: string; pm?: number; [k: string]: unknown }

const findDeal = (s: GameState, id: string) => s.deals.find((d) => d.id === id) as Record<string, unknown> | undefined;

/** What the client's invoice still brings in, before VAT: less once part of it was sold (audit 2026-12-25 FN2-07). */
export function invoiceLeft(s: GameState, v: { no: number; net: number }): { a: number; sold: boolean } {
  const r = (s.recv as Receivable[]).find((x) => x.no === v.no);
  return { a: r ? r.a : v.net, sold: !!r?.fac };
}

/** Collect receivables due this month (legacy "receivables" block). */
export function collectReceivables(s: GameState, c: MonthClose) {
  const recv = s.recv as Receivable[];
  for (const r of recv.filter((r) => r.m <= s.month)) {
    const bust = r.id === 'startup' && !!findDeal(s, 'startup')?.bust;
    const inv = ((s.inv as Invoice[] | undefined) ?? []).find((x) => x.no === r.no);
    if (inv) { inv.st = bust ? 'bad' : 'paid'; inv.pm = s.month; }
    if (bust) {
      // the whole billed amount was earned as revenue, WHT included (review logic.md L2)
      const lost = r.a + (r.wht || 0);
      c.cost += lost;
      c.lines.push([`${r.l}: สตาร์ทอัพปิดตัว เก็บเงินไม่ได้ บันทึกเป็นค่าใช้จ่ายหนี้สูญ ${baht(lost)}`, 0]);
      c.learn.push('baddebt');
    } else {
      s.cash += r.a + (r.v || 0);
      c.cin += r.a;
      s.whtCredit = num(s.whtCredit) + (r.wht || 0);
      c.lines.push([`รับเงิน ${r.l}`, r.a]);
      if (r.v) {
        s.vatDue = num(s.vatDue) + r.v;
        c.lines.push(['  + VAT 7% ที่เก็บแทนรัฐ (ต้องนำส่งเดือนหน้า)', r.v]);
        c.learn.push('vat');
      }
    }
  }
  s.recv = recv.filter((r) => r.m > s.month);
}

/** Pay last month's net output VAT (PP.30). Not an expense. With a tax desk, close its returns instead. */
export function remitVat(s: GameState, c: MonthClose) {
  if (taxDesk(s)) return closeFilings(s, c); // filed and paid by hand (taxfile.ts)
  const v = num(s.vatPrev);
  if (!v) return;
  s.cash -= v;
  c.lines.push(['นำส่ง VAT ของเดือนก่อน (ภ.พ.30 ภายในวันที่ 15 หรือ 23 ถ้ายื่นออนไลน์) ไม่ใช่ค่าใช้จ่าย', -v]);
  s.vatPrev = 0;
}

interface Due { a: number; m: number }
interface Subcontract { fee: number; until: number; ids?: string[] }

/** Working for another contractor until the subcontract ends, so not available for our own projects (review 2026-12-22 LG-14). */
export const onSubcontract = (s: GameState, id: string): boolean => {
  const sub = s.sub as Subcontract | null | undefined;
  return !!sub && sub.until >= s.month && (sub.ids ?? []).includes(id);
};

/** Months after delivery that a government performance bond stays locked: the defect warranty (review 2026-12-22 LG-20). */
export const BOND_HOLD = 12;
interface BondDeal { pbond?: number; pbRet?: number; doneM?: number }
const bondsDue = (s: GameState, m: number) => (s.deals as BondDeal[]).filter((d) => d.pbond && !d.pbRet && d.doneM && d.doneM + BOND_HOLD === m);
/** Give back the bonds whose warranty period is over. */
export function releaseBonds(s: GameState, c: MonthClose) {
  for (const d of (s.deals as BondDeal[]).filter((d) => d.pbond && !d.pbRet && d.doneM && s.month >= d.doneM + BOND_HOLD)) {
    d.pbRet = 1; s.bonds -= d.pbond!; s.cash += d.pbond!;
    c.lines.push(['ได้รับหลักประกันสัญญาคืนหลังพ้นระยะรับประกัน 12 เดือน', d.pbond!]);
  }
}

/** Calendar items: SSO ceiling notice, Songkran, audit fee, PND.50/51 payments, subcontract income, CIT refund. */
export function calendarItems(s: GameState, c: MonthClose, activeProjects: number) {
  const cm = cal(s.month);
  releaseBonds(s, c);
  if (cm === 1 && (yr(s.month) === 4 || yr(s.month) === 7))
    c.lines.push([`ประกันสังคม: เพดานค่าจ้างขึ้นเป็น ${baht(ssoCap(s.month) * 20)} เงินสมทบสูงสุด ${baht(ssoCap(s.month))}/คน/เดือน ตามกฎกระทรวง`, 0]);
  if (cm === 4 && activeProjects) c.lines.push(['เมษายน: วันหยุดสงกรานต์ งานโครงการเดินช้าลงราว 15%', 0]);
  if (cm === 4 && s.month > 12) {
    expense(s, c, 'ค่าสอบบัญชีและจัดทำงบการเงินประจำปี (ก่อนประชุมผู้ถือหุ้น)', auditFee(s));
    c.learn.push('audit');
  }
  for (const [k, label] of [['citDue', 'ภ.ง.ด.50 ภาษีเงินได้นิติบุคคลของปีก่อน'], ['pnd51', 'ภ.ง.ด.51 ประมาณการภาษีครึ่งปี']] as const) {
    if (taxDesk(s)) break; // paid from the tax desk
    const x = s[k] as Due | null | undefined;
    if (x && x.m === s.month) {
      if (x.a > 0) {
        s.cash -= x.a;
        c.lines.push([label, -x.a]);
        if (k === 'pnd51') s.p51Paid = num(s.p51Paid) + x.a;
      }
      c.learn.push('pnd50');
      s[k] = null;
    }
  }
  const sub = s.sub as Subcontract | null | undefined;
  if (sub) {
    if (sub.until >= s.month) {
      // billed like any service: VAT on top, 3% WHT, paid next month (review logic.md L3), and
      // only for the people who are still there (audit 2026-12-24 FN-10)
      const ids = sub.ids ?? [], there = ids.filter((id) => s.team.some((p) => p.id === id)).length, fee = ids.length ? (sub.fee * there) / ids.length : sub.fee;
      if (fee) {
        c.rev += fee;
        (s.recv as Receivable[]).push({ id: 'sub', l: 'ผู้รับเหมาหลัก: ค่างานช่วง', a: fee * (1 - CFG.WHT_PRIVATE), v: fee * CFG.VAT, wht: fee * CFG.WHT_PRIVATE, m: s.month + 1 });
        c.lines.push([`รายได้งานช่วง (Subcontract) ${baht(fee)} วางบิลแล้ว รับเงินเดือนหน้า`, 0]);
      }
      if (there < ids.length) c.lines.push([there ? `งานช่วงเหลือคนทำ ${there} จาก ${ids.length} คน ผู้รับเหมาหลักจ่ายตามจำนวนคนที่มาจริง` : 'คนที่ส่งไปทำงานช่วงไม่อยู่แล้ว ผู้รับเหมาหลักยกเลิกงานช่วง', 0]);
      if (ids.length && !there) { s.sub = null; remember(s, -5, 'corp', 'ทิ้งงานช่วงกลางคัน'); } // PH-15
      c.dc += s.team.filter((p) => (sub.ids ?? []).includes(p.id)).reduce((a, p) => a + p.s + employerSso(p, s.month), 0);
    } else {
      // the two people were locked in the subcontract (as 'sales'); now they are free (review 2026-12-22 LG-14)
      for (const p of s.team) if ((sub.ids ?? []).includes(p.id) && p.as === 'sales') p.as = '';
      s.sub = null;
      c.lines.push(['งานช่วงครบกำหนด คนที่ไปช่วยกลับมาว่าง จัดงานใหม่ในหน้าทีม', 0]);
    }
  }
  const ref = s.citRef as Due | null | undefined;
  // no refund before the return that claims it is filed
  if (ref && ref.m <= s.month && taxDesk(s)?.list.some((f) => f.k === 'pnd50' && f.st !== 'paid')) ref.m = s.month + 1;
  else if (ref && ref.m === s.month) {
    s.cash += ref.a;
    c.lines.push(['ได้รับคืนภาษีที่ถูกหักไว้เกิน (หลังสรรพากรตรวจ)', ref.a]);
    s.citRef = null;
  }
}

/** Payroll, employer SSO, office, tools, input VAT and freelance. */
export function payOperating(s: GameState, c: MonthClose) {
  const pay = s.team.reduce((a, p) => a + p.s, 0);
  const sso = s.team.reduce((a, p) => a + employerSso(p, s.month), 0);
  expense(s, c, 'เงินเดือนทีม', pay);
  const bench = s.team.filter((p) => !p.as).reduce((a, p) => a + p.s, 0);
  if (bench) c.lines.push([`  ในนี้เป็นเงินเดือนคนว่าง ${baht(bench)} ไม่ได้อยู่ในงานที่เก็บเงินได้ (ต้นทุนของ Utilization ต่ำ)`, 0]);
  expense(s, c, 'ประกันสังคมส่วนนายจ้าง', sso);
  const fund = welfareFund(s);
  if (fund) { expense(s, c, 'กองทุนสงเคราะห์ลูกจ้างส่วนนายจ้าง', fund); c.learn.push('ewf'); }
  expense(s, c, `ค่าออฟฟิศ (${officeOf(s)?.t ?? ''})`, officeCost(s));
  expense(s, c, 'ค่าเครื่องมือและ Cloud', toolsCost(s));
  // Review logic.md M6: building rent is VAT-exempt (Revenue Code s.81(1)(ฑ)), so only tools and a
  // co-working service carry input VAT; rent of an own office has 5% WHT withheld for the landlord.
  const office = profileStr(s, 'office');
  const vin = inputVat(s);
  s.cash -= vin;
  s.vatIn = num(s.vatIn) + vin;
  c.lines.push([office === 'cowork' ? 'VAT ซื้อ 7% ของค่าบริการ Co-working และเครื่องมือ (ใบกำกับภาษีเต็มรูป นำไปหัก VAT ขายได้)' : 'VAT ซื้อ 7% ของค่าเครื่องมือ (ใบกำกับภาษีเต็มรูป นำไปหัก VAT ขายได้)', -vin]);
  if (office === 'office') c.lines.push([`  ค่าเช่าอาคารได้รับยกเว้น VAT แต่ต้องหักภาษี ณ ที่จ่าย 5% (${baht(officeCost(s) * 0.05)}) ส่งสรรพากรแทนผู้ให้เช่าด้วย ภ.ง.ด.53`, 0]);
  c.learn.push('vatin');
  const desk = taxDesk(s);
  if (desk) {
    // net pay leaves now; tax and social security kept back are paid with next month's returns
    const h = desk.held = withheld(s), t = heldTotal(h);
    s.cash += t;
    if (t) c.lines.push(['  หักภาษี ณ ที่จ่ายและประกันสังคมไว้ รอยื่นแบบและนำส่งเดือนหน้า', t]);
  }
  if (s.freeUsed) {
    expense(s, c, 'ค่าฟรีแลนซ์', CFG.FREELANCE);
    c.dc += CFG.FREELANCE;
    const proj = findDeal(s, String(s.freeTo))?.proj as { cost?: number } | undefined;
    if (proj) proj.cost = (proj.cost || 0) + CFG.FREELANCE;
  }
}

/** OT pay (computed by the project step) and training courses (2 months = +1 skill). */
export function payOtAndTraining(s: GameState, c: MonthClose, otCost: number) {
  if (otCost) { expense(s, c, 'ค่าล่วงเวลา (OT 1.5 เท่า)', otCost); s.otM = num(s.otM) + 1; }
  const tr = s.team.filter((x) => x.as === 'train');
  if (!tr.length) return;
  expense(s, c, 'ค่าคอร์สฝึกอบรม', tr.length * COURSE);
  for (const x of tr) {
    x.tp = num(x.tp) + 1;
    if (num(x.tp) >= 2) {
      x.tp = 0;
      if (x.k < 5) {
        const up = growSkill(s, x)!;
        c.lines.push([`${x.n} เรียนจบคอร์ส ทักษะเพิ่มเป็น ${x.k}/5${up.senior ? ' ทำงานระดับ Senior แล้ว ควรปรับเงินเดือนให้ใกล้ตลาด' : ''}`, 0]);
      }
      x.as = '';
    }
  }
  c.learn.push('train');
}

/** Family-loan instalment, OD interest, then draw OD to cover a deficit or repay it. */
export function debtService(s: GameState, c: MonthClose) {
  if (s.loan > 0) {
    const lp = Math.min(s.loan, LOAN_PAY);
    s.loan -= lp; s.cash -= lp;
    c.lines.push(['ผ่อนคืนเงินยืมครอบครัว (ไม่ใช่ค่าใช้จ่ายในงบกำไรขาดทุน)', -lp]);
  }
  if (s.odUsed) expense(s, c, 'ดอกเบี้ย OD', s.odUsed * odRate(s));
  if (s.cash < 0 && s.od) {
    const need = Math.min(-s.cash, odLimit(s) - s.odUsed);
    s.odUsed += need; s.cash += need; if (need) s.odEver = 1;
    if (need) c.lines.push(['เบิก OD มาจ่ายเงินเดือน', need]);
  } else if (s.odUsed > 0) {
    const r = Math.min(s.odUsed, Math.max(0, Math.round(s.cash - burn(s) - Math.min(Math.max(0, s.loan), LOAN_PAY))));
    if (r > 0) {
      s.odUsed -= r; s.cash -= r;
      c.lines.push([s.odUsed > 0 ? 'คืนเงิน OD บางส่วน (เก็บเงินสดไว้เท่ารายจ่าย 1 เดือน)' : 'คืนเงิน OD ครบแล้ว ไม่เสียดอกเบี้ยอีก', -r]);
    }
  }
}

/** Factoring: part of the invoice now, the rest when the client pays; the fee grows with the wait (game estimate; banks advance 70-90%). */
export const FACTORING = { advance: 0.8, base: 0.01, month: 0.015 };
export const factorFee = (s: GameState, r: Receivable): number => Math.round(r.a * (FACTORING.base + FACTORING.month * Math.max(1, r.m - s.month)));
/** Can be sold: not a startup's invoice, and not sold before. */
export const canFactor = (r: Receivable): boolean => r.id !== 'startup' && !r.fac;
/** Sell an invoice: returns the cash that comes in now and the fee (audit 2026-12-24 EV-21, FN-16). */
export function factorInvoice(s: GameState, r: Receivable): { now: number; fee: number; rest: number } {
  const fee = factorFee(s, r), adv = Math.round(r.a * FACTORING.advance);
  s.cash += adv - fee;
  r.a -= adv; r.fac = 1;
  addCost(s, 'ค่าธรรมเนียมขายลูกหนี้ (Factoring)', fee);
  return { now: adv - fee, fee, rest: r.a + (r.v || 0) };
}

/** Cost with no cash effect now (or already paid): joins the month's P&L at the next close (legacy xcost with paid). */
export const addCost = (s: GameState, label: string, a: number) => { if (Math.round(a)) ((s.pend as [string, number][] | undefined) ??= []).push([label, Math.round(a)]); };

/** Income earned between month ends joins the P&L and tax base at the next close (review 2026-12-22 LG-06). */
export const addIncome = (s: GameState, label: string, a: number) => { ((s.pendRev as [string, number][] | undefined) ??= []).push([label, a]); };

/** Costs already paid (legacy S.pend) and income earned (S.pendRev) during the month join its P&L. */
export function closePending(s: GameState, c: MonthClose) {
  for (const [l, a] of (s.pend as [string, number][] | undefined) ?? []) {
    c.cost += a;
    c.lines.push([`จ่ายไประหว่างเดือน: ${l} ${baht(a)} (นับเป็นค่าใช้จ่ายเดือนนี้)`, 0]);
  }
  s.pend = [];
  const inc = s.pendRev as [string, number][] | undefined;
  if (!inc?.length) return;
  for (const [l, a] of inc) {
    c.rev += a;
    c.lines.push([`รายได้ระหว่างเดือน: ${l} ${baht(a)} (นับเป็นรายได้เดือนนี้ เงินเข้าตามกำหนดชำระ)`, 0]);
  }
  s.pendRev = [];
}

export interface HistRow { m: number; cash: number; rev: number; cost: number; cin: number; dc: number; lg?: unknown; /** Late tax charges in `cost`, not deductible for income tax. */ nd?: number }
export interface YearRow { y: number; rev: number; cost: number; pf: number; tax: number; cash: number; cards: number; team: number; rep: number; /** Loss brought forward and used this year. */ loss?: number; /** Taxable result, when it is not `pf`. */ tx?: number }

/** Add the month to running totals and history. */
export function recordMonth(s: GameState, c: MonthClose) {
  const desk = taxDesk(s);
  s.fin.rev += c.rev; s.fin.cost += c.cost; s.fin.cin += c.cin;
  (s.hist as HistRow[]).push({ m: s.month, cash: Math.round(s.cash), rev: Math.round(c.rev), cost: Math.round(c.cost), cin: Math.round(c.cin), dc: Math.round(c.dc), ...(desk?.nd ? { nd: desk.nd } : {}) });
  if (desk) desk.nd = 0;
}

/** The month's bills could not be met: the company stops, once every credit line is used up. */
export function bankruptcyCheck(s: GameState, c?: Pick<MonthClose, 'lines'>): boolean {
  if (s.cash >= 0) return false;
  // the month was recorded before the money found here
  const saved = () => { const h = (s.hist as HistRow[]).at(-1); if (h?.m === s.month) h.cash = Math.round(s.cash); };
  // Payments after debtService (e.g. the performance bond of a tender just won) can still be
  // covered by what is left of the OD (review 2026-12-22 LG-01).
  const od = s.od ? Math.min(-s.cash, Math.max(0, odLimit(s) - s.odUsed)) : 0;
  if (od > 0) {
    s.odUsed += od; s.cash += od;
    c?.lines.push(['เบิก OD เพิ่มมาปิดยอดติดลบสิ้นเดือน', od]);
    saved();
    if (s.cash >= 0) return false;
  }
  // The fixed deposit pledged for the OD is still the company's money (review logic.md M7), but the
  // bank takes what is owed on the OD first, and without the deposit the line closes (audit 2026-12-24 FN-04).
  const fd = num(s.odCollat);
  if (fd > 0) {
    const owed = Math.min(fd, s.odUsed), back = fd - owed;
    s.odCollat = 0; s.bonds = Math.max(0, s.bonds - fd); s.odUsed -= owed; s.cash += back; s.od = false;
    if (owed) c?.lines.push([`ธนาคารหักเงินฝากประจำที่ค้ำไว้ ${baht(owed)} ใช้หนี้ OD และปิดวงเงิน`, 0]);
    if (back) c?.lines.push(['ถอนเงินฝากประจำที่ค้ำ OD ไว้มาจ่ายเงินเดือน และปิดวงเงิน OD', back]);
    saved();
    if (s.cash >= 0) return false;
  }
  s.over = true; s.broke = true;
  return true;
}

/**
 * Tax year: in June file PND.51 (half-year estimate, paid in August); in December close the
 * year, work out CIT less WHT credit and PND.51 already paid, and schedule PND.50 (May) or a
 * refund (8 months later). `gameDone` suppresses the annual review flag.
 */
export function taxYear(s: GameState, c: MonthClose, gameDone: boolean) {
  const cm = cal(s.month), y = yr(s.month);
  const H = (s.hist as HistRow[]).filter((h) => yr(h.m) === y);
  const pf = H.reduce((a, h) => a + h.rev - h.cost, 0);
  const taxable = pf + H.reduce((a, h) => a + num(h.nd), 0); // late tax charges are added back
  const credit = num(s.whtCredit) - num(s.whtUsed);
  const loss = lossCarried((s.years as YearRow[] | undefined) ?? [], y);
  if (cm === 6) {
    const rev = H.reduce((a, h) => a + h.rev, 0);
    const sme = smeFor(s, rev * 2), half = cit(taxable * 2 - loss, sme) / 2;
    const a = Math.max(0, Math.round(half - credit));
    if (taxDesk(s)) s.cit51 = { pf: Math.max(0, Math.round(taxable * 2)), loss: Math.round(loss), tax: Math.round(half), wht: Math.round(credit), sme: +sme };
    s.pnd51 = { a, m: s.month + 2 };
    c.lines.push([`ครึ่งปีแรกกำไร ${baht(pf)} ยื่น ภ.ง.ด.51 ประมาณการภาษี ${baht(a)} ในเดือนสิงหาคม`, 0]);
    c.learn.push('pnd50');
  }
  if (cm === 12) {
    s.whtUsed = num(s.whtCredit);
    const rev = H.reduce((a, h) => a + h.rev, 0);
    const tax = Math.round(cit(taxable - loss, smeFor(s, rev)));
    // the form and the bank work in whole baht (audit 2026-12-24 TX-01)
    const due = taxDesk(s) ? tax - Math.round(credit) - Math.round(num(s.p51Paid)) : tax - credit - num(s.p51Paid);
    if (taxDesk(s)) s.cit50 = { pf: Math.max(0, Math.round(taxable)), loss: Math.round(loss), tax, wht: Math.round(credit), p51: Math.round(num(s.p51Paid)), sme: +smeFor(s, rev) };
    s.p51Paid = 0;
    if (due > 0) s.citDue = { a: due, m: s.month + 5 };
    else if (due < 0) s.citRef = { a: -due, m: s.month + 8 };
    const used = Math.round(Math.min(loss, Math.max(0, taxable)));
    const years = ((s.years as YearRow[] | undefined) ??= []);
    years.push({
      y, rev: Math.round(H.reduce((a, h) => a + h.rev, 0)), cost: Math.round(H.reduce((a, h) => a + h.cost, 0)), pf: Math.round(pf), tax,
      cash: Math.round(s.cash), cards: s.cards.length, team: s.team.length, rep: s.rep,
      ...(used > 0 ? { loss: used } : {}), ...(Math.round(taxable) !== Math.round(pf) ? { tx: Math.round(taxable) } : {}),
    });
    c.lines.push([`ปิดปีที่ ${y}: กำไรทั้งปี ${baht(pf)}${used > 0 ? ` หักขาดทุนสะสมยกมา ${baht(used)}` : ''} ภาษีเงินได้นิติบุคคลประมาณ ${baht(tax)} ${due > 0 ? 'จ่ายเพิ่ม ' + baht(due) + ' ตอนยื่น ภ.ง.ด.50 เดือนพฤษภาคม' : due < 0 ? 'ขอคืนภาษีได้ ' + baht(-due) + ' (ได้รับหลังสรรพากรตรวจ)' : ''}`, 0]);
    if (!gameDone && !s.over) s.annual = true;
  }
}

/** PP.30: output VAT minus input VAT is paid next month, or input VAT carries forward. */
export function closeVat(s: GameState, c: MonthClose) {
  const desk = taxDesk(s);
  if (desk) {
    // whole baht, as on the form; an unpaid return of an earlier month stays owed
    const out = Math.round(num(s.vatDue)), carry = Math.min(Math.round(desk.carry), Math.round(num(s.vatIn))), vin = Math.round(num(s.vatIn)) - carry, n = out - vin - carry;
    s.vatM = { out, in: vin, carry, net: n };
    s.vatPrev = num(s.vatPrev) + Math.max(0, n);
    s.vatIn = desk.carry = Math.max(0, -n);
    s.vatDue = 0;
    c.lines.push([n > 0 ? `VAT ขาย − VAT ซื้อ = ต้องยื่น ภ.พ.30 และจ่าย ${baht(n)} เดือนหน้า` : `VAT ซื้อไม่น้อยกว่า VAT ขาย ยังต้องยื่น ภ.พ.30 เดือนหน้า${n ? ` และยกเครดิตไป ${baht(-n)}` : ''}`, 0]);
    return;
  }
  const net = num(s.vatDue) - num(s.vatIn);
  s.vatPrev = Math.max(0, net);
  s.vatIn = Math.max(0, -net);
  s.vatDue = 0;
  if (net !== 0)
    c.lines.push([net > 0 ? `ภ.พ.30: VAT ขาย − VAT ซื้อ = ต้องนำส่ง ${baht(net)} เดือนหน้า` : `ภ.พ.30: VAT ซื้อมากกว่า VAT ขาย ยกไปเครดิตเดือนหน้า ${baht(-net)}`, 0]);
}

// ---------- the close, in legacy order ----------

export interface CloseHooks {
  /** Project work for the month (legacy: MA, projects, milestones). Returns OT cost. */
  projects?: (s: GameState, c: MonthClose) => { activeProjects: number; otCost: number };
  /** Between operating costs and OT (legacy: directives, reputation tick, growth). */
  afterOperating?: (s: GameState, c: MonthClose) => void;
  /** After debt service, before the month is recorded (legacy: morale, utilization, gov results). */
  beforeRecord?: (s: GameState, c: MonthClose) => void;
  /** After the month is recorded, before bankruptcy and tax (legacy: outcome scores, CFO forecast mail, OKR). */
  afterRecord?: (s: GameState, c: MonthClose) => void;
}

/**
 * Finance part of the month close. Does not advance the month; the turn step does that.
 * `gameLength` 0 = endless.
 */
export function closeFinance(s: GameState, gameLength: number, hooks: CloseHooks = {}): MonthClose {
  const c = newClose(s);
  const { activeProjects, otCost } = hooks.projects?.(s, c) ?? { activeProjects: 0, otCost: 0 };
  collectReceivables(s, c);
  remitVat(s, c);
  calendarItems(s, c, activeProjects);
  payOperating(s, c);
  hooks.afterOperating?.(s, c);
  payOtAndTraining(s, c, otCost);
  debtService(s, c);
  hooks.beforeRecord?.(s, c);
  recordMonth(s, c);
  hooks.afterRecord?.(s, c);
  bankruptcyCheck(s, c);
  const done = gameLength > 0 && s.month >= gameLength;
  taxYear(s, c, done);
  closeVat(s, c);
  if (done) { s.over = true; c.learn.push('cit'); }
  return c;
}

// ---------- cash forecast ----------

/** Expected cash from project milestones (filled in by the project step). */
export interface Inflow { m: number; a: number }
export interface ForecastRow { m: number; rin: number; ein: number; out: number; end: number }

interface MaContract { fee: number; until: number; from?: number }

/**
 * Cash forecast for the next n months (legacy `forecast`). Project milestone estimates are
 * passed in until the project engine is ported, and so are the costs the company already
 * committed to (`plan`, from plannedCash; negative = money in).
 */
export function forecast(s: GameState, n = 6, est: Inflow[] = [], plan: Inflow[] = []): ForecastRow[] {
  const rows: ForecastRow[] = [];
  const recv = s.recv as Receivable[];
  const due = (k: string, m: number) => { const x = s[k] as Due | null | undefined; return x && (x.m === m || (m === s.month && x.m < m)) && x.a > 0 ? x.a : 0; };
  let cash = s.cash, vatNext = num(s.vatPrev), credit = num(s.vatIn), loan = Math.max(0, s.loan);
  const fixed = burn(s); // the other monthly costs come from `plan`, month by month
  for (let i = 0; i < n; i++) {
    const m = s.month + i;
    const inMonth = recv.filter((r) => (i === 0 ? r.m <= m : r.m === m));
    const rin = inMonth.reduce((a, r) => a + r.a + (r.v || 0), 0);
    const ein = est.filter((e) => e.m === m).reduce((a, e) => a + e.a, 0);
    const ma = ((s.ma as (MaContract & { id?: string })[] | undefined) ?? []).filter((x) => x.fee > 0 && x.until >= m - 1 && num(x.from) < m && m > s.month);
    // review logic.md L4: MA clients on e-WHT withhold 1%; input VAT, scheduled tax, OD interest,
    // the April audit fee and a CIT refund are all known in advance
    const wht = (x: { id?: string }) => (findDeal(s, String(x.id))?.ewht && ewhtOn(m) ? CFG.WHT_E : CFG.WHT_PRIVATE);
    const mai = ma.reduce((a, x) => a + x.fee * (1 - wht(x) + CFG.VAT), 0);
    const vatOut = inMonth.reduce((a, r) => a + (r.v || 0), 0) + (ein * CFG.VAT) / (1 + CFG.VAT) + ma.reduce((a, x) => a + x.fee * CFG.VAT, 0);
    const vin = inputVat(s);
    const known = due('pnd51', m) + due('citDue', m) + (cal(m) === 4 && m > 12 ? auditFee(s) : 0) + (s.odUsed ? s.odUsed * odRate(s) : 0);
    const pay = Math.min(loan, LOAN_PAY); loan -= pay;
    const planned = (f: (a: number) => boolean) => plan.reduce((a, x) => a + (x.m === m && f(x.a) ? Math.abs(x.a) : 0), 0);
    const out = fixed + pay + vatNext + vin + known + (i === 0 ? filingCash(s) : 0) + planned((a) => a > 0);
    vatNext = Math.max(0, vatOut - vin - credit); credit = Math.max(0, vin + credit - vatOut);
    const back = planned((a) => a < 0) + due('citRef', m) + bondsDue(s, m).reduce((a, d) => a + d.pbond!, 0);
    cash += rin + ein + mai + back - out;
    rows.push({ m, rin: rin + mai + back, ein, out, end: cash });
  }
  return rows;
}

/** Runway in months at current outflow. */
export const runway = (s: GameState): number => { const o = outflow(s); return o ? s.cash / o : Infinity; };

export function baht(n: number) { return `${(Math.round(n) || 0).toLocaleString('th-TH')} ฿`; }
