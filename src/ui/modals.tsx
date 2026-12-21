// Pop-up contents drawn by React. Legacy modal(html, view) keeps the pop-up shell (#modal,
// #mbox, the ✕ button, focus and Esc handling); when it is given a view instead of HTML it
// leaves an empty #mboxR inside #mbox and calls UI.modal(), which renders the view there
// synchronously, so legacy code that reads #mbox right after modal() sees the content.
// Buttons keep data-act for the legacy click handler and for mxDo (what ✕/Esc does).
// Imported by the legacy block as `UI` (vite.config.ts).
import { createRoot, type Root } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { CARDS } from '../content/cards';
import { legacyHelpers, useLegacy } from '../store/bridge';
import { baht } from './format';
import { CFG } from '../engine/config';
import TAGS from '../content/tags.json';

/** A learning card from the codex: theory, a real-life example with its source, and a takeaway. */
export function LearningCard({ id }: { id: string }) {
  const c = CARDS[id] as { t: string; th?: string; ex?: string; src?: string; use?: string };
  return (
    <>
      <h3>{c.t}</h3>
      <div className="card"><h4>ทฤษฎี</h4><p>{c.th}</p></div>
      <div className="card" style={{ borderColor: 'var(--teal)' }}>
        <h4 style={{ color: 'var(--teal)' }}>Real-life Example</h4>
        <p>{c.ex}</p>
        {c.src ? <p className="note"><a href={c.src} target="_blank" rel="noopener">แหล่งที่มา</a></p> : null}
      </div>
      <div className="card" style={{ borderColor: 'var(--grn)' }}><h4 style={{ color: 'var(--grn)' }}>เอาไปใช้พรุ่งนี้</h4><p>{c.use}</p></div>
    </>
  );
}

const RISK: Record<string, string> = { ต่ำ: 'lo', กลาง: 'md', สูง: 'hi' };
const ACT: Record<string, string> = { ma: 'machoose', od: 'odchoose', qual: 'qualchoose' };
/** One choice: value, label, risk level (ต่ำ/กลาง/สูง or ''), hint. */
export type Opt = [v: string, l: string, r: string, h: string];

/**
 * Choice buttons with risk tags (guided mode, first 6 months) and hints (legacy optHTML),
 * preceded by the Cynefin "probe first" button on Complex events (legacy probeBtn).
 */
export function Options({ k, opts }: { k: string; opts: Opt[] }) {
  const H = legacyHelpers(), month = useLegacy.getState().s?.month ?? 0;
  const g = H.mode() === 'guided', gr = g && month <= 6;
  return (
    <>
      {probeNote?.k === k ? (
        <div className="advice"><b>ผลการทดลองเล็กๆ:</b> ลองคุยกับคนที่เกี่ยวข้องและลองทางเล็กๆ ก่อน สัญญาณบอกว่าแนวทาง "{probeNote.label}" น่าจะได้ผลกับสถานการณ์นี้ (สัญญาณจากการทดลองไม่แม่น 100%)</div>
      ) : H.probeShown(k) ? (
        <button className="opt" data-act="probe" data-k={k}><b>ทดลองเล็กๆ ก่อนตัดสินใจ (1 แต้ม)</b><span className="hint">Cynefin: เรื่องนี้เป็นปัญหาแบบ Complex ไม่มีคำตอบตายตัว ลองก่อนแล้วดูผล</span></button>
      ) : null}
      {opts.map(([v, l, r, h]) => (
        <button key={v} className="opt" data-act={ACT[k] ?? 'ev'} data-k={k} data-v={v}>
          <b>{l}</b>
          {r && gr ? <span className={`risk ${RISK[r]}`}>ความเสี่ยง{r}</span> : null}
          {h && (g || k === 'od' || k === 'ma') ? <span className="hint">{h}</span> : null}
        </button>
      ))}
    </>
  );
}

/** The advisor's one-line tip with its card, guided mode only (legacy adv). */
export function Advisor({ card }: { card: string }) {
  const c = CARDS[card] as { t: string; use?: string } | undefined;
  if (!c || legacyHelpers().mode() !== 'guided') return null;
  return <div className="advice"><b>ที่ปรึกษา:</b> {c.use} <button className="sm" data-act="card" data-id={card}>หลักคิด: {c.t}</button></div>;
}

const PEN: Record<string, string> = TAGS.pestel, CYN: Record<string, string> = TAGS.cynefin;

/** PESTEL and Cynefin tags of a mail or event (legacy pcHTML). */
export function PcTags({ pe, cy }: { pe?: string; cy?: string }) {
  if (!pe && !cy) return null;
  return (
    <div className="pctag">
      {pe ? <span className="mchip">PESTEL: {pe} {PEN[pe] || ''}</span> : null}
      {cy ? <><span className="mchip">Cynefin: {cy}</span><span className="note">{CYN[cy] || ''}</span></> : null}
    </div>
  );
}

/** Header of the mail an event arrives as (legacy evMail). */
export interface EventMail { from: string; month: string; pe?: string; cy?: string }

const REFLECT = ['ทางนี้เสี่ยงหรือแก้ปัญหาไม่ตรงจุด ลองทบทวนหลักคิด', 'ทางนี้พอใช้ได้ในบางสถานการณ์', 'ทางนี้สอดคล้องกับหลักคิดที่ใช้กันจริง'];

/**
 * Pop-up views legacy code can open:
 * - card: a card opened from a "หลักคิด" button or the codex.
 * - unlock: a newly unlocked card from the learning queue; `more` = cards still queued.
 * - maOffer / maWon / maLost: maintenance contract offer after delivery and its result.
 * - odOffer / odWon / odLost: bank overdraft request and the bank's answer.
 * - gate: Go / No-Go decision on a new lead (BANT rows from legacy qualify).
 * - kickoff: what to agree at the kick-off meeting; checkboxes stay uncontrolled (legacy kickDo
 *   reads input[name=ko]:checked).
 * - newClient: a client that just got in touch (AI-written or from templates).
 * - event / evResult: a monthly event (arrives as a mail) and the result of the answer;
 *   `sc` = process score 0-2 shown as a reflection, null when hidden (blind mode).
 */
export type ModalView =
  | { k: 'card'; id: string }
  | { k: 'unlock'; id: string; more: number }
  | { k: 'maOffer'; name: string; q: number; price: number }
  | { k: 'maWon'; fee: number }
  | { k: 'maLost' }
  | { k: 'odOffer'; early: boolean }
  | { k: 'odWon'; rate: number }
  | { k: 'odLost' }
  | { k: 'gate'; name: string; rows: [string, string][] }
  | { k: 'kickoff'; id: string; name: string; items: [k: string, l: string, h: string][] }
  | { k: 'newClient'; ai: boolean; name: string; opening: string; type: string; budget: number; rules: string[] }
  | { k: 'event'; ek: string; mail: EventMail; h: string; b: string; opts: Opt[]; card: string }
  | { k: 'evResult'; out: string; sc: number | null };

export function View({ v }: { v: ModalView }) {
  switch (v.k) {
    case 'card':
      return <><LearningCard id={v.id} /><button className="pri" data-act="close">ปิด</button></>;
    case 'unlock':
      return (
        <>
          <p className="note">Learning Moment · ปลดล็อกการ์ดใหม่{v.more ? ` · มีอีก ${v.more} ใบ` : ''}</p>
          <LearningCard id={v.id} />
          <div className="acts">
            <button className="pri" data-act="close">เข้าใจแล้ว</button>
            {v.more ? <button data-act="qlater">เก็บอีก {v.more} ใบไว้อ่านในคลังความรู้</button> : null}
          </div>
        </>
      );
    case 'maOffer':
      return (
        <>
          <h2><span className="ptitle">เสนอสัญญาดูแลระบบ (MA)</span></h2>
          <p>{v.name} ใช้ระบบจริงแล้ว คุณภาพงานตอนส่งมอบ {Math.round(v.q)}/100</p>
          <Options k="ma" opts={[
            ['basic', 'MA มาตรฐาน 15% ต่อปี (แก้บั๊กในเวลาทำการ)', 'ต่ำ', 'ได้ ' + baht(v.price * .15 / 12) + '/เดือน กันคน 1 แต้มงาน/เดือน'],
            ['sla', 'MA พร้อม SLA 20% ต่อปี (ตอบภายใน 4 ชม.)', 'กลาง', 'ได้ ' + baht(v.price * .2 / 12) + '/เดือน กันคน 2 แต้มงาน ถ้าระบบล่มแล้วแก้ไม่ทันโดนหักเงิน (มี DevOps ช่วยได้)'],
            ['none', 'ไม่เสนอ ปล่อยให้ลูกค้าดูแลเอง', 'ต่ำ', 'ไม่มีรายได้ประจำ ทีมว่างไปทำงานใหม่ได้เต็มที่'],
          ]} />
          <Advisor card="ma" />
          <button data-act="close">ไว้ก่อน</button>
        </>
      );
    case 'maWon':
      return (
        <>
          <h2><span className="ptitle">ได้สัญญา MA</span></h2>
          <p>รายได้ประจำ {baht(v.fee)} ต่อเดือน เป็นเวลา 12 เดือน</p>
          <p className="note">บริษัทซอฟต์แวร์ที่อยู่รอดระยะยาวมักมีรายได้ประจำแบบนี้รองรับเงินเดือนส่วนหนึ่ง</p>
          <button className="pri" data-act="close">ต่อ</button>
        </>
      );
    case 'maLost':
      return (
        <>
          <h2><span className="ptitle">ลูกค้ายังไม่ซื้อ MA</span></h2>
          <p>"ระบบยังมีจุดที่ต้องแก้อยู่ ขอดูไปก่อนนะครับ"</p>
          <p className="note">คุณภาพตอนส่งมอบมีผลมากต่อการขาย MA ทีม QA และ PM ช่วยเพิ่มคุณภาพได้</p>
          <button className="pri" data-act="close">รับทราบ</button>
        </>
      );
    case 'odOffer':
      return (
        <>
          <h2><span className="ptitle">ขอวงเงินเบิกเกินบัญชี (OD)</span></h2>
          <p className="note">ธนาคารไทยมักไม่ให้ OD กับบริษัทเปิดใหม่ที่ยังไม่มีงบการเงิน ถ้าไม่มีหลักทรัพย์ค้ำ</p>
          <Options k="od" opts={[
            ['fd', 'ใช้เงินฝากประจำค้ำ (ล็อกเงินสด 250,000 บาท)', 'ต่ำ', 'ได้วงเงิน 500,000 บาท ดอกเบี้ยต่ำ แต่เงินสดหายไปทันที 250,000 บาท'],
            ['tcg', 'ให้ บสย. ค้ำประกัน (ค่าธรรมเนียม 1.75% ต่อปี)', v.early ? 'สูง' : 'กลาง', v.early ? 'ธนาคารอยากเห็นผลงาน 3 เดือนขึ้นไป มีโอกาสถูกปฏิเสธสูง' : 'จ่ายค่าธรรมเนียม ' + baht(CFG.OD_LIMIT * .0175) + ' โอกาสอนุมัติขึ้นกับชื่อเสียงบริษัท'],
          ]} />
          <Advisor card="cashcycle" />
          <button data-act="close">ยกเลิก</button>
        </>
      );
    case 'odWon':
      return (
        <>
          <h2><span className="ptitle">ได้วงเงิน OD</span></h2>
          <p>ดอกเบี้ยราว {(v.rate * 100).toFixed(1)}% ต่อเดือนของยอดที่ใช้</p>
          <button className="pri" data-act="close">ต่อ</button>
        </>
      );
    case 'gate':
      return (
        <>
          <p className="note">Decision Gate · {v.name}</p>
          <h2><span className="ptitle">รับโอกาสนี้ไหม (Go / No-Go)</span></h2>
          <table className="kvt"><tbody>{v.rows.map(([a, b]) => <tr key={a}><td><b>{a}</b></td><td>{b}</td></tr>)}</tbody></table>
          <Options k="qual" opts={[
            ['go', 'Go: เดินหน้าทำ Discovery กับลูกค้า', 'กลาง', 'ใช้แต้มเวลาประชุมและทำข้อเสนอต่ออีกอย่างน้อย 4 แต้ม'],
            ['nogo', 'No-Go: ปฏิเสธอย่างสุภาพ', 'ต่ำ', 'เก็บเวลาไว้ทำงานที่ตรงกลยุทธ์กว่า การไม่รับงานก็เป็นการตัดสินใจที่ดีได้'],
          ]} />
          <Advisor card="qualify" />
        </>
      );
    case 'kickoff': {
      const guided = legacyHelpers().mode() === 'guided';
      return (
        <>
          <h2><span className="ptitle">ประชุม Kick-off: {v.name}</span></h2>
          <p className="note">เลือกเรื่องที่จะตกลงกับลูกค้าก่อนเริ่มงาน</p>
          {v.items.map(([k, l, h]) => (
            <label key={k} className="cand">
              <input type="checkbox" name="ko" value={k} defaultChecked />
              <div><b>{l}</b>{guided ? <><br /><span className="note">{h}</span></> : null}</div>
            </label>
          ))}
          <Advisor card="kickoff" />
          <div className="acts"><button className="pri" data-act="kodo" data-id={v.id}>จัดประชุม Kick-off (1)</button><button data-act="close">ไว้ก่อน</button></div>
        </>
      );
    }
    case 'newClient':
      return (
        <>
          <p className="note">ลูกค้าใหม่{v.ai ? ' · สร้างโดย AI ตามกติกาจริง' : ''}</p>
          <h2><span className="ptitle">{v.name}</span></h2>
          <div className="msg them" style={{ maxWidth: '100%' }}>"{v.opening}"</div>
          <p className="note">ประเภท: {v.type} · งบที่บอก {baht(v.budget)}</p>
          <ul className="note">{v.rules.map((r, i) => <li key={i}>{r}</li>)}</ul>
          <Advisor card="spin" />
          <button className="pri" data-act="closego" data-id="sales">ไปที่ดีล</button>
        </>
      );
    case 'event':
      return (
        <>
          <p className="note">อีเมลเข้า · ต้องตัดสินใจ</p>
          <div className="mailhd"><span><b>จาก</b> {v.mail.from}</span><span><b>ถึง</b> CEO</span><span><b>ส่งเมื่อ</b> {v.mail.month}</span></div>
          <PcTags pe={v.mail.pe} cy={v.mail.cy} />
          <h2><span className="ptitle">{v.h}</span></h2>
          <div className="msg them" style={{ maxWidth: '100%' }}>{v.b}</div>
          <Options k={v.ek} opts={v.opts} />
          <Advisor card={v.card} />
        </>
      );
    case 'evResult':
      return (
        <>
          <h2><span className="ptitle">ผลการตัดสินใจ</span></h2>
          <p>{v.out}</p>
          {v.sc != null ? <p className="note">สะท้อนกระบวนการ: {REFLECT[v.sc]}</p> : null}
          <button className="pri" data-act="close">ต่อ</button>
        </>
      );
    case 'odLost':
      return (
        <>
          <h2><span className="ptitle">ธนาคารปฏิเสธ</span></h2>
          <p>"บริษัทยังมีประวัติสั้นเกินไป ขอดูงบการเงินอย่างน้อย 1 ปีก่อนครับ" (บสย. เก็บค่าธรรมเนียมเฉพาะเมื่ออนุมัติ จึงยังไม่เสียเงิน)</p>
          <p className="note">นี่คือเหตุผลที่ CEO ควรเตรียมแหล่งเงินสำรองตั้งแต่ก่อนเงินจะหมด</p>
          <button className="pri" data-act="close">รับทราบ</button>
        </>
      );
  }
}

let root: Root | null = null, cur: ModalView | null = null;
/** Result of the Cynefin probe on the open pop-up: shown in place of the probe button. */
let probeNote: { k: string; label: string } | null = null;

/** Called by legacy modal() on every pop-up: drops the previous React view, then draws `v` in `el`. */
export function modal(el: HTMLElement | null, v?: ModalView) {
  root?.unmount();
  root = null; cur = null; probeNote = null;
  if (!el || !v) return;
  root = createRoot(el); cur = v;
  const r = root;
  flushSync(() => r.render(<View v={v} />));
}

/** Legacy probeDo on a React pop-up: show the probe's signal (the option label it points to). */
export function probeResult(k: string, label: string) {
  if (!root || !cur) return;
  probeNote = { k, label };
  const r = root, v = cur;
  flushSync(() => r.render(<View v={v} />));
}
