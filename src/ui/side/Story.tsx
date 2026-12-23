// Side Story role stories (src/content/side/STORY.json, rules in src/engine/story.ts): on a role
// page the story lists its prologue, four playable chapters (started through the legacy [data-ss]
// handler like any chapter) and its ending. The prologue and the ending are read in a reader view
// kept here; reading does not change the Side Story save.
import { useSyncExternalStore } from 'react';
import * as ST from '../../engine/story';
import { outOf, type Best as BestRun, type Run } from '../../engine/side';
import { StartButton } from './StartButton';

type Best = Record<string, BestRun | undefined>;
interface Ch { t: string; client: string }
export interface StoryProps { r: string; roleS: string; D: ST.StoryDef; best: Best; cur: Run | null; ch: Record<string, Ch> }

// ---- reader (prologue / ending) open for a role; closed when the view leaves that role page ----
let open: { r: string; part: 'pro' | 'end' } | null = null, ver = 0;
const subs = new Set<() => void>();
const emit = () => { ver++; subs.forEach((f) => f()); };
const useReader = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ver, () => ver);
export const storyOpen = () => open?.r ?? null;
export function storyClose() { if (open) { open = null; emit(); } }
/** Open the reader (also before switching to the role page, e.g. from a chapter's end screen). */
export function storyRead(r: string, part: 'pro' | 'end') { open = { r, part }; emit(); }
const top = () => { if (typeof window !== 'undefined') window.scrollTo(0, 0); };

export const ENDS: Record<ST.Ending, string> = { good: 'ตอนจบที่ดี', mid: 'ตอนจบกลาง ๆ', bad: 'ตอนจบที่แย่' };

/** The role page, or the reader when the prologue or ending of this role's story is open. */
export function StoryHost(p: StoryProps & { children: React.ReactNode }) {
  useReader();
  return open?.r === p.r ? <Reader {...p} part={open.part} /> : <>{p.children}</>;
}

/** The story section of a role page: prologue, chapters 1-4 (opened in order) and the ending. */
export function StoryChapters({ r, D, best, cur, ch }: StoryProps) {
  const n = ST.done(best, D), end = ST.ending(best, D);
  const read = (part: 'pro' | 'end') => () => { storyRead(r, part); top(); };
  return (
    <section className="pan ssstory"><h2><span className="ptitle">เนื้อเรื่อง: {D.t}</span> <span className="note">เล่นแล้ว {n}/{D.chapters.length} บท</span></h2>
      <p className="note">{D.project}</p>
      <div className="sschap">
        <div><p className="note">บทนำ</p><h3>{D.prologue.t}</h3></div>
        <div className="acts"><button className={n ? '' : 'pri'} onClick={read('pro')}>อ่านบทนำ</button></div>
      </div>
      {D.chapters.map((id, i) => {
        const c = ch[id]!, b = best[id], playing = cur?.ch === id;
        if (!ST.unlocked(best, D, i)) return <div className="sschap lock" key={id}><div><p className="note">บทที่ {i + 1}</p><h3>{c.t}</h3><p className="note">เล่นบทที่ {i} ให้จบก่อน</p></div></div>;
        return (
          <div className="sschap" key={id}>
            <div><p className="note">บทที่ {i + 1} · {c.client}</p><h3>{c.t}</h3>
              <p className="note">{b ? <>เกรดดีที่สุด <b className="ssg">{b.g}</b> · กระบวนการ {b.proc} · ผลลัพธ์{b.outBest ? 'ดีที่สุด' : ''} {outOf(b)}</> : 'ยังไม่เคยเล่น'}</p></div>
            <div className="acts">{playing ? <button className="pri" data-ss="resume">เล่นต่อ</button> : null}<StartButton id={id} cur={cur} ch={ch} className={playing || b ? '' : 'pri'}>{playing ? 'เริ่มใหม่' : b ? 'เล่นอีกครั้ง' : 'เริ่มบทนี้'}</StartButton></div>
          </div>
        );
      })}
      {end ? (
        <div className="sschap">
          <div><p className="note">บทจบ · {ENDS[end]}</p><h3>{D.ending.t}</h3></div>
          <div className="acts"><button className="pri" onClick={read('end')}>อ่านบทจบ</button></div>
        </div>
      ) : <div className="sschap lock"><div><p className="note">บทจบ</p><h3>{D.ending.t}</h3><p className="note">เล่นครบทั้ง 4 บทเพื่อเปิดบทจบ ตอนจบขึ้นอยู่กับผลลัพธ์ของทุกบท</p></div></div>}
    </section>
  );
}

function Reader({ roleS, D, best, cur, ch, part }: StoryProps & { part: 'pro' | 'end' }) {
  const end = ST.ending(best, D), o = ST.outcome(best, D), P = part === 'pro' ? D.prologue : D.ending, first = D.chapters[0]!;
  const close = () => { storyClose(); top(); };
  return (
    <div className="ssplay ssread">
      <section className="pan">
        <h2><span className="ptitle">{P.t}</span></h2>
        <p className="note">{D.t} · {part === 'pro' ? 'บทนำ' : 'บทจบ'}</p>
        {P.p.map((t, j) => <p className="ssbrief" key={j}>{t}</p>)}
        {part === 'end' && end ? <div className="card ssendc"><h4>{ENDS[end]}</h4><p>{D.ending.end[end]}</p></div> : null}
        <div className="acts">
          {part === 'pro' ? <StartButton id={first} cur={cur} ch={ch} className="pri" onStart={storyClose}>เริ่มบทที่ 1: {ch[first]!.t}</StartButton> : null}
          <button className={part === 'pro' ? '' : 'pri'} onClick={close}>กลับหน้า {roleS}</button>
        </div>
      </section>
      <section className="pan ssaside" aria-label="ข้อมูลเรื่อง">
        <h3>โปรเจค</h3><p className="note">{D.project}</p>
        <h3>ตัวละคร</h3><p className="note">{D.cast}</p>
        <h3>แรงบันดาลใจจากเรื่องจริง</h3><p className="note">{D.inspo}</p>
        {part === 'end' && o !== null ? <><h3>ผลลัพธ์ทั้งเรื่อง {o}</h3>
          {D.chapters.map((id, i) => <div className="sspick" key={id}><span className="note">บทที่ {i + 1} · {ch[id]!.t}</span><b>ผลลัพธ์ดีที่สุด {outOf(best[id]!)} · เกรด {best[id]!.g}</b></div>)}
          <p className="note">ตอนจบดีขึ้นได้ ถ้าเล่นบทที่ผลลัพธ์ต่ำอีกครั้ง เกมนับผลลัพธ์ที่ดีที่สุดของแต่ละบท เล่นซ้ำแล้วตอนจบจึงไม่แย่ลง</p></> : null}
      </section>
    </div>
  );
}
