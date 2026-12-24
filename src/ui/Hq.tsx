// HQ and team panels that legacy render() used to build with innerHTML. Markup, classes and
// data-* attributes match the legacy build so its CSS and document-level listeners still work.
import { useEffect, useRef } from 'react';
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import { onSubcontract, outflow } from '../engine/finance';
import { activeDeals, avgMorale } from '../engine/projects';
import { portfolioCount } from '../engine/reputation';
import { clamp } from '../engine/rng';
import type { Employee } from '../engine/state';
import type { Receivable } from '../engine/finance';
import { careerTitle } from '../engine/careers';
import { baht } from './format';
import { Avatar } from './Portraits';


/** Stat strip at the top of HQ: cash, runway, outflow, morale, references. */
export function Stats() {
  const s = useGame();
  if (!s) return null;
  const b = outflow(s), run = s.cash / b, rc = run >= 4 ? 'ok' : run >= 2 ? 'warn' : 'bad';
  const m = avgMorale(s), pn = portfolioCount(s);
  const stat = (l: string, v: string, c: string, x?: React.ReactNode) => (
    <div className="stat" key={l}><span>{l}</span><b className={c}>{v}</b>{x}</div>
  );
  return (
    <>
      {stat('เงินสด', baht(s.cash), s.cash < 0 ? 'bad' : '')}
      {stat('Runway', run.toFixed(1) + ' เดือน', rc,
        <div className="runbar"><i style={{ width: `${clamp(run / 6 * 100, 0, 100)}%`, background: `var(--${rc === 'ok' ? 'grn' : rc === 'warn' ? 'yel' : 'red'})` }} /></div>)}
      {stat('เงินออก/เดือน', baht(b), '')}
      {stat('ขวัญกำลังใจทีม', Math.round(m) + ' / 100', m < 45 ? 'bad' : m < 60 ? 'warn' : 'ok')}
      {stat('หนังสือรับรองผลงาน', pn ? pn + ' ฉบับ' : 'ยังไม่มี', '')}
    </>
  );
}

/** Latest 6 log lines on HQ. */
export function LogMini() {
  const s = useGame();
  return <>{(s?.log ?? []).slice(0, 6).map((l, i) => <p key={i}><b>เดือน {l.m}</b> {l.t}</p>)}</>;
}

/** Money still to come in, locked bonds, VAT due and MA income. */
export function Receivables() {
  const s = useGame();
  if (!s) return null;
  const recv = s.recv as Receivable[];
  if (!recv.length && !s.bonds) return <p className="note">ยังไม่มี</p>;
  const ma = ((s.ma as { fee: number }[] | undefined) ?? []).reduce((a, m) => a + m.fee, 0);
  const vat = -(((s.vatDue as number) || 0) + ((s.vatPrev as number) || 0));
  return (
    <table><tbody>
      {recv.map((r, i) => <tr key={i}><td>{r.l}<br /><span className="note">คาดว่าได้เดือน {r.m}</span></td><td>{baht(r.a)}</td></tr>)}
      {s.bonds ? <>
        <tr><td>หลักประกันที่ถูกล็อก</td><td>{baht(s.bonds)}</td></tr>
        <tr><td>VAT ที่ต้องนำส่ง</td><td>{baht(vat)}</td></tr>
        <tr><td>รายได้ MA ต่อเดือน</td><td>{baht(ma)}</td></tr>
      </> : null}
    </tbody></table>
  );
}

interface Candidate { id: string; n: string; r: string; yrs: number; known?: boolean; k: number; tr: string; claim: number; s: number }

/** Labour market: candidates to interview or hire. */
export function Market() {
  const s = useGame();
  if (!s) return null;
  const market = s.market as Candidate[];
  if (!market.length) return <p className="note">ยังไม่มีผู้สมัคร ตลาดจะมีคนใหม่ทุกเดือน</p>;
  return <>{market.map((c) => (
    <div className="person hasav" key={c.id}>
      <Avatar p={c} />
      <div><b>{c.n}</b> <span className="note">{c.r} · {c.yrs} ปี · {c.known ? `ทักษะจริง ${c.k}/5 · ${c.tr}` : `เรซูเม่บอกทักษะ ${c.claim}/5`}</span></div>
      <div className="note">ขอ {baht(c.s)}</div>
      <div className="acts" style={{ gridColumn: '1/-1' }}>
        {c.known ? null : <button className="sm" data-act="iv" data-id={c.id}>สัมภาษณ์ (1)</button>}
        <button className="sm" data-act="hire" data-id={c.id} data-o="1">จ้างตามที่ขอ</button>
        <button className="sm" data-act="hire" data-id={c.id} data-o=".9">เสนอ -10%</button>
      </div>
    </div>
  ))}</>;
}

/**
 * Assignment select. Left uncontrolled: the legacy change listener on document reads the new
 * value after React's own handlers run, so a controlled select would be reset before legacy
 * sees it. The effect keeps the DOM in step when the assignment changes elsewhere.
 */
function AssignSelect({ p, opts }: { p: Employee; opts: [string, string][] }) {
  const ref = useRef<HTMLSelectElement>(null);
  const v = p.as || '';
  const key = opts.map((o) => o[0]).join('|');
  useEffect(() => { if (ref.current) ref.current.value = v; }, [v, key]);
  return (
    <select id={`as-${p.id}`} data-as={p.id} ref={ref} defaultValue={v}>
      {opts.map(([val, l]) => <option key={val} value={val}>{l}</option>)}
    </select>
  );
}

/** Team list with salary, fire button, monthly assignment and morale bar. */
export function Team() {
  const s = useGame();
  if (!s) return null;
  if (!s.team.length) return <p className="note">ยังไม่มีพนักงาน</p>;
  const { projName } = legacyHelpers();
  const act = activeDeals(s);
  const opts: [string, string][] = [['', 'ว่าง รอรับงาน'], ...act.map((d) => [d.id, 'โครงการ: ' + projName(d.id)] as [string, string]),
    ['train', 'ฝึกทักษะ (ค่าคอร์ส 8,000/เดือน)'], ['sales', 'ช่วยขาย / Presales']];
  return <>{s.team.map((p) => (
    <div className="person hasav" key={p.id}>
      <Avatar p={p} />
      <div><b>{p.n}</b> <span className="note">{p.r}{careerTitle(p) ? ` · ${careerTitle(p)}` : ''} · ทักษะ {p.k}/5 · {p.tr as string}{p.h === s.month ? ' · ใหม่ (เดือนแรกทำงานได้ครึ่งเดียว)' : ''}</span></div>
      <div className="note">{baht(p.s)} <button className="sm" data-act="fire" data-id={p.id} aria-label={`เลิกจ้าง ${p.n}`}>เลิกจ้าง</button></div>
      <div style={{ gridColumn: '1/-1' }}>
        <label htmlFor={`as-${p.id}`} className="note">หน้าที่เดือนนี้{p.as === 'train' ? ` · เรียนแล้ว ${(p.tp as number) || 0}/2 เดือน` : ''}</label>
        {onSubcontract(s, p.id) ? <p className="note" id={`as-${p.id}`}>ไปทำงานช่วงให้ผู้รับเหมาหลัก กลับมารับงานของเราได้ตั้งแต่ {mLab((s.sub as { until: number }).until + 1)}</p> : <AssignSelect p={p} opts={p.k >= 5 && p.as !== 'train' ? opts.filter(([k]) => k !== 'train') : opts} />}
      </div>
      <div className="bar"><i style={{ width: `${p.m}%`, background: `var(--${p.m < 45 ? 'red' : p.m < 60 ? 'yel' : 'teal'})` }} /></div>
    </div>
  ))}</>;
}
