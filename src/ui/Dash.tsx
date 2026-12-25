// CEO Dashboard panels on HQ (legacy renderDash): decisions to make, risk register, finance
// overview and latest mails. Decisions and risks are still computed by legacy functions.
import { legacyHelpers, useGame } from '../store/bridge';
import { baht } from './format';
import { Html } from './Html';
import { Bottleneck, RiskResponse } from './KnowledgePanels';
import { MTAG } from './Docs';
import { ORG_TEXT, ownerless, quarterId, type Prio } from '../engine/org';
import { cal } from '../engine/calendar';
import { careerTodo } from '../engine/careers';
import { activeDeals } from '../engine/projects';
import { LIB, libOwner, libStale } from '../engine/library';
import { WORK } from '../engine/work';
import { TAX_FORMS, filingTotal, returnsDue } from '../engine/taxfile';

const LV = ['', 'ต่ำ', 'กลาง', 'สูง'];
const pct = (a: number, b: number) => (b ? Math.round(a / b * 100) : 0);
const shown = () => legacyHelpers().view() === 'hq';

/** Decisions shown before the fold; the list is sorted by urgency (review U4). */
const TOP = 3;

/** One line for the returns to file this month; late ones come before everything but postponed decisions. */
function taxTodo(s: NonNullable<ReturnType<typeof useGame>>): ReturnType<ReturnType<typeof legacyHelpers>['decisions']> {
  const F = returnsDue(s), late = F.some((f) => f.late);
  if (!F.length || s.over) return [];
  return [[late ? 4 : 3, late ? 'มีแบบภาษีที่เลยกำหนดแล้ว' : 'ยื่นภาษีและประกันสังคมเดือนนี้',
    `${F.length} แบบ: ${[...new Set(F.map((f) => TAX_FORMS[f.k].code))].join(', ')} รวม ${baht(F.reduce((a, f) => a + filingTotal(f), 0))} ไม่ใช้แต้มเวลา`, 'go', 'finance', 'ไปยื่นแบบ']];
}

type Todo = ReturnType<ReturnType<typeof legacyHelpers>['decisions']>;
/** The quarter's split to decide, and processes nobody owns any more. */
function orgTodo(s: NonNullable<ReturnType<typeof useGame>>): Todo {
  if (s.over) return [];
  const gone = ownerless(s), T: Todo = [];
  if (gone.length) T.push([2, 'ระบบงานไม่มีเจ้าของ', `${gone.map((k) => ORG_TEXT.processes[k].t).join(', ')} คนดูแลออกไปแล้ว ทีมจะค่อยๆ เลิกใช้`, 'go', 'strategy', 'เลือกเจ้าของใหม่']);
  if (s.month >= 2 && (s.prio as Prio | undefined)?.q !== quarterId(s.month)) T.push([cal(s.month) % 3 === 1 ? 2 : 1, 'แบ่งกำลังไตรมาสนี้', 'ปกป้องงานตามสัญญา ลงทุนกับทีม หรือทดลองตลาดใหม่ ไม่ใช้แต้ม', 'go', 'strategy', 'ไปแบ่งกำลัง']);
  if (s.month >= 4 && !s.org) T.push([1, 'ยังไม่ได้วางระบบงาน', 'ตั้งเจ้าของระบบงานเพื่อให้ผลงานแน่นอนขึ้น', 'go', 'strategy', 'ไปวางระบบ']);
  return T;
}

/** AI output piling up at the reviewers, and a code library nobody looks after. */
function workTodo(s: NonNullable<ReturnType<typeof useGame>>): ReturnType<typeof taxTodo> {
  if (s.over) return [];
  const out: ReturnType<typeof taxTodo> = [], H = legacyHelpers();
  for (const d of activeDeals(s)) {
    const q = Math.round(Number(d.proj!.aiq) || 0);
    if (q >= 3) out.push([2, `งาน AI รอตรวจ: ${H.projName(d.id)}`, `ค้าง ${q} แต้ม เพิ่มคนตรวจ ปรับระดับการตรวจ หรือลดการใช้ AI`, 'go', 'projects', 'ดูโครงการ']);
  }
  const old = Object.entries(WORK.segments).filter(([k]) => libStale(s, k)).map(([, t]) => t);
  if (old.length) out.push([1, 'คลังงานใช้ซ้ำล้าสมัย', `${old.join(', ')}: ความใหม่ต่ำกว่า ${LIB.stale} ${libOwner(s) ? 'กำลังปรับปรุง' : 'ตั้งคนดูแลหรือเลิกใช้'}`, 'go', 'projects', 'ดูคลัง']);
  return out;
}

export function DashDecisions() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || !shown()) return null;
  if (s.over) return <p className="note">เกมจบแล้ว ไม่มีเรื่องที่ต้องตัดสินใจ ดูผลงานได้ที่หน้าบริษัทและห้องประชุม</p>;
  const D = [...taxTodo(s), ...workTodo(s), ...careerTodo(s).map(([u, t, d]): ReturnType<typeof taxTodo>[number] => [u, t, d, 'go', 'team', 'ไปหน้าทีม']), ...H.decisions(), ...orgTodo(s)].sort((a, b) => b[0] - a[0]), row = ([u, t, d, a, id, l]: (typeof D)[number], i: number) => (
    <div className={`tip l${u >= 3 ? 3 : u === 2 ? 2 : 1}`} key={i}>
      <b>{t}</b><span>{d}</span>
      {a === 'go' ? <button className="sm" data-go={id}>{l}</button> : <button className="sm" data-act={a} data-id={id}>{l}</button>}
    </div>
  );
  return (
    <>
      <Bottleneck />
      {s.month === 1 && !s.over ? <p className="advice">เดือนแรก: เริ่มจากประเมินลูกค้ารายแรก แล้วนัดประชุมและทำ Proposal ใช้แต้มเวลาให้คุ้มก่อนกด "จบเดือนนี้"</p> : null}
      {D.length ? D.slice(0, TOP).map(row) : <p className="note">ไม่มีเรื่องค้าง ใช้เวลาไปหาลูกค้าใหม่หรือพัฒนาทีม</p>}
      {D.length > TOP ? <details className="more"><summary>ดูอีก {D.length - TOP} เรื่องที่เร่งด่วนน้อยกว่า</summary>{D.slice(TOP).map(row)}</details> : null}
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
              <RiskResponse c={r.c} p={r.p} />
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
