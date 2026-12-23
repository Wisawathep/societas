// Executive meeting room (legacy renderMeeting): CFO/COO/Sales/HR/CTO reports, ask an executive
// (AI), monthly directives, 6-month cash forecast, CEO competencies and the decision log.
import { Directives, ForecastTable, CompetencyBars } from './Panels';
import { useRef, useState, type FormEvent } from 'react';
import { legacyHelpers, useGame } from '../store/bridge';
import type { ExecAnswer } from '../ai';
import { Html } from './Html';
import { ExecAvatar } from './Portraits';

interface Decision { m: number; title: string; score: number; why?: string; dims: [string, number, string][] }

const RISK: Record<string, string> = { ต่ำ: 'lo', กลาง: 'md', สูง: 'hi' };
type Answer = { role: string; r: ExecAnswer } | 'wait' | 'fail' | null;

function AskExec({ roles }: { roles: string[] }) {
  const H = legacyHelpers(), ai = H.ai();
  const role = useRef<HTMLSelectElement>(null), q = useRef<HTMLInputElement>(null);
  const [ans, setAns] = useState<Answer>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const r0 = role.current!.value, text = q.current!.value.trim();
    if (!text || !ai) return;
    setAns('wait');
    const r = await H.askExec(r0, text);
    if (r === 'gone' || r === undefined) return;
    setAns(r ? { role: r0, r } : 'fail');
  };
  return (
    <>
      <form id="exf" className="row" style={{ marginTop: 10 }} onSubmit={submit}>
        <select id="exr" ref={role} style={{ flex: 'none', width: 'auto' }}>{roles.map((r) => <option key={r}>{r}</option>)}</select>
        <input id="exq" ref={q} placeholder={ai ? 'ถามผู้บริหาร เช่น ถ้าจ้าง Senior เพิ่ม 1 คน เงินพอไหม' : 'ถาม AI ได้เมื่อเปิดใน claude.ai'} disabled={!ai} />
        <button className="pri" style={{ flex: 'none' }} disabled={!ai}>ถาม</button>
      </form>
      <div id="exa">
        {ans === 'wait' ? <p className="note">กำลังเตรียมคำตอบ...</p> : ans === 'fail' ? <p className="note">ตอบไม่ได้ตอนนี้ ลองอีกครั้ง</p> : ans ? (
          <div className="advice">
            <b>{ans.role}:</b> {ans.r.answer}
            {ans.r.numbers.length ? <p className="note">ตัวเลขที่ใช้: {ans.r.numbers.join(' · ')}</p> : null}
            {ans.r.options.map((o, i) => <p key={i}>• <b>{o.name}</b> <span className={`risk ${RISK[o.risk]}`}>ความเสี่ยง{o.risk}</span><br /><span className="note">{o.why}</span></p>)}
          </div>
        ) : null}
      </div>
    </>
  );
}

export function Meeting() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || H.view() !== 'meeting') return null;
  const R = H.execReports(), dl = (s.dlog as unknown as Decision[]) || [];
  return (
    <div className="cmain" style={{ display: 'grid' }}>
      <div>
        <section className="pan">
          <h2><span className="ptitle">ประชุมผู้บริหารประจำเดือน {s.month as number}</span></h2>
          <p className="note">แต่ละฝ่ายรายงานจากตัวเลขในระบบ แต่ทีมอาจรายงานโครงการดีกว่าความจริง ถ้าไม่มี PM หรือคุณยังไม่ได้ตรวจเชิงลึก</p>
          {R.map(([r, n, ls]) => (
            <div className="xrep" key={r}>
              <ExecAvatar r={r} />
              <div className="tip l1"><b>{r} · {n}</b>{ls.map((l, i) => <span key={i}>{l}</span>)}</div>
            </div>
          ))}
          <AskExec roles={R.map(([r]) => r)} />
        </section>
        <Directives />
        <section className="pan">
          <h2><span className="ptitle">Cash Flow Forecast</span> <span className="note">6 เดือนข้างหน้า</span></h2>
          <ForecastTable />
          <button className="sm" data-act="card" data-id="forecast">หลักคิด</button>
        </section>
      </div>
      <div>
        <section className="pan"><h2><span className="ptitle">ความสามารถ CEO</span> <span className="note">8 ด้าน</span></h2><CompetencyBars /></section>
        <section className="pan">
          <h2><span className="ptitle">บันทึกการตัดสินใจ</span></h2>
          {dl.length ? dl.slice(0, 12).map((e, i) => (
            <div className={`tip ${e.score >= 70 ? 'l1' : e.score >= 40 ? 'l2' : 'l3'}`} key={i}>
              <b>เดือน {e.m} · {e.title} · {e.score}/100</b>
              <span>{e.dims.filter((x) => x[1] < 2).map((x) => x[0] + ': ' + x[2]).join(' · ') || 'กระบวนการครบทุกด้าน'}</span>
              {e.why ? <span>เหตุผล: {e.why}</span> : null}
            </div>
          )) : <p className="note">ยังไม่มี การส่งข้อเสนอและยื่นซองจะถูกประเมินที่นี่</p>}
        </section>
      </div>
    </div>
  );
}
