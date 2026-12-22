// Company document folder (legacy renderDocs/docList) and the e-mail inbox (legacy renderInbox).
// Opening a document or a mail still goes through legacy data-act handlers.
import { useEffect, useRef } from 'react';
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import type { GameState } from '../engine/state';
import { PcTags } from './modals';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Doc = [group: string, kind: string, id: string, title: string];

/** Documents the company has produced so far, oldest first within each group (legacy docList). */
export function docList(s: GameState, client: (id: string) => any, projName: (id: string) => string): Doc[] {
  const L: Doc[] = [['บริษัท', 'profile', '', 'Company Profile และ Initial Business Plan']];
  ((s.plans as any[]) || []).forEach((p) => { if (p.v > 1) L.push(['บริษัท', 'plan', String(p.v), `Strategic Plan v${p.v} (เดือน ${p.m})`]); });
  (s.deals as any[]).forEach((d) => {
    const c = client(d.id); if (!c) return; const nm = projName(d.id);
    if (c.tor) L.push(['ลูกค้าและสัญญา', 'tor', d.id, `TOR: ${c.name}`]);
    if (c.facts && d.facts.length) L.push(['ลูกค้าและสัญญา', 'req', d.id, `บันทึก Requirement: ${nm}`]);
    if (d.price && c.options && d.opt) L.push(['ลูกค้าและสัญญา', 'prop', d.id, `ใบเสนอราคา: ${nm}`]);
    if (d.stage === 'won' && d.proj) L.push(['ลูกค้าและสัญญา', 'con', d.id, `สัญญาจ้าง: ${nm}`]);
    if (d.ko) L.push(['โครงการ', 'ko', d.id, `บันทึกประชุม Kick-off: ${nm}`]);
  });
  ((s.inv as any[]) || []).slice(0, 30).forEach((v) => L.push(['บัญชีและภาษี', 'inv', String(v.no), `INV-${String(v.no).padStart(4, '0')}: ${v.l}`]));
  (s.hist as any[]).slice(-12).forEach((h) => L.push(['รายงานผู้บริหาร', 'mr', String(h.m), `รายงานผลประกอบการ ${mLab(h.m)}`]));
  ((s.years as any[]) || []).forEach((Y) => L.push(['รายงานผู้บริหาร', 'yr', String(Y.y), `สรุปผลประกอบการปีที่ ${Y.y}`]));
  return L;
}

export function Docs() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile) return null;
  const L = docList(s, H.client, H.projName), G = [...new Set(L.map((x) => x[0]))];
  return (
    <section className="pan">
      <h2><span className="ptitle">แฟ้มเอกสารบริษัท</span> <span className="note">{L.length} ฉบับ · สร้างจากสิ่งที่เกิดขึ้นจริงในเกม</span></h2>
      <p className="note">เอกสารจำลองเพื่อการเรียนรู้ รูปแบบอิงเอกสารที่ใช้จริงในไทย แต่ไม่ใช่แบบฟอร์มทางกฎหมาย · บทสนทนากับลูกค้าอยู่ในหน้าบันทึก</p>
      {G.map((g) => (
        <div key={g} style={{ display: 'contents' }}>
          <h3 style={{ margin: '16px 0 8px' }}>{g}</h3>
          <div className="cgrid">
            {L.filter((x) => x[0] === g).reverse().map(([, k, id, t]) => (
              <button key={k + id} className="tile" data-act="doc" data-k={k} data-id={id}>{t}<small>เปิดเอกสาร</small></button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

export const MTAG: Record<string, string> = { client: 'ลูกค้า', gov: 'ภาครัฐ', team: 'ทีม', acc: 'บัญชี', bank: 'ธนาคาร', mkt: 'ข่าวตลาด', inv: 'นักลงทุน', exec: 'ผู้บริหาร' };

interface Mail { id: string; tag: string; subj: string; from: string; m: number; body: string; read?: boolean; need?: boolean; done?: boolean; res?: string; pe?: string; cy?: string; act?: { l: string; go?: string; a?: string; id?: string } }

const NARROW = '(max-width:900px)';

/** Inbox: list on the left, the selected mail on the right (legacy marks it read before drawing). */
export function Inbox() {
  const s = useGame();
  const selId = legacyHelpers().mailSel(), shown = legacyHelpers().view() === 'inbox';
  const listEl = useRef<HTMLDivElement>(null), mailEl = useRef<HTMLDivElement>(null);
  // one column on narrow screens: the list comes first, picking a mail goes to its text (review U3)
  useEffect(() => {
    if (!shown || !selId || !window.matchMedia?.(NARROW).matches) return;
    const t = setTimeout(() => mailEl.current?.scrollIntoView(), 0); // after go() has scrolled to the top
    return () => clearTimeout(t);
  }, [selId, shown]);
  if (!s?.profile) return null;
  const M = (s?.mail as Mail[]) || [], sel = M.find((x) => x.id === selId) || M[0];
  return (
    <main className="cmain inboxm">
      <div ref={listEl}>
        <section className="pan">
          <h2><span className="ptitle">กล่องอีเมล</span> <span className="note">{M.filter((x) => !x.read).length} ยังไม่อ่าน · {M.filter((x) => x.need && !x.done).length} รอตัดสินใจ</span></h2>
          <div className="mlist">
            {M.length ? M.map((x) => (
              <button key={x.id} className={`mrow${x === sel ? ' cur' : ''}${x.read ? '' : ' unread'}`} data-act="mopen" data-id={x.id}>
                <span className="mtag">{MTAG[x.tag] || x.tag}</span><b>{x.subj}</b>
                <span className="note">{x.from} · เดือน {x.m}{x.need && !x.done ? ' · รอตัดสินใจ' : ''}</span>
              </button>
            )) : <p className="note">ยังไม่มีอีเมล</p>}
          </div>
        </section>
      </div>
      <div ref={mailEl}>
        {sel ? (
          <section className="pan">
            <h2><span className="ptitle">{sel.subj}</span></h2>
            <div className="mailhd"><span><b>จาก</b> {sel.from}</span><span><b>ถึง</b> CEO {s.profile.name}</span><span><b>ส่งเมื่อ</b> {mLab(sel.m)}</span></div>
            <PcTags pe={sel.pe} cy={sel.cy} />
            <div className="mbody">{sel.body.split('\n').map((l, i) => <span key={i}>{i ? <br /> : null}{l}</span>)}</div>
            {sel.res ? <div className="advice"><b>สิ่งที่คุณตัดสินใจ:</b> {sel.res}</div> : null}
            <button className="sm tolist" onClick={() => listEl.current?.scrollIntoView()}>กลับไปที่รายการอีเมล</button>
            {sel.act && !(sel.need && sel.done) ? (
              <div className="acts">
                {sel.act.go ? <button className="pri" data-go={sel.act.go}>{sel.act.l}</button> : <button className="pri" data-act={sel.act.a} data-id={sel.act.id || ''}>{sel.act.l}</button>}
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </main>
  );
}
