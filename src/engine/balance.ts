// Balance sheet and cash conversion cycle (ported from legacy bsData, file 27). Assets and
// liabilities follow the same rules as the P&L, so equity changes only by profit and new capital.
import { burn, paidUpCapital, type HistRow, type Receivable } from './finance';
import { billedSoFar, isTerminated, type Client, type Deal } from './projects';
import { heldOwed, taxDesk } from './taxfile';
import type { GameState } from './state';

const num = (x: unknown) => (typeof x === 'number' ? x : 0);
const due = (x: unknown) => num((x as { a?: number } | null | undefined)?.a);
type Row = [label: string, amount: number];
export interface Balance {
  A: Row[]; L: Row[]; cap: number; tA: number; tL: number; eq: number;
  /** Days to collect, days of unbilled work, the cycle, and the cash it ties up; null before the first revenue. */
  ccc: { dso: number; duo: number; ccc: number; need: number } | null;
}

export function balanceSheet(s: GameState, client: (id: string) => Client | undefined): Balance {
  const recv = s.recv as Receivable[], vat = recv.reduce((a, r) => a + (r.v || 0), 0);
  const ar = recv.reduce((a, r) => a + r.a + (r.wht || 0), 0) + vat;
  let unbilled = 0, advance = 0;
  for (const d of s.deals as unknown as Deal[]) {
    const c = client(d.id);
    if (d.stage !== 'won' || !d.proj || !d.price || !c || isTerminated(d)) continue;
    const x = num(d.proj.rec) - billedSoFar(d, c);
    if (x > 0) unbilled += x; else advance -= x;
  }
  const A: Row[] = [
    ['เงินสด', s.cash], ['ลูกหนี้การค้า (รวม VAT)', ar], ['งานที่ทำแล้วยังไม่วางบิล', unbilled],
    ['ภาษีถูกหัก ณ ที่จ่าย (เครดิตภาษี)', Math.max(0, num(s.whtCredit) - num(s.whtUsed))],
    // tax already paid or to be refunded is an asset too (review 2026-12-22 LG-12)
    ['ภาษีรอคืนจากสรรพากร', due(s.citRef)], ['ภาษีจ่ายล่วงหน้า ภ.ง.ด.51', num(s.p51Paid) + due(s.pnd51)],
    ['เงินวางหลักประกัน', s.bonds || 0], ['ภาษีซื้อรอหัก (VAT)', num(s.vatIn)],
  ];
  const L: Row[] = [
    ['VAT รอนำส่ง', num(s.vatPrev) + num(s.vatDue)], ['VAT ขายที่ยังไม่ถึงกำหนด (ในลูกหนี้)', vat], ['เงินรับล่วงหน้าจากลูกค้า', advance],
    ['เงินเบิกเกินบัญชี (OD)', num(s.odUsed)], ['เงินยืมครอบครัว', s.loan || 0], ['ภาษีเงินได้ค้างจ่าย', due(s.citDue) + due(s.pnd51)],
    ...(taxDesk(s) ? [['ภาษีหัก ณ ที่จ่ายและประกันสังคมรอนำส่ง', heldOwed(s)] as Row] : []),
  ];
  const sum = (r: Row[]) => r.reduce((a, x) => a + x[1], 0), tA = sum(A), tL = sum(L), cap = paidUpCapital(s);
  const h = (s.hist as HistRow[]).slice(-3), perDay = h.reduce((a, x) => a + x.rev, 0) / Math.max(1, h.length * 30);
  let ccc: Balance['ccc'] = null;
  if (perDay) {
    const dso = Math.round((ar - vat) / perDay), duo = Math.round(unbilled / perDay), days = dso + duo - 15;
    ccc = { dso, duo, ccc: days, need: Math.max(0, days) * (burn(s) / 30) };
  }
  return { A, L, cap, tA, tL, eq: tA - tL, ccc };
}
