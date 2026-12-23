// e-Bidding results announced at month end: drawn in the month summary and sent as the e-GP mail.
// Legacy govResult returns one GovResult per decided bid.
import { Fragment, type ReactNode } from 'react';
import { CFG } from '../engine/config';
import { baht } from './format';

export type GovResult =
  | { k: 'blk'; name: string }
  | { k: 'noref'; name: string; reqV: number }
  | { k: 'tech'; name: string; q: number }
  | { k: 'over'; name: string; price: number; budget: number }
  | { k: 'won'; name: string; sme: boolean; score: number; n: number; pb: number; jv: boolean; price: number; mig: boolean; hid: number; /** Taken off in the negotiation when the bid was above the budget. */ cut?: number }
  | { k: 'lost'; name: string; score: number; best: number; rival: string; pass: number; n: number; smeMiss: boolean };

/** A piece of a result: plain text, a line break, or text in <b>/<span> with a class. */
type Seg = string | 'br' | [tag: 'b' | 'span', text: string, cls?: string];

function segs(r: GovResult): Seg[] {
  switch (r.k) {
    case 'blk': return [`${r.name}: บริษัทของคุณ `, ['b', 'ไม่ผ่านคุณสมบัติ'], ' เพราะอยู่ในบัญชีผู้ทิ้งงาน'];
    case 'noref': return [`${r.name}: บริษัทของคุณ `, ['b', 'ไม่ผ่านคุณสมบัติ'], ` เพราะไม่มีหนังสือรับรองผลงานสัญญาเดียวถึง ${baht(r.reqV)} ตาม TOR`];
    case 'tech': return [`${r.name}: `, ['b', 'ไม่ผ่านเกณฑ์เทคนิค', 'bad'], ` ข้อเสนอได้ ${r.q.toFixed(0)} คะแนน ต่ำกว่าขั้นต่ำ ${CFG.TECH_PASS} จึงไม่ถูกนำราคามาพิจารณา (อ่าน TOR ให้ครบ ทุ่มเวลาเขียนข้อเสนอ และมี SA/PM ช่วย)`];
    case 'over': return [`${r.name}: `, ['b', 'ไม่ได้งาน', 'bad'], ` ราคา ${baht(r.price)} สูงกว่าวงเงิน ${baht(r.budget)} เกิน 10% หน่วยงานรับราคานี้ไม่ได้`];
    case 'won': return [
      `${r.name}: `, ['b', 'ชนะ', 'ok'],
      ` ${r.sme ? 'ด้วยสิทธิ SME (ราคาสูงกว่ารายใหญ่ไม่เกิน 10%)' : 'คะแนนคุณ ' + r.score.toFixed(1) + ' สูงสุดจาก ' + r.n + ' ราย'} · วางหลักประกันสัญญา ${baht(r.pb)} ${r.jv ? ' · ส่วนของคุณหลังแบ่งพาร์ทเนอร์ ' + baht(r.price) : ' · ยื่นเองในนามบริษัท ได้เต็มมูลค่า'}`,
      ...(r.cut ? ['br', ['span', `ราคาที่เสนอสูงกว่าวงเงิน หน่วยงานต่อรองลง ${baht(r.cut)} ให้เหลือเท่าวงเงิน`, 'warn']] as Seg[] : []),
      ...(r.mig ? ['br', ['span', `หมายเหตุ: ภาคผนวกที่คุณไม่ได้อ่านกำหนดให้ย้ายเอกสารเก่า 10 ปี งานเพิ่มอีก ${r.hid} แต้มงาน`, 'warn']] as Seg[] : []),
    ];
    case 'lost': return [
      `${r.name}: `, ['b', 'ไม่ชนะ', 'bad'],
      ` คะแนนคุณ ${r.score.toFixed(1)} ผู้ชนะได้ ${r.best.toFixed(1)} (${r.rival}) · ผ่านเกณฑ์เทคนิค ${r.pass}/${r.n} ราย`,
      ...(r.smeMiss ? [' · ', ['span', 'ราคาคุณอยู่ในช่วงสิทธิ SME แต่ใช้สิทธิไม่ได้ เพราะสัญญารัฐสะสมปีนี้จะเกิน 500 ล้านบาท', 'warn']] as Seg[] : []),
    ];
  }
}

/** The results, one per line. */
export function GovResults({ rs }: { rs: GovResult[] }) {
  const out: ReactNode[] = [];
  rs.forEach((r, i) => {
    if (i) out.push(<br key={'r' + i} />);
    segs(r).forEach((s, j) => {
      const key = i + '.' + j;
      if (s === 'br') out.push(<br key={key} />);
      else if (typeof s === 'string') out.push(<Fragment key={key}>{s}</Fragment>);
      else { const [T, t, c] = s; out.push(<T key={key} className={c}>{t}</T>); }
    });
  });
  return <>{out}</>;
}

/** The same results as plain text for the e-GP mail (one line per result). */
export const govText = (rs: GovResult[]) =>
  rs.map((r) => segs(r).map((s) => (s === 'br' ? '\n' : typeof s === 'string' ? s : s[1])).join('')).join('\n').replace(/\u00a0/g, ' '); // stored in the save: plain spaces
