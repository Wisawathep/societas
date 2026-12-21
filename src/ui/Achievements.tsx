// Achievements screen (legacy renderAch). Achievement rules (ACH, each with a progress function)
// stay legacy; React lays out the page, totals, filters and each card (legacy achCard).
import { legacyHelpers, useGame, type AchDef } from '../store/bridge';
import { CARDS } from '../content/cards';
import { baht } from './format';
import rankJson from '../content/legacy/ARANK.json';
import groupJson from '../content/legacy/ACG.json';

const ARANK = rankJson as [number, string][];
const ACG = groupJson as Record<string, string>;
const ATIER: Record<string, [string, number]> = { b: ['ทองแดง', 10], s: ['เงิน', 25], g: ['ทอง', 50] };
const FILTERS: [string, string][] = [['all', 'ทั้งหมด'], ['got', 'ปลดล็อกแล้ว'], ['todo', 'ยังไม่ปลดล็อก']];

export type Ach = AchDef;

/** One achievement: medal, title (or the hint of a secret one), progress or unlock month, its card. */
export function AchCard({ a, got }: { a: Ach; got?: number }) {
  let r: [number, number] = [0, 1];
  try { r = a.f(); } catch { /* progress needs state the game may not have yet */ }
  const pc = Math.min(100, Math.round(r[0] / r[1] * 100)), hid = !!a.sec && !got;
  const big = r[1] >= 1e5 ? (x: number) => baht(x) : (x: number) => Math.round(x).toLocaleString('th-TH');
  const [tier, pts] = ATIER[a.tr]!, card = CARDS[a.c];
  return (
    <div className={`achc ${got ? 'got' : ''} t-${a.tr}`}>
      <span className={`medal ${got ? a.tr : 'off'}`} aria-hidden="true" />
      <div>
        <b>{hid ? 'ความสำเร็จลับ' : a.t}</b><span className="note">{hid ? 'คำใบ้: ' + a.sec : a.d}</span>
        {got ? <span className="adone">ปลดล็อกเดือนที่ {got} · {tier} +{pts}</span> : hid ? null : <>
          <div className="apb" role="progressbar" aria-valuenow={pc} aria-valuemin={0} aria-valuemax={100} aria-label="ความคืบหน้า"><i style={{ width: `${pc}%` }} /></div>
          <span className="note">{r[1] > 1 ? big(r[0]) + ' / ' + big(r[1]) : 'ยังไม่สำเร็จ'} · {tier} {pts} แต้ม</span>
        </>}
        {card && !hid ? <>{got ? null : ' '}<button className="sm" data-act="card" data-id={a.c}>หลักคิด: {card.t.split(':')[0]}</button></> : null}
      </div>
    </div>
  );
}

export function Achievements() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile) return null;
  const ACH = H.achs(), A = (s.ach as Record<string, number>) || {}, filt = H.achFilter();
  const got = ACH.filter((a) => A[a.id]), pts = H.achPts(), max = ACH.reduce((x, a) => x + ATIER[a.tr]![1], 0);
  const rk = ARANK.filter((r) => pts >= r[0]).pop()!, nx = ARANK.find((r) => r[0] > pts);
  const prog = (a: Ach) => { try { const r = a.f(); return r[0] / r[1]; } catch { return 0; } };
  const near = ACH.filter((a) => !A[a.id] && !a.sec).map((a) => [a, prog(a)] as const).filter((x) => x[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 3).map((x) => x[0]);
  const T: Record<string, number> = { b: 0, s: 0, g: 0 }; got.forEach((a) => { T[a.tr]!++; });
  const show = (a: Ach) => filt === 'all' || (filt === 'got' ? !!A[a.id] : !A[a.id]);
  const groups = Object.keys(ACG).map((g) => [g, ACH.filter((a) => a.g === g)] as const).filter(([, L]) => L.some(show));
  const cards = (L: Ach[]) => L.map((a) => <AchCard key={a.id} a={a} got={A[a.id]} />);
  return (
    <>
      <div className="hero">
        <section className="pan">
          <h2><span className="ptitle">ความสำเร็จของ CEO</span></h2>
          <div className="kv">
            <div><span>แต้มความสำเร็จ</span><b>{pts} / {max}</b></div>
            <div><span>ปลดล็อกแล้ว</span><b>{got.length} / {ACH.length}</b></div>
            <div><span>ระดับ</span><b>{rk[1]}</b></div>
          </div>
          <div className="apb big" role="progressbar" aria-valuenow={Math.round(pts / max * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="แต้มรวม"><i style={{ width: `${pts / max * 100}%` }} /></div>
          <p className="note">{nx ? `อีก ${nx[0] - pts} แต้มจะขึ้นเป็น ${nx[1]}` : 'คุณถึงระดับสูงสุดแล้ว'} · เหรียญทอง {T.g} · เงิน {T.s} · ทองแดง {T.b}</p>
          <p className="note">ความสำเร็จวัดจากสิ่งที่ CEO ตัวจริงต้องทำได้ ทุกข้อผูกกับการ์ดหลักคิด กดอ่านได้ว่าทำไมเรื่องนี้สำคัญ</p>
        </section>
        <section className="pan">
          <h2><span className="ptitle">ใกล้สำเร็จ</span></h2>
          {near.length ? cards(near) : <p className="note">เริ่มเล่นสักพักแล้วจะเห็นเป้าที่ใกล้สำเร็จตรงนี้</p>}
        </section>
      </div>
      <div className="acts afilt" role="group" aria-label="กรองความสำเร็จ">
        {FILTERS.map(([k, l]) => <button key={k} className={`sm${filt === k ? ' on' : ''}`} data-act="afilt" data-id={k} aria-pressed={filt === k}>{l}</button>)}
      </div>
      {groups.length ? groups.map(([g, L]) => (
        <section className="pan" key={g}>
          <h2><span className="ptitle">{ACG[g]}</span> <span className="note">{L.filter((a) => A[a.id]).length}/{L.length}</span></h2>
          <div className="achg">{cards(L.filter(show))}</div>
        </section>
      )) : <p className="note">ไม่มีรายการในตัวกรองนี้</p>}
    </>
  );
}
