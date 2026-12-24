// Strategy screen, BI part (legacy renderStrat2): market analysis, rivals (Four Corners),
// Five Forces self-assessment, Ansoff growth direction, then the legacy VRIO panel.
// Form fields are uncontrolled, so what the player picked survives re-renders (legacy copied
// the values back by hand); the legacy five/growth handlers read them by id on click.
import { legacyHelpers, useGame } from '../store/bridge';
import { yr } from '../engine/calendar';
import { segment } from '../engine/projects';
import { baht } from './format';
import { Html } from './Html';
import { Vrio } from './KnowledgePanels';

/* eslint-disable @typescript-eslint/no-explicit-any */
const SEGI: Record<string, [string, string, string, string]> = {
  govs: ['1–9 ล้าน (e-Bidding) / ≤ 5 แสน (เฉพาะเจาะจง)', 'หลังตรวจรับ 1–2 เดือน', 'ไม่มีมัดจำ', 'หลักประกันสัญญา 5% และค่าปรับ'],
  sme: ['2.5–9 แสน', 'ประมาณ 30 วัน', '30–50%', 'ขอบเขตเปลี่ยนบ่อย งบน้อย'],
  corp: ['0.9–2.8 ล้าน', '30–60 วัน', 'ไม่เกิน 30%', 'จัดซื้อเทียบราคา 3 ราย'],
};
const RISK: Record<string, string> = { 'ต่ำ': 'lo', 'กลาง': 'md', 'สูง': 'hi' };

function Trend({ f }: { f: number }) {
  const p = Math.round((f - 1) * 100), t = p ? ` ${p > 0 ? '+' : '−'}${Math.abs(p)}%` : '';
  return f >= 1.15 ? <b className="ok">▲ ขยายตัว{t}</b> : f <= 0.85 ? <b className="bad">▼ หดตัว{t}</b> : <b>● ทรงตัว{t}</b>;
}

export function StrategyBi() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile) return null;
  const { SEGN, RIVALS, FF, GROWTH } = H.bi();
  const M = (s.mkt as any) || {}, five = (s.five as any) || {}, gw = s.growth as any;
  const rec: Record<string, { w: number; l: number; r: number }> = {};
  (s.deals as any[]).forEach((d) => {
    const c = H.client(d.id); if (!c) return; const k = segment(c);
    const x = (rec[k] ||= { w: 0, l: 0, r: 0 });
    if (d.stage === 'won') x.w++; if (d.stage === 'lost' && !d.nogo) x.l++; if (d.proj) x.r += d.proj.rec || 0;
  });
  const segs = Object.keys(SEGN);
  return (
    <>
      <section className="pan">
        <h2><span className="ptitle">วิเคราะห์ตลาด</span> <span className="note">ข้อมูลปีที่ {M.y || yr(s.month)} · อัปเดตทุกมกราคม</span></h2>
        <div className="scroll"><table className="fin"><tbody>
          <tr><td>กลุ่มลูกค้า</td><td>ความต้องการปีนี้</td><td>งบต่อโครงการ</td><td>เงินเข้า</td><td>มัดจำ</td><td>ข้อควรระวัง</td><td>ผลงานคุณ</td></tr>
          {segs.map((k) => {
            const r = rec[k] || { w: 0, l: 0, r: 0 }, i = SEGI[k]!;
            return <tr key={k}><td><b>{SEGN[k]}</b></td><td><Trend f={M[k] || 1} /></td><td>{i[0]}</td><td>{i[1]}</td><td>{i[2]}</td><td>{i[3]}</td><td>ชนะ {r.w} แพ้ {r.l}<br /><span className="note">{baht(r.r)}</span></td></tr>;
          })}
        </tbody></table></div>
        {(M.news || []).map((n: string, i: number) => <div className="tip l1" key={i}><span>{n}</span></div>)}
        <p className="note">ข่าวตลาดเป็นสถานการณ์จำลอง ส่วนเงื่อนไขการจ่ายเงินและกติกาภาครัฐอิงแนวปฏิบัติจริง ความต้องการของตลาดมีผลต่อลูกค้าที่ติดต่อเข้ามาและงบประมาณ</p>
        <button className="sm" data-act="card" data-id="pestel">หลักคิด PESTEL</button>
      </section>
      <section className="pan">
        <h2><span className="ptitle">วิเคราะห์คู่แข่ง</span> <span className="note">กรอบ Four Corners ของ Porter · บริษัทสมมติ</span></h2>
        <div className="grid2">
          {RIVALS.map((r: any) => (
            <div className="deal" key={r.n}>
              <h3>{r.n}</h3>
              <div className="meta"><span className="tag">{SEGN[r.seg]}</span><span className={`tag ${r.p < 1 ? 'warn' : ''}`}>ระดับราคา {r.p < 1 ? 'ต่ำกว่า' : 'สูงกว่า'}ตลาด {Math.round(Math.abs(1 - r.p) * 100)}%</span></div>
              <div className="note"><b>เป้าหมาย:</b> {r.g}<br /><b>กลยุทธ์ปัจจุบัน:</b> {r.s}<br /><b>สมมติฐาน:</b> {r.a}<br /><b>ความสามารถ:</b> {r.c}</div>
            </div>
          ))}
        </div>
        <button className="sm" data-act="card" data-id="competitor">หลักคิด</button>
      </section>
      <section className="pan">
        <h2><span className="ptitle">Porter's Five Forces</span> <span className="note">ประเมินเอง แล้วเทียบมุมมองผู้เชี่ยวชาญ (1 แต้ม)</span></h2>
        <label htmlFor="ffSeg">ตลาดที่จะวิเคราะห์</label>
        <select id="ffSeg">{segs.map((k) => <option key={k} value={k}>{SEGN[k]}{five[k] ? ' · เคยทำ ' + five[k].sc + '/100' : ''}</option>)}</select>
        <div className="grid2" style={{ marginTop: 8 }}>
          {FF.map(([k, l]: [string, string]) => (
            <div key={k}><label htmlFor={`ff-${k}`}>{l}</label>
              <select id={`ff-${k}`} defaultValue=""><option value="">เลือก</option><option value="1">ต่ำ</option><option value="2">กลาง</option><option value="3">สูง</option></select>
            </div>
          ))}
        </div>
        <div className="acts" style={{ marginTop: 10 }}><button className="pri" data-act="five">ส่งผลวิเคราะห์ (1)</button><button className="sm" data-act="card" data-id="porter5">หลักคิด</button></div>
      </section>
      <section className="pan">
        <h2><span className="ptitle">แผนการเติบโต</span> <span className="note">Ansoff Matrix · เปลี่ยนทิศทางใช้ 2 แต้ม</span></h2>
        <p>ทิศทางปัจจุบัน: <b>{gw ? GROWTH[gw.k]![0] + (gw.seg ? ' → ' + SEGN[gw.seg] : '') + ' (ตั้งแต่เดือน ' + gw.m + ')' : 'ยังไม่กำหนด'}</b>
          {gw && gw.k === 'pdev' ? ` · ${s.month - gw.m < 6 ? 'กำลังพัฒนาเดือนที่ ' + (s.month - gw.m + 1) + '/6' : 'MRR ' + baht(gw.mrr)}` : ''}</p>
        <div className="choices" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
          {Object.entries(GROWTH).map(([k, o]: [string, any]) => (
            <label key={k}>
              <input type="radio" name="gw" value={k} defaultChecked={!!gw && gw.k === k} />
              <b>{o[0]}</b><span>{o[1]}</span>
              {H.mode() === 'guided' ? <span className={`risk ${RISK[o[2]]}`}>ความเสี่ยง{o[2]}</span> : null}
            </label>
          ))}
        </div>
        <label htmlFor="gwSeg">ถ้าขยายตลาดใหม่ เลือกกลุ่มเป้าหมาย</label>
        <select id="gwSeg">{segs.map((k) => <option key={k} value={k}>{SEGN[k]}</option>)}</select>
        <label htmlFor="gwWhy" style={{ marginTop: 8 }}>เหตุผล (ใช้ข้อมูลตลาด คู่แข่ง และ Five Forces)</label>
        <textarea id="gwWhy" rows={2} placeholder="เช่น ตลาดองค์กรขยายตัว คู่แข่งรายใหญ่ไม่รับงานขนาดกลาง เรามี SA ที่ออกแบบระบบได้" />
        <div className="acts" style={{ marginTop: 10 }}><button className="pri" data-act="growth">กำหนดทิศทาง (2)</button><button className="sm" data-act="card" data-id="ansoff">หลักคิด</button></div>
      </section>
      <Vrio />
    </>
  );
}
