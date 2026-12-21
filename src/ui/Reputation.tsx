// Reputation panels on the company page (legacy repHTML, sigHTML, bankLine): what each audience
// says (hidden in Blind mode) with the events behind it, market signals, the reference letters
// and news / workplace reviews. Rules live in src/engine/reputation.ts.
import type { GameState } from '../engine/state';
import { mLab } from '../engine/calendar';
import {
  blacklisted, decay, portfolioCount, refMax, repEvidence, repLevel, repSegment, REP_SEG_NAMES, REP_VOICES, sigLast, sigSum, type Segment,
} from '../engine/reputation';
import { baht } from './format';

interface Port { n: string; seg: Segment; m: number; v: number; late?: boolean; ok?: boolean; trust?: boolean; ab?: boolean; sat: 'fan' | 'ok' | 'bad' }
interface News { m: number; k: string; t: string; st: number }
const SAT = { fan: 'พร้อมแนะนำต่อ', ok: 'เฉยๆ', bad: 'ไม่พอใจ' };
const SEGS = Object.keys(REP_SEG_NAMES) as Segment[];

function bankLine(s: GameState) {
  if (blacklisted(s)) return 'ธนาคารทราบข่าวบริษัทถูกขึ้นบัญชีผู้ทิ้งงาน ขอทบทวนวงเงินทุกฉบับ';
  return (s.od ? 'มีวงเงิน OD แล้ว · ' : '') + REP_VOICES.bank[repLevel(repSegment(s, 'bank'))];
}

/** Market signals table (legacy sigHTML). */
function Signals({ s }: { s: GameState }) {
  const ask = sigLast(s, 'ask'), ap = sigLast(s, 'apps'), warn = sigSum(s, 'warn', 12), blk = s.blk as { until: number; why: string } | undefined;
  return (
    <table className="kvt"><tbody>
      <tr><td>ลูกค้าติดต่อเข้ามาเอง</td><td>{sigSum(s, 'inb', 3)} ราย ใน 3 เดือน</td></tr>
      <tr><td>ลูกค้าเดิมแนะนำต่อ</td><td>{sigSum(s, 'ref', 12)} ครั้ง ใน 12 เดือน{warn ? ` · ได้ยินคำบ่นจากลูกค้าเก่า ${warn} ครั้ง` : ''}</td></tr>
      <tr><td>ส่วนลดที่ลูกค้าขอ</td><td>{ask ? `ล่าสุดขอ ${Math.round(ask[1] * 100)}% (${mLab(ask[0])})` : 'ยังไม่มีการต่อรอง'}</td></tr>
      <tr><td>ผู้สมัครงานใหม่</td><td>{ap ? `${ap[1]} คน (${mLab(ap[0])})` : 'ยังไม่มีข้อมูล'}</td></tr>
      <tr><td>ท่าทีธนาคาร</td><td>{bankLine(s)}</td></tr>
      {blacklisted(s) ? <tr><td>งานรัฐ</td><td className="bad">อยู่ในบัญชีผู้ทิ้งงานถึง {mLab(blk!.until)} ({blk!.why})</td></tr> : null}
    </tbody></table>
  );
}

export function Reputation({ s, blind }: { s: GameState; blind: boolean }) {
  const P = ((s.port as Port[] | undefined) || []).slice().reverse(), news = (s.news as News[] | undefined) || [];
  return (
    <>
      <section className="pan">
        <h2><span className="ptitle">ชื่อเสียงในสายตาแต่ละกลุ่ม</span></h2>
        <p className="note">ชีวิตจริงไม่มีใครบอกคะแนนชื่อเสียงคุณ คุณรู้ได้จากสิ่งที่คนพูดถึงและท่าทีของเขา เรื่องดีถูกลืมเร็ว เรื่องเสียหายถูกจำนาน{blind ? ' (โหมด Blind: เห็นแค่หลักฐาน)' : ''}</p>
        <div className="rsgs">
          {SEGS.map((k) => {
            const ev = repEvidence(s, k);
            return (
              <div className="rsg" key={k}>
                <b>{REP_SEG_NAMES[k]}</b>
                {blind ? null : <p className="rsq">"{REP_VOICES[k][repLevel(repSegment(s, k))]}"</p>}
                {ev.length ? <ul>{ev.map((o, i) => (
                  <li key={i} className={o.e.x > 0 ? 'up' : 'dn'}>{o.e.w} <small>{mLab(o.e.m)} · {decay(s.month, o.e) > 0.5 ? 'ยังพูดถึงกันอยู่' : 'เริ่มเงียบลง'}</small></li>
                ))}</ul> : <p className="note">ยังไม่มีเรื่องให้คนกลุ่มนี้พูดถึง</p>}
              </div>
            );
          })}
        </div>
      </section>
      <section className="pan"><h2><span className="ptitle">สัญญาณจากตลาด</span></h2><Signals s={s} /></section>
      <section className="pan">
        <h2><span className="ptitle">ผลงานและหนังสือรับรอง</span> <span className="note">{portfolioCount(s)} ฉบับ</span></h2>
        <p className="note">TOR งานรัฐส่วนใหญ่ขอผลงานประเภทเดียวกันในสัญญาเดียว กับหน่วยงานของรัฐ หรือเอกชนที่หน่วยงานของรัฐเชื่อถือ · ผลงานสัญญาเดียวสูงสุดที่ใช้ได้ตอนนี้ <b>{baht(refMax(s))}</b></p>
        {P.length ? (
          <table><tbody>
            <tr><td>งาน</td><td>มูลค่า</td><td>หนังสือรับรอง</td><td>ลูกค้า</td></tr>
            {P.map((p, i) => (
              <tr key={i}>
                <td>{p.n}<br /><span className="note">{REP_SEG_NAMES[p.seg]} · {mLab(p.m)}{p.late ? ' · ส่งช้า' : ''}</span></td>
                <td>{baht(p.v)}</td>
                <td>{p.ok ? (p.trust ? 'มี (ใช้ยื่นงานรัฐได้)' : 'มี') : p.ab ? 'ไม่มี (ทิ้งงาน)' : 'ไม่มี'}</td>
                <td className={p.sat === 'bad' ? 'bad' : p.sat === 'fan' ? 'ok' : ''}>{SAT[p.sat]}</td>
              </tr>
            ))}
          </tbody></table>
        ) : <p className="note">ยังไม่มีงานที่ส่งมอบ ส่งงานแรกให้ดีเพื่อได้หนังสือรับรองผลงาน</p>}
      </section>
      <section className="pan">
        <h2><span className="ptitle">ข่าวและรีวิวที่ทำงาน</span></h2>
        {news.length ? news.slice(0, 8).map((n, i) => (
          <div className="rnews" key={i}>
            <small>{mLab(n.m)} · {n.k === 'rev' ? 'OfficeTalk (เว็บรีวิวที่ทำงานสมมติ) ' + '★'.repeat(n.st) + '☆'.repeat(5 - n.st) : 'ข่าวในวงการ'}</small>
            <p>{n.t}</p>
          </div>
        )) : <p className="note">ยังไม่มีใครเขียนถึงบริษัท</p>}
      </section>
    </>
  );
}
