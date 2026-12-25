// Finance summary screen (legacy finance()): cash chart, P&L, position, monthly table,
// cash-flow forecast, receivables and project margins. The forecast table is still legacy HTML.
import { ForecastTable } from './Panels';
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import { taxToDate, type Receivable } from '../engine/finance';
import { Html } from './Html';
import { TaxDesk } from './TaxDesk';
import { baht, share } from './format';

export interface Hist { m: number; cash: number; rev: number; cin: number; cost: number }

/** Cash at the end of each month (finance screen, game-over review). */
export function CashChart({ hist, color }: { hist: Hist[]; color: string }) {
  if (hist.length <= 1) return <p className="note">กราฟจะขึ้นหลังจบเดือนที่ 2</p>;
  const W = 640, Hh = 200, mx = Math.max(1, ...hist.map((h) => Math.abs(h.cash)));
  const x = (i: number) => 40 + i * (W - 60) / Math.max(1, hist.length - 1), y = (v: number) => Hh / 2 - v / mx * (Hh / 2 - 20);
  return (
    <svg className="cashc" viewBox={`0 0 ${W} ${Hh}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="เงินสดคงเหลือรายเดือน">
      <line x1="40" x2={W - 20} y1={y(0)} y2={y(0)} stroke="#555" />
      <polyline fill="none" stroke={color} strokeWidth="3" points={hist.map((h, i) => x(i) + ',' + y(h.cash)).join(' ')} />
      {hist.map((h, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(h.cash)} r="4" fill={h.cash < 0 ? '#e8452c' : color} />
          {hist.length <= 14 || i % Math.ceil(hist.length / 12) === 0 || i === hist.length - 1 ? <text x={x(i)} y={Hh - 4} textAnchor="middle">ด.{h.m}</text> : null}
        </g>
      ))}
    </svg>
  );
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export function Finance() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || H.view() !== 'finance') return null;
  const hist = s.hist as Hist[], F = s.fin, recv = s.recv as Receivable[];
  const color = H.color(s.profile.color as string);
  const profit = F.rev - F.cost;
  const tax = taxToDate(s); // review logic.md M1: each year on its own bands
  const projs = (s.deals as any[]).filter((d) => d.proj);
  const gmTarget = H.planGm();
  return (
    <>
      <TaxDesk />
      <section className="pan">
        <h2><span className="ptitle">การเงินของ {s.profile.name}</span></h2>
        <h3>เงินสดคงเหลือสิ้นเดือน</h3>
        <CashChart hist={hist} color={color} />
        <div className="grid2" style={{ marginTop: 12 }}>
          <div><h3>งบกำไรขาดทุน (สะสม)</h3><table><tbody>
            <tr><td>รายได้ตามงานที่ทำเสร็จ</td><td>{baht(F.rev)}</td></tr>
            <tr><td>ค่าใช้จ่าย</td><td>{baht(-F.cost)}</td></tr>
            <tr><td><b>กำไร (ขาดทุน) ก่อนภาษี</b></td><td><b className={profit < 0 ? 'bad' : 'ok'}>{baht(profit)}</b></td></tr>
            <tr><td>ภาษีนิติบุคคลปีที่ปิดบัญชีแล้ว</td><td>{baht(-tax.closed)}</td></tr>
            <tr><td>ภาษีนิติบุคคลปีนี้ประมาณการ ({tax.sme ? 'SME' : 'ไม่เข้าเงื่อนไข SME อัตรา 20%'})</td><td>{baht(-tax.open)}</td></tr>
            {tax.loss > 0 ? <tr><td>ขาดทุนสะสมที่ยังหักภาษีได้ (ไม่เกิน 5 ปี)</td><td>{baht(tax.loss)}</td></tr> : null}
            <tr><td>ภาษีหัก ณ ที่จ่ายที่ยังไม่ได้ใช้เป็นเครดิต</td><td>{baht(tax.credit)}</td></tr>
          </tbody></table></div>
          <div><h3>ฐานะการเงินตอนนี้</h3><table><tbody>
            <tr><td>เงินสด</td><td>{baht(s.cash)}</td></tr>
            <tr><td>เงินรอรับจากลูกค้า <span className="note">รวม VAT</span></td><td>{baht(recv.reduce((a, r) => a + r.a + (r.v || 0), 0))}</td></tr>
            <tr><td>หลักประกันที่ถูกล็อก</td><td>{baht(s.bonds)}</td></tr>
            <tr><td>VAT ที่ต้องนำส่ง</td><td>{baht(-(((s.vatDue as number) || 0) + ((s.vatPrev as number) || 0)))}</td></tr>
            <tr><td>รายได้ MA ต่อเดือน</td><td>{baht(((s.ma as { fee: number }[]) || []).reduce((a, m) => a + m.fee, 0))}</td></tr>
            <tr><td>OD ที่ใช้</td><td>{baht(-s.odUsed)}</td></tr>
            <tr><td>หนี้ครอบครัว</td><td>{baht(-s.loan)}</td></tr>
            <tr><td>คุณถือหุ้น</td><td>{share(1 - s.equity)}</td></tr>
          </tbody></table></div>
        </div>
        {hist.length ? <>
          <h3 style={{ marginTop: 12 }}>รายเดือน <span className="note">12 เดือนล่าสุด</span></h3>
          <div className="scroll"><table><tbody>
            <tr><td>เดือน</td><td>รายได้ (งบกำไรขาดทุน)</td><td>เงินรับจริง (ไม่รวม VAT)</td><td>ค่าใช้จ่าย</td><td>เงินสดสิ้นเดือน</td></tr>
            {hist.slice(-12).map((h) => (
              <tr key={h.m}><td>{mLab(h.m)}</td><td>{baht(h.rev)}</td><td>{baht(h.cin)}</td><td>{baht(h.cost)}</td><td className={h.cash < 0 ? 'bad' : ''}>{baht(h.cash)}</td></tr>
            ))}
          </tbody></table></div>
        </> : null}
      </section>
      <section className="pan">
        <h2><span className="ptitle">Cash Flow Forecast</span> <span className="note">6 เดือนข้างหน้า</span></h2>
        <ForecastTable />
      </section>
      <section className="pan">
        <h2><span className="ptitle">ลูกหนี้ (Accounts Receivable)</span></h2>
        {recv.length ? <div className="scroll"><table><tbody>
          <tr><td>รายการ</td><td>ยอดเข้าบัญชี (รวม VAT หลังหัก ณ ที่จ่าย)</td><td>สถานะ</td></tr>
          {recv.slice().sort((a, b) => a.m - b.m).map((r, i) => (
            <tr key={i}><td>{r.l}</td><td>{baht(r.a + (r.v || 0))}</td><td>{r.m <= s.month ? <span className="warn">ครบกำหนดสิ้นเดือนนี้</span> : 'อีก ' + (r.m - s.month) + ' เดือน'}</td></tr>
          ))}
        </tbody></table></div> : <p className="note">ไม่มี</p>}
      </section>
      <section className="pan">
        <h2><span className="ptitle">กำไรรายโครงการ</span></h2>
        {projs.length ? <>
          <div className="scroll"><table><tbody>
            <tr><td>โครงการ</td><td>มูลค่าสัญญา</td><td>รายได้ที่รับรู้</td><td>ต้นทุนคน</td><td>กำไรขั้นต้น</td></tr>
            {projs.map((d) => {
              const p = d.proj, rec = p.rec || 0, cs = p.cost || 0, g = rec ? Math.round((rec - cs) / rec * 100) : 0;
              return <tr key={d.id}><td>{H.projName(d.id)}</td><td>{baht(d.price)}</td><td>{baht(rec)}</td><td>{baht(-cs)}</td><td className={g < gmTarget ? 'bad' : 'ok'}>{rec ? g + '%' : '-'}</td></tr>;
            })}
          </tbody></table></div>
          <p className="note">เป้ากำไรขั้นต้นตามแผน {gmTarget}%</p>
        </> : <p className="note">ยังไม่มีโครงการ</p>}
      </section>
    </>
  );
}
