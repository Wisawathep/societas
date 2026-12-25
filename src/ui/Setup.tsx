// The three steps of founding a company: profile, initial business plan, first team.
// Legacy setup / planStep / setupTeamStep open them (src/ui/modals.tsx views setup1..3) and read
// the uncontrolled inputs by name and id when the player moves on (#sNext, #pNext, #sGo onclick).
import { useEffect, useState } from 'react';
import { baht } from './format';
import { dropDrafts, useDraft } from './drafts';

type Choice = [k: string, t: string, d: string];

/** A strategy plan as legacy stores it in S.plans. */
export interface Plan { strat: string; gm: number; rev: number; swot?: Record<string, string> }

const SWOT: [k: string, n: string, ph: string][] = [['s', 'จุดแข็ง (Strengths)', 'เช่น ทีมเขียนระบบเร็ว'], ['w', 'จุดอ่อน (Weaknesses)', 'เช่น ยังไม่มีผลงานรัฐ'], ['o', 'โอกาส (Opportunities)', 'เช่น SME ย้ายจาก Excel'], ['t', 'อุปสรรค (Threats)', 'เช่น คู่แข่งตัดราคา']];

/** Strategy, GM and revenue targets and SWOT, prefilled from `x` (legacy planForm). */
export function PlanForm({ x, strats }: { x: Plan; strats: Choice[] }) {
  return (
    <>
      <h3>กลยุทธ์การแข่งขัน</h3>
      <div className="choices">{strats.map(([k, t, d]) => <label key={k}><input type="radio" name="pStrat" value={k} defaultChecked={k === x.strat} /><b>{t}</b><span>{d}</span></label>)}</div>
      <div className="grid2">
        <div><label htmlFor="pGm">เป้ากำไรขั้นต้น (%) <span className="note">คิดจากต้นทุนตรงของโครงการ ต้องพอจ่ายค่าออฟฟิศ คนว่าง และเหลือกำไร บริษัทบริการไอทีส่วนใหญ่อยู่ราว 30-50%</span></label><input id="pGm" type="number" min={0} max={80} defaultValue={x.gm} /></div>
        <div><label htmlFor="pRev">เป้ารายได้ต่อเดือน (บาท)</label><input id="pRev" type="number" step={50000} defaultValue={x.rev} /></div>
      </div>
      <h3>SWOT</h3>
      <div className="grid2">{SWOT.map(([k, n, ph]) => <div key={k}><label htmlFor={'sw' + k}>{n}</label><textarea id={'sw' + k} rows={2} placeholder={ph} defaultValue={x.swot?.[k] || ''} /></div>)}</div>
    </>
  );
}


function Radios({ g, opts, def }: { g: string; opts: Choice[]; def: string }) {
  return <div className="choices">{opts.map(([k, t, d]) => <label key={k}><input type="radio" name={g} value={k} defaultChecked={k === def} /><b>{t}</b><span>{d}</span></label>)}</div>;
}

export interface Setup1 { name: string; colors: [string, string][]; ceo: Choice[]; focus: Choice[]; fund: Choice[]; office: Choice[]; lens: Choice[]; modes: Choice[]; /** Step 1 as filled in before going back to it (review F9). */ cur?: Partial<Record<'color' | 'ceo' | 'focus' | 'fund' | 'office' | 'mode' | 'vision', string>> & { len?: number } }

/** Step 1: name, colour, CEO background, focus, funding, office, vision, game length, mode. */
export function SetupProfile({ v, nameMissing }: { v: Setup1; nameMissing: boolean }) {
  useDraft('setup:1');
  const c = v.cur ?? {};
  return (
    <>
      <p className="note">ขั้นที่ 1 จาก 3</p>
      <h2><span className="ptitle">ก่อตั้งบริษัทของคุณ</span></h2>
      <label htmlFor="sName">ชื่อบริษัท</label>
      <input id="sName" defaultValue={v.name} maxLength={40} placeholder="พิมพ์ชื่อบริษัทของคุณ" aria-describedby="sNameErr" aria-invalid={nameMissing ? 'true' : undefined} required />
      <p className="bad" id="sNameErr" hidden={!nameMissing}>กรุณาตั้งชื่อบริษัทก่อน</p>
      <label style={{ marginTop: 12 }}>สีประจำบริษัท</label>
      <div className="colors">{v.colors.map(([k, bg], i) => <label key={k} aria-label={'สี ' + k}><input type="radio" name="sColor" value={k} defaultChecked={c.color ? k === c.color : i === 0} /><span style={{ background: bg }} /></label>)}</div>
      <h3>คุณเคยทำงานด้านไหนมาก่อน</h3><Radios g="sCeo" opts={v.ceo} def={c.ceo ?? 'dev'} />
      <h3>บริษัทจะเน้นลูกค้ากลุ่มไหน</h3><Radios g="sFocus" opts={v.focus} def={c.focus ?? 'priv'} />
      <p className="note" id="sGovNote">งานรัฐจ่ายช้า ไม่มีมัดจำ และช่วงแรกได้แต่งานเล็กเพราะยังไม่มีผลงานอ้างอิง ถ้าจะเน้นภาครัฐ ควรรับงานเอกชนควบคู่ไปด้วยเพื่อให้มีเงินสดจ่ายเงินเดือน</p>
      <h3>เงินทุนเริ่มต้นมาจากไหน</h3><Radios g="sFund" opts={v.fund} def={c.fund ?? 'save'} />
      <h3>ทำงานที่ไหน</h3><Radios g="sOff" opts={v.office} def={c.office ?? 'cowork'} />
      <label htmlFor="sVision" style={{ marginTop: 12 }}>วิสัยทัศน์ของบริษัท</label>
      <input id="sVision" maxLength={120} defaultValue={c.vision ?? 'ช่วยธุรกิจไทยเลิกทำงานซ้ำด้วยซอฟต์แวร์ที่ใช้ได้จริง'} />
      <h3>ระยะเวลาเล่น</h3><Radios g="sLen" opts={v.lens} def={String(c.len ?? 36)} />
      <h3>โหมดการเรียน</h3><Radios g="sMode" opts={v.modes} def={c.mode ?? 'guided'} />
      <button className="pri" id="sNext">ต่อไป: แผนธุรกิจตั้งต้น</button>
    </>
  );
}

/** Step 2: the initial business plan, locked once the company opens. */
export function SetupPlan({ plan, strats }: { plan: Plan; strats: Choice[] }) {
  useDraft('setup:2');
  return (
    <>
      <p className="note">ขั้นที่ 2 จาก 3</p>
      <h2><span className="ptitle">Initial Business Plan</span></h2>
      <p className="note">แผนนี้จะถูกล็อกไว้เมื่อเปิดบริษัท และใช้เทียบกับผลจริงตลอดเกม ปรับแผนภายหลังได้ แต่ฉบับนี้จะไม่ถูกแก้</p>
      <PlanForm x={plan} strats={strats} />
      <div className="acts"><button data-act="setupBack">ย้อนกลับ</button><button className="pri" id="pNext">ต่อไป: เลือกทีมแรก</button></div>
    </>
  );
}

export interface Setup3 {
  name: string; cash: number; office: number; tools: number; fundPay: number; sso: [rate: number, cap: number];
  cands: { id: string; n: string; r: string; yrs: number; claim: number; x: string; s: number; on: boolean }[];
}

/** Step 3: pick the first team from résumés; the summary shows monthly outflow and runway. */
export function SetupTeam({ v }: { v: Setup3 }) {
  // not an onClick prop: React would replace the legacy onclick of this button
  useEffect(() => { const go = document.getElementById('sGo'), f = () => dropDrafts('setup:'); go?.addEventListener('click', f); return () => go?.removeEventListener('click', f); }, []);
  const [ids, setIds] = useState(() => v.cands.filter((c) => c.on).map((c) => c.id));
  const t = v.cands.filter((c) => ids.includes(c.id)), [rate, cap] = v.sso;
  const pay = t.reduce((a, c) => a + c.s + Math.min(c.s * rate, cap), 0) + v.office + v.tools - (t.some((c) => c.r === 'DevOps Engineer') ? 5000 : 0) + v.fundPay;
  const dev = t.filter((c) => /Developer/.test(c.r)).length, rw = v.cash / pay;
  const toggle = (id: string, on: boolean) => setIds((x) => (on ? [...x, id] : x.filter((y) => y !== id)));
  return (
    <>
      <p className="note">ขั้นที่ 3 จาก 3</p>
      <h2><span className="ptitle">เลือกทีมแรกของ {v.name}</span></h2>
      <p className="note">ทักษะที่เห็นมาจากเรซูเม่ ยังไม่ได้สัมภาษณ์ ทักษะจริงอาจต่ำกว่านี้ · Developer เขียนงานได้เต็มที่ ตำแหน่งอื่นช่วยคนละด้าน ดูผลของแต่ละตำแหน่งได้ใต้ชื่อ</p>
      <div id="cands">{v.cands.map((c) => (
        <label key={c.id} className="cand">
          <input type="checkbox" value={c.id} defaultChecked={c.on} onChange={(e) => toggle(c.id, e.target.checked)} />
          <div><b>{c.n}</b> · {c.r}<br /><span className="note">{c.yrs} ปี · เรซูเม่บอกทักษะ {c.claim}/5 · {c.x}</span></div>
          <div>{baht(c.s)}</div>
        </label>
      ))}</div>
      <p id="sSum" className="note">
        ทีม {t.length} คน · เงินออกต่อเดือน {baht(pay)} · เงินทุน {baht(v.cash)} · Runway ≈ <b className={rw < 3 ? 'bad' : rw < 5 ? 'warn' : 'ok'}>{rw.toFixed(1)} เดือน</b>
        {dev < 2 ? <> · <span className="bad">ต้องมี Developer อย่างน้อย 2 คน</span></> : null}
      </p>
      <div className="acts"><button data-act="planBack">ย้อนกลับ</button><button className="pri" id="sGo" disabled={dev < 2}>เปิดบริษัท</button></div>
    </>
  );
}
