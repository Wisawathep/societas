// The tax desk on the finance screen: the month's returns, and the five steps to file and pay one
// (papers, form, submit online, pay at the bank, receipt). Rules: src/engine/taxfile.ts.
import { useState, type ReactNode } from 'react';
import { legacyHelpers, useGame } from '../store/bridge';
import { mLab } from '../engine/calendar';
import type { GameState } from '../engine/state';
import {
  AGENCY, COLLECT_AFTER, OFFICE_FEE, TAX_FORMS, checkDocs, checkForm, filingDocs, filingPeriod, filingTotal, formFields, lateCharges, openReturns,
  payReturn, setFiler, submitReturn, taxDesk, usesDocs, type Agency, type Filing, type PayError, type TaxDoc,
} from '../engine/taxfile';
import { baht } from './format';

const STEPS = ['รวมเอกสาร', 'กรอกแบบ', 'ตรวจทานและยื่น', 'จ่ายที่ธนาคาร', 'เก็บใบเสร็จ'];
/** "12,345" -> 12345; undefined when empty or not a number. */
const parse = (x: string | undefined) => { const t = (x ?? '').replace(/[,\s฿]/g, ''); return t && Number.isFinite(Number(t)) ? Number(t) : undefined; };
const spaced = (code: string) => code.replace(/(\d{5})(?=\d)/g, '$1 ');

function Steps({ at }: { at: number }) {
  return <ol className="txsteps">{STEPS.map((t, i) => <li key={t} className={i < at ? 'done' : i === at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}><b>{i + 1}</b>{t}</li>)}</ol>;
}

/** Amounts written on a paper. */
function DocNumbers({ d }: { d: TaxDoc }) {
  const R: [string, number][] = [['ยอดก่อนภาษี', d.a], ...(d.v != null ? [['VAT', d.v] as [string, number]] : []), ...(d.w != null ? [['หักภาษี', d.w] as [string, number]] : []), ...(d.more ?? [])];
  return <span className="note">{R.map(([l, v]) => `${l} ${baht(v)}`).join(' · ')}</span>;
}

const Rows = ({ rows }: { rows: [string, ReactNode][] }) => <table className="txrows"><tbody>{rows.map(([l, v]) => <tr key={l}><td>{l}</td><td>{v}</td></tr>)}</tbody></table>;

/** What the income tax returns are filled from: the accounts, not single papers. */
function CitPapers({ f }: { f: Filing }) {
  const x = f.f, half = f.k === 'pnd51';
  if (x.pf == null) return <p>ยอดภาษีจากงบที่ปิดไว้ก่อนเริ่มใช้ระบบยื่นเอง: <b>{baht(x.tax ?? 0)}</b></p>;
  const pf = x.pf ? baht(half ? x.pf / 2 : x.pf) : 'ขาดทุนหรือเท่าทุน';
  return (
    <Rows rows={[
      [half ? 'งบ 6 เดือนแรก: กำไรสุทธิ (คาดว่าครึ่งปีหลังเท่ากัน)' : 'งบการเงินทั้งปี: กำไรสุทธิทางภาษี (บวกกลับค่าปรับภาษีแล้ว)', pf],
      ['ขาดทุนสะสมยกมาไม่เกิน 5 ปี', baht(x.loss ?? 0)],
      ['อัตราภาษีของบริษัท', x.sme ? 'SME: 300,000 แรกยกเว้น ส่วนถึง 3 ล้าน 15% เกินนั้น 20%' : '20% ของกำไรทั้งหมด'],
      ['หนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ) ที่ยังไม่ได้ใช้', baht(x.wht ?? 0)],
      ...(x.p51 != null ? [['ใบเสร็จ ภ.ง.ด.51', baht(x.p51)] as [string, ReactNode]] : []),
    ]} />
  );
}

function LateRows({ f }: { f: Filing }) {
  const x = lateCharges(f);
  if (!f.late) return null;
  return <p className="warn">เลยกำหนด {f.late} เดือน: เงินเพิ่ม {baht(x.surcharge)}{x.penalty ? ` · เบี้ยปรับ ${baht(x.penalty)}` : ''}{x.fine ? ` · ค่าปรับอาญา ${baht(x.fine)}` : ''} ค้างครบ {COLLECT_AFTER} เดือนจะถูกอายัดบัญชีและหักเงินเอง</p>;
}

/** Steps 1-3: pick the papers, fill the boxes, read it again and submit. */
function FileReturn({ s, f, onDone }: { s: GameState; f: Filing; onDone(): void }) {
  const T = TAX_FORMS[f.k], A = AGENCY[T.agency], docs = usesDocs(f), D = filingDocs(s, f);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<ReactNode>(null);
  const [bad, setBad] = useState<string[]>([]);
  const [sure, setSure] = useState(false);
  const go = (n: number) => { setStep(n); setMsg(null); setBad([]); setSure(false); };
  const nums = Object.fromEntries(formFields(f).map(([k]) => [k, parse(vals[k])]));

  const next1 = () => {
    if (!docs) return go(1);
    const r = checkDocs(s, f, picked);
    if (!r.wrong.length && !r.missing) return go(1);
    setMsg(<>{r.wrong.map(([d, why]) => <span key={d.id}><b>{d.t} ({d.l}):</b> {why}<br /></span>)}{r.missing ? <span>ยังขาดเอกสารของแบบนี้อีก {r.missing} ใบ</span> : null}</>);
  };
  const next2 = () => {
    const e = checkForm(f, nums);
    setBad(e);
    if (e.length) return setMsg(`ตัวเลข ${e.length} ช่องยังไม่ตรงกับเอกสาร ตรวจช่องที่มีกรอบแดงอีกครั้ง`);
    go(2);
  };
  const submit = () => {
    const r = submitReturn(s, f.id, nums);
    if (!r) return setMsg('ยื่นไม่สำเร็จ กลับไปตรวจตัวเลขอีกครั้ง');
    legacyHelpers().commit(r.st === 'paid' ? `ยื่น ${T.code} ของ ${filingPeriod(f)} แล้ว ไม่มียอดต้องจ่าย` : `ยื่น ${T.code} ของ ${filingPeriod(f)} แล้ว ต้องนำ Pay-in Slip ไปจ่าย ${baht(filingTotal(f))}`);
    if (r.st === 'paid') onDone();
  };
  return (
    <>
      <Steps at={step} />
      {step === 0 ? (
        <>
          <p>{T.why}</p>
          {docs ? (
            <>
              <h3>เลือกเอกสารที่ใช้กับ {T.code}</h3>
              <p className="note">แฟ้มเอกสารของ {filingPeriod(f)} มีทั้งใบที่ใช้และไม่ใช้กับแบบนี้</p>
              {D.map((d) => (
                <label className="txdoc" key={d.id}>
                  <input type="checkbox" checked={picked.includes(d.id)} onChange={(e) => { setPicked(e.target.checked ? [...picked, d.id] : picked.filter((x) => x !== d.id)); setMsg(null); }} />
                  <span><b>{d.t}</b> {d.l}<br /><DocNumbers d={d} /></span>
                </label>
              ))}
            </>
          ) : <><h3>เอกสารประกอบ</h3><CitPapers f={f} /></>}
        </>
      ) : step === 1 ? (
        <>
          <h3>กรอกแบบ {T.code} ใน {A.site}</h3>
          <details className="more" open><summary>เอกสารที่เตรียมไว้</summary>{docs ? D.filter((d) => picked.includes(d.id)).map((d) => <p key={d.id}><b>{d.t}</b> {d.l}<br /><DocNumbers d={d} /></p>) : <CitPapers f={f} />}
            {f.k === 'pp30' ? <p><b>แบบเดือนก่อน</b><br /><span className="note">ภาษีที่ชำระเกินยกมา {baht(f.f.carry ?? 0)}</span></p> : null}</details>
          <div className="txform">
            {formFields(f).map(([k, l, h]) => (
              <div key={k}>
                <label htmlFor={`tx-${k}`}>{l}</label>
                <input id={`tx-${k}`} inputMode="decimal" autoComplete="off" value={vals[k] ?? ''} aria-invalid={bad.includes(k) || undefined} aria-describedby={`txh-${k}`}
                  onChange={(e) => { setVals({ ...vals, [k]: e.target.value }); setBad(bad.filter((x) => x !== k)); }} />
                <span className="note" id={`txh-${k}`}>{h}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <>
          <h3>ตรวจทานก่อนยื่น</h3>
          <Rows rows={[...formFields(f).map(([k, l]) => [l, k === 'n' ? String(nums[k]) : baht(nums[k] ?? 0)] as [string, ReactNode]), ['ภาษีที่ต้องชำระ', <b key="t">{baht(f.amt)}</b>], ...(f.late ? [['รวมเงินเพิ่มและค่าปรับ', <b key="l">{baht(filingTotal(f))}</b>] as [string, ReactNode]] : [])]} />
          <LateRows f={f} />
          <label className="txdoc"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /><span>ข้าพเจ้าขอรับรองว่ารายการที่แสดงในแบบนี้ถูกต้องและเป็นความจริง</span></label>
        </>
      )}
      {msg ? <div className="warn" role="alert">{msg}</div> : null}
      <div className="acts">
        {step === 0 ? <button className="pri" onClick={next1}>{docs ? 'ใช้เอกสารชุดนี้' : 'ไปกรอกแบบ'}</button>
          : step === 1 ? <button className="pri" onClick={next2}>ไปตรวจทาน</button>
            : <button className="pri" disabled={!sure} onClick={submit}>ยื่นแบบออนไลน์</button>}
        {step ? <button onClick={() => go(step - 1)}>ย้อนกลับ</button> : null}
      </div>
    </>
  );
}

const PAY_ERR: Record<PayError, string> = {
  agency: 'เลือกหน่วยงานผู้รับเงินไม่ตรงกับ Pay-in Slip', code: 'ไม่พบรหัสควบคุมนี้ ตรวจเลข 15 หลักอีกครั้ง',
  amount: 'ยอดเงินไม่ตรงกับ Pay-in Slip ธนาคารไม่รับจ่ายบางส่วนหรือเกินยอด', cash: 'เงินในบัญชีไม่พอ แบบที่ยื่นแล้วยังไม่จ่ายนับว่ายังค้างอยู่ หาเงินเข้าแล้วกลับมาจ่ายก่อนจบเดือน',
};

/** Step 4: the Pay-in Slip and the bank. */
function PayReturn({ s, f, onDone }: { s: GameState; f: Filing; onDone(): void }) {
  const T = TAX_FORMS[f.k], A = AGENCY[T.agency], tot = filingTotal(f);
  const [way, setWay] = useState<'' | 'qr' | 'net'>('');
  const [agency, setAgency] = useState('');
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState('');
  const [same, setSame] = useState(false);
  const [err, setErr] = useState('');
  const pay = () => {
    const e = way === 'qr' ? payReturn(s, f.id, { agency: T.agency, code: f.code!, amount: tot }) : payReturn(s, f.id, { agency: agency as Agency, code, amount: parse(amount) ?? 0 });
    if (e) return setErr(PAY_ERR[e]);
    legacyHelpers().commit(`จ่าย ${T.code} ของ ${filingPeriod(f)} ${baht(tot)} ได้ใบเสร็จแล้ว`, T.card);
    onDone();
  };
  const choose = (w: 'qr' | 'net') => { setWay(w); setErr(''); setSame(false); };
  return (
    <>
      <Steps at={3} />
      <div className="paper txslip">
        <div className="phd"><b>Pay-in Slip</b><span>{A.name}</span></div>
        <Rows rows={[['ผู้เสียภาษี', String(s.profile?.name ?? '')], ['แบบ', `${T.code} ของ ${filingPeriod(f)}`], ['รหัสควบคุม', <b key="c" className="txcode">{spaced(f.code!)}</b>], ['ยอดที่ต้องชำระ', <b key="a">{baht(tot)}</b>], ['ชำระภายใน', f.late ? 'เลยกำหนดแล้ว' : `วันที่ ${T.online} ${mLab(f.due)}`]]} />
        <p className="pnote">เอกสารจำลองเพื่อการเรียนรู้</p>
      </div>
      <LateRows f={f} />
      <p>ยื่นแบบแล้ว แต่ยังไม่ถือว่าเสร็จจนกว่าจะจ่ายเงิน เงินในบัญชีบริษัทตอนนี้ {baht(s.cash)}</p>
      <h3>เลือกช่องทางของธนาคาร</h3>
      <div className="acts">
        <button aria-pressed={way === 'qr'} className={way === 'qr' ? 'pri' : ''} onClick={() => choose('qr')}>สแกน QR ในแอปธนาคาร</button>
        <button aria-pressed={way === 'net'} className={way === 'net' ? 'pri' : ''} onClick={() => choose('net')}>Internet Banking</button>
      </div>
      {way === 'qr' ? (
        <>
          <Rows rows={[['ผู้รับเงิน', A.name], ['รหัสควบคุม', spaced(f.code!)], ['ยอดเงิน', baht(tot)]]} />
          <label className="txdoc"><input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} /><span>ตรวจแล้วว่าผู้รับเงิน รหัสควบคุม และยอดเงินตรงกับ Pay-in Slip</span></label>
        </>
      ) : way === 'net' ? (
        <div className="txform">
          <div><label htmlFor="tx-ag">หน่วยงานผู้รับชำระ</label><select id="tx-ag" value={agency} onChange={(e) => setAgency(e.target.value)}><option value="">เลือกหน่วยงาน</option>{Object.entries(AGENCY).map(([k, a]) => <option key={k} value={k}>{a.name}</option>)}</select></div>
          <div><label htmlFor="tx-code">รหัสควบคุม 15 หลัก</label><input id="tx-code" inputMode="numeric" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} /></div>
          <div><label htmlFor="tx-amt">ยอดเงิน (บาท)</label><input id="tx-amt" inputMode="decimal" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
        </div>
      ) : null}
      {err ? <div className="warn" role="alert">{err}</div> : null}
      {way ? <div className="acts"><button className="pri" disabled={way === 'qr' ? !same : !agency || !code || !amount} onClick={pay}>ยืนยันการโอนเงิน</button></div> : null}
    </>
  );
}

function Receipt({ s, f }: { s: GameState; f: Filing }) {
  const T = TAX_FORMS[f.k], r = f.rc!;
  return (
    <details className="more"><summary>{T.code} ของ {filingPeriod(f)} · {r.tot ? `จ่าย ${baht(r.tot)}` : 'ไม่มียอดต้องจ่าย'}</summary>
      <Rows rows={[['เลขที่ใบเสร็จ', r.no], ['ผู้รับเงิน', AGENCY[T.agency].name], ['ผู้เสียภาษี', String(s.profile?.name ?? '')], ['จ่ายเมื่อ', mLab(r.m)], ['ภาษีหรือเงินสมทบ', baht(f.amt)], ...(r.extra ? [['เงินเพิ่ม เบี้ยปรับ ค่าปรับ', baht(r.extra)] as [string, ReactNode]] : [])]} />
    </details>
  );
}

export function TaxDesk() {
  const s = useGame();
  const [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  if (!s?.profile) return null;
  const d = taxDesk(s), F = openReturns(s), office = d?.by === 'office', cur = office || s.over ? undefined : F.find((f) => f.id === open);
  const paid = (d?.list ?? []).filter((f) => f.st === 'paid').slice(-12).reverse(), last = paid.find((f) => f.id === done);
  const filer = (by: 'self' | 'office') => { setFiler(s, by); setOpen(null); setDone(null); legacyHelpers().commit(by === 'office' ? `จ้างสำนักงานบัญชียื่นภาษีแทน เดือนละ ${baht(OFFICE_FEE)}` : 'กลับมายื่นและจ่ายภาษีเอง'); };
  return (
    <section className="pan" id="taxdesk">
      <h2><span className="ptitle">ยื่นภาษีและประกันสังคม</span></h2>
      {cur ? (
        <div key={cur.id + cur.st}>
          <h3>{TAX_FORMS[cur.k].code} {TAX_FORMS[cur.k].name} · {filingPeriod(cur)}</h3>
          {cur.st === 'todo' ? <FileReturn s={s} f={cur} onDone={() => { setOpen(null); setDone(cur.id); }} /> : <PayReturn s={s} f={cur} onDone={() => { setOpen(null); setDone(cur.id); }} />}
          <button className="sm txback" onClick={() => setOpen(null)}>กลับไปรายการแบบ</button>
        </div>
      ) : (
        <>
          {last ? <div role="status"><Steps at={5} /><p className="ok">{TAX_FORMS[last.k].code} เสร็จแล้ว ใบเสร็จเลขที่ {last.rc!.no} อยู่ในแฟ้มด้านล่าง</p></div> : null}
          {F.length ? (
            <div className="scroll"><table><tbody>
              <tr><td>แบบ</td><td>กำหนดยื่นออนไลน์</td><td>ยอด</td><td></td></tr>
              {F.map((f) => {
                const T = TAX_FORMS[f.k];
                return (
                  <tr key={f.id}>
                    <td><b>{T.code}</b> ของ {filingPeriod(f)}<br /><span className="note">{T.name}</span></td>
                    <td>{f.late ? <span className="bad">เลยกำหนด {f.late} เดือน</span> : <>วันที่ {T.online} {mLab(f.due)}{T.paper !== T.online ? <><br /><span className="note">ยื่นกระดาษวันที่ {T.paper}</span></> : null}{T.note ? <><br /><span className="note">{T.note}</span></> : null}</>}</td>
                    <td>{f.st === 'filed' || f.late ? baht(filingTotal(f)) : <span className="note">รู้เมื่อกรอกแบบ</span>}</td>
                    <td>{office || s.over ? null : <button className={`sm${f.late ? ' pri' : ''}`} onClick={() => { setOpen(f.id); setDone(null); }}>{f.st === 'filed' ? 'จ่ายเงิน' : 'เริ่มยื่น'}</button>}</td>
                  </tr>
                );
              })}
            </tbody></table></div>
          ) : <p className="note">{paid.length ? 'เดือนนี้ยื่นและจ่ายครบแล้ว' : 'ยังไม่มีแบบที่ต้องยื่น แบบของเดือนนี้จะมาหลังจบเดือน'}</p>}
          {office ? <p className="note">สำนักงานบัญชียื่นและจ่ายจากบัญชีบริษัทให้ตอนจบเดือน ค่าบริการเดือนละ {baht(OFFICE_FEE)}</p>
            : <p className="note">เกมไม่นับวัน ยื่นและจ่ายก่อนกดจบเดือนถือว่าทันกำหนด ไม่ใช้แต้มเวลา ถ้าเดือนปิดก่อนจะมีเงินเพิ่มและค่าปรับ</p>}
          {paid.length ? <><h3>แฟ้มใบเสร็จ</h3>{paid.map((f) => <Receipt key={f.id} s={s} f={f} />)}</> : null}
          <div className="acts">
            {s.over ? null : office ? <button className="sm" id="txSelf" onClick={() => filer('self')}>กลับมายื่นเอง</button> : <button className="sm" id="txOffice" onClick={() => filer('office')}>จ้างสำนักงานบัญชียื่นแทน (เดือนละ {baht(OFFICE_FEE)})</button>}
            <button className="sm" data-act="card" data-id="pnd">หลักคิด</button>
          </div>
        </>
      )}
    </section>
  );
}
