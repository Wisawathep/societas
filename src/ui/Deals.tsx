// Deal cards and the active-project list on HQ (legacy dealHTML() and the #projs block).
// Same markup and data-act buttons as legacy; clicks go to the legacy document listener.
import { legacyHelpers, useGame } from '../store/bridge';
import type { ReactElement } from 'react';
import { activeDeals } from '../engine/projects';
import { mLab } from '../engine/calendar';
import { blacklisted } from '../engine/reputation';
import { deliveryV } from '../engine/work';
import type { Deal } from '../engine/projects';
import { baht } from './format';
import { BriefDesk } from './Brief';
import { DomainDesk } from './Domain';
import { ClientAvatar } from './Portraits';

const STAGES: Record<string, number> = { lead: 0, qual: 1, met: 2, proposed: 3, won: 4, lost: -1, tor: 0, prep: 1, bid: 3 };
const TYPE_TAG: Record<string, [string, string]> = {
  govs: ['gov', 'ภาครัฐ · เฉพาะเจาะจง'], gov: ['gov', 'ภาครัฐ · e-Bidding'], priv: ['priv', 'เอกชน'], st: ['st', 'สตาร์ทอัพ'],
};

/* eslint-disable @typescript-eslint/no-explicit-any */
function DealCard({ d }: { d: any }) {
  const s = useGame()!;
  const { client } = legacyHelpers();
  const c = client(d.id);
  const tg = TYPE_TAG[c.type];
  const st = STAGES[d.stage] ?? 0;
  const facts = d.facts.map((k: string) => (c.facts || c.tor)[k]);
  const btn = (act: string, label: string, pri = false) => <button className={pri ? 'pri' : undefined} data-act={act} data-id={d.id} key={act}>{label}</button>;
  const kickoff = d.stage === 'won' && d.proj && !d.ko && d.proj.done < d.proj.effort;
  let status: string | undefined; let acts: ReactElement[] = [];
  if (c.type === 'gov') {
    const close = d.close ? ` · ปิดรับซองสิ้นเดือน ${d.close}` : '';
    status = ({ tor: 'ประกาศ TOR แล้ว ยังไม่ได้ตัดสินใจ' + close, prep: 'อ่าน TOR แล้ว ต้องตัดสินใจเรื่องคุณสมบัติ' + close, bid: 'ยื่นซองแล้ว รอผลสิ้นเดือน', won: 'ได้งาน', lost: 'ไม่ได้งาน' } as Record<string, string>)[d.stage];
    if (d.stage === 'tor') acts = [btn('tor', 'อ่าน TOR (1)')];
    if (kickoff) acts = [btn('kickoff', 'ประชุม Kick-off (1)', true)];
    if (d.stage === 'prep') acts = [btn('tor', 'อ่าน TOR อีกรอบ (1)'), btn('bidprep', 'เตรียมยื่นซอง (2)', true), btn('drop', 'ไม่ยื่น')];
  } else {
    // nothing left to ask, or barred from government work: no meeting that only costs time (audit 2026-12-25 UI2-08, UI2-11)
    const all = Object.keys(c.facts || {}).every((k) => d.facts.includes(k)), barred = String(c.type).startsWith('gov') && blacklisted(s);
    status = ({ lead: 'New Lead · ยังไม่ได้ประเมินโอกาส', qual: 'Qualified · พร้อมทำ Discovery', met: 'Discovery · ประชุมแล้ว', proposed: 'Proposal · รอคำตอบ', won: 'Won · เซ็นสัญญาแล้ว', lost: d.nogo ? 'No-Go · ตัดสินใจไม่รับ' : 'Lost · ไม่ได้งาน' } as Record<string, string>)[d.stage];
    if (d.stage === 'lead') acts = [btn('qualify', 'ประเมิน Go/No-Go (1)', true)];
    if (kickoff) acts = [btn('kickoff', 'ประชุม Kick-off (1)', true)];
    if (d.maOffer && !d.maDone) acts = [btn('maoffer', 'เสนอสัญญา MA (1)', true)];
    if ((d.stage === 'qual' || d.stage === 'met') && barred) status = `${status} · อยู่ในบัญชีผู้ทิ้งงานถึง ${mLab((s.blk as { until: number }).until)} หน่วยงานรัฐรับข้อเสนอไม่ได้`;
    else if (d.stage === 'qual' || d.stage === 'met') {
      acts = [...(all ? [] : [btn('meet', 'นัดประชุม Discovery (2)')]), ...(d.stage === 'met' || all ? [btn('propose', 'ทำ Proposal (2)', true)] : [])];
      if (all) status += ' · รู้ข้อมูลครบแล้ว ไม่ต้องประชุมเพิ่ม';
    }
  }
  if (d.price) status = status + ` · มูลค่า ${baht(d.price)}`;
  const ma = ((s.ma as any[]) || []).find((m) => m.id === d.id);
  if (ma) status = status + (ma.w ? ' · อยู่ในระยะรับประกัน' : ` · MA ${baht(ma.fee)}/เดือน${ma.sla ? ' (SLA)' : ''}`);
  return (
    <div className="deal">
      <div className="dhd">
        <ClientAvatar c={c} id={d.id} />
        <div>
          <h3>{c.name}</h3>
          {c.ai ? (
            <details className="aiNote">
              <summary>โจทย์สร้างโดย AI · อิงกติกา{c.tl}</summary>
              <ul>{c.rules.map((r: string, i: number) => <li key={i}>{r}</li>)}</ul>
              {c.realism ? <p className="note">{c.realism}</p> : null}
            </details>
          ) : null}
          <div className="meta">
            {tg ? <span className={`tag ${tg[0]}`}>{tg[1]}</span> : null}
            <span className="tag">{c.who}</span><span className="tag">งบที่บอก {baht(c.budget)}</span>
          </div>
        </div>
      </div>
      <div className="steps">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i <= st ? 'on' : ''} />)}</div>
      <div className="note">{String(status)}</div>
      {facts.length ? <div className="facts">{facts.map((f: any, i: number) => <div key={i}>• <b>{f.k}:</b> {f.v}</div>)}</div> : null}
      <DomainDesk d={d} c={c} />
      <BriefDesk d={d} c={c} />
      <div className="acts">{acts}</div>
    </div>
  );
}

/** All deals on HQ. */
export function Deals() {
  const s = useGame();
  if (!s) return null;
  if (!s.deals.length) return <p className="note">ยังไม่มีดีล ลองกด "หาลูกค้าใหม่"</p>;
  // finished deals are folded away, unless something is still to do on them (review U19)
  const shut = (d: any) => d.stage === 'lost' || (d.stage === 'won' && !(d.proj && d.proj.done < d.proj.effort) && !(d.maOffer && !d.maDone));
  const live = s.deals.filter((d: any) => !shut(d)), past = s.deals.filter(shut);
  const cards = (l: any[]) => l.map((d) => <DealCard key={d.id} d={d} />);
  return <>
    {live.length ? cards(live) : <p className="note">ไม่มีดีลที่กำลังเดินอยู่ ลองกด "หาลูกค้าใหม่"</p>}
    {past.length ? <details className="more"><summary>ดีลที่ปิดแล้ว ({past.length})</summary>{cards(past)}</details> : null}
  </>;
}

/** Projects in progress, as the team reports them unless a PM or an audit shows the truth. */
export function Projects() {
  const s = useGame();
  if (!s) return null;
  const act = activeDeals(s);
  if (!act.length) return <p className="note">ยังไม่มีโครงการ ทีมว่างคือเงินเดือนที่จ่ายโดยไม่มีรายได้</p>;
  const { client, viewP, pstat } = legacyHelpers();
  return <>{act.map((d: Deal & any) => {
    const p = viewP(d), c = client(d.id), mem = s.team.filter((x) => x.as === d.id), v = deliveryV(s, d, c), st = pstat(d);
    return (
      <div className="proj" key={d.id}>
        <b>{c.name}</b> <span className={`tag ${st.c}`}>{st.s}{st.known ? '' : ' · ทีมรายงาน'}</span>
        <div className="note">
          {st.spi != null ? 'SPI ' + st.spi.toFixed(2) + ' · ' : ''}แผน {p.planM || '-'} เดือน · {Math.round(p.done)} / {p.effort} แต้มงาน (≈ {Math.round(p.done * 5)}/{p.effort * 5} Man-day) · คุณภาพ {Math.round(p.q)} · ทำได้ {v.toFixed(1)}/เดือน
          {v > 0 ? ' · เสร็จในอีก ≈ ' + Math.ceil((p.effort - p.done) / v) + ' เดือน' : ''}{d.id === 'gov' ? ' · กำหนดส่งเดือน ' + p.due : ''}
        </div>
        <div className="bar"><i style={{ width: `${p.done / p.effort * 100}%` }} /></div>
        <div className="note">{mem.length ? 'ทีม: ' + mem.map((x) => `${x.n} (${x.r})`).join(', ') : <><span className="bad">ยังไม่มีใครทำงานนี้</span> <button className="sm" data-go="team">จัดทีม</button></>}</div>
        <div className="acts">
          <button className="sm" data-act="audit" data-id={d.id} disabled={d.audit === s.month}>ตรวจเชิงลึก (1)</button>
          <button className="sm" data-act="manage" data-id={d.id} disabled={s.managed.includes(d.id)}>คุมโครงการเดือนนี้ (1)</button>
          <button className={`sm ${p.ot ? 'on' : ''}`} data-act="ot" data-id={d.id} aria-pressed={!!p.ot}>{p.ot ? 'ยกเลิก OT' : 'สั่ง OT เดือนนี้'}</button>
        </div>
      </div>
    );
  })}</>;
}
