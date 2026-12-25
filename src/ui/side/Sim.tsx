// Side Story project-sim screens (legacy simView/simBrief/simEnd, file 31): top bar, result box,
// tabs (overview, stakeholders, backlog, mail, log), brief and the delivery debrief. Rules live
// in src/engine/sim.ts; legacy owns the state and the [data-ss] clicks and publishes it here.
import { effort, endText as simEndText, name, queue, simGrade, SIM_CARDS, type SimAction, type SimDef, type SimResult, type SimState } from '../../engine/sim';
import { SsPor, type Role } from './SideStory';

export interface SimSnap { S: SimState | null; tab: string; res: SimResult | null; acts: Record<string, SimAction> }

function SimBar({ l, v }: { l: string; v: number }) {
  return <div className="ssm"><span>{l}</span><b>{v}</b><i><u style={{ width: `${Math.max(0, Math.min(100, v))}%`, background: v < 35 ? 'var(--red)' : v < 60 ? 'var(--yel)' : 'var(--acc)' }} /></i></div>;
}

const trustOf = (S: SimState, D: SimDef) => Math.round(D.st.reduce((a, s) => a + S.st[s.id]!.sup * s.inf, 0) / D.st.reduce((a, s) => a + s.inf, 0));

function Top({ S, D, tab }: { S: SimState; D: SimDef; tab: string }) {
  const un = S.mail.filter((m) => !m.done && m.opts).length;
  const tabs: [string, React.ReactNode][] = [['dash', 'ภาพรวม'], ['st', 'ผู้มีส่วนได้เสีย'], ['bl', 'Backlog'], ['mail', <>อีเมล{un ? <> <em>{un}</em></> : null}</>], ['log', 'บันทึก']];
  return (
    <>
      <section className="pan simtop">
        <div><p className="note">{D.client}</p><h2><span className="ptitle">{D.t}</span></h2></div>
        <div className="simwk"><span className="note">สัปดาห์</span><b>{S.w}<small>/{D.weeks}</small></b></div>
        <div className="simap"><span className="note">แต้มเวลา (วันทำงาน)</span><div className="sstime">{Array.from({ length: D.ap }, (_, i) => <i key={i} className={i < S.ap ? 'on' : ''} />)}</div></div>
        <button className="pri simend" data-ss="week">{S.w >= D.weeks ? 'ส่งมอบและ UAT' : 'จบสัปดาห์นี้'}</button>
      </section>
      <nav className="simtabs" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'cur' : ''} data-ss="tab" data-id={k}>{l}</button>)}</nav>
    </>
  );
}

function Res({ R }: { R: SimResult | null }) {
  if (!R) return null;
  return (
    <section className="pan simres">
      <button className="mx" data-ss="resx" aria-label="ปิดผลลัพธ์">✕</button><h3>{R.h}</h3>
      {R.t ? <p>{R.t}</p> : null}
      {R.rep ? <ul>{R.rep.map((r, i) => <li key={i}>{r}</li>)}</ul> : null}
      {(R.g || []).map((n) => <p className="ssfact new" key={n.id}><b>ค้นพบ</b>{n.t}<br /><span className="note">{n.f}</span></p>)}
    </section>
  );
}

function Dash({ S, D, acts }: { S: SimState; D: SimDef; acts: Record<string, SimAction> }) {
  const I = S.items, q = queue(S, D), ready = q.reduce((a, id) => a + effort(S, D, id) - I[id]!.done, 0);
  const disc = D.needs.filter((n) => I[n.id]).length, built = Object.values(I).filter((x) => x.built).length;
  const openQ = S.mail.filter((m) => !m.done && m.k === 'q').length;
  return (
    <div className="grid2">
      <section className="pan"><h2><span className="ptitle">สถานะโปรเจค</span></h2>
        <SimBar l="ความเชื่อใจของคนในคลินิก (ถ่วงตามอิทธิพล)" v={Math.min(100, trustOf(S, D))} />
        <div className="simkv">
          <div><b>{disc}</b><span>ความต้องการที่ค้นพบ<br /><small>ยังอาจมีที่ไม่รู้</small></span></div>
          <div><b>{ready}</b><span>แต้มงานที่พร้อมให้ dev<br /><small>ทีมสร้างได้ {D.cap}/สัปดาห์</small></span></div>
          <div><b>{built}</b><span>งานที่สร้างเสร็จ</span></div>
          <div><b>{S.idle}</b><span>แต้มงานที่ dev ว่าง<br /><small>สะสม</small></span></div>
        </div>
        {S.w < D.devStart ? <p className="warn">ทีม dev เริ่มสัปดาห์ที่ {D.devStart} ถ้าตอนนั้นไม่มี story ที่พร้อม ทีมจะว่างงาน</p>
          : ready < D.cap ? <p className="warn">Story ที่พร้อมให้ทีม dev มีไม่ถึงหนึ่งสัปดาห์ เขียนเพิ่มก่อนทีมว่าง</p> : null}
        {openQ ? <p className="bad">ทีม dev มีคำถามค้าง {openQ} เรื่อง ถ้าไม่ตอบภายในสัปดาห์ ทีมจะเดาเอง</p> : null}
        {S.prior ? <p className="note">จัดลำดับกับเจ้าของแล้วสัปดาห์ที่ {S.prior}{S.priv ? ' ตามคุณค่าทางธุรกิจ' : ' แต่เจ้าของยังยึดคำขอของลูกสาวเป็นหลัก'}</p>
          : <p className="note">ยังไม่ได้จัดลำดับกับเจ้าของ ทีม dev จะสร้างตามลำดับที่ story ถูกเขียน</p>}
      </section>
      <section className="pan"><h2><span className="ptitle">งานของ BA สัปดาห์นี้</span></h2>
        <div className="simacts">{Object.entries(acts).map(([k, a]) => <button key={k} data-ss="act" data-id={k} disabled={S.ap < a.c}><b>{a.l}</b><small>{a.h} · {a.c} วัน</small></button>)}</div>
        <p className="note">สัมภาษณ์รายคนได้ที่แท็บผู้มีส่วนได้เสีย เขียน story และเกณฑ์ตรวจรับที่แท็บ Backlog</p>
      </section>
    </div>
  );
}

function Stakeholders({ S, D }: { S: SimState; D: SimDef }) {
  return (
    <section className="pan"><h2><span className="ptitle">ผู้มีส่วนได้เสีย</span></h2>
      <div className="simst">{D.st.map((s) => {
        const x = S.st[s.id]!;
        return (
          <div className="simsc" key={s.id}>
            <div className="simpor"><SsPor look={s.look} o={{ flip: 1 }} /></div>
            <div><b>{s.n}</b><span className="note">{s.r}</span><span className="note">อิทธิพล {'●'.repeat(s.inf)}{'○'.repeat(5 - s.inf)}</span>
              <SimBar l="ความเชื่อใจ" v={x.sup} />
              <p className="note">{x.con ? s.con : 'ยังไม่รู้ว่าเขากังวลอะไร'}</p>
              <p className="note">{x.talk.length ? 'คุยล่าสุดสัปดาห์ที่ ' + x.talk[x.talk.length - 1] : 'ยังไม่เคยคุยตัวต่อตัว'}</p>
              <button data-ss="iv" data-id={s.id} disabled={S.ap < 1}>สัมภาษณ์ (1 วัน)</button></div>
          </div>
        );
      })}</div>
      <p className="note">คนที่ไม่ได้คุยด้วยนาน 3 สัปดาห์ ความเชื่อใจจะลดลงเอง</p>
    </section>
  );
}

function Backlog({ S, D }: { S: SimState; D: SimDef }) {
  const q = queue(S, D);
  return (
    <section className="pan"><h2><span className="ptitle">Backlog</span> <span className="note">{S.order.length} รายการ</span></h2>
      <p className="note">ทีม dev สร้างเฉพาะรายการที่มี story แล้ว {S.prior ? 'เรียงตามลำดับที่ตกลงกับเจ้าของ' : 'เรียงตามลำดับที่เขียน'} Story ที่ไม่มีเกณฑ์ตรวจรับหรือยังไม่ refine มีโอกาสเกิดบั๊กและคำถามกลางทางสูงกว่า</p>
      {S.order.map((id) => {
        const x = S.items[id]!, w = x.k === 'want', eff = effort(S, D, id), qi = q.indexOf(id) + 1;
        const st = x.built ? (x.def ? <span className="warn">เสร็จ มีบั๊ก</span> : <span className="ok">เสร็จ</span>)
          : x.cut ? <span className="note">เฟส 2</span> : x.done ? <span>กำลังสร้าง {x.done}/{eff}</span>
            : x.story ? <span>{qi > 0 ? 'คิวที่ ' + qi : ''}</span> : <span className="note">ยังไม่เขียน</span>;
        return (
          <div className={`simbi${x.cut ? ' cut' : ''}`} key={id}>
            <div><span className={`simtag ${w ? 'w' : ''}`}>{w ? 'คำขอ' : 'ความต้องการ'}</span>{x.late ? <span className="simtag late">มารู้ช้า</span> : null}<b>{name(D, id)}</b>
              <span className="note">ขนาด {eff} แต้ม · {st}{x.q ? <> · <span className="bad">ทีมติดคำถาม</span></> : null}</span></div>
            <div className="simchips"><span className={x.story ? 'on' : ''}>Story</span><span className={x.ac ? 'on' : ''}>เกณฑ์ตรวจรับ</span><span className={x.ref ? 'on' : ''}>Refined</span></div>
            <div className="acts">
              {!x.story && !x.built && !x.cut ? <button className="sm" data-ss="it" data-a="story" data-id={id} disabled={S.ap < 1}>เขียน story (1)</button> : null}
              {x.story && !x.ac && !x.built && !x.cut ? <button className="sm" data-ss="it" data-a="ac" data-id={id} disabled={S.ap < 1}>เขียนเกณฑ์ตรวจรับ (1)</button> : null}
              {!x.built ? <button className="sm" data-ss="it" data-a="cut" data-id={id}>{x.cut ? 'นำกลับ' : 'ย้ายไปเฟส 2'}</button> : null}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function Mail({ S }: { S: SimState }) {
  const M = S.mail;
  return (
    <section className="pan"><h2><span className="ptitle">อีเมล</span></h2>
      {M.length ? M.map((m) => (
        <div className={`simmail${!m.done && m.opts ? ' pend' : ''}`} key={m.id}>
          <p className="note">สัปดาห์ {m.w} · จาก {m.from}</p><b>{m.subj}</b><p>{m.body}</p>
          {m.done && m.res ? <p className="ssfact"><b>สิ่งที่คุณทำ</b>{m.res}</p> : null}
          {!m.done && m.opts ? <div className="ssopts">{m.opts.map(([v, l, c]) => (
            <button key={v} className="opt" data-ss="ans" data-id={m.id} data-v={v} disabled={!!c && S.ap < c}><b>{l}</b>{c ? <span className="note">ใช้ {c} วัน</span> : null}</button>
          ))}</div> : null}
        </div>
      )) : <p className="note">ยังไม่มีอีเมล</p>}
    </section>
  );
}

function Log({ S }: { S: SimState }) {
  return (
    <section className="pan"><h2><span className="ptitle">บันทึก</span></h2>
      {S.wr.slice().reverse().map((r) => <div className="sspick" key={r.w}><span className="note">สัปดาห์ {r.w}</span>{r.rep.map((t, i) => <span key={i}>{t}</span>)}</div>)}
      {S.log.map((l, i) => <p className="note" key={i}>สัปดาห์ {l.w} · {l.t}</p>)}
    </section>
  );
}

/** The running project (legacy simView). */
export function SimView({ D, sim }: { D: SimDef; sim: SimSnap }) {
  const S = sim.S!, t = sim.tab;
  return (
    <>
      <Top S={S} D={D} tab={t} /><Res R={sim.res} />
      {t === 'st' ? <Stakeholders S={S} D={D} /> : t === 'bl' ? <Backlog S={S} D={D} /> : t === 'mail' ? <Mail S={S} /> : t === 'log' ? <Log S={S} /> : <Dash S={S} D={D} acts={sim.acts} />}
    </>
  );
}

/** Project brief before starting (legacy simBrief). */
export function SimBrief({ id, D }: { id: string; D: SimDef }) {
  return (
    <section className="pan"><h2><span className="ptitle">{D.t}</span></h2><p className="note">{D.client}</p><p className="ssbrief">{D.brief}</p>
      <div className="tip"><b>วิธีเล่น</b><span>ทุกสัปดาห์มีแต้มเวลา {D.ap} วัน ใช้สืบความต้องการ คุยกับคนในคลินิก เขียน story และเกณฑ์ตรวจรับ แล้วกด "จบสัปดาห์" ทีม dev จะสร้างงานจาก Backlog ตามลำดับ เหตุการณ์และอีเมลจะตามมาจากสิ่งที่คุณทำหรือไม่ได้ทำ สัปดาห์ที่ {D.weeks} คือวันส่งมอบและตรวจรับ</span></div>
      <div className="acts"><button className="pri" data-ss="simgo" data-id={id}>เริ่มโปรเจค</button><button data-ss="role" data-r={D.role}>กลับ</button></div>
    </section>
  );
}

/** Delivery debrief (legacy simEnd): grade, process and outcome bars, every hidden need revealed. */
export function SimEnd({ R, D, RL, card }: { R: SimState; D: SimDef; RL: Role; card: (k: string) => { t: string } | null }) {
  const sc = R.end!, g = simGrade(sc), I = R.items, last = R.wr.at(-1);
  return (
    <>
      <section className="pan ssendh"><div className="ssbig">{g}</div><div><p className="note">{RL.n} · ส่งมอบและ UAT สัปดาห์ที่ {D.weeks}</p><h2><span className="ptitle">{D.t}</span></h2><p>{simEndText(R, D)}</p></div></section>
      {last?.rep.length ? <section className="pan"><h2><span className="ptitle">รายงานสัปดาห์ที่ {last.w}</span></h2><div className="sspick">{last.rep.map((t, i) => <span key={i}>{t}</span>)}</div></section> : null}
      <div className="grid2">
        <section className="pan"><h2><span className="ptitle">คะแนนกระบวนการ {sc.proc}</span></h2>{sc.ds.map(([k, v]) => <SimBar key={k} l={D.tx.dims[k]!} v={v} />)}</section>
        <section className="pan"><h2><span className="ptitle">ผลลัพธ์ {sc.out}</span></h2>
          <SimBar l="คุณค่าทางธุรกิจที่ส่งมอบ" v={sc.value} /><SimBar l="ความเชื่อใจของคลินิก" v={sc.trust} /><SimBar l={'คุณภาพ (บั๊ก ' + sc.defs + ' จุด)'} v={sc.qual} />
          <p className="note">แรงงานที่ใช้กับคำขอที่ไม่สร้างคุณค่า {sc.waste} แต้ม · dev ว่างงานรวม {sc.idle} แต้ม</p></section>
      </div>
      <section className="pan"><h2><span className="ptitle">ความต้องการจริงทั้งหมด</span></h2><p className="note">ตอนนี้เปิดเผยทุกข้อ รวมข้อที่คุณไม่เคยค้นพบ</p>
        {D.needs.map((n) => {
          const x = I[n.id];
          return (
            <div className="sspick" key={n.id}><b>{n.t} <span className="note">คุณค่า {'★'.repeat(n.val)}</span></b>
              <span>{!x ? <span className="bad">ไม่เคยค้นพบ</span> : x.built ? (x.def ? <span className="warn">สร้างแล้ว แต่มีบั๊ก</span> : <span className="ok">สร้างและส่งมอบแล้ว</span>) : x.cut ? 'ย้ายไปเฟส 2' : 'ค้นพบแต่สร้างไม่ทัน'}
                {x ? ` · ค้นพบสัปดาห์ที่ ${x.disc}${x.late ? ' (รู้จากปัญหา ไม่ใช่จากการสืบ)' : ''}` : null}</span>
              <span className="note">{n.f}</span></div>
          );
        })}
        {D.wants.map((w) => { const x = I[w.id]; return x && x.built ? <div className="sspick" key={w.id}><b>{w.t} <span className="simtag w">คำขอ</span></b><span className="warn">สร้างแล้ว ใช้แรงงาน {w.eff} แต้ม แต่ไม่ได้ช่วยเป้าหมายของคลินิก</span></div> : null; })}
      </section>
      <section className="pan"><h2><span className="ptitle">การ์ดความรู้ที่ได้</span></h2>
        <div className="sscards">
          {Object.entries(D.cards).map(([k, c]) => <button key={k} data-ss="card" data-id={k}><b>{c.t}</b></button>)}
          {SIM_CARDS.map((k) => <button key={k} data-ss="card" data-id={k}><b>{card(k)?.t}</b></button>)}
        </div>
        <div className="acts" style={{ marginTop: 14 }}><button className="pri" data-ss="simbrief" data-id={D.id}>เล่นโปรเจคนี้อีกครั้ง</button><button data-ss="role" data-r={D.role}>กลับหน้า {RL.s}</button><button data-ss="home">เลือกตำแหน่งอื่น</button></div>
      </section>
    </>
  );
}
