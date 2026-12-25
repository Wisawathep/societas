// Filing and paying taxes by hand, as a Thai company does it: collect the month's documents,
// fill the form, submit it online, take the Pay-in Slip to the bank, keep the receipt.
//
// The desk (state.taxd) starts at the first month end after this system was added, so older
// saves carry on. Without a desk the finance close still pays everything by itself, which is what
// the parity tests compare with the legacy build. A return of month m is filed during month m+1;
// the game has no days, so "late" means the month ended without filing and paying.
//
// Rates: surcharge 1.5% a month (Revenue Code s.27, s.89/1), social security 2% a month (Social
// Security Act s.49). VAT penalty for a missing return is 2x the tax (s.89(2)), reduced to 5% of
// that within 30 days, 10% within 60 days and 20% later when the company comes forward itself.
// Fines: PND.1/3/53 200, PP.30 500, PND.50/51 2,000 baht once more than 7 days late.
import { CFG } from './config';
import { cal, mLab, yr } from './calendar';
import { remember } from './reputation';
import { personalIncomeTax, ssoCap } from './tax';
import type { GameState } from './state';
import formsJson from '../content/tax-forms.json';

export type FormKey = 'pnd1' | 'pnd3' | 'pnd53' | 'sso' | 'pp30' | 'pnd51' | 'pnd50';
export type Agency = 'rd' | 'sso';
export interface TaxForm { code: string; name: string; agency: Agency; paper: number; online: number; /** Said next to the deadline. */ note?: string; card: string; why: string; fields: [key: string, label: string, hint: string][] }
export const TAX_FORMS = formsJson.forms as unknown as Record<FormKey, TaxForm>;
export const AGENCY = formsJson.agency as Record<Agency, { name: string; site: string; url: string }>;

/** A paper in the month's folder: amount before VAT, VAT, tax withheld, and the forms it belongs to. */
export interface TaxDoc { id: string; t: string; l: string; a: number; v?: number; w?: number; k: FormKey[]; /** Why it does not belong in the VAT return. */ no?: string; more?: [string, number][] }
export interface Receipt { m: number; tot: number; extra: number; no: string }
export interface Filing {
  id: string; k: FormKey;
  /** Month the figures come from, and the month to file and pay in. */
  m: number; due: number;
  /** Tax to pay, before anything added for being late. */
  amt: number;
  /** The right number for each box of the form. */
  f: Record<string, number>;
  st: 'todo' | 'filed' | 'paid';
  /** Month ends that passed after the due month began, without payment. */
  late: number;
  /** Control code on the Pay-in Slip, once filed. */
  code?: string;
  rc?: Receipt;
}
/** What the company kept back this month to hand over next month. */
export interface Held { n: number; pay: number; pit: number; wages: number; ee: number; er: number; free: number; rent: number }
export interface TaxDesk { by: 'self' | 'office'; seq: number; carry: number; /** Late charges not yet in the monthly history: not deductible for income tax (s.65 ter (6)). */ nd: number; held: Held | null; list: Filing[]; docs: Record<string, TaxDoc[]> }

/** Monthly fee of an accounting office that files and pays for the company (game estimate for a small VAT company). */
export const OFFICE_FEE = 5000;
/** Month ends without payment before the agency collects from the bank account itself. */
export const COLLECT_AFTER = 3;
export const RENT_WHT = 0.05;

const num = (x: unknown): number => (typeof x === 'number' ? x : 0);
const sum = <T,>(a: readonly T[], f: (x: T) => number) => a.reduce((t, x) => t + f(x), 0);
export const taxDesk = (s: GameState): TaxDesk | null => (s.taxd as TaxDesk | undefined) ?? null;

export const startTaxDesk = (s: GameState): TaxDesk =>
  ((s.taxd as TaxDesk | undefined) ??= { by: 'self', seq: 0, carry: num(s.vatIn), nd: 0, held: null, list: [], docs: {} });

/** Who files: the CEO, or an accounting office for a monthly fee. Takes effect at the next month end. */
export const setFiler = (s: GameState, by: TaxDesk['by']) => { startTaxDesk(s).by = by; adoptOwed(s); };

/**
 * Put tax the desk does not know about on it: amounts still owed in a save from before the desk
 * (when the player opens it in the middle of a month, or already did), and whole-baht amounts for
 * returns saved with a fraction the bank refused (audit 2026-12-24 TX-01, TX-02). Run on loading.
 */
export function adoptOwed(s: GameState) {
  const d = taxDesk(s);
  if (!d || s.over) return;
  for (const f of d.list) if (f.st !== 'paid') f.amt = Math.round(f.amt);
  const has = (k: FormKey) => d.list.some((f) => f.k === k && f.st !== 'paid');
  const add = (k: FormKey, amt: number, f: Filing['f']) => { if (amt > 0) d.list.push({ id: 't' + ++d.seq, k, m: s.month - 1, due: s.month, amt, f, st: 'todo', late: 0 }); };
  const vat = Math.round(num(s.vatPrev) - sum(d.list.filter((f) => f.k === 'pp30' && f.st !== 'paid'), (f) => f.amt));
  if (vat > 1) add('pp30', vat, { out: vat });
  for (const [k, x, y] of [['pnd51', s.pnd51, s.cit51], ['pnd50', s.citDue, s.cit50]] as const) {
    const o = x as { a: number; m: number } | null | undefined;
    if (o && o.m <= s.month && !has(k)) add(k, Math.round(o.a), citBoxes(y, Math.round(o.a)));
  }
}

/** Payroll tax and social security kept back from this month's pay, plus tax withheld from a freelancer and the landlord. */
export function withheld(s: GameState): Held {
  const cap = ssoCap(s.month), se = (p: { s: number }) => Math.min(p.s * CFG.SSO_RATE, cap);
  const own = s.profile?.office === 'office';
  const ee = Math.round(sum(s.team, se));
  return {
    n: s.team.length, pay: Math.round(sum(s.team, (p) => p.s)),
    pit: sum(s.team, (p) => Math.round(personalIncomeTax(p.s * 12, s.month) / 12)),
    wages: Math.round(sum(s.team, (p) => Math.min(p.s, cap / CFG.SSO_RATE))), ee, er: ee,
    free: s.freeUsed ? Math.round(CFG.FREELANCE * CFG.WHT_PRIVATE) : 0,
    rent: own ? Math.round(officeRent(s) * RENT_WHT) : 0,
  };
}
export const heldTotal = (h: Held): number => h.pit + h.ee + h.er + h.free + h.rent;

// finance.ts imports this file, so it hands over its cost helpers instead of being imported back
let officeRent: (s: GameState) => number = () => 0, toolsBill: (s: GameState) => number = () => 0;
export const taxCosts = (office: typeof officeRent, tools: typeof toolsBill) => { officeRent = office; toolsBill = tools; };

// ---------- what a late return costs ----------

export interface Extra { surcharge: number; penalty: number; fine: number }
// PND.50 comes with the accounts: two offences of 2,000 each (rd.go.th/60363.html; audit 2026-12-24 TX-03)
const FINE: Record<FormKey, number> = { pnd1: 200, pnd3: 200, pnd53: 200, sso: 0, pp30: 500, pnd51: 2000, pnd50: 4000 };
const VAT_PENALTY = [0, 0.1, 0.2, 0.4];

/** Surcharge, penalty and fine; `forced` = collected by the agency, without the reductions for coming forward. */
export function lateCharges(f: Pick<Filing, 'k' | 'amt' | 'late'>, forced = false): Extra {
  if (f.late <= 0) return { surcharge: 0, penalty: 0, fine: 0 };
  const half = f.k === 'pnd51' && forced; // s.67 ter: 20% instead of the monthly surcharge
  return {
    surcharge: half ? 0 : Math.round(f.amt * (f.k === 'sso' ? 0.02 : 0.015) * f.late),
    penalty: Math.round(f.amt * (f.k === 'pp30' ? (forced ? 1 : VAT_PENALTY[Math.min(f.late, 3)]!) : half ? 0.2 : 0)),
    fine: FINE[f.k],
  };
}
/** The period a return covers: a month, the first half of a year, or the whole year before. */
export const filingPeriod = (f: Pick<Filing, 'k' | 'm'>): string =>
  f.k === 'pnd51' ? `ครึ่งปีแรก ปีที่ ${yr(f.m)}` : f.k === 'pnd50' ? `รอบบัญชีปีที่ ${yr(f.m) - 1}` : mLab(f.m);
const extraSum = (x: Extra) => x.surcharge + x.penalty + x.fine;
export const filingTotal = (f: Filing, forced = false): number => f.amt + extraSum(lateCharges(f, forced));

// ---------- lists ----------

export const openReturns = (s: GameState): Filing[] => (taxDesk(s)?.list ?? []).filter((f) => f.st !== 'paid');
/** Unpaid returns when the game ends, and the late charges in them that the profit does not hold yet (audit 2026-12-24 TX-09). */
export const taxOwed = (s: GameState): { total: number; extra: number } => {
  const F = openReturns(s), total = sum(F, (f) => filingTotal(f));
  return { total, extra: total - sum(F, (f) => f.amt) };
};
/** Returns the CEO still has to file or pay before this month ends. */
export const returnsDue = (s: GameState): Filing[] => (taxDesk(s)?.by === 'self' ? openReturns(s).filter((f) => f.due <= s.month) : []);
/** Money kept back from staff, freelancers and the landlord that is not handed over yet (balance sheet). */
export const heldOwed = (s: GameState): number => sum(openReturns(s).filter((f) => HELD.has(f.k)), (f) => f.amt);
const HELD = new Set<FormKey>(['pnd1', 'pnd3', 'pnd53', 'sso']);

/** Cash the forecast must add for the first month: returns and late charges, less what this month keeps back again. */
export const filingCash = (s: GameState): number =>
  taxDesk(s) ? sum(openReturns(s), (f) => filingTotal(f) - (HELD.has(f.k) ? 0 : f.amt)) - heldTotal(withheld(s)) : 0;

/** The to-do lines of the accountant's month-end mail (called before the month turns). */
export const filingText = (s: GameState, money: (n: number) => string): string =>
  openReturns(s).map((f) => `• ${TAX_FORMS[f.k].code} ${TAX_FORMS[f.k].name} ${money(filingTotal(f))}${f.late ? ' (เลยกำหนดแล้ว)' : ` ภายในวันที่ ${TAX_FORMS[f.k].online} (ยื่นออนไลน์)`}`).join('\n') || '• ไม่มีแบบที่ต้องยื่น';

// ---------- opening the returns at month end ----------

interface Inv { no: number; l: string; base: number; vat: number; st: string; pm?: number }

function monthDocs(s: GameState, h: Held, out: number): TaxDoc[] {
  const D: TaxDoc[] = [], inv = (s.inv as Inv[] | undefined) ?? [], no = (v: Inv) => 'INV-' + String(v.no).padStart(4, '0');
  for (const v of inv.filter((v) => v.st === 'paid' && v.pm === s.month && v.vat > 0))
    D.push({ id: 's' + v.no, t: 'ใบกำกับภาษีขาย ' + no(v), l: v.l, a: Math.round(v.base), v: Math.round(v.vat), k: ['pp30'] });
  const rest = Math.round(out - sum(D, (d) => d.v!));
  if (Math.abs(rest) >= 5) D.push({ id: 'sx', t: 'ใบกำกับภาษีขาย รายการอื่น', l: 'รายได้อื่นที่รับเงินในเดือนนี้', a: Math.round(rest / CFG.VAT), v: rest, k: ['pp30'] });
  else if (rest && D.length) D[0]!.v! += rest;
  for (const v of inv.filter((v) => v.st === 'open' && v.vat > 0).slice(0, 3))
    D.push({ id: 'o' + v.no, t: 'ใบแจ้งหนี้ ' + no(v), l: v.l + ' (ลูกค้ายังไม่จ่าย)', a: Math.round(v.base), v: Math.round(v.vat), k: [], no: 'งานบริการเสีย VAT เมื่อได้รับเงิน ใบนี้ลูกค้ายังไม่จ่าย จึงยังไม่ถึงเดือนที่ต้องยื่น' });
  const tools = toolsBill(s);
  D.push({ id: 'tools', t: 'ใบกำกับภาษีซื้อ', l: 'ค่าเครื่องมือและ Cloud', a: tools, v: Math.round(tools * CFG.VAT), k: ['pp30'] });
  if (s.profile?.office === 'cowork') { const a = officeRent(s); D.push({ id: 'cowork', t: 'ใบกำกับภาษีซื้อ', l: 'ค่าบริการ Co-working', a, v: Math.round(a * CFG.VAT), k: ['pp30'] }); }
  if (h.rent) D.push({ id: 'rent', t: 'ใบเสร็จค่าเช่าอาคาร', l: 'ผู้ให้เช่าเป็นนิติบุคคล', a: officeRent(s), w: h.rent, k: ['pnd53'], no: 'ค่าเช่าอาคารได้รับยกเว้น VAT จึงไม่มีภาษีซื้อให้หัก' });
  if (h.free) D.push({ id: 'free', t: 'ใบสำคัญจ่ายฟรีแลนซ์', l: 'ฟรีแลนซ์บุคคลธรรมดา 1 ราย ไม่ได้จด VAT', a: CFG.FREELANCE, w: h.free, k: ['pnd3'], no: 'ฟรีแลนซ์ไม่ได้จด VAT จึงไม่มีภาษีซื้อให้หัก' });
  if (h.n) D.push({
    id: 'pay', t: 'ทะเบียนเงินเดือน', l: `พนักงาน ${h.n} คน`, a: h.pay, w: h.pit, k: ['pnd1', 'sso'], no: 'เงินเดือนไม่อยู่ในระบบ VAT',
    more: [['ค่าจ้างที่ใช้คำนวณประกันสังคม', h.wages], ['หักประกันสังคมจากพนักงาน', h.ee], ['ประกันสังคมส่วนนายจ้าง', h.er]],
  });
  return D;
}

/** Figures for the income tax returns, kept by the tax-year step until the return is due. */
export interface CitFigures { pf: number; loss: number; tax: number; wht: number; p51?: number; /** 1 = SME rates. */ sme?: number }

/**
 * After the VAT close: put next month's returns on the desk. `vat` = this month's output tax,
 * input tax and the credit brought forward.
 */
export function openFilings(s: GameState) {
  const d = taxDesk(s);
  if (!d) return;
  const m = s.month, h = d.held ?? { n: 0, pay: 0, pit: 0, wages: 0, ee: 0, er: 0, free: 0, rent: 0 };
  const add = (k: FormKey, amt: number, f: Filing['f']) => d.list.push({ id: 't' + ++d.seq, k, m, due: m + 1, amt: Math.round(amt), f, st: 'todo', late: 0 });
  const v = (s.vatM as { out: number; in: number; carry: number; net: number } | undefined) ?? { out: 0, in: 0, carry: 0, net: 0 };
  const docs = monthDocs(s, h, v.out), P = docs.filter((x) => x.k.includes('pp30')), S = P.filter((x) => x.id[0] === 's'), B = P.filter((x) => x.id[0] !== 's');
  if (h.pit) add('pnd1', h.pit, { n: h.n, pay: h.pay, tax: h.pit });
  if (h.free) add('pnd3', h.free, { n: 1, pay: CFG.FREELANCE, tax: h.free });
  if (h.rent) add('pnd53', h.rent, { n: 1, pay: Math.round(officeRent(s)), tax: h.rent });
  if (h.ee) add('sso', h.ee + h.er, { n: h.n, pay: h.wages, ee: h.ee, er: h.er });
  add('pp30', Math.max(0, v.net), { sales: sum(S, (x) => x.a), out: v.out, buy: sum(B, (x) => x.a), vin: v.in, carry: v.carry });
  const half = s.pnd51 as { a: number; m: number } | null | undefined;
  if (half?.m === m + 1) add('pnd51', half.a, citBoxes(s.cit51, half.a));
  if (cal(m + 1) === 5 && m > 12) { const a = num((s.citDue as { a?: number } | null | undefined)?.a); add('pnd50', a, citBoxes(s.cit50, a)); }
  d.held = null;
  d.docs[m] = docs;
  tidy(d);
}
// a save from before the desk has no breakdown for a tax year already worked out: only the total is asked
const citBoxes = (x: unknown, amt: number): Filing['f'] => (x ? { ...(x as CitFigures) } : { tax: amt });

/** Old receipts and folders go: 24 receipts stay, and only the papers of returns still to file. */
function tidy(d: TaxDesk) {
  const paid = d.list.filter((f) => f.st === 'paid').slice(-24);
  d.list = d.list.filter((f) => f.st !== 'paid' || paid.includes(f));
  const need = new Set(d.list.filter((f) => f.st === 'todo').map((f) => String(f.m)));
  for (const k of Object.keys(d.docs)) if (!need.has(k)) delete d.docs[k];
}

// ---------- step 1-3: papers, form, submit ----------

/** Returns on income are filled from the yearly accounts, not from the month's papers. */
export const usesDocs = (f: Filing): boolean => f.k !== 'pnd50' && f.k !== 'pnd51';
export const filingDocs = (s: GameState, f: Filing): TaxDoc[] => taxDesk(s)?.docs[f.m] ?? [];

/** Papers picked wrongly for this form, with the reason, and how many are still missing. */
export function checkDocs(s: GameState, f: Filing, picked: readonly string[]): { wrong: [TaxDoc, string][]; missing: number } {
  const D = filingDocs(s, f);
  return {
    wrong: D.filter((x) => picked.includes(x.id) && !x.k.includes(f.k)).map((x) => [x, (f.k === 'pp30' && x.no) || (x.k.length ? `เอกสารนี้ใช้กับ ${x.k.map((k) => TAX_FORMS[k].code).join(' และ ')}` : x.no || 'ไม่เกี่ยวกับแบบนี้')]),
    missing: D.filter((x) => x.k.includes(f.k) && !picked.includes(x.id)).length,
  };
}

/** Boxes of the form this return has (a box without a figure is left out). */
export const formFields = (f: Filing) => TAX_FORMS[f.k].fields.filter(([k]) => k in f.f);
/** Boxes whose number does not match the papers: 1 baht of rounding is fine, a head count must be exact (audit 2026-12-24 TX-07). */
export const checkForm = (f: Filing, vals: Record<string, number | undefined>): string[] =>
  formFields(f).filter(([k]) => { const x = vals[k]; return x == null || !Number.isFinite(x) || Math.abs(x - f.f[k]!) > (k === 'n' ? 0 : 1); }).map(([k]) => k);

/** 15-digit control code of the Pay-in Slip: the same for the same return. */
export function controlCode(f: Pick<Filing, 'id' | 'm' | 'k'>): string {
  let h = 2166136261, out = '';
  for (let i = 0; i < 15; i++) { for (const ch of f.id + f.k + f.m + i) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; out += (h >>> 8) % 10; }
  return out;
}

/** Submit the form. A return with nothing to pay ends here with its receipt. */
export function submitReturn(s: GameState, id: string, vals: Record<string, number | undefined>): Filing | null {
  const f = openReturns(s).find((x) => x.id === id);
  if (!f || f.st !== 'todo' || s.over || checkForm(f, vals).length) return null;
  f.st = 'filed'; f.code = controlCode(f);
  if (!filingTotal(f)) settle(s, f, 0);
  return f;
}

// ---------- step 4-5: pay, receipt ----------

function settle(s: GameState, f: Filing, extra: number) {
  f.st = 'paid';
  f.rc = { m: s.month, tot: f.amt + extra, extra, no: `${f.k === 'sso' ? 'SSO' : 'RD'}-${controlCode(f).slice(0, 8)}` };
  if (f.k === 'pp30') s.vatPrev = Math.max(0, num(s.vatPrev) - f.amt);
  if (f.k === 'pnd51') { s.p51Paid = num(s.p51Paid) + f.amt; s.pnd51 = null; }
  if (f.k === 'pnd50') s.citDue = null;
  // the add-back is for charges under the Revenue Code, not for the social security surcharge (audit 2026-12-24 TX-10)
  if (f.k !== 'sso') taxDesk(s)!.nd += extra;
}

export type PayError = 'code' | 'amount' | 'agency' | 'cash';
export interface Payment { agency: Agency; code: string; amount: number }

/**
 * Pay a filed return at the bank. The payee, control code and amount must match the Pay-in Slip,
 * and the account (with what is left of the OD) must cover it. Late charges join the month's costs.
 */
export function payReturn(s: GameState, id: string, p: Payment): PayError | null {
  const f = openReturns(s).find((x) => x.id === id);
  if (!f || f.st !== 'filed' || s.over) return 'code';
  if (p.agency !== TAX_FORMS[f.k].agency) return 'agency';
  if (p.code.replace(/\D/g, '') !== f.code) return 'code';
  const tot = filingTotal(f);
  if (Math.round(p.amount * 100) !== Math.round(tot * 100)) return 'amount';
  const short = Math.ceil(Math.max(0, tot - s.cash));
  if (short > (s.od ? (num(s.odLim) || CFG.OD_LIMIT) - s.odUsed : 0)) return 'cash';
  s.odUsed += short; s.cash += short - tot;
  const extra = tot - f.amt;
  if (extra) ((s.pend as [string, number][] | undefined) ??= []).push([`เงินเพิ่มและค่าปรับยื่น ${TAX_FORMS[f.k].code} ช้า`, extra]);
  settle(s, f, extra);
  return null;
}

// ---------- month end ----------

interface Close { lines: [string, number][]; cost: number; learn: string[] }

/**
 * Month end, where the legacy build paid VAT: the accounting office files and pays what is due, or
 * the CEO's unfiled returns become one month later; after three the agency takes the money.
 */
export function closeFilings(s: GameState, c: Close) {
  const d = taxDesk(s);
  if (!d) return;
  const take = (f: Filing, forced: boolean) => {
    const extra = extraSum(lateCharges(f, forced)), T = TAX_FORMS[f.k];
    s.cash -= f.amt + extra; c.cost += extra;
    c.lines.push([forced ? `${AGENCY[T.agency].name}อายัดบัญชีและหัก ${T.code} ของ ${filingPeriod(f)} ที่ค้างเกิน ${COLLECT_AFTER} เดือน` : `สำนักงานบัญชียื่นและจ่าย ${T.code} ของ ${filingPeriod(f)}`, -(f.amt + extra)]);
    if (extra) c.lines.push([`  ในนี้เป็นเงินเพิ่ม เบี้ยปรับ และค่าปรับ ${extra.toLocaleString('th-TH')} ฿${f.k === 'sso' ? '' : ' หักเป็นรายจ่ายทางภาษีไม่ได้'}`, 0]);
    settle(s, f, extra);
  };
  for (const f of openReturns(s).filter((f) => f.due <= s.month)) {
    if (d.by === 'office') { take(f, false); continue; }
    if (++f.late >= COLLECT_AFTER) { take(f, true); remember(s, -4, 'govs', 'หน่วยงานภาษีอายัดบัญชีบริษัทเพราะค้างแบบ'); continue; }
    // money already taken from the staff's pay and not handed over (audit 2026-12-24 TX-03)
    if (f.late === 2 && (f.k === 'pnd1' || f.k === 'sso')) {
      for (const p of s.team) p.m = Math.max(0, p.m - 5);
      c.lines.push([`ทีมรู้ว่าบริษัทหักเงินเดือนไปแล้วแต่ยังไม่นำส่ง ${TAX_FORMS[f.k].code} ขวัญกำลังใจลดลง`, 0]);
    }
    c.lines.push([`ยังไม่ได้${f.st === 'filed' ? 'จ่าย' : 'ยื่น'} ${TAX_FORMS[f.k].code} ของ ${filingPeriod(f)}: เลยกำหนด เริ่มมีเงินเพิ่มและค่าปรับ`, 0]);
    c.learn.push('pnd');
  }
  if (d.by === 'office') { s.cash -= OFFICE_FEE; c.cost += OFFICE_FEE; c.lines.push(['ค่าบริการสำนักงานบัญชี ยื่นภาษีและประกันสังคมแทน', -OFFICE_FEE]); }
}
