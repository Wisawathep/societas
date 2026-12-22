// Learning & assessment screen (legacy renderLearn). The scores still come from legacy scoring
// functions through the bridge; charts and bars that are legacy HTML are embedded as is.
import { Fragment } from 'react';
import { CompetencyBars } from './Panels';
import { legacyHelpers, useGame } from '../store/bridge';
import { CARDS } from '../content/cards';
import { Outcomes } from './KnowledgePanels';

const LG = ['Business & Strategic Thinking', 'Finance & Business Management', 'Systems Thinking & Software Business'];
const DIMS = ['เข้าใจปัญหา', 'หาข้อมูลพอ', 'ผลกระทบการเงิน', 'ประเมินความเสี่ยง', 'อธิบายเหตุผลได้'];

const LG_COL = ['var(--hot)', 'var(--yel)', '#3fe0d0'];
interface History { m: number; lg?: (number | null)[] }

/** Learning-goal scores month by month (legacy lgSVG). */
export function LearnChart({ hist }: { hist: History[] }) {
  const H = hist.filter((h) => h.lg);
  if (H.length < 2) return <p className="note">จะเห็นกราฟหลังจบเดือนอย่างน้อย 2 เดือน</p>;
  const W = 560, Hh = 170, x = (i: number) => 40 + i * (W - 60) / (H.length - 1), y = (v: number | null | undefined) => Hh - 24 - (v || 0) / 100 * (Hh - 40);
  return (
    <>
      <svg viewBox={`0 0 ${W} ${Hh}`} width="100%" role="img" aria-label="พัฒนาการคะแนน 3 เป้าหมายการเรียนรู้">
        {[0, 50, 100].map((v) => <Fragment key={v}><line x1="40" x2={W - 20} y1={y(v)} y2={y(v)} stroke="#333" /><text x="34" y={y(v) + 4} textAnchor="end">{v}</text></Fragment>)}
        {LG.map((_, j) => {
          const pts = H.map((h, i) => (h.lg![j] == null ? '' : x(i) + ',' + y(h.lg![j]))).filter(Boolean);
          return pts.length ? <polyline key={j} fill="none" stroke={LG_COL[j]} strokeWidth="3" points={pts.join(' ')} /> : null;
        })}
        <text x="40" y={Hh - 4}>เดือน {H[0]!.m}</text><text x={W - 20} y={Hh - 4} textAnchor="end">เดือน {H[H.length - 1]!.m}</text>
      </svg>
      <p className="note">{LG.map((g, j) => <Fragment key={g}>{j ? ' · ' : ''}<span style={{ color: LG_COL[j] }}>■</span> {g}</Fragment>)}</p>
    </>
  );
}

interface Decision { m: number; title: string; score: number; why?: string; dims: [string, number, string][] }

export function Learn() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || H.view() !== 'learn') return null; // scoring is not cheap; draw only when shown
  const { lg: L, acumen: ac, finlit: fl, blind: bs, quizAcc: qa } = H.learnScores();
  const dl = (s.dlog as Decision[]) || [], quiz = (s.quiz as unknown[]) || [];
  const da = DIMS.map((_, i) => (dl.length ? dl.reduce((a, e) => a + e.dims[i]![1], 0) / dl.length : null));
  const quizDone = s.quizM === s.month;
  return (
    <main className="cmain" style={{ padding: 0 }}>
      <div>
        <section className="pan">
          <h2><span className="ptitle">เป้าหมายการเรียนรู้</span></h2>
          {LG.map((n, i) => (
            <div className="rbar w" key={n}><span>{n}</span><i style={{ width: `${L[i] || 0}%` }} /><span>{L[i] == null ? 'ยังไม่มีข้อมูล' : L[i] + '/100'}</span></div>
          ))}
          <div className="kv" style={{ marginTop: 12 }}>
            <div><span>คะแนนรวมด้านธุรกิจ</span><b>{ac == null ? '-' : ac}</b></div>
            <div><span>คะแนนรวมด้านการเงิน</span><b>{fl == null ? '-' : fl}</b></div>
            <div><span>แบบทดสอบ</span><b>{quiz.length} ข้อ{qa != null ? ' · ถูก ' + qa + '%' : ''}</b></div>
          </div>
          <p className="note">คะแนนมาจากกระบวนการตัดสินใจ (ไม่ใช่ผลลัพธ์) ความสามารถ CEO 8 ด้าน และแบบทดสอบที่ใช้ตัวเลขบริษัทของคุณเอง คะแนนรวมด้านธุรกิจและการเงินเฉลี่ยจากหลายแหล่งนี้ จึงไม่เท่ากับแท่งความสามารถรายด้าน</p>
          <div className="acts">
            <button className="pri" data-act="quiz" disabled={quizDone}>{quizDone ? 'เดือนนี้ทำแบบทดสอบแล้ว' : 'ทำแบบทดสอบประจำเดือน'}</button>
            <button className="sm" data-act="card" data-id="acumen">Business Acumen</button>
            <button className="sm" data-act="card" data-id="systems">Systems Thinking</button>
          </div>
        </section>
        <Outcomes />
        <section className="pan"><h2><span className="ptitle">พัฒนาการ</span></h2><LearnChart hist={(s.hist as History[]) || []} /></section>
        <section className="pan">
          <h2><span className="ptitle">จุดบอดที่ระบบเห็น</span> <span className="note">สิ่งที่คนอื่นเห็นแต่เราไม่เห็น</span></h2>
          {bs.length ? bs.map(([t, d, c], i) => (
            <div className="tip l2" key={i}><b>{t}</b><span>{d}</span>{CARDS[c] ? <button className="sm" data-act="card" data-id={c}>หลักคิด</button> : null}</div>
          )) : <p className="note">ยังไม่พบรูปแบบที่น่ากังวล เล่นต่ออีกสักระยะ ระบบจะเห็นนิสัยการตัดสินใจของคุณชัดขึ้น</p>}
          <button className="sm" data-act="card" data-id="johari">หลักคิด Johari Window</button>
        </section>
      </div>
      <div>
        <section className="pan"><h2><span className="ptitle">ความสามารถ CEO</span> <span className="note">8 ด้าน</span></h2><CompetencyBars /></section>
        <section className="pan">
          <h2><span className="ptitle">วิเคราะห์เหตุผลการตัดสินใจ</span></h2>
          {dl.length ? (
            <div className="scroll"><table><tbody>
              <tr><td>มิติ (เฉลี่ยทุกการตัดสินใจ)</td><td>คะแนน</td></tr>
              {DIMS.map((n, i) => <tr key={n}><td>{n}</td><td className={da[i]! < 1 ? 'bad' : da[i]! < 1.5 ? 'warn' : 'ok'}>{da[i]!.toFixed(1)}/2</td></tr>)}
            </tbody></table></div>
          ) : null}
          {dl.length ? dl.slice(0, 10).map((e, i) => (
            <div className={`tip ${e.score >= 70 ? 'l1' : e.score >= 40 ? 'l2' : 'l3'}`} key={i}>
              <b>เดือน {e.m} · {e.title} · {e.score}/100</b>
              <span>{e.dims.filter((x) => x[1] < 2).map((x) => x[0] + ': ' + x[2]).join(' · ') || 'กระบวนการครบทุกด้าน'}</span>
              {e.why ? <span>เหตุผล: {e.why}</span> : null}
            </div>
          )) : <p className="note">การส่งข้อเสนอและยื่นซองจะถูกประเมินที่นี่</p>}
        </section>
      </div>
    </main>
  );
}
