// Sales screen (legacy renderSales): deal count and value per pipeline stage, sales metrics,
// and the SPIN/MEDDPICC requirement analysis of deals in discovery.
import { legacyHelpers, useGame } from '../store/bridge';
import { baht } from './format';
import { Html } from './Html';

/* eslint-disable @typescript-eslint/no-explicit-any */
const STAGES: [string, string][] = [['lead', 'New Lead'], ['qual', 'Qualified'], ['met', 'Discovery'], ['proposed', 'Proposal'], ['tor', 'TOR ภาครัฐ'], ['prep', 'เตรียมซอง'], ['bid', 'ยื่นซองแล้ว'], ['won', 'Won'], ['lost', 'Lost / No-Go']];
const pct = (a: number, b: number) => (b ? Math.round(a / b * 100) : 0);

interface Deal { id: string; stage: string; price?: number; nogo?: boolean; wonM?: number; cm?: number }

export function Sales() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || H.view() !== 'sales') return null;
  const deals = s.deals as unknown as Deal[], C = (id: string) => H.client(id);
  const cn = STAGES.map(([k, l]) => {
    const ds = deals.filter((d) => d.stage === k && C(d.id));
    return [l, ds.length, ds.reduce((a, d) => a + (d.price || C(d.id).budget), 0)] as const;
  });
  const mx = Math.max(1, ...cn.map((x) => x[1]));
  const won = deals.filter((d) => d.stage === 'won'), lost = deals.filter((d) => d.stage === 'lost' && !d.nogo);
  const wr = won.length + lost.length ? pct(won.length, won.length + lost.length) : null;
  const avg = won.length ? won.reduce((a, d) => a + (d.price || 0), 0) / won.length : 0;
  const cyc = won.filter((d) => d.wonM && d.cm).map((d) => d.wonM! - d.cm! + 1);
  const wv = H.wPipe(), rev = (H.plan() as any).rev, cov = rev ? wv / rev : 0;
  const open = deals.filter((d) => ['qual', 'met', 'proposed'].includes(d.stage) && C(d.id) && C(d.id).facts);
  return (
    <>
      <section className="pan">
        <h2><span className="ptitle">Sales Pipeline</span> <span className="note">จำนวนดีลและมูลค่าในแต่ละขั้น</span></h2>
        {cn.map(([l, n, v]) => (
          <div className="rbar w" key={l}><span>{l}</span><i style={{ width: `${n / mx * 100}%` }} /><span>{n} · {baht(v)}</span></div>
        ))}
        <div className="kv" style={{ marginTop: 12 }}>
          <div><span>Pipeline ถ่วงน้ำหนัก</span><b>{baht(wv)}</b></div>
          <div><span>เทียบเป้ารายได้ต่อเดือน</span><b className={cov < 2 ? 'warn' : ''}>{cov.toFixed(1)} เท่า</b></div>
          <div><span>อัตราชนะ</span><b>{wr == null ? '-' : wr + '%'}</b></div>
          <div><span>มูลค่าเฉลี่ยต่อดีล</span><b>{won.length ? baht(avg) : '-'}</b></div>
          <div><span>รอบการขายเฉลี่ย</span><b>{cyc.length ? (cyc.reduce((a, b) => a + b, 0) / cyc.length).toFixed(1) + ' เดือน' : '-'}</b></div>
          <div><span>ลูกค้าติดต่อเข้ามาเอง (3 เดือน)</span><b>{H.sigSum('inb', 3)} ราย</b></div>
        </div>
        <p className="note">Pipeline ถ่วงน้ำหนัก = มูลค่าดีลแต่ละขั้น × โอกาสปิดของขั้นนั้น</p>
        <button className="sm" data-act="card" data-id="pipeline">หลักคิด</button>
      </section>
      <section className="pan">
        <h2><span className="ptitle">วิเคราะห์ Requirement</span> <span className="note">ข้อมูลจาก Discovery แยกตาม SPIN</span></h2>
        {open.length ? open.map((d, i) => <Html key={i} html={H.reqHTML(d)} />) : <p className="note">ยังไม่มีดีลที่อยู่ระหว่าง Discovery</p>}
        <button className="sm" data-act="card" data-id="spin">หลักคิด SPIN</button>
      </section>
    </>
  );
}
