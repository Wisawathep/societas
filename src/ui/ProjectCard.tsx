// One active project on the projects screen (legacy projCard): status, plan, burn-up chart,
// EVM numbers (as the team reports them unless a PM or a deep audit gives the truth),
// milestones and invoices, people on the project, change requests and CEO actions.
// Buttons and the "add person" select keep their data-act / data-addp hooks for the legacy
// click and change handlers.
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import { onSubcontract } from '../engine/finance';
import { netPrice, vatIncluded, type Client, type Deal } from '../engine/projects';
import { deliveryV } from '../engine/work';
import termsJson from '../content/legacy/TERMS.json';
import { baht } from './format';
import { Html } from './Html';
import { Avatar } from './Portraits';
import { WorkControl } from './WorkControl';

const TERMS = termsJson as Record<string, { d: number; m: number; f: number }>;
const CR_LABEL: Record<string, string> = { free: 'ทำให้ฟรี', crq: 'ทำเป็น CR คิดเงินเพิ่ม', later: 'เลื่อนไปเฟส 2' };

interface Proj { effort: number; done: number; q: number; start?: number; planM?: number; ms?: number[]; msM?: Record<number, number>; hd?: number[]; debt?: number; wait?: number; ot?: boolean }
export interface CardDeal { id: string; price: number; term?: string; wonM?: number; due?: number; ko?: unknown; proj?: Proj; crs?: { m: number; v: string; e: number }[]; estGM?: number; audit?: number; uat?: number }
interface Person { id: string; n: string; r: string; k: number; m: number; as?: string }

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Planned vs actual work done per month (legacy burnSVG). */
export function BurnChart({ p }: { p: Proj }) {
  const hd = [0, ...(p.hd || [])], pm = p.planM || 3, n = Math.max(pm, hd.length - 1, 1), W = 300, H = 140;
  const x = (i: number) => 34 + (i * (W - 44)) / n, y = (v: number) => H - 22 - (v / p.effort) * (H - 44);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="ความคืบหน้าเทียบแผน">
      <line x1="34" x2={W - 10} y1={y(p.effort)} y2={y(p.effort)} stroke="#555" strokeDasharray="3 3" />
      <line x1="34" x2={W - 10} y1={y(0)} y2={y(0)} stroke="#444" />
      <polyline fill="none" stroke="#999" strokeWidth="2" strokeDasharray="6 4" points={`${x(0)},${y(0)} ${x(pm)},${y(p.effort)}`} />
      <polyline fill="none" stroke="var(--hot)" strokeWidth="3" points={hd.map((v, i) => x(i) + ',' + y(Math.min(v, p.effort))).join(' ')} />
      <text x="34" y="14">เส้นประ = แผน · แดง = งานเสร็จจริง</text>
      <text x={W - 10} y={H - 6} textAnchor="end">{n} เดือน</text>
      <text x="34" y={H - 6}>เริ่ม</text>
    </svg>
  );
}

export function ProjectCard({ d }: { d: CardDeal }) {
  const s = useGame()!;
  const H = legacyHelpers();
  const p = H.viewP(d) as Proj, c = H.client(d.id) as { name: string; type: string }, st = H.pstat(d) as { s: string; c: string; known?: boolean; spi?: number | null }, v = deliveryV(s, d as unknown as Deal, c as Client);
  const rem = p.effort - p.done, eta = v > 0 ? s.month + Math.ceil(rem / v) - 1 : null;
  const st0 = p.start || d.wonM || s.month, pe = st0 + (p.planM || 3) - 1, due = c.type.startsWith('gov') && d.due ? d.due - 1 : pe;
  const team = s.team as unknown as Person[];
  const mem = team.filter((x) => x.as === d.id), others = team.filter((x) => x.as !== d.id && !onSubcontract(s, x.id));
  const t = TERMS[String(d.term)] || { d: 0, m: 0.4, f: 0.3 };
  const mile: [number, number][] = c.type === 'gov' ? [[0.33, 0.3], [0.66, 0.4], [1, 0.3]] : [[0.5, t.m], [1, t.f]];
  const near = mile.some(([th, pc], i) => pc && !(p.ms || []).includes(i) && p.done >= (th - 0.15) * p.effort);
  const where = (x: Person) => (x.as ? (x.as === 'train' ? 'ฝึกอบรม' : x.as === 'sales' ? 'ช่วยขาย' : H.projName(x.as)) : 'ว่าง');
  const cpi = H.cpiK(d), gm = H.gmK(d), known = H.knownP(d);
  return (
    <section className="pan">
      <h2><span className="ptitle">{H.projName(d.id)}</span> <span className={`tag ${st.c}`}>{st.s}{st.known ? '' : ' · ทีมรายงาน'}</span></h2>
      <p className="note">
        {c.name} · มูลค่า {baht(d.price)} · เริ่ม {mLab(st0)} · แผน {p.planM || '-'} เดือน (ถึง {mLab(pe)}){c.type.startsWith('gov') && d.due ? ' · ครบสัญญา ' + mLab(d.due - 1) : ''}
        {d.ko ? ' · Kick-off แล้ว' : <> · <b className="warn">ยังไม่ Kick-off</b></>}
      </p>
      {known ? null : <p className="note warn">ตัวเลขในส่วนนี้มาจากที่ทีมรายงาน ยังไม่มี PM หรือการตรวจเชิงลึกเดือนนี้ ความจริงอาจช้ากว่านี้</p>}
      <div className="grid2">
        <div><BurnChart p={p} /></div>
        <div className="kv">
          <div><span>ความคืบหน้า</span><b>{pct(p.done, p.effort)}%</b></div>
          <div><span>SPI</span><b>{st.spi != null ? st.spi.toFixed(2) : '?'}</b></div>
          <div><span>CPI</span><b className={cpi == null ? '' : cpi < 0.9 ? 'bad' : cpi < 1 ? 'warn' : 'ok'}>{cpi != null ? cpi.toFixed(2) : '?'}</b></div>
          <div><span>กำไรขั้นต้น เสนอ → คาด</span><b className={gm != null && gm < (d.estGM || 0) - 0.1 ? 'bad' : ''}>{d.estGM != null ? Math.round(d.estGM * 100) + '%' : '-'} → {gm != null ? Math.round(gm * 100) + '%' : '?'}</b></div>
          <div><span>ความเร็วตอนนี้</span><b>{v.toFixed(1)}/ด.</b></div>
          <div><span>คาดว่าเสร็จ</span><b className={!eta || eta > due ? 'bad' : 'ok'}>{eta ? mLab(eta) : 'ไม่มีคนทำ'}</b></div>
          <div><span>คุณภาพ</span><b>{Math.round(p.q)}</b></div>
          <div><span>บั๊กสะสม</span><b>{H.hasQA(d) || d.audit === s.month ? Math.round(p.debt || 0) : '?'}</b></div>
          <div><span>งานรอ QA ทดสอบ</span><b className={(p.wait || 0) > 2 ? 'warn' : ''}>{Math.round(p.wait || 0)} แต้ม</b></div>
        </div>
      </div>
      <p className="note">
        ประเมิน Timeline: งานเหลือ {Math.round(rem)} แต้ม (≈ {Math.round(rem * 5)} Man-day) ÷ ความเร็วทีมชุดนี้ {v.toFixed(1)} แต้ม/เดือน
        {eta && eta > due ? <> · <b className="bad">เกินแผน ต้องเพิ่มคน ลดขอบเขต หรือคุยกับลูกค้า</b></> : null}
      </p>
      <h3 style={{ marginTop: 12 }}>Milestone และงวดเงิน</h3>
      <table><tbody>
        <tr><td>งวด</td><td>เงื่อนไข</td><td>เงิน (ก่อน VAT)</td><td>สถานะ</td></tr>
        {t.d && !vatIncluded(c) ? <tr><td>มัดจำ</td><td>เซ็นสัญญา</td><td>{baht(d.price * t.d)}</td><td>ออกใบแจ้งหนี้แล้ว</td></tr> : null}
        {mile.map(([th, pc], i) => pc ? (
          <tr key={i}>
            <td>งวด {i + 1}</td><td>งานเสร็จ {Math.round(th * 100)}% + ตรวจรับ</td><td>{baht(netPrice(d.price, c) * pc)}</td>
            <td>{(p.ms || []).includes(i) ? <span className="ok">ส่งมอบแล้ว{(p.msM || {})[i] ? ' เดือน ' + p.msM![i] : ''}</span> : p.done >= (th - 0.15) * p.effort ? <span className="warn">ใกล้ถึง</span> : 'รอ'}</td>
          </tr>
        ) : null)}
      </tbody></table>
      <h3 style={{ marginTop: 12 }}>ทีมในโครงการ</h3>
      {mem.length ? mem.map((x) => (
        <div key={x.id} className="person hasav">
          <Avatar p={x} />
          <div><b>{x.n}</b> <span className="note">{x.r} · ทักษะ {x.k}/5 · ขวัญ {Math.round(x.m)}</span></div>
          <button className="sm" data-act="unassign" data-id={x.id}>ถอนออก</button>
        </div>
      )) : <p className="bad">ไม่มีใครทำงานนี้</p>}
      {others.length ? (
        <>
          <label htmlFor={`ap-${d.id}`} className="note">ดึงคนเข้าโครงการ</label>
          <select id={`ap-${d.id}`} data-addp={d.id} defaultValue="">
            <option value="">เลือกคน...</option>
            {others.map((x) => <option key={x.id} value={x.id}>{x.n} · {x.r} · ทักษะ {x.k} · ตอนนี้: {where(x)}</option>)}
          </select>
        </>
      ) : null}
      <WorkControl d={d as unknown as Deal} />
      <h3 style={{ marginTop: 12 }}>Change Request</h3>
      {(d.crs || []).length ? (
        <table><tbody>{d.crs!.map((r, i) => <tr key={i}><td>เดือน {r.m}: {CR_LABEL[r.v] || r.v}</td><td>{r.v === 'later' ? '-' : '+' + r.e + ' แต้มงาน'}</td></tr>)}</tbody></table>
      ) : <p className="note">ยังไม่มีคำขอเปลี่ยนแปลง</p>}
      <div className="acts" style={{ marginTop: 10 }}>
        {!d.ko ? <button className="pri" data-act="kickoff" data-id={d.id}>ประชุม Kick-off (1)</button> : null}
        <button data-act="audit" data-id={d.id} disabled={d.audit === s.month}>ตรวจเชิงลึก (1)</button>
        {near ? <button data-act="uat" data-id={d.id} disabled={d.uat === s.month}>เตรียม UAT กับลูกค้า (1)</button> : null}
        <button data-act="manage" data-id={d.id} disabled={(s.managed as string[]).includes(d.id)}>CEO ลงไปช่วยคุม (1)</button>
        <button data-act="ot" data-id={d.id} className={p.ot ? 'on' : ''}>OT เดือนนี้: {p.ot ? 'เปิด' : 'ปิด'}</button>
      </div>
    </section>
  );
}
