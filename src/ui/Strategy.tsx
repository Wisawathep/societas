// Strategy screen, top part (legacy renderStrategy): profile, locked initial plan, the strategic
// management cycle, plan-vs-actual variance and versioned strategic plans.
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import { baht } from './format';
import { OrgLevel, QuarterSplit } from './Org';
import ceoJson from '../content/legacy/CEO_BG.json';

/* eslint-disable @typescript-eslint/no-explicit-any */
interface Plan { v: number; m: number; strat: string; gm: number; rev: number; reason?: string; swot?: Record<string, string> }
interface Hist { m: number; rev: number; dc?: number }

function Swot({ x }: { x?: Record<string, string> }) {
  if (!x || !Object.values(x).some(Boolean)) return <p className="note">ยังไม่ได้เขียน SWOT</p>;
  return (
    <div className="grid2">
      {([['s', 'จุดแข็ง'], ['w', 'จุดอ่อน'], ['o', 'โอกาส'], ['t', 'อุปสรรค']] as const).map(([k, n]) => (
        <div key={k}><b>{n}</b><p className="note">{x[k] || '-'}</p></div>
      ))}
    </div>
  );
}

export function Strategy() {
  const s = useGame();
  const Hl = legacyHelpers();
  const P = s?.profile as any;
  if (!s || !P) return null;
  const plans = s.plans as Plan[], B0 = plans[0]!, cur = Hl.plan() as Plan, H = s.hist as Hist[];
  const rev = H.reduce((a, h) => a + h.rev, 0), dc = H.reduce((a, h) => a + (h.dc || 0), 0), avg = H.length ? rev / H.length : 0, gm = rev ? (rev - dc) / rev * 100 : 0;
  // a new plan is judged on the months since it was made (audit 2026-12-24 EV-16)
  const N = plans.length > 1 ? H.filter((h) => h.m >= cur.m) : H, r1 = N.reduce((a, h) => a + h.rev, 0), avg1 = N.length ? r1 / N.length : 0, gm1 = r1 ? (r1 - N.reduce((a, h) => a + (h.dc || 0), 0)) / r1 * 100 : 0;
  const row = (n: string, a: number, b: number, c: number, x: number, f: (x: number) => string) => (
    <tr><td>{n}</td><td>{f(a)}</td><td>{f(b)}</td><td><b>{H.length ? f(c) : '-'}</b></td>{plans.length > 1 ? <td><b>{N.length ? f(x) : '-'}</b></td> : null}<td className={N.length && x < b ? 'bad' : 'ok'}>{N.length ? (x >= b ? '+' : '') + f(x - b) : '-'}</td></tr>
  );
  const pct = (x: number) => Math.round(x) + '%';
  return (
    <>
    <QuarterSplit />
    <OrgLevel />
    <div className="cmain" style={{ display: 'grid' }}>
      <div>
        <section className="pan">
          <h2><span className="ptitle">Company Profile</span> <span className="note">เอกสารคงที่</span></h2>
          <table className="kvt"><tbody>
            <tr><td>ชื่อบริษัท</td><td>{P.name}</td></tr>
            <tr><td>ธุรกิจ</td><td>Software House รับพัฒนาระบบให้ลูกค้าองค์กรและภาครัฐ</td></tr>
            <tr><td>วิสัยทัศน์</td><td>{P.vision || '-'}</td></tr>
            <tr><td>กลุ่มลูกค้าหลัก</td><td>{Hl.focus(P.focus).t}</td></tr>
            <tr><td>CEO</td><td>{(ceoJson as Record<string, { t: string }>)[P.ceo]!.t}</td></tr>
            <tr><td>โหมดการเรียน</td><td>{Hl.modeLabel()}</td></tr>
          </tbody></table>
        </section>
        <section className="pan">
          <h2><span className="ptitle">Initial Business Plan</span> <span className="note">แผนตั้งต้น · ล็อกไว้ห้ามแก้</span></h2>
          <table className="kvt"><tbody>
            <tr><td>กลยุทธ์</td><td>{Hl.strat(B0.strat)}</td></tr>
            <tr><td>เป้ากำไรขั้นต้น</td><td>{B0.gm}%</td></tr>
            <tr><td>เป้ารายได้ต่อเดือน</td><td>{baht(B0.rev)}</td></tr>
          </tbody></table>
          <Swot x={B0.swot} />
        </section>
        <section className="pan">
          <h2><span className="ptitle">วงจรบริหารเชิงกลยุทธ์</span></h2>
          <ol className="note">
            <li><b>สำรวจสภาพแวดล้อม:</b> SWOT ในแผน ข้อมูลลูกค้าในห้องประชุม</li>
            <li><b>กำหนดกลยุทธ์:</b> แผนธุรกิจและการปรับแผน</li>
            <li><b>นำไปปฏิบัติ:</b> จัดทีม รับงาน ส่งมอบ</li>
            <li><b>ประเมินผลและควบคุม:</b> ตารางแผนเทียบผลจริงด้านล่าง</li>
          </ol>
          <button className="sm" data-act="card" data-id="strategy">หลักคิด</button>
        </section>
      </div>
      <div>
        <section className="pan">
          <h2><span className="ptitle">แผนเทียบผลจริง</span> <span className="note">Variance Analysis</span></h2>
          <div className="scroll"><table><tbody>
            <tr><td></td><td>แผนตั้งต้น</td><td>แผนปัจจุบัน v{cur.v}</td><td>ผลจริง{plans.length > 1 ? 'ทั้งเกม' : ''}</td>{plans.length > 1 ? <td>ผลจริงตั้งแต่ {mLab(cur.m)}</td> : null}<td>ต่างจากแผนปัจจุบัน</td></tr>
            {row('รายได้เฉลี่ยต่อเดือน', B0.rev, cur.rev, avg, avg1, baht)}
            {row('กำไรขั้นต้น', B0.gm, cur.gm, gm, gm1, pct)}
          </tbody></table></div>
          <p className="note">รายได้ = รายได้ตามงานที่ทำเสร็จ · กำไรขั้นต้น = รายได้ลบต้นทุนตรง (เงินเดือนคนที่ลงโครงการ OT ฟรีแลนซ์ และคนที่ไปรับงานช่วง) {H.length ? '· ข้อมูล ' + H.length + ' เดือน' : '· ยังไม่มีข้อมูล เล่นจบเดือนแรกก่อน'}</p>
          <button className="sm" data-act="card" data-id="variance">หลักคิด</button>
        </section>
        <section className="pan">
          <h2><span className="ptitle">Strategic Plan</span> <span className="note">ปรับได้ ทุกฉบับถูกเก็บไว้</span></h2>
          {plans.slice().reverse().map((x) => (
            <div className={`tip ${x === cur ? 'l2' : ''}`} key={x.v}>
              <b>v{x.v} · เดือน {x.m} · {Hl.strat(x.strat)} · GM {x.gm}% · {baht(x.rev)}/เดือน</b>
              <span>{x.reason || 'แผนตั้งต้น'}</span>
            </div>
          ))}
          <Swot x={cur.swot} />
          <button className="pri" data-act="replan">ปรับแผนกลยุทธ์ (2)</button>
        </section>
      </div>
    </div>
    </>
  );
}
