// Business domain research on the sales page: the homework box of a deal and the company's domain
// files. Rules: src/engine/domain.ts; content: src/content/domains.json.
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import {
  DOMAIN, DOMAINS, LEVELS, SECTIONS, SECTION_INFO, canStudy, domainBid, domainFile, domainMix, domainOf, domainWin, freeAnalyst, levelOf, oneMarket, research, sendAnalyst,
  type Domain, type DomainState, type Section,
} from '../engine/domain';
import type { Client } from '../engine/projects';
import type { GameState } from '../engine/state';

const Src = ({ u }: { u?: string }) => (u ? <> <a href={u} target="_blank" rel="noopener">แหล่งที่มา</a></> : null);

/** One known section of a domain file. */
function Known({ D, x }: { D: Domain; x: Section }) {
  return (
    <div className="dmsec">
      <b>{SECTION_INFO[x].t}</b>
      {x === 'flow' ? (
        <>
          <ol className="dmflow">{D.steps.map((t, i) => <li key={t} className={i === D.weak ? 'weak' : ''}>{t}</li>)}</ol>
          <p><b>มักสะดุดที่ขั้น "{D.steps[D.weak]}":</b> {D.why}</p>
        </>
      ) : x === 'law' ? (
        <>
          {D.law.map(([t, d, u]) => <p key={t}><b>{t}:</b> {d}<Src u={u} /></p>)}
          <p className="note">{D.terms.map(([t, d]) => `${t} = ${d}`).join(' · ')}</p>
        </>
      ) : (
        <>
          <p>{D.earn}</p>
          {D.kpi.map(([t, d, u]) => <p key={t}><b>{t}:</b> {d}<Src u={u} /></p>)}
        </>
      )}
    </div>
  );
}

const slumpOf = (s: GameState, k: string) => { const x = (s.dom as DomainState | undefined)?.slump; return x?.k === k && x.until >= s.month ? x : undefined; };

/** The homework box in a deal card: what is known about the client's business and how to learn the rest. */
export function DomainDesk({ d, c }: { d: { id: string; stage: string }; c: Client }) {
  const s = useGame()!, k = domainOf(c);
  if (!k || !canStudy(d)) return null;
  const D = DOMAINS[k]!, f = domainFile(s, k), left = SECTIONS.filter((x) => !f.s.includes(x)), ba = freeAnalyst(s), gov = c.type === 'gov', H = legacyHelpers();
  const plus = gov ? `คะแนนเทคนิค +${domainBid(s, c)}` : `ถามลูกค้าได้เพิ่ม ${f.s.length} ข้อ · มีคำถามเจาะลึก · โอกาสชนะ ${domainWin(s, c) >= 0 ? '+' : ''}${Math.round(domainWin(s, c) * 100)}%`;
  const off = !!s.over || s.ap < 1;
  const study = (x: Section) => { if (research(s, d, c, x)) H.commit(`ศึกษาธุรกิจ${D.n}: ${SECTION_INFO[x].t}`, 'domres'); };
  const send = () => { const p = sendAnalyst(s, d, c); if (p) H.commit(`${p.n} (BA) ศึกษาธุรกิจ${D.n}ครบทุกด้าน`, 'domres'); };
  return (
    <details className="dmdesk">
      <summary>{left.length ? 'ศึกษาธุรกิจลูกค้า' : 'รู้จักธุรกิจลูกค้าแล้ว'}: {D.n} <b>{f.s.length}/{SECTIONS.length}</b></summary>
      {f.s.length || f.n ? <p className="ok">{plus}{f.n ? ` · ความเชี่ยวชาญ: ${LEVELS[levelOf(f.n)]}` : ''}</p>
        : <p className="note">{gov ? 'แต่ละด้านที่ศึกษาเพิ่มคะแนนข้อเสนอด้านเทคนิค' : 'แต่ละด้านที่ศึกษาให้คำถามเพิ่ม 1 ข้อ คำถามเจาะลึกที่ได้ข้อมูลถึง 2 เรื่อง และโอกาสชนะ +5%'} ความรู้เก็บไว้ใช้กับลูกค้าธุรกิจเดียวกันรายต่อไป</p>}
      {slumpOf(s, k) ? <p className="warn">ตลาดนี้ชะลอตัวถึง {mLab(slumpOf(s, k)!.until)} ลูกค้าตัดสินใจซื้อยากขึ้น</p> : null}
      {f.s.map((x) => <Known key={x} D={D} x={x} />)}
      {left.length ? (
        <div className="acts">
          {left.map((x) => <button key={x} className="sm" disabled={off} title={SECTION_INFO[x].d} onClick={() => study(x)}>{SECTION_INFO[x].l} (1)</button>)}
          {ba ? <button className="sm pri" disabled={off} onClick={send}>ส่ง {ba.n} (BA) ศึกษาทุกด้าน (1)</button> : null}
        </div>
      ) : null}
      {left.length && !ba ? <p className="note">BA ที่ว่างหรือช่วยขายอยู่ ศึกษาให้ครบทุกด้านได้เดือนละ 1 ราย ใช้ 1 แต้ม</p> : null}
    </details>
  );
}

/** The domain files of the company, its expertise, and how much it depends on one business. */
export function DomainBook() {
  const s = useGame()!, H = legacyHelpers();
  const mix = domainMix(s, (id) => H.client(id)), top = oneMarket(mix), ks = Object.keys(DOMAINS), have = ks.filter((k) => domainFile(s, k).s.length || domainFile(s, k).n);
  return (
    <section className="pan" id="dombook">
      <h2><span className="ptitle">แฟ้มความรู้รายธุรกิจ</span> <span className="note">{have.length}/{ks.length} ธุรกิจ</span></h2>
      {have.length ? have.map((k) => {
        const D = DOMAINS[k]!, f = domainFile(s, k), lv = levelOf(f.n);
        return (
          <details className="dmdesk" key={k}>
            <summary>{D.n} <b>{f.s.length}/{SECTIONS.length}</b> · {LEVELS[lv]}{f.n ? ` (${f.n} โครงการ)` : ''}{slumpOf(s, k) ? ' · ตลาดชะลอ' : ''}</summary>
            {lv ? <p className="ok">โอกาสชนะ +{Math.round(DOMAIN.winLevel[lv]! * 100)}% · งานโครงการใหม่ลดลง {Math.round(DOMAIN.save[lv]! * 100)}%</p> : null}
            {f.s.map((x) => <Known key={x} D={D} x={x} />)}
          </details>
        );
      }) : <p className="note">ยังไม่มีแฟ้ม เปิด "ศึกษาธุรกิจลูกค้า" ในการ์ดดีลก่อนนัดประชุม ความรู้จะเก็บไว้ที่นี่และใช้กับลูกค้ารายต่อไปในธุรกิจเดียวกัน</p>}
      {mix.length ? <><h3>มูลค่างาน 12 เดือน แยกตามธุรกิจ</h3>{mix.map((x) => <div className="rbar w" key={x.k}><span>{DOMAINS[x.k]!.n}</span><i style={{ width: `${x.share * 100}%` }} /><span>{Math.round(x.share * 100)}%</span></div>)}</> : null}
      {top ? <p className="warn">พึ่งธุรกิจ{DOMAINS[top.k]!.n}มากเกินไป ถ้าตลาดนี้ชะลอ โอกาสชนะงานกลุ่มนี้จะลดลง ลองหางานธุรกิจอื่นเพิ่ม</p> : null}
      <button className="sm" data-act="card" data-id="domres">หลักคิด Domain Research</button> <button className="sm" data-act="card" data-id="vertical">หลักคิดความเชี่ยวชาญ</button>
    </section>
  );
}
