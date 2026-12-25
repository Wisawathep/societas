// Strategy screen, top part: how this quarter's capacity is split (signed work, the company, new
// markets) and how systematic the company is. Rules: src/engine/org.ts.
import { useState } from 'react';
import { legacyHelpers, useGame } from '../store/bridge';
import type { GameState } from '../engine/state';
import {
  LEVEL_SLACK, MAX_OWNED, ORG_TEXT, PROCESSES, PROVEN, SMALL_TEAM, SPLIT, dropProcess, experimentChance, levelCheck, orgLevel, possibleOwners, processOverhead,
  provenBonus, quarterId, setOwner, setSplit, splitCost, splitPace, startProcess, type Market, type Org, type Prio, type ProcessId,
} from '../engine/org';
import { contractNeed } from '../engine/projects';
import { fullV } from '../engine/work';
import { cal } from '../engine/calendar';

const pct = (x: number) => Math.round(x * 100) + '%';
const steps = (max: number) => Array.from({ length: max / SPLIT.step + 1 }, (_, i) => i * SPLIT.step);

export function QuarterSplit() {
  const s = useGame();
  if (!s?.profile) return null;
  const p = s.prio as Prio | undefined;
  // a new company or a new decision starts the form over from what is in force
  return <SplitForm key={`${s.profile.name}|${p?.q}|${p?.i}|${p?.e}|${p?.seg}`} s={s} p={p} />;
}

function SplitForm({ s, p }: { s: GameState; p: Prio | undefined }) {
  const [i, setI] = useState(p?.i ?? 0), [e, setE] = useState(p?.e ?? 0), [seg, setSeg] = useState<Market>(p?.seg ?? 'sme');
  const keep = 100 - i - e, q = quarterId(s.month), cost = splitCost(s), same = !!p && p.q === q && p.i === i && p.e === e && p.seg === seg;
  const need = contractNeed(s, (d) => fullV(s, d, legacyHelpers().client(d.id))), pace = splitPace(s, { i, e }), short = need !== null && need > pace, low = keep < SPLIT.minProtect;
  // the experiment runs until the quarter closes: this month and what is left of it
  const left = 3 - ((cal(s.month) - 1) % 3), had = p && p.seg === seg ? p.exp : 0, chance = experimentChance(had + e * left, p?.tries[seg] ?? 0);
  const save = () => { if (setSplit(s, { i, e, seg })) legacyHelpers().commit(`แบ่งกำลัง ${q}: ปกป้อง ${keep}% ลงทุน ${i}% ทดลอง ${e}%`, 'split702010'); };
  const past = (p?.hist ?? []).slice(-4).reverse();
  return (
    <section className="pan" id="qsplit">
      <h2><span className="ptitle">แบ่งกำลังไตรมาสนี้</span> <span className="note">{q} · {p?.q === q ? 'ตัดสินใจแล้ว' : p ? 'ใช้สัดส่วนของไตรมาสก่อนอยู่' : 'ยังไม่ได้แบ่ง ทุกคนทำงานตามสัญญา'}</span></h2>
      <div className="osplit" role="img" aria-label={`ปกป้อง ${keep}% ลงทุน ${i}% ทดลอง ${e}%`}>
        {([['ปกป้อง', keep, 'p'], ['ลงทุน', i, 'i'], ['ทดลอง', e, 'e']] as const).map(([t, v, c]) => (v > 0 ? <span key={t} className={c} style={{ flexGrow: v }}>{t} {v}%</span> : null))}
      </div>
      <div className="ogrid">
        <div><b>ปกป้อง {keep}%</b><p className="note">ส่งมอบงานตามสัญญาและดูแลลูกค้าเดิม ได้ส่วนที่เหลือจากอีก 2 ข้อ ต่ำสุด {SPLIT.minProtect}%</p></div>
        <div>
          <label htmlFor="osI">ลงทุนกับทีมและระบบงาน</label>
          <select id="osI" value={i} onChange={(x) => setI(+x.target.value)}>{steps(SPLIT.maxInvest).map((v) => <option key={v} value={v}>{v}%</option>)}</select>
          <p className="note">ทุกคนได้ประสบการณ์เพิ่ม และระบบงานด้านล่างติดเร็วขึ้น</p>
        </div>
        <div>
          <label htmlFor="osE">ทดลองตลาดใหม่</label>
          <select id="osE" value={e} onChange={(x) => setE(+x.target.value)}>{steps(SPLIT.maxExplore).map((v) => <option key={v} value={v}>{v}%</option>)}</select>
          <label htmlFor="osS">ตลาดที่ทดลอง</label>
          <select id="osS" value={seg} onChange={(x) => setSeg(x.target.value as Market)}>{Object.entries(ORG_TEXT.markets).map(([k, t]) => <option key={k} value={k}>{t}{provenBonus(s, k) ? ' · ได้ผลแล้ว' : ''}</option>)}</select>
          <p className="note">{e ? `โอกาสได้ผลตอนจบไตรมาสประมาณ ${pct(chance)} ` : ''}ถ้าได้ผลจะมีลูกค้าเข้ามา 1 ราย และโอกาสชนะข้อเสนอกลุ่มนี้เพิ่ม {PROVEN.bonus * 100}% นาน {PROVEN.months} เดือน</p>
        </div>
      </div>
      <p>โครงการจะเดินที่ <b>{pct(pace)}</b> ของความเร็วเต็ม{(i || e) && pace > keep / 100 ? ' เพราะคนที่ว่างอยู่รับงานลงทุนและทดลองไปก่อน' : ''}
        {need === null ? ' · ตอนนี้ไม่มีโครงการที่กำลังทำ' : need === Infinity ? ' · โครงการที่มีอยู่ยังไม่มีคนทำ' : ` · งานตามสัญญาต้องใช้ประมาณ ${pct(need)} จึงจะทันกำหนด`}</p>
      {low ? <p className="warn" role="alert">ลงทุนและทดลองรวมกันได้ไม่เกิน {100 - SPLIT.minProtect}%</p>
        : short && (i || e) ? <p className="warn">กำลังไม่พอสำหรับงานตามสัญญา เสี่ยงส่งช้า ลดการลงทุนหรือทดลอง หรือเพิ่มคนก่อน</p> : null}
      <div className="acts">
        <button className="pri" disabled={s.over || low || same || s.ap < cost} onClick={save}>{same ? 'ใช้สัดส่วนนี้อยู่' : `ใช้สัดส่วนนี้${cost ? ' (1)' : ''}`}</button>
        <button className="sm" data-act="card" data-id="split702010">หลักคิด</button>
      </div>
      <p className="note">ครั้งแรกของแต่ละไตรมาสไม่ใช้แต้ม เปลี่ยนกลางไตรมาสใช้ 1 แต้ม เปลี่ยนตลาดที่ทดลองต้องเริ่มเก็บข้อมูลใหม่</p>
      {past.length ? <details className="more"><summary>ไตรมาสที่ผ่านมา</summary>{past.map((h) => <p key={h.q}>{h.q}: ปกป้อง {100 - h.i - h.e}% ลงทุน {h.i}% ทดลอง {h.e}%{h.won === undefined ? '' : ` · ${ORG_TEXT.markets[h.seg]} ${h.won ? 'ได้ผล' : 'ยังไม่ได้ผล'}`}</p>)}</details> : null}
    </section>
  );
}

function ProcessRow({ s, k }: { s: GameState; k: ProcessId }) {
  const x = (s.org as Org | undefined)?.p[k], T = ORG_TEXT.processes[k], O = possibleOwners(s, k), own = O.some((p) => p.id === x?.own) ? x!.own : '';
  const [pick, setPick] = useState('');
  const who = O.some((p) => p.id === pick) ? pick : O[0]?.id ?? '', name = (id: string) => s.team.find((p) => p.id === id)?.n ?? '';
  const start = () => { if (startProcess(s, k, who)) legacyHelpers().commit(`เริ่มใช้ระบบงาน "${T.t}" เจ้าของ: ${name(who)}`, 'cmmi'); };
  return (
    <div className={`oproc ${x ? 'on' : ''}`}>
      <b>{T.t}</b>
      <p className="note">{T.d}</p>
      {x ? (
        <>
          <div className="bar" role="progressbar" aria-label={`ทีมใช้จริง: ${T.t}`} aria-valuenow={Math.round(x.a)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: x.a + '%' }} /></div>
          <p>ทีมใช้จริง {Math.round(x.a)}%{x.ok === undefined ? '' : x.ok ? <span className="ok"> · เดือนก่อนทำตาม</span> : x.ok === null ? <span className="note"> · เดือนก่อนไม่มีโครงการให้ใช้</span> : <span className="bad"> · เดือนก่อนไม่ได้ทำตาม</span>}</p>
        </>
      ) : null}
      <label htmlFor={`op-${k}`}>เจ้าของ</label>
      <select id={`op-${k}`} value={x ? own : who} disabled={s.over || !O.length}
        onChange={(e) => { const id = e.target.value; if (!x) setPick(id); else if (setOwner(s, k, id)) legacyHelpers().commit(`เปลี่ยนเจ้าของระบบงาน "${T.t}" เป็น ${name(id)}`); }}>
        {x && !own ? <option value="">ไม่มีเจ้าของ เลือกคนใหม่</option> : null}
        {!x && !O.length ? <option value="">ไม่มีคนว่างพอเป็นเจ้าของ</option> : null}
        {O.map((p) => <option key={p.id} value={p.id}>{p.n} · ทักษะ {p.k} · {p.r}</option>)}
      </select>
      <div className="acts">
        {x ? <button className="sm" disabled={s.over} onClick={() => { if (dropProcess(s, k)) legacyHelpers().commit(`เลิกใช้ระบบงาน "${T.t}"`); }}>เลิกใช้</button>
          : <button className="sm" disabled={s.over || s.ap < 1 || !who} onClick={start}>เริ่มใช้ (1)</button>}
      </div>
    </div>
  );
}

export function OrgLevel() {
  const s = useGame();
  if (!s?.profile) return null;
  const lv = orgLevel(s), next = lv < 5 ? levelCheck(s, lv + 1) : levelCheck(s, 5, LEVEL_SLACK), n = Object.keys((s.org as Org | undefined)?.p ?? {}).length;
  return (
    <section className="pan" id="orglv">
      <h2><span className="ptitle">ระดับความเป็นระบบขององค์กร</span> <span className="note">ประเมินทุกสิ้นไตรมาส จากสิ่งที่ทีมทำจริง</span></h2>
      <ol className="olv">
        {Object.entries(ORG_TEXT.levels).map(([k, L]) => <li key={k} className={+k === lv ? 'on' : +k < lv ? 'done' : ''} aria-current={+k === lv ? 'step' : undefined}><b>{k}</b><span>{L.t}</span></li>)}
      </ol>
      <p><b>ระดับ {lv}: {ORG_TEXT.levels[lv]!.t}</b> {ORG_TEXT.levels[lv]!.d}{lv > 1 ? ` · โอกาสผ่านตรวจรับรอบแรกเพิ่ม ${5 * (lv - 1)}%` : ''}</p>
      <div className={`tip ${next.every((x) => x.ok) ? 'l1' : 'l2'}`}>
        <b>{lv < 5 ? `ขึ้นระดับ ${lv + 1} ต้องมี` : 'รักษาระดับ 5 ต้องมี'}</b>
        {next.map((x) => <span key={x.t}>{x.ok ? '✓' : '○'} {x.t}</span>)}
      </div>
      <h3>ระบบงานของบริษัท</h3>
      <p className="note">ทุกระบบต้องมีเจ้าของ คนหนึ่งดูแลได้ {MAX_OWNED} ระบบ เดือนไหนทำตามจะติดมากขึ้น เดือนไหนไม่ทำจะถอย แต่ละระบบใช้เวลาทีม {s.team.length <= SMALL_TEAM ? `2% เพราะทีมไม่เกิน ${SMALL_TEAM} คน` : '1%'} ในช่วงแรก และเหลือหนึ่งในห้าเมื่อติดเป็นนิสัย{n ? ` ตอนนี้รวม ${pct(processOverhead(s))}` : ''}</p>
      <div className="ogrid">{PROCESSES.map((k) => <ProcessRow key={k} s={s} k={k} />)}</div>
      <div className="acts"><button className="sm" data-act="card" data-id="cmmi">หลักคิด</button></div>
    </section>
  );
}
