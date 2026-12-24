// Side Story screens (legacy ssRender and its views: home, role, play, result, end, card overlay,
// toast). Side Story state (SS) never touches the CEO game. Legacy still owns the state and the
// click handling ([data-ss] buttons); after each change it publishes a snapshot here. The BA
// project-sim screens are in ./Sim.tsx, the role stories (prologue, chapters,
// ending) in ./Story.tsx.
import { Fragment, useEffect, useRef, useSyncExternalStore, type CSSProperties } from 'react';
import { canDraw, endText, grade, outOf, sceneSay, shownOptions, type AltSay, type Best, type FlowMap, type Run, type SideSave } from '../../engine/side';
import { CLOOK, EXL, hsh, PLOOK, type Look } from '../portrait';
import { Portrait } from '../Portraits';
import type { SimDef } from '../../engine/sim';
import { SoundControl } from '../SoundControl';
import { SimBrief, SimEnd, SimView, type SimSnap } from './Sim';
import { focusText } from '../focus';
import { SideSaveAlert } from './SideSave';
import { StartButton } from './StartButton';
import { FlowMapDesk } from './FlowMapDesk';
import { ENDS, StoryChapters, StoryHost, storyClose, storyOpen, storyRead } from './Story';
import { complete, ending, outcome, type StoryDef } from '../../engine/story';
import STORY from '../../content/side/STORY.json';

export interface Role { n: string; s: string; tag: string; c: string; k: string; look: string }
interface Card { t: string; th: string; ex: string; use: string; src?: string }
interface Probe { id: string; c: number; l: string; tech: string; f: string }
interface Scene { h: string; who: [string, string]; say: string; alt?: AltSay[]; o: { l: string; show?: string }[] }
interface Ch { id: string; role: string; time: number; m: [string, string, number][]; dims: [string, string][]; probes: Probe[]; sc: Scene[]; cards: Record<string, Card>; map?: FlowMap; /** Raw material of probes: the document or the field notes. */ mat?: Record<string, { t: string; rows: string[] }>; t: string; client: string; brief: string; end: string[] }
type Sim = SimDef & { cards: Record<string, Card> };
type Save = SideSave & { sim?: { id: string; w: number } | null; simLast?: SimSnap['S'] };
export interface SideView { v: string; r: string | null; id?: string }
export interface SideSnap {
  /** saves/side could not be read: play is locked until a retry works. */
  err?: boolean;
  SS: Save; view: SideView; ov: string | null; ch: Record<string, Ch>; roles: Record<string, Role>; order: string[]; sims: Record<string, Sim>;
  /** The running project sim (legacy SIM, SIMT tab, SIMR result box) and its actions. */
  sim?: SimSnap;
  /** The story of each role (added by sidePublish). */
  story?: Record<string, StoryDef>;
}

// ---- published snapshot + toast ----
let snap: SideSnap | null = null, toast: { t: string; n: number } | null = null, tn = 0, tt: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();
let ver = 0;
const emit = () => { ver++; subs.forEach((f) => f()); };
const useSide = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ver);
export function sidePublish(s: SideSnap) {
  if (s.view.v !== 'role' || s.view.r !== storyOpen()) storyClose();
  snap = { story: STORY as unknown as SideSnap['story'], ...s }; emit();
}
export function sideToast(t: string) { toast = { t, n: ++tn }; emit(); clearTimeout(tt); tt = setTimeout(() => { toast = null; emit(); }, 2600); }

/** A half-played run could not be opened with today's content (engine openSave). */
export function sideDropped() { sideToast('เนื้อเรื่องที่เล่นค้างไว้ถูกปรับใหม่ จึงต้องเริ่มบทนั้นอีกครั้ง เกรดและการ์ดยังอยู่ครบ'); clearTimeout(tt); tt = setTimeout(() => { toast = null; emit(); }, 9000); }

export const roleStyle = (R?: Role): CSSProperties | undefined => (R ? ({ '--hot': R.c, '--acc': R.c, '--acck': R.k } as CSSProperties) : undefined);
const DEF: Look = { hair: 'short', bacc: ['collar'] };
/** A Side Story portrait: a role look (alt = second look), a client kind or an executive. */
export function SsPor({ look, o = {} }: { look: string; o?: Look & { alt?: boolean } }) {
  const { alt, ...rest } = o;
  const L = PLOOK[look] ? PLOOK[look]![alt ? 1 : 0]! : CLOOK[look] ? CLOOK[look]![0]! : EXL[look] || DEF;
  const x: Look = { ...rest };
  if (x.flip) x.flip = L.flip ? 0 : 1;
  return <Portrait o={Object.assign({ anim: 'idle' }, L, x)} />;
}

const chaptersOf = (S: SideSnap, r: string) => Object.values(S.ch).filter((c) => c.role === r);
const simsOf = (S: SideSnap, r: string) => Object.entries(S.sims).filter(([, c]) => c.role === r).map(([id, c]) => ({ ...c, id }));
export function cardOf(S: SideSnap, id: string): Card | null {
  for (const c of [...Object.values(S.ch), ...Object.values(S.sims)]) if (c.cards[id]) return c.cards[id]!;
  return null;
}
const bar = (v: number, lo: number, hi: number) => ({ width: `${v}%`, background: v < lo ? 'var(--red)' : v < hi ? 'var(--yel)' : 'var(--acc)' });

function Head({ S }: { S: SideSnap }) {
  const R = S.view.r ? S.roles[S.view.r] : undefined;
  return (
    <header className="ssh"><div className="wrap ssh-in">
      <button className="sslogo" data-ss="home" aria-label="หน้าเลือกตำแหน่ง Side Story">SOCIETAS <i>Side Story</i></button>
      {R ? <span className="sschip">{R.n}</span> : null}
      <span className="sp" />
      <SoundControl />
      <button className="ib" data-ss="exit" aria-label="กลับเมนูหลัก" title="กลับเมนูหลัก"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4H6v16h8" /><path d="M10 12h10M17 9l3 3-3 3" /></svg></button>
    </div></header>
  );
}

function Home({ S }: { S: SideSnap }) {
  const SS = S.SS, cur = SS.cur ? S.ch[SS.cur.ch] : undefined, sim = SS.sim && S.sims[SS.sim.id];
  return (
    <>
      <section className="ssintro">
        <h1>Side Story</h1>
        <p>ลองสวมบทบาทตำแหน่งอื่นในบริษัทซอฟต์แวร์ ทุกเรื่องแยกขาดจากบริษัทในเกม CEO การตัดสินใจที่นี่ไม่มีผลกับเส้นเรื่องหลัก และแต่ละตำแหน่งก็ไม่มีผลต่อกัน</p>
        <p className="note">วิธีเล่น: แต่ละบทมีเวลาสืบข้อมูลจำกัด ข้อมูลที่สืบได้จะเปิดทางเลือกใหม่และเปลี่ยนผลของการตัดสินใจ จบบทแล้วจะได้คะแนนกระบวนการคิด ผลลัพธ์ และการ์ดความรู้ของตำแหน่งนั้น</p>
        {sim ? <button className="pri ssresume" data-ss="simresume">เล่นโปรเจคต่อ: {S.roles[sim.role]!.n} · {sim.t} · สัปดาห์ {SS.sim!.w}</button> : null}
        {cur ? <button className="pri ssresume" data-ss="resume">เล่นต่อ: {S.roles[cur.role]!.n} · {cur.t}</button> : null}
      </section>
      <div className="ssgrid">{S.order.map((r) => {
        const R = S.roles[r]!, ch = [...simsOf(S, r), ...chaptersOf(S, r)], done = ch.filter((c) => SS.best[c.id]).length;
        const bg = ch.map((c) => SS.best[c.id]).filter(Boolean).sort((a, b) => b!.proc - a!.proc)[0];
        return (
          <button key={r} className="ssrole" data-ss="role" data-r={r} style={roleStyle(R)}>
            <span className="ssband" />
            <span className="sspor"><SsPor look={R.look} o={{ h: 170, w: 142, d: -(hsh(r) % 30) / 10 + 's' }} /></span>
            <span className="sstx"><b>{R.s}</b><span className="ssn">{R.n}</span><small>{R.tag}</small>
              <span className="ssmeta">{simsOf(S, r).length ? 'มีโปรเจค · ' : ''}{done}/{ch.length} เรื่อง{bg ? <> · เกรดดีที่สุด <em>{bg.g}</em></> : null}</span></span>
          </button>
        );
      })}</div>
    </>
  );
}

function RolePage({ S }: { S: SideSnap }) {
  const SS = S.SS, r = S.view.r!, R = S.roles[r]!, ch = chaptersOf(S, r), sims = simsOf(S, r);
  const C: Record<string, Card> = {};
  sims.forEach((c) => Object.assign(C, c.cards)); ch.forEach((c) => Object.assign(C, c.cards));
  const st = S.story?.[r];
  const sp = st ? { r, roleS: R.s, D: st, best: SS.best, cur: SS.cur, ch: S.ch } : null;
  const best = (b?: Best) => (b ? <>เกรดดีที่สุด <b className="ssg">{b.g}</b> · กระบวนการ {b.proc} · ผลลัพธ์{b.outBest ? 'ดีที่สุด' : ''} {outOf(b)}</> : 'ยังไม่เคยเล่น');
  const page = (
    <>
      <section className="pan ssrh">
        <div className="sspor big"><SsPor look={R.look} o={{ h: 260, w: 216 }} /></div>
        <div><p className="note">Side Story · แยกจากเกม CEO</p><h2><span className="ptitle">{R.n}</span></h2><p>{R.tag}</p><div className="acts"><button data-ss="home">เลือกตำแหน่งอื่น</button></div></div>
      </section>
      {sp ? <StoryChapters {...sp} /> : null}
      {sims.length ? (
        <section className="pan"><h2><span className="ptitle">โปรเจค</span> <span className="note">เล่นแบบ CEO ย่อส่วน ทีละสัปดาห์</span></h2>
          {sims.map((c) => {
            const cur = !!SS.sim && SS.sim.id === c.id;
            return (
              <div className="sschap" key={c.id}>
                <div><p className="note">{c.weeks} สัปดาห์ · {c.client}</p><h3>{c.t}</h3><p className="note">{cur ? `กำลังเล่นอยู่ สัปดาห์ที่ ${SS.sim!.w} · ` : ''}{best(SS.best[c.id])}</p></div>
                <div className="acts">{cur ? <button className="pri" data-ss="simresume">เล่นต่อ</button> : null}<button className={cur ? '' : 'pri'} data-ss="simbrief" data-id={c.id}>{cur ? 'เริ่มใหม่' : 'เริ่มโปรเจค'}</button></div>
              </div>
            );
          })}
        </section>
      ) : null}
      {sp ? null : <section className="pan"><h2><span className="ptitle">{sims.length ? 'บทนำ (เรื่องสั้น)' : 'บท'}</span></h2>
        {ch.map((c, i) => {
          const b = SS.best[c.id], cur = !!SS.cur && SS.cur.ch === c.id;
          return (
            <div className="sschap" key={c.id}>
              <div><p className="note">บทที่ {i + 1} · {c.client}</p><h3>{c.t}</h3><p className="note">{best(b)}</p></div>
              <div className="acts">{cur ? <button className="pri" data-ss="resume">เล่นต่อ</button> : null}<StartButton id={c.id} cur={SS.cur} ch={S.ch} className={cur ? '' : 'pri'}>{cur ? 'เริ่มใหม่' : b ? 'เล่นอีกครั้ง' : 'เริ่มบทนี้'}</StartButton></div>
            </div>
          );
        })}
        <div className="sschap lock"><div><p className="note">บทที่ {ch.length + 1}</p><h3>กำลังเขียนบทต่อไป</h3></div></div>
      </section>}
      <section className="pan"><h2><span className="ptitle">การ์ดความรู้ของ {R.s}</span> <span className="note">{Object.keys(C).filter((k) => SS.cards.includes(k)).length}/{Object.keys(C).length}</span></h2>
        <div className="sscards">{Object.entries(C).map(([k, c]) => (SS.cards.includes(k)
          ? <button key={k} data-ss="card" data-id={k}><b>{c.t}</b></button>
          : <button key={k} disabled><b>???</b><small>ปลดล็อกเมื่อเจอในเรื่อง</small></button>))}</div>
      </section>
    </>
  );
  return sp ? <StoryHost {...sp}>{page}</StoryHost> : page;
}

function Meters({ R, C }: { R: Run; C: Ch }) {
  return <>{C.m.map(([k, l]) => { const v = R.m[k]!; return <div className="ssm" key={k}><span>{l}</span><b>{v}</b><i><u style={bar(v, 35, 60)} /></i></div>; })}</>;
}

/** What the player read or saw, before anybody summed it up. */
const Material = ({ m, open }: { m: { t: string; rows: string[] }; open: boolean }) => <details className="ssmat" open={open}><summary>{m.t}</summary>{m.rows.map((r) => <span key={r}>{r}</span>)}</details>;

function Aside({ R, C }: { R: Run; C: Ch }) {
  const left = C.probes.filter((p) => !R.f.includes(p.id));
  return (
    <section className="pan ssaside" aria-label="สถานะและการสืบข้อมูล">
      <h3>เวลาสืบข้อมูล</h3>
      <div className="sstime" aria-label={`เหลือ ${R.t} ชั่วโมง`}>{Array.from({ length: C.time }, (_, i) => <i key={i} className={i < R.t ? 'on' : ''} />)}<span>เหลือ {R.t} ชม.</span></div>
      <h3>สถานะ</h3><Meters R={R} C={C} />
      <h3>สมุดบันทึก</h3>
      {R.f.length ? R.f.map((id) => { const p = C.probes.find((x) => x.id === id)!; return <Fragment key={id}><p className={`ssfact${R.newF === id ? ' new' : ''}`}><b>{p.tech}</b> {p.f}</p>{C.mat?.[id] ? <Material m={C.mat[id]!} open={R.newF === id} /> : null}</Fragment>; })
        : <p className="note">ยังไม่มีข้อมูล ข้อมูลที่สืบได้จะเปิดทางเลือกใหม่ในบางฉาก</p>}
      {R.ph !== 'res' ? <>
        <h3>สืบข้อมูลเพิ่ม</h3>
        <div className="ssprobes">{left.length ? left.map((p) => <button key={p.id} data-ss="probe" data-id={p.id} disabled={R.t < p.c}><b>{p.l}</b><small>{p.tech} · ใช้ {p.c} ชม.</small></button>) : <p className="note">สืบครบทุกเรื่องแล้ว</p>}</div>
      </> : null}
    </section>
  );
}

function Result({ S, R, C }: { S: SideSnap; R: Run; C: Ch }) {
  const L = R.last!, nm = (k: string) => (C.m.find((x) => x[0] === k) || [, ''])[1];
  const dm = Object.entries(L.dm).filter(([, v]) => v);
  return (
    <div className="ssres">
      <p className="note">คุณเลือก</p><p><b>{L.l}</b></p>
      <div className="card"><h4>ผลที่ตามมา</h4><p>{L.r}</p></div>
      <div className="ssdm">{dm.length ? dm.map(([k, v]) => <span key={k} className={v > 0 ? 'ok' : 'bad'}>{nm(k)} {v > 0 ? '+' : ''}{v}</span>) : <span className="note">สถานะไม่เปลี่ยน</span>}</div>
      {L.kn === true || L.sh ? <p className="note">ข้อมูลที่คุณสืบมามีผลกับฉากนี้</p> : L.kn === false ? <p className="note">ผลนี้อาจต่างไป ถ้าคุณรู้ข้อมูลบางอย่างก่อนตัดสินใจ</p> : null}
      <div className="acts">{L.k ? <button data-ss="card" data-id={L.k}>หลักคิด: {cardOf(S, L.k)!.t}</button> : null}<button className="pri" data-ss="next">{R.i + 1 >= C.sc.length ? 'สรุปผลบทนี้' : 'ฉากต่อไป'}</button></div>
    </div>
  );
}

function Play({ S }: { S: SideSnap }) {
  const R = S.SS.cur;
  if (!R) return <Home S={S} />;
  const C = S.ch[R.ch]!, RL = S.roles[C.role]!;
  let main;
  if (R.ph === 'brief') {
    const all = C.probes.reduce((a, p) => a + p.c, 0);
    main = (
      <section className="pan">
        <h2><span className="ptitle">{C.t}</span></h2>
        <p className="note">{RL.n} · บทที่ {chaptersOf(S, C.role).indexOf(C) + 1} · {C.client}</p>
        <p className="ssbrief">{C.brief}</p>
        <div className="tip"><b>เคล็ดลับ</b><span>{all > C.time ? `คุณมีเวลา ${C.time} ชั่วโมง แต่การสืบทุกเรื่องต้องใช้ ${all} ชั่วโมง เลือกสิ่งที่คิดว่าจะเปลี่ยนการตัดสินใจได้มากที่สุด` : `คุณมีเวลา ${C.time} ชั่วโมง พอสืบได้ทุกเรื่อง (${all} ชั่วโมง) แต่ลองคิดก่อนว่าเรื่องไหนจะเปลี่ยนการตัดสินใจ`} สืบเพิ่มระหว่างเรื่องได้ ตราบใดที่เวลายังเหลือ</span></div>
        <div className="acts"><button className="pri" data-ss="go">เริ่มเรื่อง</button></div>
        {C.map ? <FlowMapDesk key={`${R.ch}|${S.SS.runs}`} R={R} C={C as never} M={C.map} run={S.SS.runs || 0} can={canDraw(R, C as never)} /> : null}
      </section>
    );
  } else {
    const S0 = C.sc[R.i]!, [nm, lk] = S0.who;
    main = (
      <section className="pan">
        <h2><span className="ptitle">{S0.h}</span> <span className="note">ฉาก {R.i + 1} จาก {C.sc.length}</span></h2>
        <div className="vn ssvn">
          <div className="vme"><SsPor look={RL.look} o={{ anim: 'talk' }} /><b>คุณ ({RL.s})</b></div>
          <div className="vcl"><SsPor look={lk} o={{ flip: 1, anim: 'idle' }} /><b>{nm}</b></div>
        </div>
        <div className="msg them" style={{ maxWidth: '100%' }}>{sceneSay(C as never, R)}</div>
        {R.ph === 'res' ? <Result S={S} R={R} C={C} /> : <>
          <h3>คุณจะทำอย่างไร</h3>
          <div className="ssopts">{shownOptions(S0 as never, R, S.SS.runs || 0).map(({ o, n }) => <button key={n} className="opt" data-ss="pick" data-n={n}><b>{o.l}</b></button>)}</div>
          {S0.o.some((o) => o.show && !R.f.includes(o.show)) ? <p className="note">ฉากนี้ยังมีทางเลือกที่ซ่อนอยู่ ถ้าคุณรู้ข้อมูลบางอย่าง</p> : null}
        </>}
      </section>
    );
  }
  return <div className="ssplay">{main}<Aside R={R} C={C} /></div>;
}

function End({ S }: { S: SideSnap }) {
  const R = S.SS.last;
  if (!R) return <Home S={S} />;
  const C = S.ch[R.ch]!, RL = S.roles[C.role]!, sc = R.sc!, g = grade(sc.proc);
  const dn = (k: string) => (C.dims.find((x) => x[0] === k) || [, k])[1], miss = C.probes.filter((p) => !R.f.includes(p.id));
  // in a role story: go on to the next chapter, or read the ending after the last one
  const st = S.story?.[C.role], k = st ? st.chapters.indexOf(R.ch) : -1, nid = st?.chapters[k + 1];
  const fin = st && k >= 0 ? ending(S.SS.best, st) : null, bb = S.SS.best[R.ch], top = bb ? outOf(bb) : null;
  const nx = !st || k < 0 ? null : nid ? <button className="pri" data-ss="start" data-id={nid}>บทต่อไป: {S.ch[nid]!.t}</button>
    : complete(S.SS.best, st) ? <button className="pri" data-ss="role" data-r={C.role} onClick={() => storyRead(C.role, 'end')}>อ่านบทจบ</button> : null;
  return (
    <>
      <section className="pan ssendh"><div className="ssbig">{g}</div><div><p className="note">{RL.n} · จบบท</p><h2><span className="ptitle">{C.t}</span></h2><p>{endText(C as never, R)}</p></div></section>
      {fin ? <section className="pan"><p><b>ตอนจบของเรื่องนี้ตอนนี้: {ENDS[fin]}</b> ผลลัพธ์รวม {outcome(S.SS.best, st!)} คิดจากผลลัพธ์ที่ดีที่สุดของทั้ง 4 บท{top !== null && top > sc.out ? ` บทนี้ยังนับ ${top} จากรอบก่อน` : ''}</p></section> : null}
      <div className="grid2">
        <section className="pan"><h2><span className="ptitle">คะแนนกระบวนการ {sc.proc}</span></h2><p className="note">วัดจากวิธีคิดและการตัดสินใจ ไม่ใช่โชค</p>
          {sc.ds.map(([k, v]) => <div className="ssm" key={k}><span>{dn(k)}</span><b>{v}</b><i><u style={bar(v, 40, 70)} /></i></div>)}</section>
        <section className="pan"><h2><span className="ptitle">ผลลัพธ์ {sc.out}</span></h2><p className="note">ผลลัพธ์มีข้อมูลที่คุณไม่รู้ปนอยู่ การตัดสินใจที่ดีอาจออกผลไม่ดีได้</p><Meters R={R} C={C} /></section>
      </div>
      {miss.length ? (
        <section className="pan"><h2><span className="ptitle">สิ่งที่คุณไม่ได้สืบ</span></h2><p className="note">ข้อมูลเหล่านี้มีอยู่ตลอด ถ้ารู้ก่อน บางฉากจะมีทางเลือกที่ดีกว่า</p>
          {miss.map((p) => <p className="ssfact" key={p.id}><b>{p.l}</b> {p.f}</p>)}</section>
      ) : <section className="pan"><p>คุณสืบข้อมูลครบทุกเรื่องในบทนี้</p></section>}
      <section className="pan"><h2><span className="ptitle">ทางที่คุณเลือก</span></h2>
        {R.picks.map((p, i) => <div className="sspick" key={i}><span className="note">ฉาก {p.i + 1} · {C.sc[p.i]!.h}</span><b>{p.l}</b><span>{p.r}</span></div>)}</section>
      <section className="pan"><h2><span className="ptitle">การ์ดความรู้ที่ได้</span></h2>
        <div className="sscards">{Object.entries(C.cards).map(([k, c]) => <button key={k} data-ss="card" data-id={k}><b>{c.t}</b></button>)}</div>
        <div className="acts" style={{ marginTop: 14 }}>{nx}<button className={nx ? '' : 'pri'} data-ss="start" data-id={C.id || R.ch}>เล่นบทนี้อีกครั้ง</button><button data-ss="role" data-r={C.role}>กลับหน้า {RL.s}</button><button data-ss="home">เลือกตำแหน่งอื่น</button></div>
      </section>
    </>
  );
}

function CardBox({ c }: { c: Card }) {
  return (
    <>
      <button className="mx" data-ss="ovclose" aria-label="ปิดหน้าต่างนี้" title="ปิด (Esc)">✕</button>
      <p className="note">การ์ดความรู้ · Side Story</p><h2><span className="ptitle">{c.t}</span></h2>
      <div className="card"><h4>ทฤษฎี</h4><p>{c.th}</p></div>
      <div className="card"><h4>{/^กรณีจริง/.test(c.ex) ? 'ตัวอย่างจริง' : 'ตัวอย่าง'}</h4><p>{c.ex}</p></div>
      <div className="card"><h4>ใช้ในงานจริง</h4><p>{c.use}</p></div>
      {c.src ? <p className="note"><a href={c.src} target="_blank" rel="noopener">แหล่งอ้างอิง</a></p> : null}
      <div className="acts"><button className="pri" data-ss="ovclose">เข้าใจแล้ว</button></div>
    </>
  );
}

/** Everything inside #v-side for a snapshot (no toast). */
export function SideBody({ S }: { S: SideSnap }) {
  const v = S.view.v, c = S.ov ? cardOf(S, S.ov) : null;
  return (
    <>
      <Head S={S} />
      <main className="wrap ssmain">
        {S.err ? <p className="warn" role="alert">อ่านเซฟ Side Story ไม่สำเร็จ จึงยังเริ่มเล่นไม่ได้ เพื่อไม่ให้เขียนทับความคืบหน้าเดิม <button className="sm" data-ss="retry">ลองโหลดอีกครั้ง</button></p> : null}
        {v === 'sim' && S.sim?.S ? <SimView D={S.sims[S.sim.S.id]!} sim={S.sim} />
          : v === 'simbrief' && S.view.id ? <SimBrief id={S.view.id} D={S.sims[S.view.id]!} />
          : v === 'simend' && S.SS.simLast ? <SimEnd R={S.SS.simLast} D={S.sims[S.SS.simLast.id]!} RL={S.roles[S.sims[S.SS.simLast.id]!.role]!} card={(k) => cardOf(S, k)} />
          : v === 'role' ? <RolePage S={S} /> : v === 'play' ? <Play S={S} /> : v === 'end' ? <End S={S} /> : <Home S={S} />}
      </main>
      <div className="ssov" hidden={!S.ov} role="dialog" aria-modal="true"><div className="box">{c ? <CardBox c={c} /> : null}</div></div>
    </>
  );
}

export function SideStory() {
  useSide();
  const el = useRef<HTMLDivElement>(null);
  const ov = snap?.ov ?? null;
  useEffect(() => { if (ov) el.current?.querySelector<HTMLElement>('.ssov [data-ss="ovclose"].pri')?.focus(); }, [ov]);
  // a new screen, scene or result: the focus goes to its heading (the pressed button is gone, U15)
  const c = snap?.view.v === 'play' ? snap.SS.cur : null;
  const at = snap ? [snap.view.v, snap.view.r, snap.view.id, c?.ch, c?.ph, c?.i].join() : '';
  useEffect(() => {
    if (at && !ov) focusText(el.current?.querySelector<HTMLElement>(c?.ph === 'res' ? '.ssres' : 'main h1, main h2'));
  }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!snap) return null;
  return (
    <div ref={el} style={{ display: 'contents' }}>
      <SideSaveAlert />
      <SideBody S={snap} />
      <div className="sstoast" id="ssToast" role="status" hidden={!toast}>{toast?.t}</div>
    </div>
  );
}
