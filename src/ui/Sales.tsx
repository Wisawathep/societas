// Sales screen (legacy renderSales): deal count and value per pipeline stage, sales metrics,
// and the SPIN/MEDDPICC requirement analysis of deals in discovery.
import { legacyHelpers, useGame } from '../store/bridge';
import { baht } from './format';
import { meddpicc } from '../engine/sales';
import { sigSum } from '../engine/reputation';
import type { Client } from '../engine/projects';
import { DomainBook } from './Domain';
import { ClientAvatar } from './Portraits';

/* eslint-disable @typescript-eslint/no-explicit-any */
const STAGES: [string, string][] = [['lead', 'New Lead'], ['qual', 'Qualified'], ['met', 'Discovery'], ['proposed', 'Proposal'], ['tor', 'TOR ภาครัฐ'], ['prep', 'เตรียมซอง'], ['bid', 'ยื่นซองแล้ว'], ['won', 'Won'], ['lost', 'Lost / No-Go']];
const pct = (a: number, b: number) => (b ? Math.round(a / b * 100) : 0);

interface Deal { id: string; stage: string; price?: number; nogo?: boolean; wonM?: number; cm?: number; facts?: string[]; meet?: number }

const SPIN: [string, string][] = [['S', 'Situation: สภาพปัจจุบัน'], ['P', 'Problem: ปัญหา'], ['I', 'Implication: ผลกระทบ'], ['N', 'Need-payoff: มูลค่า']];
const MEDD: [string, string, string][] = [
  ['M', 'Metrics', 'ตัวเลขผลลัพธ์ที่ลูกค้าอยากได้'], ['E', 'Economic buyer', 'คนอนุมัติเงิน'], ['D', 'Decision criteria', 'เกณฑ์ที่ใช้เลือกผู้ขาย'],
  ['D', 'Decision process', 'ขั้นตอนและกำหนดเวลาตัดสินใจ'], ['P', 'Paper process', 'สัญญา เอกสาร การเบิกจ่าย'], ['I', 'Identify pain', 'ปัญหาที่เจ็บจริง'],
  ['C', 'Champion', 'คนในองค์กรที่อยากให้เราชนะ'], ['C', 'Competition', 'รู้ว่าแข่งกับใคร'],
];
interface Fact { s: string; k: string; v: string }

/** What Discovery found about one client, by SPIN, plus the MEDDPICC checklist (legacy reqHTML, meddHTML). */
export function Requirement({ d, c, five, guided }: { d: Deal; c: Client & { facts: Record<string, Fact> }; five: Record<string, unknown>; guided: boolean }) {
  const F = c.facts, ks = Object.keys(F), f = d.facts || [];
  const M = meddpicc(d, c, five), corp = c.type === 'priv' && c.budget >= 900000;
  return (
    <div className="deal">
      <div className="dhd"><ClientAvatar c={c} id={d.id} w={70} h={84} /><h3>{c.name}</h3></div>
      <div className="grid2">
        {SPIN.map(([k, l]) => {
          const all = ks.filter((x) => F[x]!.s === k), kn = all.filter((x) => f.includes(x));
          return (
            <div key={k}>
              <b>{l}</b> <span className="note">{kn.length}/{all.length}</span>
              {kn.length ? kn.map((x) => <div className="note" key={x}>• {F[x]!.k}: {F[x]!.v}</div>) : <div className="note">ยังไม่รู้</div>}
            </div>
          );
        })}
      </div>
      <div className="medd">
        <b>MEDDPICC {M.filter(Boolean).length}/8</b>{' '}
        {MEDD.map(([l, n, t], i) => <span key={i} className={`mchip ${M[i] ? 'ok' : ''}`} title={n + ': ' + t}>{l} {M[i] ? '✓' : '?'}</span>)}
        <div className="note">ผู้มีส่วนในการซื้อ: ผู้ติดต่อ {c.who || '-'} · ผู้อนุมัติเงิน {f.includes('dm') ? 'รู้แล้ว' : <b className="warn">ยังไม่รู้</b>} · Champion {M[6] ? 'มีแล้ว' : 'ยังไม่มี'}{corp ? ' · ฝ่ายจัดซื้อ (ผู้คัดกรอง) เทียบราคา 3 ราย' : ''}{String(c.type).startsWith('gov') ? ' · คณะกรรมการตามระเบียบพัสดุ' : ''}</div>
        {guided ? <div className="note">ยังขาด: {MEDD.filter((_, i) => !M[i]).map((x) => x[1]).join(', ') || 'ครบแล้ว'}</div> : null}
      </div>
      <p className="note">{F.dm && !f.includes('dm') ? 'ยังไม่รู้ว่าใครอนุมัติเงิน (MEDDIC: Economic buyer) · ' : ''}{F.pain && !f.includes('pain') ? 'ยังไม่รู้ Pain จริง ขอบเขตที่ตรงใจลูกค้าจะยังไม่ปรากฏ · ' : ''}{f.length >= ks.length ? 'ข้อมูลครบ พร้อมทำ Proposal' : ''}</p>
    </div>
  );
}

export function Sales() {
  const s = useGame();
  const H = legacyHelpers();
  if (!s?.profile || H.view() !== 'sales') return null;
  const deals = s.deals as unknown as Deal[], C = (id: string) => H.client(id);
  const cn = STAGES.map(([k, l]) => {
    const ds = deals.filter((d) => d.stage === k && C(d.id));
    return [l, ds.length, ds.reduce((a, d) => a + (d.price || C(d.id).budget), 0)] as const;
  });
  const mx = Math.max(1, ...cn.map((x) => x[1]));
  const won = deals.filter((d) => d.stage === 'won'), lost = deals.filter((d) => d.stage === 'lost' && !d.nogo);
  const wr = won.length + lost.length ? pct(won.length, won.length + lost.length) : null;
  const avg = won.length ? won.reduce((a, d) => a + (d.price || 0), 0) / won.length : 0;
  const cyc = won.filter((d) => d.wonM && d.cm).map((d) => d.wonM! - d.cm! + 1);
  const wv = H.wPipe(), rev = (H.plan() as any).rev, cov = rev ? wv / rev : 0;
  const open = deals.filter((d) => ['qual', 'met', 'proposed'].includes(d.stage) && C(d.id) && C(d.id).facts);
  return (
    <>
      <section className="pan">
        <h2><span className="ptitle">Sales Pipeline</span> <span className="note">จำนวนดีลและมูลค่าในแต่ละขั้น</span></h2>
        {cn.map(([l, n, v]) => (
          <div className="rbar w" key={l}><span>{l}</span><i style={{ width: `${n / mx * 100}%` }} /><span>{n} · {baht(v)}</span></div>
        ))}
        <div className="kv" style={{ marginTop: 12 }}>
          <div><span>Pipeline ถ่วงน้ำหนัก</span><b>{baht(wv)}</b></div>
          <div><span>เทียบเป้ารายได้ต่อเดือน</span><b className={cov < 2 ? 'warn' : ''}>{cov.toFixed(1)} เท่า</b></div>
          <div><span>อัตราชนะ</span><b>{wr == null ? '-' : wr + '%'}</b></div>
          <div><span>มูลค่าเฉลี่ยต่อดีล</span><b>{won.length ? baht(avg) : '-'}</b></div>
          <div><span>รอบการขายเฉลี่ย</span><b>{cyc.length ? (cyc.reduce((a, b) => a + b, 0) / cyc.length).toFixed(1) + ' เดือน' : '-'}</b></div>
          <div><span>ลูกค้าติดต่อเข้ามาเอง (3 เดือน)</span><b>{sigSum(s, 'inb', 3)} ราย</b></div>
        </div>
        <p className="note">Pipeline ถ่วงน้ำหนัก = มูลค่าดีลแต่ละขั้น × โอกาสปิดของขั้นนั้น</p>
        <button className="sm" data-act="card" data-id="pipeline">หลักคิด</button>
      </section>
      <section className="pan">
        <h2><span className="ptitle">วิเคราะห์ Requirement</span> <span className="note">ข้อมูลจาก Discovery แยกตาม SPIN</span></h2>
        {open.length ? open.map((d, i) => <Requirement key={i} d={d} c={C(d.id)} five={(s.five as Record<string, unknown>) || {}} guided={H.mode() === 'guided'} />) : <p className="note">ยังไม่มีดีลที่อยู่ระหว่าง Discovery</p>}
        <button className="sm" data-act="card" data-id="spin">หลักคิด SPIN</button>
      </section>
      <DomainBook />
    </>
  );
}
