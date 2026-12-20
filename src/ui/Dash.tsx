// CEO Dashboard panels on HQ (legacy renderDash): decisions to make, risk register, finance
// overview and latest mails. Decisions and risks are still computed by legacy functions.
import { legacyHelpers, useGame } from '../store/bridge';
import { baht } from './format';
import { Html } from './Html';
import { Bottleneck, RiskResponse } from './KnowledgePanels';
import { MTAG } from './Docs';

const LV = ['', 'ต่ำ', 'กลาง', 'สูง'];
const pct = (a: number, b: number) => (b ? Math.round(a / b * 100) : 0);
const shown = () => legacyHelpers().view() === 'hq';

export function DashDecisions() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || !shown()) return null;
  const D = H.decisions();
  return (
    <>
      <Bottleneck />
      {D.length ? D.slice(0, 8).map(([u, t, d, a, id, l], i) => (
        <div className={`tip l${u >= 3 ? 3 : u === 2 ? 2 : 1}`} key={i}>
          <b>{t}</b><span>{d}</span>
          {a === 'go' ? <button className="sm" data-go={id}>{l}</button> : <button className="sm" data-act={a} data-id={id}>{l}</button>}
        </div>
      )) : <p className="note">ไม่มีเรื่องค้าง ใช้เวลาไปหาลูกค้าใหม่หรือพัฒนาทีม</p>}
      {D.length > 8 ? <p className="note">และอีก {D.length - 8} เรื่อง</p> : null}
    </>
  );
}

export function DashRisks() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || !shown()) return null;
  const R = H.risks(), blind = H.mode() === 'blind';
  if (!R.length) return <p className="note">ยังไม่พบความเสี่ยงสำคัญ</p>;
  return (
    <>
      <table><tbody>
        <tr><td>ความเสี่ยง</td><td>โอกาส</td><td>ผลกระทบ</td></tr>
        {R.slice(0, 7).map((r, i) => (
          <tr key={i}>
            <td>
              <b className={r.s >= 6 ? 'bad' : r.s >= 4 ? 'warn' : ''}>{r.t}</b><br />
              <span className="note">{r.d}{blind ? '' : ' · รับมือ: ' + r.m}</span>
              {H.hasCard(r.c) ? <> <button className="sm" data-act="card" data-id={r.c}>หลักคิด</button></> : null}
              <RiskResponse c={r.c} />
            </td>
            <td>{LV[r.l]}</td><td>{LV[r.i]}</td>
          </tr>
        ))}
      </tbody></table>
      <p className="note">Risk Register: คะแนน = โอกาสเกิด × ผลกระทบ ทบทวนทุกเดือน</p>
    </>
  );
}

export function DashFinance() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || !shown()) return null;
  const { last: h, yv, yc, ydc, ex, rev } = H.dashFin(), mx = Math.max(1, ...ex.map((x) => x[1]));
  return (
    <>
      <div className="kv">
        <div><span>รายได้เดือนก่อน</span><b>{baht(h.rev)}</b></div>
        <div><span>กำไรเดือนก่อน</span><b className={h.rev - h.cost < 0 ? 'bad' : 'ok'}>{baht(h.rev - h.cost)}</b></div>
        <div><span>รายได้ปีนี้</span><b>{baht(yv)}</b></div>
        <div><span>กำไรปีนี้</span><b className={yv - yc < 0 ? 'bad' : 'ok'}>{baht(yv - yc)}</b></div>
        <div><span>กำไรขั้นต้นปีนี้</span><b>{yv ? pct(yv - ydc, yv) + '%' : '-'}</b></div>
        <div><span>เป้ารายได้ต่อเดือน</span><b>{baht(rev)}</b></div>
      </div>
      <h3 style={{ marginTop: 14 }}>ค่าใช้จ่ายประจำเดือน {baht(ex.reduce((a, x) => a + x[1], 0))}</h3>
      {ex.map(([l, v]) => <div className="rbar w" key={l}><span>{l}</span><i style={{ width: `${v / mx * 100}%` }} /><span>{baht(v)}</span></div>)}
      <p className="note">รายได้นับตามงานที่ทำเสร็จ (เกณฑ์คงค้าง) ไม่ใช่เงินที่เข้า ดูความต่างในหน้าการเงิน</p>
    </>
  );
}

interface Mail { id: string; read?: boolean; tag: string; subj: string; from: string; m: number }

export function DashMail() {
  const s = useGame();
  if (!s?.profile || !shown()) return null;
  const all = (s.mail as unknown as Mail[]) || [], M = all.slice(0, 4), un = all.filter((x) => !x.read).length;
  return (
    <>
      {M.length ? M.map((x) => (
        <button key={x.id} className={`mrow${x.read ? '' : ' unread'}`} data-act="mopen" data-id={x.id}>
          <span className="mtag">{MTAG[x.tag] || x.tag}</span><b>{x.subj}</b><span className="note">{x.from} · เดือน {x.m}</span>
        </button>
      )) : <p className="note">ยังไม่มีอีเมล</p>}
      <button className="sm" data-go="inbox">เปิดกล่องอีเมล{un ? ' (' + un + ' ยังไม่อ่าน)' : ''}</button>
    </>
  );
}
