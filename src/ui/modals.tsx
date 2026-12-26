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
import { baht, shareOut } from './format';
import { CFG } from '../engine/config';
import { shownChoices } from '../engine/events';
import { OD_DEPOSIT, outflow } from '../engine/finance';
import { TAX_FORMS, returnsDue } from '../engine/taxfile';
import { bidQuality, standing } from '../engine/bid';
import { mLab } from '../engine/calendar';
import { activeDeals, netPrice, teamV, vatIncluded, type Deal } from '../engine/projects';
import { BID_OVER, BIG_CLIENT, JV_SHARE, jvShare } from '../engine/sales';
import type { GameState } from '../engine/state';
import { useRef, useState } from 'react';
import TAGS from '../content/tags.json';
import { useDraft } from './drafts';
import { GovResults, type GovResult } from './GovResult';
import { Html } from './Html';
import { Guard } from './Crash';
import { DocPaper, type DocBlock } from './DocPaper';
import { onModal } from './audio/scene';
import { PlanForm, SetupPlan, SetupProfile, SetupTeam, type Plan, type Setup1, type Setup3 } from './Setup';

import { MeetScene, type MeetSceneData } from './Portraits';
export { watchCut, cutReset } from './CutIn';
export { logToast, achToast, achToastReset } from './Toasts';
export { advOpen, advClose, advIsOpen, advBusy, advIsBusy } from './Advisor';
export { share } from './format';
export { dropDrafts } from './drafts';
export { sideDropped, sidePublish, sideToast } from './side/SideStory';
export { actions } from './actions';
export { mailBadge } from './Chrome';
export { sideSaved } from './side/SideSave';
export { saveAlert } from './SaveAlert';
export { govText } from './GovResult';
export { hsh, portrait, PLOOK, CLOOK, CLAB, EXL, pLook, avatar, cKind, cLook, clientAv, ceoLook } from './portrait';

/** A learning card from the codex: theory, a real-life example with its source, and a takeaway. */
export function LearningCard({ id, h: H = 'h3' }: { id: string; h?: 'h2' | 'h3' }) {
  const c = CARDS[id] as { t: string; th?: string; ex?: string; src?: string; use?: string };
  return (
    <>
      <H className={H === 'h2' ? 'cardt' : undefined}>{c.t}</H>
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
 * Choice buttons with risk tags (guided mode, first 6 months) and hints (was legacy optHTML),
 * preceded by the Cynefin "probe first" button on Complex events (legacy probeBtn).
 */
export function Options({ k, opts }: { k: string; opts: Opt[] }) {
  const H = legacyHelpers(), month = useLegacy.getState().s?.month ?? 0;
  const g = H.mode() === 'guided', gr = g && month <= 6;
  // the signal of a paid probe is kept in the state, so it is still there after postponing (review F8)
  const pb = useLegacy.getState().s?.probe as { k: string; m: number; v?: string } | null | undefined;
  const sig = pb?.k === k && pb.m === month ? opts.find((o) => o[0] === pb.v)?.[1] : undefined;
  return (
    <>
      {sig ? (
        <div className="advice"><b>ผลการทดลองเล็กๆ:</b> ลองคุยกับคนที่เกี่ยวข้องและลองทางเล็กๆ ก่อน สัญญาณบอกว่าแนวทาง "{sig}" น่าจะได้ผลกับสถานการณ์นี้ (สัญญาณจากการทดลองไม่แม่น 100%)</div>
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

/** The advisor's one-line tip, guided mode only (was legacy adv). Its card opens below it: see cardInline(). */
export function Advisor({ card }: { card: string }) {
  const c = CARDS[card] as { t: string; use?: string } | undefined;
  if (!c || legacyHelpers().mode() !== 'guided') return null;
  const on = cardOpen === card;
  return (
    <>
      <div className="advice"><b>ที่ปรึกษา:</b> {c.use} <button className="sm" data-act="card" data-id={card} aria-expanded={on || undefined}>{on ? 'ซ่อนหลักคิด' : <>หลักคิด: {c.t}</>}</button></div>
      {on ? <div className="cardin"><LearningCard id={card} /></div> : null}
    </>
  );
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
 * - oneOnOne / ooResult: a 1:1 talk (what the person says, flight risk, how to respond) and its result.
 * - fire: confirm a dismissal; legacy fire() sets #fGo's onclick right after.
 * - annual / annualDone: the year-end review (results vs last year, Balanced Scorecard, raise and
 *   bonus as uncontrolled radios that legacy annualDo reads) and the new year's budget.
 * - proposal: the proposal form (scope, price, payment terms, contract type, IP, rationale) with
 *   live margin hint and WBS; inputs stay uncontrolled (legacy sendProp reads them by id).
 * - propLost: the client said no to the proposal, with what the winning rival bid.
 * - neg / negWalk / negLost / signed: the client's conditions (BATNA and ZOPA unless a startup) and
 *   the outcomes of the answer.
 * - tor: what reading the TOR revealed; `more` = the annex (hidden scope) is still unread.
 * - bidPrep: the e-Bidding form (JV or own name, price, effort on the technical proposal) with a
 *   live hint; inputs stay uncontrolled (legacy bid reads them by id).
 * - month: the month-end summary (cash lines, P&L vs cash, utilization, e-Bidding results, game
 *   over or the end of a fixed-length game); its button continues the end-of-month chain.
 * - reflect: the process reflection after a proposal, bid or event (5 dims, score, the player's
 *   reason); its button runs legacy CONT.
 * - five: Five Forces answers vs the expert view for one market.
 * - replan: a new version of the strategy plan (PlanForm + reason); inputs stay uncontrolled
 *   (legacy readPlan / replanDo read them by name and id).
 * - okr: set this quarter's OKR (objective, 2-3 key results with own targets) next to the health
 *   KPIs; inputs stay uncontrolled (legacy okrDo reads them).
 * - setup1 / setup2 / setup3: founding a company (src/ui/Setup.tsx); setupNameMissing() shows
 *   the missing-name error on step 1.
 * - meet / meetEnd: a client meeting (scene, chat, suggested questions, question box; legacy
 *   drawMeet redraws it after every answer and listens to #qf submit) and its SPIN summary.
 * - slotWait: the DB is slow to save or open a slot (see waiting());
 * - slotStuck: the current company could not be saved before switching slots;
 * - slots / slotConfirm: the save slots (load, play, new, delete) and the overwrite/delete check.
 * - newGame: replace the current company (only without a database; with one, slots open).
 * - askEnd: end the month with time points left?; legacy sets #yEnd's onclick right after.
 * - howto: the how-to-play section copied from the how-to screen (legacy HTML).
 * - quiz / quizAns: the monthly quiz question and the answer with its explanation.
 * - doc: a company document as paper (src/ui/DocPaper.tsx).
 * - event / evResult: a monthly event (arrives as a mail) and the result of the answer;
 *   `sc` = process score 0-2 shown as a reflection, null when hidden (blind mode).
 */
export type ModalView =
  | { k: 'card'; id: string }
  | { k: 'unlock'; id: string; more: number }
  | { k: 'maOffer'; name: string; q: number; price: number; /** Payroll cost per work point, and points a month of the plain contract and of the SLA. */ pt: number; pts: number[] }
  | { k: 'maWon'; fee: number; from?: number }
  | { k: 'maLost' }
  | { k: 'odOffer'; early: boolean }
  | { k: 'odWon'; rate: number }
  | { k: 'odLost' }
  | { k: 'gate'; name: string; rows: [string, string][] }
  | { k: 'kickoff'; id: string; name: string; items: [k: string, l: string, h: string][] }
  | { k: 'newClient'; ai: boolean; name: string; opening: string; type: string; budget: number; rules: string[] }
  | { k: 'oneOnOne'; id: string; name: string; month: string; concerns: string[]; flight: 1 | 2 | 3; opts: [v: string, l: string, h: string][] }
  | { k: 'ooResult'; msg: string; dm: number; fit: number }
  | { k: 'fire'; name: string; ten: number; sev: number; tot: number; has: number }
  | { k: 'annual'; y: number; pf: number; rows: [l: string, v: string, pv?: string | number | false | null][]; bsc: [string, string][]; planRev: number; avgRev: number; pay: number; raise: [number, string, string][]; bonus: [number, string, string][]; bonusDefault: number; has: number }
  | { k: 'annualDone'; y: number; r: number; b: number; bonusAmt: number; newPay: number; lossBonus: boolean }
  | { k: 'proposal'; id: string; name: string; type: string; budget: number; cp: number; oh: number; tv: number; gm: number; opts: { id: string; name: string; effort: number; need?: boolean }[]; /** What the CEO knows, for the warnings (none in blind mode). */ tips?: { pain: boolean; value: boolean } | null }
  | { k: 'propLost'; who: string; /** From lossReasons: empty when the offer was good. */ why: string[]; rival: string; compWin: number; price: number }
  | { k: 'neg'; who: string; disc: string; price: number; term: string; batna: Batna | null; opts: Opt[] }
  | { k: 'negWalk'; lv: string; others: number; rw: number }
  | { k: 'negLost' }
  | { k: 'signed'; msg: string; price: number; term: string; wht: 'gov' | 'ewht' | 'priv' }
  | { k: 'tor'; rows: [string, string][]; more: boolean }
  | { k: 'bidPrep'; id: string; name: string; type: string; budget: number; bond: number; sme: boolean; govYear: number; okRef: boolean; refMax: number; reqV: number; w: number; eff: number; mig: boolean; cp: number }
  | { k: 'month'; m: number; next: number; lines: [string, number][]; net: number; cash: number; rev: number; cost: number; util: number; busy: number; team: number; gov: GovResult[]; over: boolean; end: MonthEnd | null; done: boolean }
  | { k: 'reflect'; title: string; dims: [n: string, v: number, t: string][]; score: number; why: string }
  | { k: 'five'; seg: string; sc: number; attr: number; rows: [l: string, note: string, mine: string, expert: string, hit: boolean][] }
  | { k: 'replan'; v: number; plan: Plan; strats: [k: string, t: string, d: string][] }
  | { k: 'okr'; q: string; objs: string[]; kpi: [l: string, v: number, c: string][]; krs: { k: string; l: string; now: string; rec: string; val: number; step: number }[] }
  | ({ k: 'setup1' } & Setup1)
  | { k: 'setup2'; plan: Plan; strats: [k: string, t: string, d: string][] }
  | ({ k: 'setup3' } & Setup3)
  | { k: 'meet'; who: string; ai: boolean; left: number; busy: boolean; scene: MeetSceneData; turns: { r: string; t: string }[]; chips: string[]; /** Questions from researching the client's business. */ deep?: string[] }
  | { k: 'meetEnd'; spin: [s: number, p: number, i: number, n: number, x: number]; miss: string[]; missN: number }
  | { k: 'slots'; mode: string; db: boolean; msg?: string; rows: { n: number; me: boolean; x: null | SlotErr | SlotSum }[] }
  | { k: 'slotWait' }
  | { k: 'slotConfirm'; kind: 'del' | 'new'; n: number; name: string; month?: number; bad?: boolean }
  | { k: 'slotStuck'; act: 'slotload' | 'slotnewok'; n: number; cur: number; name: string }
  | { k: 'newGame'; name: string; db: boolean }
  | { k: 'askEnd'; ap: number }
  | { k: 'howto'; html: string }
  | { k: 'quiz'; c: string; q: string; opts: string[] }
  | { k: 'quizAns'; ok: boolean; a: string; ex: string }
  | { k: 'doc'; co: string; sub: string; t: string; b: DocBlock[] }
  | { k: 'event'; ek: string; mail: EventMail; h: string; b: string; opts: Opt[]; card: string }
  | { k: 'evResult'; out: string; sc: number | null };

/** Bargaining power on a deal (legacy batnaData): level, fallback work, runway and the ZOPA floor. */
export interface Batna { lv: string; others: number; rw: number; cost: number; res: number; g15: number; askPct: number; gm: string; gm15: string }

const WBS: [string, number][] = [['วิเคราะห์ Requirement (BA/SA)', .15], ['ออกแบบ UX/UI', .1], ['พัฒนาระบบ (Developer)', .5], ['ทดสอบและ UAT (QA)', .15], ['บริหารโครงการ (PM)', .1]];

/** Guided mode: the gross margin of the price in the box, in colour against the target (review U8). */
function MarginBox({ id, net, cost, target, rec, onRec }: { id: string; net: number; cost: number; target: number; rec?: number; onRec?: () => void }) {
  const profit = net - cost, gm = net > 0 ? Math.round(profit / net * 100) : null;
  const c = profit < 0 || gm == null ? 'bad' : gm < target ? 'warn' : 'ok';
  return (
    <div className={`gmbox ${c}`} id={id} role="status">
      <b>{gm == null ? '-' : gm + '%'}</b>
      <span>กำไรขั้นต้น (เป้า {target}%)<br />{c === 'bad' ? `ราคานี้ขาดทุน ${baht(-profit)}` : c === 'warn' ? `ได้กำไร ${baht(profit)} แต่ต่ำกว่าเป้า` : `ได้กำไร ${baht(profit)} ถึงเป้าแล้ว`}</span>
      {rec && onRec && c !== 'ok' ? <button className="sm" type="button" onClick={onRec}>ใช้ราคาตามเป้า {baht(rec)}</button> : null}
    </div>
  );
}
const guided = () => legacyHelpers().mode() === 'guided';

/** The proposal form: margin hint and man-day WBS follow the chosen scope and price (legacy propose). */
function Proposal({ v }: { v: Extract<ModalView, { k: 'proposal' }> }) {
  const [oid, setOid] = useState(v.opts[0]?.id ?? '');
  const [price, setPrice] = useState(String(v.budget));
  const priceEl = useRef<HTMLInputElement>(null);
  useDraft(`prop:${(useLegacy((x) => x.s) as GameState).run ?? 0}:${v.id}`);
  const c = { type: v.type }, gov = v.type === 'govs', o = v.opts.find((x) => x.id === oid);
  let hint = '', wbs = null, margin = null;
  const over = Math.round((+price / v.budget - 1) * 100), warn: string[] = [];
  if (v.tips && over > 0) warn.push(gov ? `ราคาเกินวงเงิน ${over}% หน่วยงานรัฐแทบรับไม่ได้` : `ราคาเกินงบลูกค้า ${over}% โอกาสชนะลดลง${v.tips.value ? ' ลูกค้าที่เห็นมูลค่าแล้วยอมเกินได้ราว 10-15%' : ' และคุณยังไม่รู้มูลค่าของปัญหาที่จะใช้อธิบายราคา'}`);
  if (v.tips && o && !o.need) warn.push(v.tips.pain ? 'ขอบเขตนี้ไม่ได้ออกแบบจาก Pain ที่คุณรู้ ลูกค้าจะยอมจ่ายน้อยลง และอาจขอแก้งานฟรีหรือไม่พอใจหลังส่งมอบ' : 'ยังไม่รู้ Pain จริงของลูกค้า จึงยังไม่มีขอบเขตที่ตรงปัญหาให้เลือก');
  if (o) {
    const cost = o.effort * v.cp, p = netPrice(+price || 0, c), tv = Math.max(1, v.tv);
    hint = `ต้นทุนตรง ${baht(cost)} · กำไรขั้นต้น ${baht(p - cost)} (${p ? Math.round((p - cost) / p * 100) : 0}%) · หลังหักค่าใช้จ่ายส่วนกลาง ${p ? Math.round((p - cost - o.effort * v.oh) / p * 100) : 0}% · ระยะเวลา ≈ ${(o.effort / tv).toFixed(1)} เดือนถ้าลงทั้งทีม · ${(o.effort / Math.max(1, v.tv / 2)).toFixed(1)} เดือนถ้าลงครึ่งทีม`;
    const md = Math.round(o.effort * 5), days = shareOut(md, WBS.map(([, f]) => f)), cpd = v.cp / 5, gm = v.gm / 100;
    const rec = Math.ceil(cost / (1 - gm) * (vatIncluded(c) ? 1 + CFG.VAT : 1) / 10000) * 10000;
    const useRec = () => { if (priceEl.current) priceEl.current.value = String(rec); setPrice(String(rec)); };
    if (guided()) margin = <MarginBox id="pGm" net={p} cost={cost} target={v.gm} rec={rec} onRec={useRec} />;
    wbs = (
      <>
        <table><tbody>
          <tr><td>งาน (WBS)</td><td>Man-day</td><td>ต้นทุน</td></tr>
          {WBS.map(([n, f], i) => <tr key={n}><td>{n}</td><td>{days[i]}</td><td>{baht(md * f * cpd)}</td></tr>)}
          <tr><td><b>รวม</b></td><td><b>{md}</b></td><td><b>{baht(cost)}</b></td></tr>
        </tbody></table>
        <p className="note">ต้นทุนตรงต่อ Man-day ≈ {baht(cpd)} (เงินเดือนและประกันสังคมของทีม ÷ กำลังทีม × Utilization เป้า {Math.round(CFG.UTIL_T * 100)}% เพราะไม่มีใครทำงานเก็บเงินได้ 100%) · ค่าใช้จ่ายส่วนกลาง (ออฟฟิศ เครื่องมือ) อีก ≈ {baht(v.oh / 5)}/Man-day · ราคา = ต้นทุนตรง ÷ (1 − GM เป้า {v.gm}%) = <b>{baht(rec)}</b> · หักส่วนกลางแล้วเหลือกำไร ≈ {rec ? Math.round((rec - cost - o.effort * v.oh) / rec * 100) : 0}% <button className="sm" type="button" id="pRec" onClick={useRec}>ใช้ราคานี้</button></p>
      </>
    );
  }
  return (
    <>
      <h2><span className="ptitle">ทำ Proposal: {v.name}</span></h2>
      <label htmlFor="pOpt">ขอบเขตงาน</label>
      <select id="pOpt" onChange={(e) => setOid(e.target.value)}>{v.opts.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.effort} แต้มงาน · ต้นทุนตรง ≈ {baht(x.effort * v.cp)}</option>)}</select>
      <div className="grid2" style={{ marginTop: 10 }}>
        <div><label htmlFor="pPrice">ราคา (บาท {vatIncluded(c) ? 'รวม VAT ตามระเบียบรัฐ' : 'ไม่รวม VAT'})</label><input id="pPrice" ref={priceEl} type="number" inputMode="numeric" step={10000} defaultValue={v.budget} onChange={(e) => setPrice(e.target.value)} /></div>
        <div><label htmlFor="pTerm">งวดเงิน</label><select id="pTerm">{gov
          ? <option value="0/50/50">ไม่มีมัดจำ: จ่ายหลังตรวจรับ 2 งวด (ตามระเบียบรัฐ)</option>
          : <><option value="30/40/30">มัดจำ 30 / ครึ่งทาง 40 / ส่งมอบ 30</option><option value="50/50" disabled={v.budget >= BIG_CLIENT}>มัดจำ 50 / ส่งมอบ 50{v.budget >= BIG_CLIENT ? ` (ลูกค้างบ ${BIG_CLIENT.toLocaleString('en')} บาทขึ้นไปไม่จ่ายมัดจำเกิน 30%)` : ''}</option><option value="0/50/50">ไม่มีมัดจำ / ครึ่งทาง 50 / ส่งมอบ 50</option></>}</select></div>
      </div>
      {margin}
      <div style={{ marginTop: 10 }}><label htmlFor="pType">รูปแบบสัญญา</label><select id="pType"><option value="fixed">Fixed Price</option>{gov ? null : <option value="tm">Time &amp; Material (งานที่เพิ่มเก็บเงินได้ไม่เกิน 15% ของราคา แต่ลูกค้าตอบรับยากขึ้น)</option>}</select></div>
      <div style={{ marginTop: 10 }}><label htmlFor="pIP">ลิขสิทธิ์ซอร์สโค้ด</label><select id="pIP"><option value="client">ยกลิขสิทธิ์ให้ลูกค้า (ปกติในงานจ้างทำ)</option>{gov ? null : <option value="keep">บริษัทเก็บลิขสิทธิ์ ลูกค้าได้สิทธิใช้งาน (นำโค้ดไปใช้ซ้ำได้ แต่ลูกค้าบางรายไม่ชอบ)</option>}</select></div>
      <p className="note" id="pHint">{hint}</p>{warn.length ? <p className="warn" id="pRisk">{warn.join(' · ')}</p> : null}<div id="pWbs">{wbs}</div>
      <label htmlFor="pWhy">เหตุผลในการเลือกขอบเขตและราคานี้ (จะถูกใช้ประเมินการตัดสินใจ)</label><textarea id="pWhy" rows={2} placeholder="เช่น ลูกค้า no-show 25% แก้ได้เพิ่มรายได้เดือนละ 150,000 ราคานี้คืนทุนใน 5 เดือน และได้ GM ตามเป้า" />
      <div className="acts"><button className="pri" data-act="sendprop" data-id={v.id}>ส่ง Proposal (2)</button><button data-act="close">ยกเลิก</button></div>
    </>
  );
}

/** The e-Bidding form: the hint follows the way of bidding and the price (legacy bidPrep). */
function BidPrep({ v }: { v: Extract<ModalView, { k: 'bidPrep' }> }) {
  const s = useLegacy((x) => x.s) as GameState, months = Number((legacyHelpers().client(v.id) as { months?: number } | undefined)?.months) || 6;
  const [way, setWay] = useState(v.okRef ? 'self' : 'jv');
  const price0 = String(Math.round(v.budget * .92 / 10000) * 10000), [price, setPrice] = useState(price0);
  const share = jvShare(way), eff = Math.round(v.eff * share), cost = eff * v.cp, net = netPrice(+price || 0, { type: v.type }) * share;
  const [qual, setQual] = useState(0), tech = Math.round(bidQuality(s, { ...(s.deals as unknown as Deal[]).find((d) => d.id === v.id), way }, legacyHelpers().client(v.id) as never, qual));
  const short = standing(s, v.budget, way, legacyHelpers().client as never, baht);
  const runway = Math.max(0, s.cash - v.bond - v.budget * share * .05) / Math.max(1, outflow(s));
  // how long the team needs for the work it already has plus this contract, at today's speed
  const queue = activeDeals(s).reduce((a, d) => a + d.proj!.effort - d.proj!.done, 0), speed = Math.max(1, teamV(s)), need = (queue + eff) / speed;
  const hint = `${v.w === 1 ? 'ตัดสินด้วยราคาต่ำสุด' : 'ราคา ' + v.w * 100 + '% คุณภาพ ' + Math.round(100 - v.w * 100) + '%'} · งาน${way === 'jv' ? 'ส่วนของคุณ' : ''}ประมาณ ${eff} แต้มงาน${v.mig ? ' (รวมขอบเขตแฝงในภาคผนวก)' : ''} · ต้นทุนตรง ≈ ${baht(cost)} · รายได้ส่วนของคุณก่อน VAT ${baht(net)} · กำไร ≈ ${baht(net - cost)}`;
  return (
    <>
      <h2><span className="ptitle">เตรียมยื่นซอง e-Bidding</span></h2>
      <p className="note">
        {v.name} · วงเงินงบประมาณ {baht(v.budget)} · {v.bond ? 'หลักประกันซอง ' + baht(v.bond) + ' (ถูกล็อกจนรู้ผล)' : 'วงเงินไม่เกิน 5 ล้านบาท ไม่ต้องวางหลักประกันซอง'} · ถ้าชนะต้องวางหลักประกันสัญญา 5% และได้คืนหลังส่งมอบ 12 เดือน<br />
        สถานะ SME: {v.sme ? 'ใช้แต้มต่อ SME-GP 10% ได้ในงานที่ตัดสินด้วยราคา (สัญญารัฐสะสมไม่เกิน 500 ล้านบาท) เมื่อยื่นเอง กิจการร่วมค้าใช้ได้เฉพาะเมื่อผู้ร่วมค้าทุกรายเป็น SME พาร์ทเนอร์ในเกมเป็นรายใหญ่จึงไม่ได้สิทธิ' : <b className="warn">ใช้สิทธิ SME ไม่ได้: งานรัฐปีนี้ {baht(v.govYear)} รวมงานนี้จะเกิน 500 ล้านบาท</b>} · ข้อเสนอเทคนิคต้องได้ 70 คะแนนขึ้นไป
      </p>
      <label htmlFor="gWay">วิธียื่น</label>
      <select id="gWay" defaultValue={v.okRef ? 'self' : undefined} onChange={(e) => setWay(e.target.value)}>
        <option value="jv">กิจการร่วมค้ากับบริษัทที่มีผลงานรัฐ (คุณทำและรับเงิน {Math.round(JV_SHARE * 100)}%)</option>
        <option value="self">ยื่นเองในนามบริษัท {v.okRef ? '(หนังสือรับรองผลงานของคุณผ่านเกณฑ์)' : '(ผลงานสัญญาเดียวสูงสุดของคุณ ' + baht(v.refMax) + ' ยังไม่ถึง ' + baht(v.reqV) + ' จะไม่ผ่านคุณสมบัติ)'}</option>
      </select>
      <div className="grid2" style={{ marginTop: 10 }}>
        <div><label htmlFor="gPrice">ราคาที่เสนอ (บาท รวม VAT และภาษีอื่น)</label><input id="gPrice" type="number" inputMode="numeric" step={10000} defaultValue={price0} onChange={(e) => setPrice(e.target.value)} /></div>
        <div><label htmlFor="gQ">ทุ่มเวลาเขียนข้อเสนอเทคนิค</label><select id="gQ" onChange={(e) => setQual(+e.target.value)}><option value="0">ปกติ</option><option value="1">เต็มที่ (+1 แต้มเวลา)</option></select></div>
      </div>
      <p className={tech < CFG.TECH_PASS ? 'warn' : 'note'} id="gTech" role="status">คะแนนเทคนิคที่ทีมประเมินเอง ≈ {Math.min(98, tech)} จากเกณฑ์ผ่าน {CFG.TECH_PASS}{tech < CFG.TECH_PASS ? ' ยื่นแบบนี้ตกแน่ ลองทุ่มเวลาเต็มที่ อ่าน TOR ให้ครบ หรือมี SA/PM ในทีม' : ''}</p>
      {guided() ? <MarginBox id="gGm" net={net} cost={cost} target={legacyHelpers().planGm()} /> : null}
      <p className="note" id="gHint">{hint}</p>
      {+price > v.budget ? <p className="warn" id="gOver" role="status">{+price > v.budget * (1 + BID_OVER) + 1 ? 'ราคานี้สูงกว่าวงเงินเกิน 10% หน่วยงานรับไม่ได้ ถึงคะแนนดีที่สุดก็ไม่ได้งาน' : 'ราคานี้สูงกว่าวงเงิน ถ้าชนะ หน่วยงานจะต่อรองลงให้เหลือไม่เกินวงเงิน'}</p> : null}
      <p className={need > months + 1 ? 'warn' : 'note'} id="gTime">เวลา: ทีมตอนนี้ทำได้ราว {speed.toFixed(0)} แต้มงานต่อเดือน งานในมือรวมกับงานนี้ใช้ราว {need.toFixed(1)} เดือน สัญญาให้ {months} เดือน{need > months + 1 ? ' ถ้ารับไว้จะส่งไม่ทันและโดนค่าปรับ ต้องเพิ่มคนหรือลดงานอื่นก่อน' : ''}</p>
      {short ? <p className="warn" id="gStand" role="status">ฐานะการเงินไม่ผ่านคุณสมบัติ: {short}</p> : null}
      {way === 'jv' ? <p className="note" id="gJv">พาร์ทเนอร์ที่มีผลงานเป็นผู้เข้าร่วมค้าหลัก จึงต้องรับงานมากกว่าคุณ ทั้งเงิน งาน และหลักประกันแบ่งตามสัดส่วนเดียวกัน</p> : null}
      {runway < months ? <p className="warn" id="gCash">เงินทุนหมุนเวียน: หลังวางหลักประกัน เงินสดพอจ่ายค่าใช้จ่ายอีกราว {runway.toFixed(1)} เดือน แต่สัญญานี้ยาว {months} เดือน และหน่วยงานจ่ายเป็นงวดหลังตรวจรับ ควรมีรายได้ทางอื่นหรือวงเงิน OD รองรับก่อนยื่น</p> : null}
      <label htmlFor="gWhy">เหตุผลของราคาและวิธียื่นนี้</label><textarea id="gWhy" rows={2} />
      <div className="acts"><button className="pri" data-act="bid" data-id={v.id}>ยื่นซอง (2)</button><button data-act="close">ยกเลิก</button></div>
    </>
  );
}

/** What a fixed-length game ends with (shown in the last month summary). */
export interface MonthEnd { len: number; name: string; profit: number; /** Unpaid returns, and the late charges in them (audit 2026-12-24 TX-09). */ owed?: { total: number; extra: number }; refs: number; own: number; cards: number; allCards: number; tax: { closed: number; open: number; credit: number } }

/** What a save slot shows (legacy SLOTS[n] summary; `at` already formatted). */
export interface SlotSum { name?: string; month?: number; len?: number; cash: number; over: boolean; at: string }

/** A slot that could not be read (never written to), or `bad`: read, but the save is broken. */
interface SlotErr { err: true; bad?: boolean }

function SlotRow({ n, me, x, mode, db }: { n: number; me: boolean; x: null | SlotErr | SlotSum; mode: string; db: boolean }) {
  const nw = mode === 'new';
  const info = x && 'err' in x ? <span className="bad">{x.bad ? 'เซฟในช่องนี้เสีย เปิดไม่ได้' : 'อ่านสล็อตนี้ไม่ได้ เซฟเดิมยังไม่ถูกแก้'}</span>
    : x ? <><b>{x.name || 'ไม่มีชื่อบริษัท'}</b><span className="note">เดือนที่ {x.month}{x.len ? ' จาก ' + x.len : ''} · เงินสด {baht(x.cash)}{x.over ? ' · จบเกมแล้ว' : ''}</span><span className="note">บันทึกล่าสุด {x.at}</span></>
    : <b className="note">ช่องว่าง</b>;
  const acts = !db ? null
    : x && 'err' in x ? (x.bad ? <><button className="sm" data-act="slotnew" data-id={n}>เขียนทับด้วยบริษัทใหม่</button><button className="sm" data-act="slotdel" data-id={n}>ลบ</button></>
        : <button className="sm pri" data-act="slotretry">ลองอ่านอีกครั้ง</button>)
    : x ? <>
        {me ? (nw ? null : <button className="sm pri" data-act="slotplay">เล่นต่อ</button>) : (nw ? null : <button className="sm pri" data-act="slotload" data-id={n}>โหลด</button>)}
        <button className="sm" data-act="slotnew" data-id={n}>{nw ? 'เขียนทับด้วยบริษัทใหม่' : 'เริ่มใหม่ทับช่องนี้'}</button><button className="sm" data-act="slotdel" data-id={n}>ลบ</button>
      </>
    : <button className={'sm ' + (nw ? 'pri' : '')} data-act="slotnew" data-id={n}>ก่อตั้งบริษัทใหม่ที่ช่องนี้</button>;
  return <div className={'slot' + (me ? ' cur' : '')}><span className="slotn">{n}</span><div className="slotinfo">{me ? <span className="slottag">กำลังเล่น</span> : null}{info}</div><div className="acts">{acts}</div></div>;
}

const QUIZ: Record<string, string> = { fin: 'Finance & Business Management', biz: 'Business & Strategic Thinking', sys: 'Systems Thinking & Software Business' };

const WHT = {
  gov: 'หน่วยงานรัฐหักภาษี ณ ที่จ่าย 1%',
  ewht: 'ลูกค้าจ่ายผ่านระบบ e-Withholding Tax หักภาษี ณ ที่จ่ายเพียง 1% (มาตรการถึงสิ้นปี 2570)',
  priv: 'ลูกค้าเอกชนหักภาษี ณ ที่จ่าย 3%',
};

export function View({ v }: { v: ModalView }) {
  switch (v.k) {
    case 'card':
      return <><LearningCard id={v.id} h="h2" /><button className="pri" data-act="close">ปิด</button></>;
    case 'unlock':
      return (
        <>
          <p className="note">Learning Moment · ปลดล็อกการ์ดใหม่{v.more ? ` · มีอีก ${v.more} ใบ` : ''}</p>
          <LearningCard id={v.id} h="h2" />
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
            ['basic', 'MA มาตรฐาน 15% ต่อปี (แก้บั๊กในเวลาทำการ)', 'ต่ำ', 'ได้ ' + baht(v.price * .15 / 12) + '/เดือน กันคน ' + v.pts[0] + ' แต้มงาน/เดือน ค่าแรงราว ' + baht(v.pts[0]! * v.pt) + ' ถ้าไม่มีคนว่าง'],
            ['sla', 'MA พร้อม SLA 20% ต่อปี (ตอบภายใน 4 ชม.)', 'กลาง', 'ได้ ' + baht(v.price * .2 / 12) + '/เดือน กันคน ' + v.pts[1] + ' แต้มงาน/เดือน ค่าแรงราว ' + baht(v.pts[1]! * v.pt) + ' ถ้าไม่มีคนว่าง และถ้าระบบล่มแล้วแก้ไม่ทันโดนหักเงิน (มี DevOps ช่วยได้)'],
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
          <p>รายได้ประจำ {baht(v.fee)} ต่อเดือน เป็นเวลา 12 เดือน{v.from ? ` เริ่ม${mLab(v.from)} หลังครบช่วงดูแลฟรีที่แถมไว้` : ''}</p>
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
    case 'odOffer': {
      const cash = useLegacy.getState().s?.cash ?? 0;
      return (
        <>
          <h2><span className="ptitle">ขอวงเงินเบิกเกินบัญชี (OD)</span></h2>
          <p className="note">ธนาคารไทยมักไม่ให้ OD กับบริษัทเปิดใหม่ที่ยังไม่มีงบการเงิน ถ้าไม่มีหลักทรัพย์ค้ำ</p>
          {cash < OD_DEPOSIT ? <p className="bad">ตอนนี้เงินสดมี {baht(cash)} ยังไม่พอฝากค้ำ {baht(OD_DEPOSIT)}</p> : null}
          <Options k="od" opts={[
            ['fd', 'ใช้เงินฝากประจำค้ำ (ล็อกเงินสด 250,000 บาท)', 'ต่ำ', 'ได้วงเงินเท่าเงินฝาก 250,000 บาท อนุมัติแน่นอน แต่เงินสดหายไปทันทีเท่ากัน'],
            ['tcg', 'ให้ บสย. ค้ำประกัน (ค่าธรรมเนียม 1.75% ต่อปี)', v.early ? 'สูง' : 'กลาง', v.early ? 'ธนาคารอยากเห็นผลงาน 3 เดือนขึ้นไป มีโอกาสถูกปฏิเสธสูง' : 'จ่ายค่าธรรมเนียม ' + baht(CFG.OD_LIMIT * .0175) + ' โอกาสอนุมัติขึ้นกับชื่อเสียงบริษัท'],
          ]} />
          <Advisor card="cashcycle" />
          <button data-act="close">ยกเลิก</button>
        </>
      );
    }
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
    case 'oneOnOne': {
      const g = legacyHelpers().mode() === 'guided';
      return (
        <>
          <p className="note">One-on-One · {v.month}</p>
          <h2><span className="ptitle">คุยกับ {v.name}</span></h2>
          {v.concerns.map((c, i) => <div key={i} className="msg them" style={{ maxWidth: '100%' }}>"{c}"</div>)}
          <p>ความเสี่ยงลาออก: <b className={['', 'ok', 'warn', 'bad'][v.flight]}>{['', 'ต่ำ', 'กลาง', 'สูง'][v.flight]}</b> · ขวัญกำลังใจ +3 จากการได้คุย</p>
          <p className="note">ผู้จัดการตัวจริงรู้เรื่องพวกนี้จากการถามและฟัง ไม่ใช่จากตัวเลขในระบบ</p>
          <Advisor card="oneonone" />
          <h3 style={{ marginTop: 12 }}>คุณจะตอบสนองอย่างไร</h3>
          {v.opts.map(([o, l, h]) => <button key={o} className="opt" data-act="oo" data-id={v.id} data-v={o}><b>{l}</b>{g ? <span className="hint">{h}</span> : null}</button>)}
          <button data-act="close">แค่รับฟังไว้ก่อน</button>
        </>
      );
    }
    case 'ooResult':
      return (
        <>
          <h2><span className="ptitle">ผลการคุย</span></h2>
          <p>{v.msg}</p>
          <p className="note">ขวัญกำลังใจ {v.dm >= 0 ? '+' : ''}{v.dm} · ความเหมาะของสไตล์ผู้นำกับคนนี้ {v.fit >= 80 ? 'สูง' : v.fit >= 50 ? 'กลาง' : 'ต่ำ'} (Situational Leadership: เลือกสไตล์ตามทักษะและความพร้อมของแต่ละคน)</p>
          <button className="pri" data-act="close">ปิด</button>
        </>
      );
    case 'fire':
      return (
        <>
          <h2><span className="ptitle">เลิกจ้าง {v.name}?</span></h2>
          <p>อายุงาน {v.ten} เดือน · ค่าชดเชยตามกฎหมาย {v.sev ? Math.round(v.sev * 30) + ' วัน' : 'ยังอยู่ในช่วงทดลองงาน ไม่ครบ 120 วัน ไม่ต้องจ่าย'} · ค่าจ้างเดือนนี้ 1 เดือน · ค่าจ้างแทนการบอกกล่าวล่วงหน้าอีก 1 งวด (ม.17: แจ้งเดือนนี้มีผลสิ้นเดือนหน้า)</p>
          <p className="big">{baht(v.tot)}</p>
          <p className="note">ทีมที่เหลือจะเสียขวัญกำลังใจ</p>
          {v.tot > v.has ? <p className="warn">เงินสดกับวงเงิน OD รวมกันมีแค่ {baht(v.has)} ไม่พอจ่ายก้อนนี้ ถ้าเลิกจ้างตอนนี้ เงินสดจะติดลบ และถ้าสิ้นเดือนยังไม่พอ เกมจะจบ</p> : null}
          <div className="acts"><button className="pri" id="fGo">ยืนยันเลิกจ้าง</button><button data-act="close">ยกเลิก</button></div>
        </>
      );
    case 'annual':
      return (
        <>
          <p className="note">สรุปประจำปี · ทบทวนผลและตั้งงบปีหน้า</p>
          <h2><span className="ptitle">ปิดปีที่ {v.y}</span></h2>
          <table><tbody>
            <tr><td></td><td>ปีนี้</td><td>ปีก่อน</td></tr>
            {v.rows.map(([l, x, pv]) => (
              <tr key={l}><td>{l}</td><td>{l === 'กำไรก่อนภาษี' ? <b className={v.pf < 0 ? 'bad' : 'ok'}>{x}</b> : x}</td><td className="note">{pv ?? '-'}</td></tr>
            ))}
          </tbody></table>
          <h3>Balanced Scorecard ปีที่ {v.y}</h3>
          <table className="kvt"><tbody><tr><td>มุมมอง</td><td>ผลลัพธ์</td></tr>{v.bsc.map(([a, b]) => <tr key={a}><td>{a}</td><td>{b}</td></tr>)}</tbody></table>
          <p className="note">Kaplan & Norton: ตัวเลขการเงินบอกผลของอดีต อีก 3 มุมบอกว่าปีหน้าจะไปได้ดีแค่ไหน</p>
          <p className="note">แผนปัจจุบันตั้งเป้ารายได้ {baht(v.planRev)}/เดือน · ทำได้จริงเฉลี่ย {baht(v.avgRev)}/เดือน</p>
          <h3>ขึ้นเงินเดือนประจำปี</h3>
          <p className="note">เงินเดือนรวมตอนนี้ {baht(v.pay)}/เดือน · Mercer คาดค่าเฉลี่ยการขึ้นเงินเดือนในไทยปี 2569 ราว 5.2%</p>
          <div className="choices">{v.raise.map(([x, t, d]) => <label key={x}><input type="radio" name="aRaise" value={x} defaultChecked={x === 5} /><b>{t}</b><span>+{baht(v.pay * x / 100)}/เดือน · {d}</span></label>)}</div>
          <h3>โบนัสสิ้นปี</h3>
          <div className="choices">{v.bonus.map(([x, t, d]) => <label key={x}><input type="radio" name="aBonus" value={x} defaultChecked={x === v.bonusDefault} disabled={v.pay * x > v.has} /><b>{t}</b><span>{baht(v.pay * x)} · {v.pay * x > v.has ? 'เงินที่มีไม่พอจ่าย' : d}</span></label>)}</div>
          <p className="note">โบนัสเป็นเงินออกครั้งเดียว ขวัญดีขึ้นชั่วคราวราว 3 เดือนแล้วจางไป ส่วนการขึ้นเงินเดือนเป็นต้นทุนถาวรทุกเดือนต่อจากนี้ เดือนนี้ปรับแผนกลยุทธ์ได้โดยไม่เสียแต้มเวลา</p>
          <button className="pri" data-act="annualdo">ยืนยันงบปีหน้า</button>
        </>
      );
    case 'annualDone':
      return (
        <>
          <h2><span className="ptitle">เริ่มปีที่ {v.y}</span></h2>
          <p>ขึ้นเงินเดือน {v.r}% · โบนัส {v.b} เดือน ({baht(v.bonusAmt)}) · เงินเดือนรวมใหม่ {baht(v.newPay)}/เดือน</p>
          {v.lossBonus ? <p className="warn">ปีนี้ขาดทุนแต่จ่ายโบนัส ทีมดีใจ แต่เงินสดลดลงในช่วงที่บริษัทยังไม่มีกำไร</p> : null}
          {v.r === 0 ? <p className="warn">ไม่ขึ้นเงินเดือนเลย ขวัญกำลังใจลดลง และคนเก่งมีโอกาสถูกดึงตัวเร็วขึ้น</p> : null}
          <p className="note">ไปที่หน้ากลยุทธ์เพื่อทบทวนแผนปีหน้าได้เลย เดือนนี้ปรับแผนฟรี</p>
          <button className="pri" data-act="afterMonth">ต่อ</button>
        </>
      );
    case 'proposal':
      return <Proposal key={v.id} v={v} />;
    case 'month': {
      const pl = v.rev - v.cost, t = v.end?.tax;
      return (
        <>
          <h2><span className="ptitle">ปิดเดือน {v.m}</span></h2>
          {v.over ? <><p className="bad big">เกมจบ: จ่ายเงินเดือนไม่ได้</p><p>ดูรายการเดือนสุดท้ายด้านล่าง แล้วกดดูสรุปว่าเงินหายไปไหนตลอดทั้งเกม</p></> : null}
          <table><tbody>
            {v.lines.map(([l, a], i) => <tr key={i}><td>{l}</td><td className={a < 0 ? 'bad' : a > 0 ? 'ok' : ''}>{a ? baht(a) : ''}</td></tr>)}
            <tr><td><b>เงินสดเปลี่ยนแปลง</b></td><td><b className={v.net < 0 ? 'bad' : 'ok'}>{baht(v.net)}</b></td></tr>
            <tr><td><b>เงินสดคงเหลือ</b></td><td><b>{baht(v.cash)}</b></td></tr>
          </tbody></table>
          <p className="note">งบกำไรขาดทุนเดือนนี้: รายได้ตามงานที่ทำเสร็จ {baht(v.rev)} − ค่าใช้จ่าย {baht(v.cost)} = <b className={pl < 0 ? 'bad' : 'ok'}>{baht(pl)}</b> (ต่างจากเงินสดที่เปลี่ยนแปลง {baht(v.net)})</p>
          <p className={v.util < 50 ? 'warn' : ''}>Utilization เดือนนี้ {v.util}% ({v.busy} จาก {v.team} คนทำงานที่เก็บเงินลูกค้าได้)</p>
          {v.gov.length ? <p><GovResults rs={v.gov} /></p> : null}
          {v.end && t ? (
            <>
              <p className="ok big">ครบ {v.end.len} เดือน {v.end.name} อยู่รอด</p>
              <p>เงินสด {baht(v.cash)} · กำไรสะสม {baht(v.end.profit - (v.end.owed?.extra ?? 0))} · หนังสือรับรองผลงาน {v.end.refs} ฉบับ · คุณถือหุ้น {v.end.own}% · การ์ดความรู้ {v.end.cards}/{v.end.allCards}</p>
              {v.end.owed?.total ? <p className="warn">ภาษีและเงินนำส่งที่ยังไม่ได้จ่าย {baht(v.end.owed.total)}{v.end.owed.extra ? ` ในนี้เป็นเงินเพิ่มและค่าปรับ ${baht(v.end.owed.extra)} ซึ่งหักจากกำไรสะสมแล้ว` : ''}</p> : null}
              <p className="note">ภาษีเงินได้นิติบุคคล (คิดทีละปีตามขั้นบันได): ปีที่ปิดบัญชีแล้วรวม {baht(t.closed)}{t.open ? ` + ปีล่าสุดที่ยังไม่ปิด ประมาณ ${baht(t.open)}` : ''} · เครดิตภาษีหัก ณ ที่จ่ายที่ยังไม่ได้ใช้ {baht(t.credit)}</p>
            </>
          ) : null}
          <button className="pri" data-act="afterMonth">{v.over ? 'ดูสรุปจบเกม' : v.done ? 'ดูผล' : 'เริ่มเดือน ' + v.next}</button>
        </>
      );
    }
    case 'reflect':
      return (
        <>
          <p className="note">สะท้อนการตัดสินใจ · ประเมินจากกระบวนการคิด ไม่ใช่ผลลัพธ์</p>
          <h2><span className="ptitle">{v.title}</span></h2>
          <table><tbody>{v.dims.map(([n, x, t], i) => (
            <tr key={i}><td><b>{n}</b><br /><span className="note">{t}</span></td><td style={{ whiteSpace: 'nowrap', color: x === 2 ? 'var(--grn)' : x === 1 ? 'var(--yel)' : 'var(--red)' }}>{'●'.repeat(x)}{'○'.repeat(2 - x)}</td></tr>
          ))}</tbody></table>
          <p>คะแนนกระบวนการ <b>{v.score}/100</b>{v.why ? ` · เหตุผลของคุณ: "${v.why}"` : ' · คุณไม่ได้เขียนเหตุผลไว้'}</p>
          <p className="note">ผลที่จะออกมาต่อจากนี้มีโชคปนอยู่ การตัดสินใจที่ดีอาจออกผลร้ายได้ และกลับกัน</p>
          <button className="pri" data-act="cont">ดูผลลัพธ์</button>
        </>
      );
    case 'five':
      return (
        <>
          <p className="note">Strategy &amp; BI · Five Forces</p>
          <h2><span className="ptitle">{v.seg}: {v.sc}/100</span></h2>
          <table><tbody>
            <tr><td>แรง</td><td>คุณประเมิน</td><td>มุมมองผู้เชี่ยวชาญ</td></tr>
            {v.rows.map(([l, n, m, x, hit]) => <tr key={l}><td><b>{l}</b><br /><span className="note">{n}</span></td><td>{m}</td><td className={hit ? 'ok' : 'warn'}>{x}</td></tr>)}
          </tbody></table>
          <p>ความน่าสนใจของตลาด: <b>{v.attr <= 10 ? 'ค่อนข้างดี' : v.attr <= 12 ? 'ปานกลาง' : 'แข่งขันหนัก กำไรบาง'}</b> (ยิ่งแรงกดดันรวมสูง กำไรเฉลี่ยของตลาดยิ่งต่ำ)</p>
          <p className="note">มุมมองผู้เชี่ยวชาญเป็นการประเมินเชิงคุณภาพสำหรับ Software House ขนาดเล็กในไทย ใช้เทียบวิธีคิด ไม่ใช่คำตอบตายตัว</p>
          <Advisor card="porter5" />
          <button className="pri" data-act="close">ปิด</button>
        </>
      );
    case 'replan':
      return (
        <>
          <h2><span className="ptitle">ปรับแผนกลยุทธ์ v{v.v}</span></h2>
          <p className="note">แผนตั้งต้นจะไม่ถูกแก้ ฉบับใหม่จะถูกเก็บต่อท้าย</p>
          <PlanForm x={v.plan} strats={v.strats} />
          <label htmlFor="rpWhy">ทำไมต้องปรับ (อ้างอิงส่วนต่างจากแผนหรือเหตุการณ์ที่เกิดขึ้น)</label><textarea id="rpWhy" rows={3} />
          <div className="acts"><button className="pri" data-act="replando">บันทึกแผนใหม่ (2)</button><button data-act="close">ยกเลิก</button></div>
        </>
      );
    case 'okr':
      return (
        <>
          <p className="note">ไตรมาส {v.q} · ไม่ใช้แต้มเวลา</p>
          <h2><span className="ptitle">ตั้ง OKR ไตรมาสนี้</span></h2>
          <label htmlFor="okO">Objective (เป้าหมายเชิงคุณภาพ)</label><select id="okO">{v.objs.map((o) => <option key={o}>{o}</option>)}</select>
          <p className="note" style={{ marginTop: 10 }}>เลือก Key Result 2-3 ข้อ แล้วตั้งตัวเลขเอง ตามแนวของ Doerr เป้าที่ดีควรท้าทายจนทำได้ราว 60-70% ไม่ใช่ทำได้ 100% ทุกครั้ง</p>
          {v.krs.map((x) => (
            <label key={x.k} className="cand"><input type="checkbox" name="okr" value={x.k} /><div><b>{x.l}</b><br /><span className="note">ไตรมาสก่อน/ตอนนี้ {x.now} · เป้าแนะนำ {x.rec}</span><br /><input type="number" id={'okt-' + x.k} defaultValue={x.val} step={x.step} style={{ maxWidth: 200 }} /></div></label>
          ))}
          <h3 style={{ marginTop: 12 }}>KPI สุขภาพที่ต้องรักษาตลอด (ไม่ใช่ OKR)</h3>
          <table><tbody>{v.kpi.map(([l, x, c]) => <tr key={l}><td>{l}</td><td>{x}</td><td>เกณฑ์ {c}</td></tr>)}</tbody></table>
          <p className="note">OKR คือเรื่องที่อยากเปลี่ยนให้ดีขึ้น ส่วน KPI สุขภาพคือเรื่องที่ห้ามหลุด ถ้านำมาเป็น OKR จะได้ 100% ง่ายๆ และไม่ได้ผลักองค์กรไปข้างหน้า</p>
          <div className="acts"><button className="pri" data-act="okrdo">ตั้ง OKR</button><button data-act="close">ไว้ก่อน</button></div>
        </>
      );
    case 'setup1':
      return <SetupProfile v={v} nameMissing={nameMissing} />;
    case 'setup2':
      return <SetupPlan plan={v.plan} strats={v.strats} />;
    case 'setup3':
      return <SetupTeam v={v} />;
    case 'meet':
      return (
        <>
          <h2><span className="ptitle">ห้องประชุม: {v.who}</span></h2>
          <p className="note">{v.ai ? 'พิมพ์คำถามเองได้ ลูกค้าตอบด้วย AI และจะบอกข้อมูลเมื่อถามตรงจุด' : 'โหมดออฟไลน์: เลือกคำถามจากรายการ'} · ถามได้อีก {v.left} ข้อ</p>
          <MeetScene {...v.scene} />
          <div className="chat" id="chat">{v.turns.map((m, i) => <div key={i} className={'msg ' + m.r}>{m.t}</div>)}</div>
          {v.left > 0 ? (
            <>
              {v.deep?.length ? <><div className="note ok">คำถามเจาะลึกจากการศึกษาธุรกิจ (ได้ข้อมูลถึง 2 เรื่องต่อคำถาม)</div>
                <div className="chips deep">{v.deep.map((q) => <button key={q} className="sm" data-act="chip" data-q={q}>{q}</button>)}</div></> : null}
              <div className="note">{v.chips.length || v.deep?.length ? 'คำถามแนะนำ (กดเพื่อใช้)' : 'ถามครบทุกเรื่องแล้ว จบการประชุมได้เลย'}</div>
              <div className="chips">{v.chips.map((q, i) => <button key={i} className="sm" data-act="chip" data-q={q}>{q}</button>)}</div>
              {v.ai ? <form id="qf" className="row"><input id="qin" placeholder="พิมพ์คำถามถึงลูกค้า..." autoComplete="off" disabled={v.busy} /><button className="pri" style={{ flex: 'none' }} disabled={v.busy}>ถาม</button></form> : null}
            </>
          ) : null}
          <div className="acts" style={{ marginTop: 12 }}><button data-act="endmeet">จบการประชุม</button></div>
        </>
      );
    case 'meetEnd': {
      const [S, P, I, N, X] = v.spin;
      return (
        <>
          <h2><span className="ptitle">สรุปหลังประชุม</span></h2>
          <p>คำถามของคุณตามกรอบ SPIN: S {S} · P {P} · I {I} · N {N} · อื่นๆ {X}</p>
          <p>{I + N === 0 && v.missN ? 'ยังไม่ได้ถามผลกระทบ (I) และมูลค่า (N) ลูกค้าจึงยังไม่เห็นว่าทำไมต้องจ่ายแพง' : I + N ? 'ดีมาก คุณถามถึงผลกระทบหรือมูลค่า ซึ่งช่วยให้ตั้งราคาตามมูลค่าได้' : 'รู้ผลกระทบและมูลค่าจากการสืบธุรกิจแล้ว ใช้ตั้งราคาตามมูลค่าได้'}</p>
          {v.missN ? <p className="note">ยังไม่รู้ {v.missN} เรื่อง เช่น: {v.miss.join(', ')} (นัดประชุมเพิ่มได้)</p> : <p className="ok">ได้ข้อมูลครบทุกเรื่องแล้ว</p>}
          <button className="pri" data-act="close">กลับไปที่บริษัท</button>
        </>
      );
    }
    case 'slots':
      return (
        <>
          <h2><span className="ptitle">{v.mode === 'new' ? 'เลือกช่องสำหรับบริษัทใหม่' : 'สล็อตเซฟ'}</span></h2>
          <p className="note">มี {v.rows.length} ช่อง แต่ละช่องเก็บบริษัทแยกกัน เกมบันทึกอัตโนมัติลงช่องที่กำลังเล่น{v.mode === 'new' ? ' เลือกช่องว่างเพื่อเก็บบริษัทเดิมไว้' : ''}</p>
          {v.db ? null : <p className="warn">เปิดนอก claude.ai จึงบันทึกไม่ได้</p>}
          {v.msg ? <p className="bad" role="alert">{v.msg}</p> : null}
          <div className="slots">{v.rows.map((r) => <SlotRow key={r.n} {...r} mode={v.mode} db={v.db} />)}</div>
          <div className="acts"><button data-act="slotx">ปิด</button></div>
        </>
      );
    case 'slotWait':
      return (
        <>
          <h2><span className="ptitle">กำลังรอฐานข้อมูล</span></h2>
          <p role="status">กำลังบันทึกบริษัทเดิมและเปิดสล็อตที่เลือก ถ้าฐานข้อมูลไม่ตอบ เกมจะหยุดรอเองและเซฟเดิมยังอยู่</p>
          <div className="acts"><button data-act="slotx">ยกเลิก</button></div>
        </>
      );
    case 'slotConfirm': {
      const del = v.kind === 'del';
      return (
        <>
          <h2><span className="ptitle">{del ? 'ลบสล็อต ' + v.n + '?' : 'เขียนทับสล็อต ' + v.n + '?'}</span></h2>
          <p>{v.bad ? 'เซฟที่เสียในช่องนี้' : <>บริษัท <b>{v.name}</b> (เดือนที่ {v.month})</>} {del ? 'จะถูกลบถาวร' : 'จะถูกแทนที่ด้วยบริษัทใหม่ทันทีที่ก่อตั้งเสร็จ'} ย้อนกลับไม่ได้</p>
          <div className="acts"><button className="pri" data-act={del ? 'slotdelok' : 'slotnewok'} data-id={v.n}>{del ? 'ลบถาวร' : 'เขียนทับ'}</button><button data-act="slots">ยกเลิก</button></div>
        </>
      );
    }
    case 'slotStuck':
      return (
        <>
          <h2><span className="ptitle">ยังบันทึกบริษัทเดิมไม่ได้</span></h2>
          <p>ความคืบหน้าล่าสุดของ <b>{v.name}</b> (สล็อต {v.cur}) ยังไม่ถูกบันทึก ถ้าออกจากบริษัทนี้ตอนนี้จะเหลือแค่เซฟครั้งล่าสุดที่บันทึกสำเร็จ</p>
          <div className="acts">
            <button className="pri" data-act={v.act} data-id={v.n}>ลองบันทึกอีกครั้งแล้วไปต่อ</button>
            <button data-act={v.act} data-id={v.n} data-force="1">ไปต่อโดยทิ้งส่วนที่ยังไม่บันทึก</button>
            <button data-act="slotx">ยกเลิก</button>
          </div>
        </>
      );
    case 'newGame':
      return (
        <>
          <h2><span className="ptitle">ก่อตั้งบริษัทใหม่?</span></h2>
          <p>บริษัทปัจจุบัน {v.name} จะถูกแทนที่{v.db ? ' บันทึกการประชุมเดิมยังอยู่ในฐานข้อมูล' : ' และเกมนี้ไม่ได้บันทึกลงฐานข้อมูล จึงย้อนกลับไม่ได้'}</p>
          <div className="acts"><button className="pri" data-act="reset">เริ่มใหม่</button><button data-act="close">ยกเลิก</button></div>
        </>
      );
    case 'askEnd': {
      const s = useLegacy.getState().s, tax = s ? returnsDue(s) : [];
      return (
        <>
          <h2><span className="ptitle">{v.ap > 0 ? `ยังเหลือแต้มเวลา ${v.ap} แต้ม` : 'ยังมีแบบภาษีที่ค้างอยู่'}</span></h2>
          {tax.length ? <p className="warn">ยังไม่ได้ยื่นและจ่าย {[...new Set(tax.map((f) => TAX_FORMS[f.k].code))].join(', ')} ถ้าจบเดือนตอนนี้จะเลยกำหนด มีเงินเพิ่มและค่าปรับ <button className="sm" data-act="closego" data-id="finance">ไปยื่นแบบ</button></p> : null}
          <p>จบเดือนตอนนี้เลยไหม{v.ap > 0 ? ' แต้มที่เหลือจะหายไป' : ''}</p>
          <div className="acts"><button className="pri" id="yEnd">จบเดือน</button><button data-act="close">กลับไปทำต่อ</button></div>
        </>
      );
    }
    case 'howto':
      return (
        <>
          <div className="howpop"><Html html={v.html} /></div>
          <div className="acts"><button className="pri" data-act="howx">เข้าใจแล้ว</button></div>
        </>
      );
    case 'quiz':
      return (
        <>
          <p className="note">แบบทดสอบประจำเดือน · {QUIZ[v.c]}</p>
          <h2><span className="ptitle">คำถาม</span></h2>
          <p>{v.q}</p>
          {v.opts.map((t, i) => <button key={i} className="opt" data-act="qans" data-v={i}><b>{t}</b></button>)}
        </>
      );
    case 'quizAns':
      return (
        <>
          <h2><span className="ptitle">{v.ok ? 'ถูกต้อง' : 'ยังไม่ถูก'}</span></h2>
          <p>คำตอบ: <b>{v.a}</b></p>
          <div className="card"><h4>อธิบาย</h4><p>{v.ex}</p></div>
          <button className="pri" data-act="close">ปิด</button>
        </>
      );
    case 'doc':
      return <DocPaper co={v.co} sub={v.sub} t={v.t} b={v.b} />;
    case 'tor':
      return (
        <>
          <h2><span className="ptitle">อ่าน TOR</span></h2>
          {v.rows.map(([k, t], i) => <p key={i}><b>{k}:</b> {t}</p>)}
          {v.more ? <p className="note">TOR ยาวมาก อาจยังมีรายละเอียดในภาคผนวกที่ยังไม่ได้อ่าน</p> : null}
          <p className="note">เกมนับเวลาเป็นเดือนเต็ม งานที่เสร็จช้ากว่ากำหนดไม่เกิน 1 เดือนจึงยังไม่มีค่าปรับ สัญญาจริงคิดค่าปรับเป็นรายวันตั้งแต่วันแรกที่ช้า</p>
          <button className="pri" data-act="close">ปิด</button>
        </>
      );
    case 'bidPrep':
      return <BidPrep key={v.id} v={v} />;
    case 'propLost':
      return (
        <>
          <h2><span className="ptitle">ดีลหลุด</span></h2>
          <p>{v.who} ตัดสินใจไม่จ้าง</p>
          {v.why.length ? <><p className="note">สิ่งที่ฉุดข้อเสนอนี้:</p><ul className="note">{v.why.map((x) => <li key={x}>{x}</li>)}</ul></> : <p className="note">ข้อเสนอนี้ทำมาดีแล้ว แต่ลูกค้าเลือกรายอื่น ไม่มีข้อเสนอไหนชนะแน่นอน 100%</p>}
          <p>ข้อมูลภายหลัง: คู่แข่งที่ได้งาน ({v.rival}) เสนอราว {baht(v.compWin)}{v.price > v.compWin * 1.2 ? ' ต่ำกว่าคุณมาก ลูกค้ายังไม่เห็นว่าทำไมของคุณคุ้มกว่า' : v.price < v.compWin ? ' แพงกว่าคุณ แสดงว่าลูกค้าเลือกจากความมั่นใจหรือความเข้าใจปัญหา ไม่ใช่ราคา' : ''}</p>
          <button className="pri" data-act="close">รับทราบ</button>
        </>
      );
    case 'neg': {
      const g = legacyHelpers().mode() === 'guided', b = v.batna;
      return (
        <>
          <h2><span className="ptitle">{v.who} สนใจ แต่มีเงื่อนไข</span></h2>
          <div className="msg them">"{v.disc}"</div>
          <p className="note">ราคาที่เสนอ {baht(v.price)} · งวดเงิน {v.term}</p>
          {b ? (
            <div className="advice">
              <b>อำนาจต่อรองของคุณ (BATNA): <span className={b.lv === 'แข็ง' ? 'ok' : b.lv === 'อ่อน' ? 'bad' : 'warn'}>{b.lv}</span></b><br />
              ทางเลือกสำรองถ้าดีลนี้ไม่เกิด: งานอื่นในมือ (ถ่วงน้ำหนัก) {baht(b.others)} · Runway {b.rw.toFixed(1)} เดือน
              {b.cost ? <><br />ZOPA: ราคาต่ำสุดที่ไม่ขาดทุน (ต้นทุนตรง + ค่าใช้จ่ายส่วนกลาง) ≈ <b>{baht(b.res)}</b> · ราคาเสนอ {baht(v.price)} (GM {b.gm}) · ถ้าลด {b.askPct}% ตามที่ขอ เหลือ {baht(b.g15)} (GM {b.gm15}){b.g15 < b.res ? <> <b className="bad">ต่ำกว่าราคาต่ำสุด</b></> : null}</> : null}
            </div>
          ) : null}
          {v.opts.map(([o, l, r, h]) => (
            <button key={o} className="opt" data-act="neg" data-v={o}><b>{l}</b>{g ? <><span className={`risk ${RISK[r]}`}>ความเสี่ยง{r}</span><span className="hint">{h}</span></> : null}</button>
          ))}
          <Advisor card="batna" />
        </>
      );
    }
    case 'negWalk':
      return (
        <>
          <h2><span className="ptitle">ไม่รับงานที่ราคานี้</span></h2>
          <p>{v.lv === 'อ่อน' ? 'คุณถอยออกมาทั้งที่งานในมือน้อยและเงินสดบาง ต้องรีบหางานใหม่' : 'คุณรักษาราคาและเวลาของทีมไว้ให้งานที่คุ้มกว่า'}</p>
          <p className="note">BATNA {v.lv}: งานอื่นในมือ {baht(v.others)} · Runway {v.rw.toFixed(1)} เดือน</p>
          <button className="pri" data-act="close">รับทราบ</button>
        </>
      );
    case 'negLost':
      return (
        <>
          <h2><span className="ptitle">ดีลหลุด</span></h2>
          <p>ลูกค้ายังไม่เห็นว่าทำไมต้องจ่ายเท่านี้ เพราะคุณยังไม่ได้ทำให้เขาพูดถึงมูลค่าที่จะได้ (คำถามแบบ N)</p>
          <button className="pri" data-act="close">รับทราบ</button>
        </>
      );
    case 'signed':
      return (
        <>
          <h2><span className="ptitle">เซ็นสัญญาแล้ว</span></h2>
          <p>{v.msg}</p>
          <p>มูลค่าสัญญา {baht(v.price)} · งวดเงิน {v.term}</p>
          <p className="note">{WHT[v.wht]} ทุกครั้งที่จ่าย</p>
          <button className="pri" data-act="close">เริ่มงาน</button>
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
          <Options k={v.ek} opts={shownChoices(useLegacy.getState().s as GameState, v.ek, v.opts)} />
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
/** The advisor card opened inside the pop-up. */
let cardOpen: string | null = null;
/** Setup step 1 was sent on without a company name. */
let nameMissing = false;

/** The pop-up with its crash message; a new tick at each drawing tries a broken one again. */
let tick = 0;
const page = (v: ModalView) => <Guard where={`หน้าต่าง ${v.k}`} tick={++tick}><View v={v} /></Guard>;

/** Called by legacy modal() on every pop-up: drops the previous React view, then draws `v` in `el`. */
export function modal(el: HTMLElement | null, v?: ModalView) {
  root?.unmount();
  root = null; cur = null; cardOpen = null; nameMissing = false;
  onModal(el && v ? v.k : null, v?.k === 'quizAns' ? v.ok : undefined);
  if (!el || !v) return;
  root = createRoot(el); cur = v;
  const r = root;
  flushSync(() => r.render(page(v)));
}

/** Draw the open pop-up again from the current state; fields the player filled in stay. */
export function redraw() {
  if (!root || !cur) return;
  const r = root, v = cur;
  flushSync(() => r.render(page(v)));
}

/**
 * Show or hide a card inside the open pop-up when its advisor tip offers it. A new pop-up would
 * close the decision and lose what was filled in (review F8). False: open the card on its own.
 */
export function cardInline(id: string): boolean {
  if (!document.querySelector(`#modal.open .advice [data-act="card"][data-id="${id}"]`)) return false;
  cardOpen = cardOpen === id ? null : id;
  redraw();
  return true;
}

/**
 * Wait for the DB while a pop-up is open: after half a second `show` says so. 'gone' = the player
 * closed that notice, so the work must not go on (review F6).
 */
export async function waiting<T>(show: () => void, work: Promise<T>): Promise<T | 'gone'> {
  const open = () => !!document.getElementById('modal')?.classList.contains('open');
  let shown = false;
  const t = setTimeout(() => { if (open()) { show(); shown = true; } }, 500);
  try { const v = await work; return shown && !open() ? 'gone' : v; } finally { clearTimeout(t); }
}

/** Legacy setup step 1 without a name: show the error, then focus the name field. */
export function setupNameMissing() {
  if (!root || !cur) return;
  nameMissing = true;
  redraw();
  const el = document.getElementById('sName');
  el?.focus(); el?.scrollIntoView?.({ block: 'center' });
}
