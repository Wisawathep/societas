// Side Story arcs (src/content/side/STORY.json, rules in src/engine/story.ts): the 6-chapter story
// of each role, read on the role page. Progress lives in the Side Story save (SS.story[role]) and is
// saved through the snapshot's save() callback; it never touches the CEO game.
import { useSyncExternalStore } from 'react';
import * as ST from '../../engine/story';

type Card = { t: string };
export interface StoryHostProps {
  r: string; roleS: string; story: ST.StoryDef; SS: { story?: Record<string, ST.StoryRun>; cards: string[] };
  save?: () => void; card: (id: string) => Card | null;
}

// ---- which role's story is open (module state; closed when the view leaves the role page) ----
let open: string | null = null, at: number | null = null, ver = 0;
const subs = new Set<() => void>();
const emit = () => { ver++; subs.forEach((f) => f()); };
const useReader = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ver, () => ver);
export function storyClose() { if (open !== null) { open = null; at = null; emit(); } }
export const storyOpen = () => open;
const top = () => { if (typeof window !== 'undefined') window.scrollTo(0, 0); };

const ENDS: Record<ST.Ending, string> = { good: 'ตอนจบที่ดี', mid: 'ตอนจบกลาง ๆ', bad: 'ตอนจบที่แย่' };
const bar = (v: number) => ({ width: `${v}%`, background: v < 35 ? 'var(--red)' : v < 60 ? 'var(--yel)' : 'var(--acc)' });
const chLabel = (c: ST.StoryChapter) => c.kind || `บทที่ ${c.n - 1}`;

/** The role page, or the story reader when it is open for this role. */
export function StoryHost(p: StoryHostProps & { children: React.ReactNode }) {
  useReader();
  return open === p.r ? <StoryView {...p} /> : <>{p.children}</>;
}

/** The story box on a role page: start, continue or restart the role's story. */
export function StoryCard({ r, story: D, SS, save }: StoryHostProps) {
  const R = SS.story?.[r], last = D.ch.length;
  const begin = () => { (SS.story ||= {})[r] = ST.start(D, R); open = r; at = null; save?.(); emit(); top(); };
  const resume = () => { open = r; at = null; emit(); top(); };
  return (
    <section className="pan ssstory"><h2><span className="ptitle">เนื้อเรื่อง</span> <span className="note">{last} บท · ทุกการตัดสินใจมีผลกับตอนจบ</span></h2>
      <div className="sschap">
        <div><p className="note">{D.project}</p><h3>{D.t}</h3>
          <p className="note">{!R ? 'ยังไม่เริ่ม' : R.done ? `อ่านจบแล้ว · ${ENDS[R.end!]}` : `อ่านถึง${chLabel(D.ch[R.i]!)} จาก ${last} บท`}{R?.best ? ` · ตอนจบที่ดีที่สุด: ${ENDS[R.best]}` : ''}</p></div>
        <div className="acts">{R ? <button className="pri" onClick={resume}>{R.done ? 'ดูตอนจบ' : 'อ่านต่อ'}</button> : null}<button className={R ? '' : 'pri'} onClick={begin}>{R ? 'เริ่มเรื่องใหม่' : 'เริ่มอ่าน'}</button></div>
      </div>
    </section>
  );
}

function Meters({ D, R }: { D: ST.StoryDef; R: ST.StoryRun }) {
  return <>{D.m.map(([k, l]) => { const v = R.m[k] ?? 0; return <div className="ssm" key={k}><span>{l}{D.key.includes(k) ? ' ★' : ''}</span><b>{v}</b><i><u style={bar(v)} /></i></div>; })}</>;
}

function Dm({ D, m }: { D: ST.StoryDef; m: ST.Meters }) {
  const nm = (k: string) => (D.m.find((x) => x[0] === k) || [, k])[1];
  const e = Object.entries(m).filter(([, v]) => v);
  return <div className="ssdm">{e.length ? e.map(([k, v]) => <span key={k} className={v > 0 ? 'ok' : 'bad'}>{nm(k)} {v > 0 ? '+' : ''}{v}</span>) : <span className="note">สถานะไม่เปลี่ยน</span>}</div>;
}

function StoryView({ r, roleS, story: D, SS, save, card }: StoryHostProps) {
  const R = SS.story?.[r];
  if (!R) { open = null; return null; }
  const i = at ?? R.i, C = D.ch[i]!, picked = R.picks[i], res = ST.result(R, D, i), last = i === D.ch.length - 1, cur = i === R.i;
  const pick = (n: number) => { const x = ST.pick(R, D, n); if (!x) return; if (x.k && !SS.cards.includes(x.k)) SS.cards.push(x.k); save?.(); emit(); };
  const next = () => { if (!cur) { at = i + 1 >= R.i ? null : i + 1; emit(); top(); return; } if (ST.next(R, D) === 'ok') { save?.(); emit(); top(); } };
  const go = (j: number) => { at = j === R.i ? null : j; emit(); top(); };
  const close = () => { open = null; at = null; emit(); top(); };
  const restart = () => { SS.story![r] = ST.start(D, R); at = null; save?.(); emit(); top(); };
  return (
    <div className="ssplay ssread">
      <section className="pan">
        <h2><span className="ptitle">{C.t}</span></h2>
        <p className="note">{D.t} · {chLabel(C)}</p>
        <div className="ssdots" role="list" aria-label="บทของเรื่อง">{D.ch.map((c, j) => (
          <button key={j} role="listitem" className={(j === i ? 'on ' : '') + (j < R.i || R.done ? 'done' : '')} disabled={j > R.i} onClick={() => go(j)} aria-label={`${chLabel(c)}: ${c.t}`} aria-current={j === i ? 'step' : undefined}>{j + 1}</button>
        ))}</div>
        {C.p.map((t, j) => <p className="ssbrief" key={j}>{t}</p>)}
        {C.scene && cur && !last ? <div className="tip"><b>เล่นฉากนี้แบบเต็ม</b><span>บทนี้มีฉากสืบข้อมูลให้เล่นแยก (ไม่มีผลกับเนื้อเรื่อง) <button data-ss="start" data-id={C.scene}>เล่นฉากสืบข้อมูล</button></span></div> : null}
        {C.o ? (picked == null ? <>
          <h3>คุณจะทำอย่างไร</h3>
          <div className="ssopts">{C.o.map((o, n) => <button key={n} className="opt" onClick={() => pick(n)}><b>{o.l}</b></button>)}</div>
        </> : res ? (
          <div className="ssres">
            <p className="note">คุณเลือก</p><p><b>{res.l}</b></p>
            <div className="card"><h4>ผลที่ตามมา</h4><p>{res.r}</p></div>
            <Dm D={D} m={res.m} />
            {C.ref ? <p className="note ssref">เรื่องจริงที่บทนี้อ้างอิง: {C.ref}{(C.links || []).map((u, j) => <> <a key={j} href={u} target="_blank" rel="noopener">[{j + 1}]</a></>)}</p> : null}
          </div>
        ) : null) : null}
        {last && R.end ? (
          <div className="card ssendc"><h4>{ENDS[R.end]}</h4><p>{C.end?.[R.end]}</p></div>
        ) : null}
        <div className="acts">
          {C.k && picked != null ? <button data-ss="card" data-id={C.k}>หลักคิด: {card(C.k)?.t}</button> : null}
          {!last && !(C.o && picked == null) ? <button className="pri" onClick={next}>{i + 1 === D.ch.length - 1 ? 'อ่านบทจบ' : 'อ่านบทต่อไป'}</button> : null}
          {last ? <button className="pri" onClick={restart}>เริ่มเรื่องใหม่</button> : null}
          <button onClick={close}>กลับหน้า {roleS}</button>
        </div>
      </section>
      <section className="pan ssaside" aria-label="สถานะของเรื่อง">
        <h3>สถานะ</h3><Meters D={D} R={R} />
        <p className="note">★ = ค่าที่ตัดสินตอนจบ</p>
        <h3>ตัวละคร</h3><p className="note">{D.cast}</p>
        <h3>แรงบันดาลใจจากเรื่องจริง</h3><p className="note">{D.inspo}</p>
        {R.done ? <><h3>ทางที่คุณเลือก</h3>{D.ch.map((c, j) => (c.o && R.picks[j] != null ? <div className="sspick" key={j}><span className="note">{chLabel(c)} · {c.t}</span><b>{c.o[R.picks[j]!]!.l}</b></div> : null))}</> : null}
      </section>
    </div>
  );
}
