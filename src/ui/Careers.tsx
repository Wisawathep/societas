// Team screen: the six-month performance review and each person's career path and development
// plan (IDP). Rules: src/engine/careers.ts.
import { useState } from 'react';
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import { activeDeals } from '../engine/projects';
import type { Employee, GameState } from '../engine/state';
import {
  CAREERS, COURSE_FEE, PLAN_NEED, RAISE, SHARE_ORDER, TEAM_SHARE, TITLE_SKILL, assess, calibrate, careerTitle, giveTitle, hrd, mentorsFor, noPath, planGain, planOf,
  reviewDue, reviewees, setPlan, setWeight, submitReview, trackOf, wantKnown, wants, type Band, type CareerTrack,
} from '../engine/careers';
import { baht } from './format';

const pct = (x: number) => `${Math.round(x * 100)}%`;
const BANDS: readonly Band[] = ['low', 'meet', 'high', 'ne'];
const TRACKS: readonly CareerTrack[] = ['spec', 'mgmt'];

// ---------- performance review ----------

function ReviewForm({ s }: { s: GameState }) {
  const h = hrd(s)!, R = reviewees(s), share = TEAM_SHARE[h.dueW ?? 'mix'];
  const [picks, setPicks] = useState<Record<string, Band>>({});
  const [asked, setAsked] = useState(false);
  const left = R.filter((p) => !picks[p.id]).length;
  const why = left ? `ยังไม่ได้เลือกผลอีก ${left} คน` : s.ap < 1 ? 'แต้มเวลาไม่พอเดือนนี้' : '';
  const run = (f: () => void) => { setAsked(true); if (!why) f(); };
  return (
    <>
      <p>รอบที่ผ่านมาตกลงกันไว้ว่า <b>ผลร่วมของทีม {pct(share)} + ผลงานส่วนตัว {pct(1 - share)}</b> คิดคะแนนของแต่ละคนจากหลักฐาน แล้วเลือกผลให้ตรงเกณฑ์</p>
      <p className="note">{BANDS.map((b) => `${CAREERS.bands[b].t}: ${CAREERS.bands[b].d}`).join(' · ')}</p>
      {R.map((p) => {
        const a = assess(s, p), off = h.cal?.includes(p.id);
        return (
          <fieldset className="rvp" key={p.id}>
            <legend>{p.n} <span className="note">{p.r}</span></legend>
            <p>{a.e.b ? <>ผลร่วมของทีม <b>{a.team.toFixed(1)}</b> · </> : null}ผลงานส่วนตัว <b>{a.own.toFixed(1)}</b> · อยู่ในโครงการ {a.e.b} จาก {a.e.m} เดือน{a.e.l ? ` · โครงการช้ากว่าแผน ${a.e.l} เดือน` : ''}{a.e.h ? ` · สอนงานเพื่อน ${a.e.h} เดือน` : ''}</p>
            <p className="note">สิ่งที่คุณจำได้: {a.feeling}</p>
            <div className="rvb">
              {BANDS.map((b) => (
                <label key={b}><input type="radio" name={`rv-${p.id}`} checked={picks[p.id] === b} onChange={() => setPicks({ ...picks, [p.id]: b })} />{CAREERS.bands[b].t}</label>
              ))}
            </div>
            {h.cal ? <p className={off ? 'warn' : 'note'}>{off ? 'ตอนเทียบคะแนน: ผลที่เลือกไว้ตอนนั้นไม่ตรงกับหลักฐาน ลองคิดใหม่' : 'ตอนเทียบคะแนน: ตรงกับหลักฐาน'}</p> : null}
          </fieldset>
        );
      })}
      {asked && why ? <p className="warn" role="alert">{why}</p> : null}
      <div className="acts">
        <button className="pri" onClick={() => run(() => {
          const rows = submitReview(s, picks);
          if (rows) legacyHelpers().commit(`แจ้งผลประเมิน ${rows.length} คน ตรงกับหลักฐาน ${rows.filter((x) => x.pick === x.fair).length} คน`, 'fairreview');
        })}>แจ้งผลให้ทีม (1)</button>
        {h.cal ? null : <button onClick={() => run(() => {
          const off = calibrate(s, picks);
          if (off) legacyHelpers().commit(off.length ? `เทียบคะแนนก่อนแจ้งผล: มี ${off.length} คนที่ผลไม่ตรงกับหลักฐาน` : 'เทียบคะแนนก่อนแจ้งผล: ตรงกับหลักฐานทุกคน');
        })}>เทียบคะแนนก่อนแจ้ง (1)</button>}
      </div>
    </>
  );
}

function LastReview({ s }: { s: GameState }) {
  const L = hrd(s)?.last;
  if (!L) return null;
  return (
    <details className="more" open={L.m === s.month}>
      <summary>ผลที่แจ้งเมื่อ {mLab(L.m)}</summary>
      {L.rows.map((x) => (
        <p key={x.id}><b>{x.n}</b> {CAREERS.bands[x.pick].t} · ขวัญ {x.dm >= 0 ? '+' : ''}{x.dm}<br />
          {x.pick === x.fair ? <span className="note">ตรงกับหลักฐาน</span> : <span className="warn">หลักฐานบอกว่า {CAREERS.bands[x.fair].t} ระวัง {x.bias}</span>}</p>
      ))}
    </details>
  );
}

function Review({ s }: { s: GameState }) {
  const h = hrd(s)!, end = Math.ceil(h.from / 6) * 6, shown = h.next ?? h.w, open = reviewDue(s) && reviewees(s).length > 0;
  return (
    <section className="pan" id="review">
      <h2><span className="ptitle">ประเมินผลงาน</span></h2>
      {open ? <ReviewForm s={s} /> : <p>รอบนี้จบสิ้นเดือน {mLab(end)} แล้วแจ้งผลทีมในเดือนถัดไป</p>}
      <LastReview s={s} />
      <h3>เกณฑ์ของรอบนี้</h3>
      <div className="choices">
        {SHARE_ORDER.map((w) => (
          <label key={w}>
            <input type="radio" name="rvWeight" checked={shown === w} disabled={s.over} onChange={() => {
              const r = setWeight(s, w);
              if (r) legacyHelpers().commit(`เกณฑ์ประเมินผลงาน: ${CAREERS.weights[w].t}${r === 'next' ? ' เริ่มใช้รอบหน้า' : ''}`, 'teamreward');
            }} />
            <b>{CAREERS.weights[w].t} (ทีม {pct(TEAM_SHARE[w])})</b><span>{CAREERS.weights[w].d}</span>
          </label>
        ))}
      </div>
      <p className="note">{h.next ? `รอบนี้ยังใช้ "${CAREERS.weights[h.w].t}" จนจบรอบ เกณฑ์ใหม่เริ่มรอบหน้า` : h.from < s.month ? 'รอบนี้เริ่มไปแล้ว ถ้าเปลี่ยนเกณฑ์ตอนนี้จะเริ่มใช้รอบหน้า' : 'เปลี่ยนได้ทันทีในเดือนแรกของรอบ'}</p>
    </section>
  );
}

// ---------- careers ----------

function PlanForm({ s, p, onDone }: { s: GameState; p: Employee; onDone(): void }) {
  const old = planOf(p), M = mentorsFor(s, p);
  const [tr, setTr] = useState<CareerTrack | undefined>(old?.tr);
  const [mentor, setMentor] = useState(old?.mentor ?? '');
  const [course, setCourse] = useState(!!old?.course);
  const why = !tr ? 'เลือกสายก่อน' : !old && s.ap < 1 ? 'แต้มเวลาไม่พอเดือนนี้' : '';
  return (
    <div className="cplan">
      <div className="choices">
        {TRACKS.map((t) => (
          <label key={t}><input type="radio" name={`tr-${p.id}`} checked={tr === t} onChange={() => setTr(t)} /><b>{CAREERS.tracks[t].t}</b><span>{CAREERS.tracks[t].d}</span></label>
        ))}
      </div>
      <label htmlFor={`mt-${p.id}`}>คนสอนงาน</label>
      <select id={`mt-${p.id}`} value={M.some((x) => x.id === mentor) ? mentor : ''} onChange={(e) => setMentor(e.target.value)}>
        <option value="">ไม่มี</option>
        {M.map((x) => <option key={x.id} value={x.id}>{x.n} (ทักษะ {x.k}/5)</option>)}
      </select>
      <p className="note">{M.length ? 'คนสอนทำงานของตัวเองได้น้อยลง 10%' : 'ตอนนี้ไม่มีใครในทีมที่เก่งกว่าและว่างพอจะสอน'}</p>
      <label className="txdoc"><input type="checkbox" checked={course} onChange={(e) => setCourse(e.target.checked)} /><span>เรียนคอร์สเสริม {baht(COURSE_FEE)}/เดือน จนจบแผน</span></label>
      <p className="note">แผนเดินจากงานจริงมากที่สุด: อยู่ในโครงการ 1 แต้ม/เดือน (มี OT เหลือครึ่งเดียว) · คนสอน 0.5 · คอร์ส 0.25 ครบ {PLAN_NEED} แต้มคือจบแผน</p>
      {old && tr !== old.tr ? <p className="warn">เปลี่ยนสายได้ แต่ความคืบหน้าจะเหลือครึ่งเดียว</p> : null}
      <div className="acts">
        <button className="pri" disabled={!!why} onClick={() => {
          const r = setPlan(s, p.id, { tr: tr!, mentor, course });
          if (!r) return;
          onDone();
          legacyHelpers().commit(`${r === 'new' ? 'ตกลง' : 'ปรับ'}แผนพัฒนากับ ${p.n}: ${CAREERS.tracks[tr!].t}`, 'idp');
        }}>{why || (old ? 'บันทึกแผน' : 'ตกลงแผน (1)')}</button>
        <button onClick={onDone}>ยกเลิก</button>
      </div>
    </div>
  );
}

function Title({ s, p }: { s: GameState; p: Employee }) {
  const tr = planOf(p)!.tr, T = CAREERS.tracks[tr], give = (raise: boolean) => {
    const r = giveTitle(s, p.id, raise);
    if (r) legacyHelpers().commit(`${p.n} เป็น${T.title}${raise ? ` ขึ้นเงินเดือน ${pct(RAISE[tr])}` : ' โดยยังไม่ขึ้นเงินเดือน'} ขวัญ ${r.dm >= 0 ? '+' : ''}${r.dm}${r.fit ? '' : ' เพราะไม่ใช่ทางที่เขาอยากไป'}`, 'dualladder');
  };
  return (
    <>
      <p>ทำแผนครบแล้ว พร้อมเป็น<b>{T.title}</b> ถ้ารอเกิน 2 เดือน ขวัญจะลดทุกเดือน</p>
      <div className="acts">
        <button className="pri" disabled={s.over} onClick={() => give(true)}>ให้ตำแหน่งและขึ้นเงินเดือน {pct(RAISE[tr])} (+{baht(p.s * RAISE[tr])}/เดือน)</button>
        <button disabled={s.over} onClick={() => give(false)}>ให้ตำแหน่งอย่างเดียว</button>
      </div>
    </>
  );
}

function Path({ s, p }: { s: GameState; p: Employee }) {
  const [edit, setEdit] = useState(false);
  const i = planOf(p), t = trackOf(p), gain = planGain(s, p, activeDeals(s)), mentor = s.team.find((x) => x.id === i?.mentor);
  return (
    <div className="cpath">
      <p><b>{p.n}</b> <span className="note">{p.r} · ทักษะ {p.k}/5{t ? ` · ${careerTitle(p)}` : ''}</span></p>
      {t ? <p className="note">{CAREERS.tracks[t].t}: {CAREERS.tracks[t].d}</p>
        : <p className="note">{wantKnown(p) ? `เขาบอกว่า ${CAREERS.tracks[wants(p)].want}` : 'ยังไม่รู้ว่าอยากโตทางไหน คุย 1:1 ก่อนจะช่วยให้เลือกสายได้ถูก'}</p>}
      {noPath(s, p) ? <p className="warn">มองไม่เห็นทางโตที่นี่ ขวัญลดเดือนละ 2 และเสี่ยงลาออก</p> : null}
      {i?.done ? <Title s={s} p={p} /> : i ? (
        <>
          <div className="bar" role="progressbar" aria-label={`แผนพัฒนาของ ${p.n}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, i.pts / PLAN_NEED) * 100)}><i style={{ width: pct(Math.min(1, i.pts / PLAN_NEED)), background: 'var(--teal)' }} /></div>
          <p className="note">{CAREERS.tracks[i.tr].t} · {i.pts.toFixed(2)}/{PLAN_NEED} แต้ม · {gain ? `เดือนนี้ +${gain.toFixed(2)}` : 'เดือนนี้ไม่คืบ เพราะไม่ได้อยู่ในโครงการ ไม่มีคนสอน และไม่ได้เรียน'}{mentor ? ` · ${mentor.n} สอนงาน` : ''}{i.course ? ' · เรียนคอร์ส' : ''}{wantKnown(p) && i.tr !== wants(p) ? ' · ไม่ใช่ทางที่เขาอยากไป จึงคืบครึ่งเดียว' : ''}{p.k < TITLE_SKILL ? ` · จบแผนได้ประสบการณ์ +5 (ตำแหน่งต้องมีทักษะ ${TITLE_SKILL} ขึ้นไป)` : ''}</p>
        </>
      ) : null}
      {t || i?.done || s.over || p.leaving ? null : edit ? <PlanForm s={s} p={p} onDone={() => setEdit(false)} />
        : <button className="sm" onClick={() => setEdit(true)} aria-label={`${i ? 'ปรับแผนของ' : 'วางแผนพัฒนาให้'} ${p.n}`}>{i ? 'ปรับแผน' : 'วางแผนพัฒนา (1)'}</button>}
    </div>
  );
}

/** Shown from month 2, when the first month has been closed. */
export function Careers() {
  const s = useGame();
  if (!s?.profile || !hrd(s) || !s.team.length) return null;
  return (
    <>
      <section className="pan" id="careers">
        <h2><span className="ptitle">เส้นทางอาชีพและแผนพัฒนา (IDP)</span></h2>
        {s.team.map((p) => <Path key={p.id} s={s} p={p} />)}
        <div className="acts">
          <button className="sm" data-act="card" data-id="dualladder">โตได้สองสาย</button>
          <button className="sm" data-act="card" data-id="idp">IDP คืออะไร</button>
          <button className="sm" data-act="card" data-id="train">หลัก 70-20-10</button>
        </div>
      </section>
      <Review key={s.month} s={s} />
    </>
  );
}
