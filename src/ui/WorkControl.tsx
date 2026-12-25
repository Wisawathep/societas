// On the project card: how much AI the team uses, what happens to AI output nobody has reviewed yet,
// and how strictly low, medium and high risk work is checked. Rules: src/engine/work.ts.
import { legacyHelpers, useGame } from '../store/bridge';
import type { Client, Deal } from '../engine/projects';
import { projectV } from '../engine/projects';
import {
  AI_WORK, CHECK, WORK, aiFee, aiMonth, aiOf, effectivePlan, planLeak, planOf, planSpeed, projectRisk, setAi, setCheck, setShip, type AiUse, type Check,
} from '../engine/work';
import { baht } from './format';

const pct = (x: number) => `${x > 0 ? '+' : ''}${Math.round(x * 100)}%`;

export function WorkControl({ d }: { d: Deal }) {
  const s = useGame()!;
  const H = legacyHelpers(), c = H.client(d.id) as Client, name = H.projName(d.id);
  const p = d.proj!, risk = projectRisk(d, c), plan = planOf(d), eff = effectivePlan(s, d), use = aiOf(d);
  const m = aiMonth(s, d, risk.level, projectV(s, d)), queue = Math.round(Number(p.aiq) || 0), raw = Math.round(Number(p.raw) || 0);
  const speed = planSpeed(eff, risk.level) - 1, leak = planLeak(eff, risk.level) - 1, blind = H.mode() === 'blind', off = !!s.over;
  const solo = plan.some((x, i) => x !== eff[i]);
  return (
    <div className="wctl">
      <h3>วิธีทำงานและการตรวจ</h3>
      <p className="note">ความเสี่ยงของโครงการ: <b>{WORK.project[risk.level]}</b> ({risk.why}) · เปลี่ยนได้ทุกเดือน ไม่ใช้แต้มเวลา</p>
      <div className="wcrow">
        <label htmlFor={`ai-${d.id}`}>การใช้ AI</label>
        <select id={`ai-${d.id}`} value={use} disabled={off} onChange={(e) => {
          const v = Number(e.target.value) as AiUse;
          setAi(s, d, v);
          H.commit(`${name}: ${WORK.ai[v]!.t}`, v ? 'aireview' : undefined);
        }}>
          {WORK.ai.map((a, i) => <option key={i} value={i}>{a.t}{i ? ` · ${baht(AI_WORK.fee[i]!)}/คน` : ''}</option>)}
        </select>
        <span className="note">{WORK.ai[use]!.d}{use ? ' · ค่าเครื่องมือคิดต่อคนต่อเดือน' : ''}{use && p.aiS === s.month ? ' · เดือนแรกทีมยังเรียนรู้เครื่องมือ ได้ผลครึ่งเดียว' : ''}</span>
      </div>
      {use || queue ? (
        <>
          <div className="wcrow">
            <label htmlFor={`ship-${d.id}`}>เมื่อตรวจงาน AI ไม่ทัน</label>
            <select id={`ship-${d.id}`} value={p.ship ? 1 : 0} disabled={off} onChange={(e) => {
              const on = e.target.value === '1';
              setShip(d, on);
              H.commit(`${name}: งาน AI ที่ตรวจไม่ทัน ${WORK.ship[on ? 1 : 0]}`);
            }}>
              {WORK.ship.map((t, i) => <option key={i} value={i}>{t}</option>)}
            </select>
            <span className="note">{p.ship ? 'เร็วขึ้นเล็กน้อย เพราะงานที่ไม่ตรวจราว 6 ใน 10 ต้องเขียนใหม่ ข้อผิดพลาดหลุดถึงลูกค้าได้ และตรวจรับยากขึ้น' : 'ปลอดภัยกว่า แต่งานกองอยู่ที่คนตรวจ'}</span>
          </div>
          <div className="kv">
            <div><span>เดือนนี้ AI ผลิต</span><b>{m.made.toFixed(1)} แต้ม</b></div>
            <div><span>ทีมตรวจไหว</span><b className={m.wait + m.raw > 0.5 ? 'warn' : 'ok'}>{m.cap.toFixed(1)} แต้ม</b></div>
            <div><span>รอตรวจสะสมตอนนี้</span><b className={queue > 2 ? 'warn' : ''}>{queue} แต้ม</b></div>
            <div><span>ปล่อยไปโดยไม่ตรวจ</span><b className={raw ? 'bad' : ''}>{raw} แต้ม</b></div>
            {use ? <div><span>ค่าเครื่องมือเดือนนี้</span><b>{baht(aiFee(s, d))}</b></div> : null}
          </div>
          {m.wait + m.raw > 0.5 && !blind ? <p className="note warn">คอขวดอยู่ที่การตรวจ: เพิ่ม Senior, QA หรือ SA ในโครงการ หรือลดการตรวจงานเสี่ยงต่ำ จะตรวจได้ทันขึ้น</p> : null}
        </>
      ) : null}
      {WORK.tiers.map((t, i) => (
        <div className="wcrow" key={t.k}>
          <label htmlFor={`ck-${d.id}-${i}`}>{t.t} <small>({Math.round(CHECK.mix[risk.level]![i]! * 100)}% ของงาน)</small></label>
          <select id={`ck-${d.id}-${i}`} value={plan[i]} disabled={off} onChange={(e) => {
            const v = Number(e.target.value) as Check;
            setCheck(d, c, i as 0 | 1 | 2, v);
            H.commit(`${name}: ${t.t} ให้${WORK.levels[v]}`, 'riskqc');
          }}>
            {WORK.levels.map((l, k) => <option key={k} value={k}>{l}</option>)}
          </select>
          <span className="note">{t.ex}</span>
        </div>
      ))}
      {solo ? <p className="note warn">ในโครงการมีไม่ถึง 2 คน จึงยังไม่มีคนอื่นมาตรวจอิสระ ระดับนี้ได้ผลเท่ามาตรฐาน</p> : null}
      {p.ctl && !blind ? (
        <p className="note">เทียบกับการตรวจมาตรฐานทุกงาน: ความเร็วทีม <b>{pct(speed)}</b> · ความเสียหายที่หลุดถึงลูกค้า <b className={leak > 0.05 ? 'bad' : leak < -0.05 ? 'ok' : ''}>{pct(leak)}</b></p>
      ) : null}
    </div>
  );
}
