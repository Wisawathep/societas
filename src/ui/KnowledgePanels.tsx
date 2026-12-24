// Panels built on the business-knowledge compendium, formerly legacy HTML helpers: the
// theory-of-constraints bottleneck box on HQ (consHTML), risk responses in the risk register
// (rrHTML), VRIO on strategy (vrioHTML), balance sheet + cash conversion cycle on finance
// (bsHTML) and business outcomes on the learning screen (outcHTML). The numbers still come from
// legacy functions through the bridge; buttons keep data-act/data-go for the legacy handlers.
import { Fragment } from 'react';
import { legacyHelpers } from '../store/bridge';
import { baht } from './format';

/** The one constraint that limits the whole company this month (legacy consHTML). */
export function Bottleneck() {
  const k = legacyHelpers().bottleneck();
  if (!k) return <div className="cons"><b>คอขวดเดือนนี้</b><span className="note">ยังไม่พบจุดที่จำกัดทั้งระบบชัดเจน ใช้เวลาเตรียมงานถัดไป</span></div>;
  const [, label, why, loop, go, goLabel] = k;
  return (
    <div className="cons">
      <b>คอขวดเดือนนี้: {label}</b>
      <span className="note">{why} · ระบบเร็วได้เท่าจุดที่ช้าที่สุด แก้ตรงนี้ก่อนจุดอื่น</span>
      <div className="loop">{loop.map((x, i) => <Fragment key={i}>{i ? <i>→</i> : null}<span>{x}</span></Fragment>)}<i>↺</i></div>
      <div className="acts"><button className="sm" data-go={go}>{goLabel}</button><button className="sm" data-act="card" data-id="toc">หลักคิด</button></div>
    </div>
  );
}

const RR_LABEL: Record<string, string> = { reduce: 'ลดความเสี่ยง', transfer: 'โอนความเสี่ยง', accept: 'ยอมรับ' };

/** Response buttons for one risk, or the response chosen in the last 2 months (legacy rrHTML). */
export function RiskResponse({ c, p }: { c: string; p?: string }) {
  const H = legacyHelpers(), done = H.rrDone(p ? `${c}:${p}` : c);
  if (done) return <><br /><span className="tag ok">รับมือแล้ว: {RR_LABEL[done.k]} ({done.m})</span></>;
  return (
    <><br /><span className="rract">
      <button className="sm" data-act="rr" data-id={c} data-p={p} data-v="reduce" title="ใช้ 1 แต้มลงมือลดโอกาสหรือผลกระทบของความเสี่ยงนี้">ลดความเสี่ยง (1 แต้ม)</button>
      {H.rrTransfer(c) ? <button className="sm" data-act="rr" data-id={c} data-p={p} data-v="transfer" title="ส่งความเสี่ยงให้คนอื่นรับแทน เช่น ขายลูกหนี้ จ้างพาร์ทเนอร์ มีค่าใช้จ่าย">โอนความเสี่ยง</button> : null}
      <button className="sm" data-act="rr" data-id={c} data-p={p} data-v="accept" title="รับรู้และเฝ้าดู ไม่ทำอะไรเพิ่ม">ยอมรับไว้</button>
    </span></>
  );
}

const vrioResult = ([, v, r, i, o]: [string, boolean, boolean, boolean, boolean]): [string, string] =>
  !v ? ['เสียเปรียบ', 'bad'] : !r ? ['เท่าเทียมคู่แข่ง', ''] : !i ? ['ได้เปรียบชั่วคราว', 'warn'] : !o ? ['ได้เปรียบแต่ใช้ไม่เต็มที่', 'warn'] : ['ได้เปรียบยั่งยืน', 'ok'];
const ck = (b: boolean) => (b ? '✓' : '✗');

/** VRIO check of the company's resources (legacy vrioHTML). */
export function Vrio() {
  return (
    <section className="pan">
      <h2><span className="ptitle">ทรัพยากรของบริษัท (VRIO)</span></h2>
      <div className="scroll"><table><tbody>
        <tr><td>ทรัพยากร</td><td>มีค่า</td><td>หายาก</td><td>เลียนแบบยาก</td><td>องค์กรพร้อมใช้</td><td>ผล</td></tr>
        {legacyHelpers().vrioRows().map((x) => {
          const [l, c] = vrioResult(x);
          return <tr key={x[0]}><td>{x[0]}</td><td>{ck(x[1])}</td><td>{ck(x[2])}</td><td>{ck(x[3])}</td><td>{ck(x[4])}</td><td className={c}><b>{l}</b></td></tr>;
        })}
      </tbody></table></div>
      <p className="note">Barney (1991, 1995): ความได้เปรียบที่ยั่งยืนมาจากทรัพยากรที่ครบทั้ง 4 ข้อ ไม่ใช่จากการทำทุกอย่างเหมือนคู่แข่ง</p>
      <button className="sm" data-act="card" data-id="vrio">หลักคิด</button>
    </section>
  );
}

const Row = ({ x }: { x: [string, number] }) => <tr><td>{x[0]}</td><td>{baht(x[1])}</td></tr>;

/** Estimated balance sheet and cash conversion cycle (legacy bsHTML). */
export function BalanceSheet() {
  const { m, A, L, cap, tA, tL, eq, ccc } = legacyHelpers().bsData();
  return (
    <section className="pan">
      <h2><span className="ptitle">งบแสดงฐานะการเงิน (Balance Sheet)</span> <span className="note">ณ ต้น {m} · ประมาณการ</span></h2>
      <div className="grid2">
        <div><h3>สินทรัพย์</h3><table><tbody>
          {A.filter((x) => x[1]).map((x) => <Row key={x[0]} x={x} />)}
          <tr><td><b>รวมสินทรัพย์</b></td><td><b>{baht(tA)}</b></td></tr>
        </tbody></table></div>
        <div><h3>หนี้สินและส่วนของเจ้าของ</h3><table><tbody>
          {L.filter((x) => x[1]).map((x) => <Row key={x[0]} x={x} />)}
          <tr><td><b>รวมหนี้สิน</b></td><td><b>{baht(tL)}</b></td></tr>
          <tr><td>ทุนที่ลงไว้</td><td>{baht(cap)}</td></tr>
          <tr><td>กำไร (ขาดทุน) สะสม</td><td className={eq - cap < 0 ? 'bad' : 'ok'}>{baht(eq - cap)}</td></tr>
          <tr><td><b>รวมส่วนของเจ้าของ</b></td><td><b className={eq < 0 ? 'bad' : ''}>{baht(eq)}</b></td></tr>
        </tbody></table></div>
      </div>
      <p className="note">สินทรัพย์ = หนี้สิน + ส่วนของเจ้าของ เสมอ · ส่วนของเจ้าของติดลบแปลว่าขาดทุนจนทุนหมด แม้ยังมีเงินสดอยู่</p>
      <h3 style={{ marginTop: 12 }}>วงจรเงินสด (Cash Conversion Cycle)</h3>
      {ccc ? (
        <>
          <div className="kv">
            <div><span>เก็บเงินลูกค้า (DSO)</span><b>{ccc.dso} วัน</b></div>
            <div><span>งานทำแล้วรอวางบิล</span><b>{ccc.duo} วัน</b></div>
            <div><span>จ่ายเงินเดือนช้ากว่าการทำงาน</span><b>≈ 15 วัน</b></div>
            <div><span>CCC</span><b className={ccc.ccc > 60 ? 'bad' : ccc.ccc > 30 ? 'warn' : 'ok'}>{ccc.ccc} วัน</b></div>
            <div><span>เงินทุนหมุนเวียนที่ต้องมี</span><b>{baht(ccc.need)}</b></div>
          </div>
          <p className="note">CCC = DSO + วันที่งานรอวางบิล − วันที่จ่ายเงินเดือนช้ากว่าที่ใช้แรงงาน · ยิ่งยาว ยิ่งต้องมีเงินสดสำรองมาก ลดได้ด้วยมัดจำ วางบิลตามงวดถี่ขึ้น และเร่งตรวจรับ</p>
        </>
      ) : <p className="note">จบเดือนที่มีรายได้ก่อนจึงคำนวณได้</p>}
      <div className="acts"><button className="sm" data-act="card" data-id="balance">หลักคิดงบดุล</button><button className="sm" data-act="card" data-id="ccc">หลักคิด CCC</button></div>
    </section>
  );
}

const OUTC: [string, string][] = [['fin', 'เงินสดและ Runway'], ['ops', 'การใช้กำลังคน และกำไรจริงเทียบที่เสนอ'], ['people', 'ขวัญกำลังใจทีม'], ['strat', 'ผล OKR']];

/** Business outcomes, kept apart from the decision-process scores (legacy outcHTML). */
export function Outcomes() {
  const H = legacyHelpers();
  return (
    <section className="pan">
      <h2><span className="ptitle">ผลลัพธ์ธุรกิจ</span> <span className="note">แยกจากคะแนนการตัดสินใจ</span></h2>
      {OUTC.map(([k, t]) => {
        const v = H.outcV(k);
        return (
          <div key={k} className="rbar">
            <span>{t}</span>
            <i style={{ width: `${v || 0}%`, background: v == null ? '#444' : v < 50 ? 'var(--red)' : v < 70 ? 'var(--yel)' : 'var(--grn)' }} />
            <span>{v == null ? '-' : v}</span>
          </div>
        );
      })}
      <p className="note">ผลลัพธ์ดีอาจมาจากโชค ผลลัพธ์แย่อาจมาจากการตัดสินใจที่ถูกแต่เจอเหตุสุดวิสัย คะแนนความสามารถ CEO จึงนับจากกระบวนการตัดสินใจเท่านั้น (Annie Duke: อย่าตัดสินการตัดสินใจจากผลลัพธ์)</p>
    </section>
  );
}
