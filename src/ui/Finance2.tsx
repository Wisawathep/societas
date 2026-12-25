// Finance screen, lower part (legacy renderFin2): 6-month P&L, payroll, invoices, AR aging,
// then the legacy balance-sheet panel.
import type { ReactNode } from 'react';
import { legacyHelpers, useGame } from '../store/bridge';
import { CFG } from '../engine/config';
import { THM, cal, mLab, yr } from '../engine/calendar';
import { personalIncomeTax, ssoCap } from '../engine/tax';
import { baht } from './format';
import { Html } from './Html';
import { invoiceLeft } from '../engine/finance';
import { balanceSheet } from '../engine/balance';
import { BalanceSheet } from './KnowledgePanels';

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Hist { m: number; rev: number; cost: number; dc?: number }
interface Inv { no: number; l: string; im: number; due: number; base: number; vat: number; wht: number; net: number; st: string }

const pct = (a: number, b: number) => (b ? Math.round(a / b * 100) : 0);
const LAB = ['รายได้ (ตามงานที่ทำเสร็จ)', 'ต้นทุนโครงการ (คนที่ลงงาน)', 'กำไรขั้นต้น', 'อัตรากำไรขั้นต้น', 'ค่าใช้จ่ายดำเนินงาน', 'กำไร (ขาดทุน) ก่อนภาษี'];

function ProfitLoss({ hist, month }: { hist: Hist[]; month: number }) {
  const H = hist.slice(-6), y = yr(month), Y = hist.filter((h) => yr(h.m) === y);
  if (!H.length) return <p className="note">จบเดือนแรกก่อนจึงมีงบ</p>;
  const row = (h: Hist): (number | string)[] => { const gp = h.rev - (h.dc || 0); return [h.rev, -(h.dc || 0), gp, h.rev ? pct(gp, h.rev) + '%' : '-', -(h.cost - (h.dc || 0)), h.rev - h.cost]; };
  const sum: (number | string)[] = [0, 0, 0, '', 0, 0];
  Y.forEach((h) => row(h).forEach((v, i) => { if (i !== 3) sum[i] = (sum[i] as number) + (v as number); }));
  sum[3] = sum[0] ? pct(sum[2] as number, sum[0] as number) + '%' : '-';
  const bold = (i: number) => i === 2 || i === 5;
  const cell = (v: number | string, i: number, k: string | number) => typeof v === 'number'
    ? <td key={k} className={v < 0 && bold(i) ? 'bad' : ''}>{bold(i) ? <b>{baht(v)}</b> : baht(v)}</td>
    : <td key={k}>{v}</td>;
  return (
    <>
      <div className="scroll"><table className="fin"><tbody>
        <tr><td>รายการ</td>{H.map((h) => <td key={h.m}>{THM[cal(h.m) - 1]} ปี {yr(h.m)}</td>)}<td>รวมปี {y}{Y.length ? '' : ' (ยังไม่มีเดือนที่ปิด)'}</td></tr>
        {LAB.map((l, i) => <tr key={l}><td>{bold(i) ? <b>{l}</b> : l}</td>{H.map((h) => cell(row(h)[i]!, i, h.m))}{cell(sum[i]!, i, 'y')}</tr>)}
      </tbody></table></div>
      <p className="note">ค่าใช้จ่ายดำเนินงาน = เงินเดือนคนที่ไม่ได้ลงโครงการ ออฟฟิศ เครื่องมือ ดอกเบี้ย ค่าปรับ และค่าใช้จ่ายอื่น · ยังไม่หักภาษีเงินได้นิติบุคคล</p>
    </>
  );
}

function invStatus(v: Inv, month: number, sold: boolean): ReactNode {
  if (v.st === 'paid') return <span className="ok">รับเงินแล้ว</span>;
  if (v.st === 'bad') return <span className="bad">หนี้สูญ</span>;
  if (sold) return <span className="note">ขายให้ Factoring แล้ว</span>;
  if (month > v.due) return <span className="bad">เกินกำหนด {month - v.due} ด.</span>;
  if (v.due === month) return <span className="warn">ครบกำหนดเดือนนี้</span>;
  return 'รอครบกำหนด';
}

export function Finance2() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || H.view() !== 'finance') return null;
  const cap = ssoCap(s.month || 0);
  const P = s.team.map((p) => { const se = Math.min(p.s * CFG.SSO_RATE, cap), tx = Math.round(personalIncomeTax(p.s * 12, s.month || 0) / 12); return { p, se, tx, net: p.s - se - tx, er: se }; });
  const T = (k: 's' | 'se' | 'tx' | 'net' | 'er') => P.reduce((a, x) => a + (k === 's' ? x.p.s : x[k]), 0);
  const I = (s.inv as Inv[]) || [], open = I.filter((v) => v.st === 'open');
  const bk: [string, Inv[]][] = [['ยังไม่ครบกำหนด', open.filter((v) => v.due > s.month)], ['ครบกำหนดเดือนนี้', open.filter((v) => v.due === s.month)], ['เกินกำหนด 1 เดือน', open.filter((v) => s.month - v.due === 1)], ['เกินกำหนด 2 เดือนขึ้นไป', open.filter((v) => s.month - v.due >= 2)]];
  const ar = open.reduce((a, v) => a + invoiceLeft(s, v).a, 0), dso = balanceSheet(s, H.client as never).ccc?.dso ?? null; // one DSO for both panels (audit 2026-12-24 FN-06)
  return (
    <>
      <section className="pan">
        <h2><span className="ptitle">งบกำไรขาดทุน (Profit & Loss)</span> <span className="note">6 เดือนล่าสุด</span></h2>
        <ProfitLoss hist={s.hist as Hist[]} month={s.month} />
        <div className="acts"><button className="sm" data-act="card" data-id="margin">กำไรขั้นต้น vs สุทธิ</button><button className="sm" data-act="card" data-id="finlit">อ่านงบ 3 ตัว</button></div>
      </section>
      <section className="pan">
        <h2><span className="ptitle">Payroll เดือนนี้</span></h2>
        <div className="scroll"><table className="fin"><tbody>
          <tr><td>พนักงาน</td><td>เงินเดือน</td><td>หักประกันสังคม 5%</td><td>หักภาษี ณ ที่จ่าย (ประมาณ)</td><td>รับสุทธิ</td><td>บริษัทสมทบประกันสังคม</td></tr>
          {P.map((x) => <tr key={x.p.id}><td>{x.p.n} <span className="note">{x.p.r}</span></td><td>{baht(x.p.s)}</td><td>{baht(-x.se)}</td><td>{baht(-x.tx)}</td><td>{baht(x.net)}</td><td>{baht(x.er)}</td></tr>)}
          <tr><td><b>รวม</b></td><td><b>{baht(T('s'))}</b></td><td>{baht(-T('se'))}</td><td>{baht(-T('tx'))}</td><td><b>{baht(T('net'))}</b></td><td>{baht(T('er'))}</td></tr>
        </tbody></table></div>
        <p className="note">ต้นทุนบริษัทต่อเดือน = เงินเดือน + ประกันสังคมส่วนนายจ้าง = <b>{baht(T('s') + T('er'))}</b> · เงินที่หักจากพนักงาน (ประกันสังคม {baht(T('se'))} + ภาษี {baht(T('tx'))}) บริษัทต้องนำส่งแทน: ภ.ง.ด.1 ภายในวันที่ 7 ของเดือนถัดไป (ยื่นออนไลน์มักได้ขยายอีก 8 วัน) และประกันสังคมภายในวันที่ 15 · ภาษีคำนวณแบบประมาณ หักค่าใช้จ่าย 50% (ไม่เกิน 100,000) ลดหย่อนส่วนตัว 60,000 และเงินสมทบประกันสังคม ไม่รวมลดหย่อนอื่น</p>
        <button className="sm" data-act="card" data-id="payroll">หลักคิด</button>
      </section>
      <section className="pan">
        <h2><span className="ptitle">Invoice</span> <span className="note">ใบแจ้งหนี้ล่าสุด ลูกค้าจ่ายแล้วจึงออกใบกำกับภาษี/ใบเสร็จรับเงิน</span></h2>
        {I.length ? (
          <div className="scroll"><table className="fin"><tbody>
            <tr><td>เลขที่</td><td>รายการ</td><td>ค่าบริการ</td><td>VAT 7%</td><td>ลูกค้าหัก ณ ที่จ่าย</td><td>รับจริง</td><td>สถานะ</td><td></td></tr>
            {I.slice(0, 14).map((v) => (
              <tr key={v.no}>
                <td>INV-{String(v.no).padStart(4, '0')}</td>
                <td>{v.l}<br /><span className="note">ออก {mLab(v.im)} · ครบกำหนด {mLab(v.due)}</span></td>
                <td>{baht(v.base)}</td><td>{baht(v.vat)}</td><td>{baht(-v.wht)}</td><td>{baht(v.net + v.vat)}</td>
                <td>{invStatus(v, s.month, invoiceLeft(s, v).sold)}</td>
                <td><button className="sm" data-act="doc" data-k="inv" data-id={v.no}>ดู</button></td>
              </tr>
            ))}
          </tbody></table></div>
        ) : <p className="note">ยังไม่มีใบแจ้งหนี้</p>}
        <button className="sm" data-act="card" data-id="invoice">หลักคิด</button>
      </section>
      <section className="pan">
        <h2><span className="ptitle">AR Aging</span> <span className="note">ลูกหนี้ค้างนานแค่ไหน</span></h2>
        <table><tbody>
          <tr><td>อายุลูกหนี้</td><td>จำนวน</td><td>ยอดรับสุทธิ</td></tr>
          {bk.map(([l, a], i) => <tr key={l}><td className={i >= 2 && a.length ? 'bad' : ''}>{l}</td><td>{a.length}</td><td>{baht(a.reduce((x, v) => x + invoiceLeft(s, v).a, 0))}</td></tr>)}
        </tbody></table>
        <p className="note">ลูกหนี้รวม {baht(ar)}{dso != null ? ` · DSO ≈ ${dso} วัน (ลูกหนี้ ÷ รายได้เฉลี่ยต่อวันของ 3 เดือนล่าสุด)` : ''}</p>
        <button className="sm" data-act="card" data-id="aging">หลักคิด</button>
      </section>
      <BalanceSheet />
    </>
  );
}
