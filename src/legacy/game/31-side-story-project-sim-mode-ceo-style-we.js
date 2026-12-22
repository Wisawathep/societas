// ===== Side Story: project-sim mode (CEO-style, weekly turns). Prototype role: BA =====
// Scenarios and actions live in src/content/side/SIMS.json and SACT.json (SIDE module).
const {SIMS,SACT}=SIDE.content();
let SIM=null,SIMT='dash',SIMR=null;
const SM=ENGINE.sim; // project-sim rules live in src/engine/sim.ts
const simH={learn:k=>simLearn(k),toast:m=>ssToast(m)};
const simD=()=>SIMS[SIM.id];
const simIt=id=>SIM.items[id];
const simName=id=>SM.name(simD(),id);
const simEff=id=>SM.effort(SIM,simD(),id);
const simValue=()=>SM.value(SIM,simD());
const simQueue=()=>SM.queue(SIM,simD());
function simLearn(k){if(k&&!SS.cards.includes(k))SS.cards.push(k)}
function simStart(id){SIM=SM.start(SIMS[id],(Date.now()%100000)+7);SS.sim=SIM;SSV={v:'sim',r:SIMS[id].role};SIMT='dash';SIMR=null;ssSave();ssRender();scrollTo(0,0)}
function simAct(a,arg){const r=SM.act(SIM,simD(),SACT,a,arg,simH);if(!r)return;SIMR=r;simDone()}
function simItem(a,id){if(SM.item(SIM,simD(),a,id,simH))simDone()}
function simAns(mid,v){const r=SM.answer(SIM,simD(),mid,v,simH);if(!r)return;SIMR=r;simDone()}
function simDone(){SS.sim=SIM;ssSave();ssRender()}
function simEndWeek(){const {res,finished}=SM.endWeek(SIM,simD());SIMR=res;if(finished)return simFinish();simDone();scrollTo(0,0)}
function simFinish(){SM.finish(SS,SIM,simD(),Date.now(),simLearn);SSV={v:'simend',r:simD().role};SIMR=null;ssSave();ssRender();scrollTo(0,0)}
// ----- sim views -----
function simBar(l,v,inv){return `<div class="ssm"><span>${esc(l)}</span><b>${v}</b><i><u style="width:${Math.max(0,Math.min(100,v))}%;background:${v<35?'var(--red)':v<60?'var(--yel)':'var(--acc)'}"></u></i></div>`}
function simTop(){const D=simD();const un=SIM.mail.filter(m=>!m.done&&m.opts).length;
 return `<section class="pan simtop"><div><p class="note">${esc(D.client)}</p><h2><span class="ptitle">${esc(D.t)}</span></h2></div>
 <div class="simwk"><span class="note">สัปดาห์</span><b>${SIM.w}<small>/${D.weeks}</small></b></div>
 <div class="simap"><span class="note">แต้มเวลา (วันทำงาน)</span><div class="sstime">${Array.from({length:D.ap},(_,i)=>`<i class="${i<SIM.ap?'on':''}"></i>`).join('')}</div></div>
 <button class="pri simend" data-ss="week">${SIM.w>=D.weeks?'ส่งมอบและ UAT':'จบสัปดาห์นี้'}</button></section>
 <nav class="simtabs" role="tablist">${[['dash','ภาพรวม'],['st','ผู้มีส่วนได้เสีย'],['bl','Backlog'],['mail','อีเมล'+(un?` <em>${un}</em>`:'')],['log','บันทึก']].map(([k,l])=>`<button role="tab" aria-selected="${SIMT===k}" class="${SIMT===k?'cur':''}" data-ss="tab" data-id="${k}">${l}</button>`).join('')}</nav>`}
function simRes(){if(!SIMR)return '';return `<section class="pan simres"><button class="mx" data-ss="resx" aria-label="ปิดผลลัพธ์">✕</button><h3>${esc(SIMR.h)}</h3>${SIMR.t?`<p>${esc(SIMR.t)}</p>`:''}${SIMR.rep?`<ul>${SIMR.rep.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`:''}${(SIMR.g||[]).map(n=>`<p class="ssfact new"><b>ค้นพบ</b>${esc(n.t)}<br><span class="note">${esc(n.f)}</span></p>`).join('')}</section>`}
function simDash(){const D=simD(),I=SIM.items,q=simQueue(),ready=q.reduce((a,id)=>a+simEff(id)-simIt(id).done,0),disc=D.needs.filter(n=>I[n.id]).length,built=Object.values(I).filter(x=>x.built).length;
 const trust=Math.round(D.st.reduce((a,s)=>a+SIM.st[s.id].sup*s.inf,0)/D.st.reduce((a,s)=>a+s.inf,0)),openQ=SIM.mail.filter(m=>!m.done&&m.k==='q').length;
 return `<div class="grid2"><section class="pan"><h2><span class="ptitle">สถานะโครงการ</span></h2>
 ${simBar('ความเชื่อใจของคนในคลินิก (ถ่วงตามอิทธิพล)',Math.min(100,trust))}
 <div class="simkv"><div><b>${disc}</b><span>ความต้องการที่ค้นพบ<br><small>ยังอาจมีที่ไม่รู้</small></span></div><div><b>${ready}</b><span>แต้มงานที่พร้อมให้ dev<br><small>ทีมสร้างได้ ${D.cap}/สัปดาห์</small></span></div><div><b>${built}</b><span>งานที่สร้างเสร็จ</span></div><div><b>${SIM.idle}</b><span>แต้มงานที่ dev ว่าง<br><small>สะสม</small></span></div></div>
 ${SIM.w<D.devStart?`<p class="warn">ทีม dev เริ่มสัปดาห์ที่ ${D.devStart} ถ้าตอนนั้นไม่มี story ที่พร้อม ทีมจะว่างงาน</p>`:ready<D.cap?`<p class="warn">Story ที่พร้อมให้ทีม dev มีไม่ถึงหนึ่งสัปดาห์ เขียนเพิ่มก่อนทีมว่าง</p>`:''}
 ${openQ?`<p class="bad">ทีม dev มีคำถามค้าง ${openQ} เรื่อง ถ้าไม่ตอบภายในสัปดาห์ ทีมจะเดาเอง</p>`:''}
 ${SIM.prior?`<p class="note">จัดลำดับกับเจ้าของแล้วสัปดาห์ที่ ${SIM.prior}${SIM.priv?' ตามคุณค่าทางธุรกิจ':' แต่เจ้าของยังยึดคำขอของลูกสาวเป็นหลัก'}</p>`:'<p class="note">ยังไม่ได้จัดลำดับกับเจ้าของ ทีม dev จะสร้างตามลำดับที่ story ถูกเขียน</p>'}</section>
 <section class="pan"><h2><span class="ptitle">งานของ BA สัปดาห์นี้</span></h2><div class="simacts">${Object.entries(SACT).map(([k,a])=>`<button data-ss="act" data-id="${k}" ${SIM.ap<a.c?'disabled':''}><b>${esc(a.l)}</b><small>${esc(a.h)} · ${a.c} วัน</small></button>`).join('')}</div><p class="note">สัมภาษณ์รายคนได้ที่แท็บผู้มีส่วนได้เสีย เขียน story และเกณฑ์ตรวจรับที่แท็บ Backlog</p></section></div>`}
function simStH(){const D=simD();return `<section class="pan"><h2><span class="ptitle">ผู้มีส่วนได้เสีย</span></h2><div class="simst">${D.st.map(s=>{const x=SIM.st[s.id];return `<div class="simsc"><div class="simpor">${ssPor(s.look,{flip:1})}</div><div><b>${esc(s.n)}</b><span class="note">${esc(s.r)}</span><span class="note">อิทธิพล ${'●'.repeat(s.inf)}${'○'.repeat(5-s.inf)}</span>${simBar('ความเชื่อใจ',x.sup)}<p class="note">${x.con?esc(s.con):'ยังไม่รู้ว่าเขากังวลอะไร'}</p><p class="note">${x.talk.length?'คุยล่าสุดสัปดาห์ที่ '+x.talk[x.talk.length-1]:'ยังไม่เคยคุยตัวต่อตัว'}</p><button data-ss="iv" data-id="${s.id}" ${SIM.ap<1?'disabled':''}>สัมภาษณ์ (1 วัน)</button></div></div>`}).join('')}</div><p class="note">คนที่ไม่ได้คุยด้วยนาน 3 สัปดาห์ ความเชื่อใจจะลดลงเอง</p></section>`}
function simBl(){const D=simD(),q=simQueue();const rows=SIM.order.map(id=>{const x=simIt(id),w=x.k==='want';const st=x.built?(x.def?'<span class="warn">เสร็จ มีบั๊ก</span>':'<span class="ok">เสร็จ</span>'):x.cut?'<span class="note">เฟส 2</span>':x.done?`<span>กำลังสร้าง ${x.done}/${simEff(id)}</span>`:x.story?`<span>${q.indexOf(id)+1>0?'คิวที่ '+(q.indexOf(id)+1):''}</span>`:'<span class="note">ยังไม่เขียน</span>';
  return `<div class="simbi${x.cut?' cut':''}"><div><span class="simtag ${w?'w':''}">${w?'คำขอ':'ความต้องการ'}</span>${x.late?'<span class="simtag late">มารู้ช้า</span>':''}<b>${esc(simName(id))}</b><span class="note">ขนาด ${simEff(id)} แต้ม · ${st}${x.q?' · <span class="bad">ทีมติดคำถาม</span>':''}</span></div>
  <div class="simchips"><span class="${x.story?'on':''}">Story</span><span class="${x.ac?'on':''}">เกณฑ์ตรวจรับ</span><span class="${x.ref?'on':''}">Refined</span></div>
  <div class="acts">${!x.story&&!x.built&&!x.cut?`<button class="sm" data-ss="it" data-a="story" data-id="${id}" ${SIM.ap<1?'disabled':''}>เขียน story (1)</button>`:''}${x.story&&!x.ac&&!x.built&&!x.cut?`<button class="sm" data-ss="it" data-a="ac" data-id="${id}" ${SIM.ap<1?'disabled':''}>เขียนเกณฑ์ตรวจรับ (1)</button>`:''}${!x.built?`<button class="sm" data-ss="it" data-a="cut" data-id="${id}">${x.cut?'นำกลับ':'ย้ายไปเฟส 2'}</button>`:''}</div></div>`}).join('');
 return `<section class="pan"><h2><span class="ptitle">Backlog</span> <span class="note">${SIM.order.length} รายการ</span></h2><p class="note">ทีม dev สร้างเฉพาะรายการที่มี story แล้ว ${SIM.prior?'เรียงตามลำดับที่ตกลงกับเจ้าของ':'เรียงตามลำดับที่เขียน'} Story ที่ไม่มีเกณฑ์ตรวจรับหรือยังไม่ refine มีโอกาสเกิดบั๊กและคำถามกลางทางสูงกว่า</p>${rows}</section>`}
function simMailH(){const M=SIM.mail;return `<section class="pan"><h2><span class="ptitle">อีเมล</span></h2>${M.length?M.map(m=>`<div class="simmail${!m.done&&m.opts?' pend':''}"><p class="note">สัปดาห์ ${m.w} · จาก ${esc(m.from)}</p><b>${esc(m.subj)}</b><p>${esc(m.body)}</p>${m.done&&m.res?`<p class="ssfact"><b>สิ่งที่คุณทำ</b>${esc(m.res)}</p>`:''}${!m.done&&m.opts?`<div class="ssopts">${m.opts.map(([v,l,c])=>`<button class="opt" data-ss="ans" data-id="${m.id}" data-v="${v}" ${c&&SIM.ap<c?'disabled':''}><b>${esc(l)}</b>${c?`<span class="note">ใช้ ${c} วัน</span>`:''}</button>`).join('')}</div>`:''}</div>`).join(''):'<p class="note">ยังไม่มีอีเมล</p>'}</section>`}
function simLogH(){return `<section class="pan"><h2><span class="ptitle">บันทึก</span></h2>${SIM.wr.slice().reverse().map(r=>`<div class="sspick"><span class="note">สัปดาห์ ${r.w}</span>${r.rep.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`).join('')}${SIM.log.map(l=>`<p class="note">สัปดาห์ ${l.w} · ${esc(l.t)}</p>`).join('')}</section>`}
function simView(){if(!SIM)SIM=SS.sim;if(!SIM){SSV={v:'home',r:null};return null}const body=SIMT==='st'?simStH():SIMT==='bl'?simBl():SIMT==='mail'?simMailH():SIMT==='log'?simLogH():simDash();return simTop()+simRes()+body}
function simBrief(id){const D=SIMS[id];return `<section class="pan"><h2><span class="ptitle">${esc(D.t)}</span></h2><p class="note">${esc(D.client)}</p><p class="ssbrief">${esc(D.brief)}</p>
 <div class="tip"><b>วิธีเล่น</b><span>ทุกสัปดาห์มีแต้มเวลา ${D.ap} วัน ใช้สืบความต้องการ คุยกับคนในคลินิก เขียน story และเกณฑ์ตรวจรับ แล้วกด "จบสัปดาห์" ทีม dev จะสร้างงานจาก Backlog ตามลำดับ เหตุการณ์และอีเมลจะตามมาจากสิ่งที่คุณทำหรือไม่ได้ทำ สัปดาห์ที่ ${D.weeks} คือวันส่งมอบและตรวจรับ</span></div>
 <div class="acts"><button class="pri" data-ss="simgo" data-id="${id}">เริ่มโปรเจค</button><button data-ss="role" data-r="${D.role}">กลับ</button></div></section>`}
function simEnd(){const R=SS.simLast;if(!R){SSV={v:'home',r:null};return null}SIM=R;const D=simD(),sc=R.end,g=ssGrade(sc.proc),I=R.items,RL=SSR[D.role];
 const dn={elicit:'เก็บความต้องการ (ค้นพบก่อนสัปดาห์ 6 และใช้หลายเทคนิค)',stake:'ดูแลผู้มีส่วนได้เสีย (คุยครบทุกคน ไม่มีใครต่อต้าน)',scope:'คุมขอบเขต (ไม่สร้างคำขอที่ไม่สร้างคุณค่า ใช้กระบวนการ CR)',spec:'Story พร้อมสร้าง (มีเกณฑ์ตรวจรับ ผ่าน refinement)'};
 const ei=sc.out<45?0:sc.out<65?1:2,endT=['คลินิกได้ระบบที่ครบตามคำขอบางส่วน แต่ปัญหาคิวว่างยังอยู่ เจ้าของเริ่มคุยกับเจ้าอื่นสำหรับเฟส 2','ระบบช่วยคลินิกได้จริงบางส่วน มีงานแก้ตามหลังและความต้องการที่มารู้ช้า','อัตราคนไข้ไม่มาตามนัดลดลงชัดเจนตั้งแต่เดือนแรก ทพ.วราขอให้คุณเป็น BA ของเฟส 2'][ei];
 return `<section class="pan ssendh"><div class="ssbig">${g}</div><div><p class="note">${esc(RL.n)} · ส่งมอบและ UAT สัปดาห์ที่ ${D.weeks}</p><h2><span class="ptitle">${esc(D.t)}</span></h2><p>${esc(endT)}</p></div></section>
 <div class="grid2"><section class="pan"><h2><span class="ptitle">คะแนนกระบวนการ ${sc.proc}</span></h2>${sc.ds.map(([k,v])=>simBar(dn[k],v)).join('')}</section>
 <section class="pan"><h2><span class="ptitle">ผลลัพธ์ ${sc.out}</span></h2>${simBar('คุณค่าทางธุรกิจที่ส่งมอบ',sc.value)}${simBar('ความเชื่อใจของคลินิก',sc.trust)}${simBar('คุณภาพ (บั๊ก '+sc.defs+' จุด)',sc.qual)}<p class="note">แรงงานที่ใช้กับคำขอที่ไม่สร้างคุณค่า ${sc.waste} แต้ม · dev ว่างงานรวม ${sc.idle} แต้ม</p></section></div>
 <section class="pan"><h2><span class="ptitle">ความต้องการจริงทั้งหมด</span></h2><p class="note">ตอนนี้เปิดเผยทุกข้อ รวมข้อที่คุณไม่เคยค้นพบ</p>${D.needs.map(n=>{const x=I[n.id];return `<div class="sspick"><b>${esc(n.t)} <span class="note">คุณค่า ${'★'.repeat(n.val)}</span></b><span>${!x?'<span class="bad">ไม่เคยค้นพบ</span>':x.built?(x.def?'<span class="warn">สร้างแล้ว แต่มีบั๊ก</span>':'<span class="ok">สร้างและส่งมอบแล้ว</span>'):x.cut?'ย้ายไปเฟส 2':'ค้นพบแต่สร้างไม่ทัน'}${x?` · ค้นพบสัปดาห์ที่ ${x.disc}${x.late?' (รู้จากปัญหา ไม่ใช่จากการสืบ)':''}`:''}</span><span class="note">${esc(n.f)}</span></div>`}).join('')}
 ${D.wants.map(w=>{const x=I[w.id];return x&&x.built?`<div class="sspick"><b>${esc(w.t)} <span class="simtag w">คำขอ</span></b><span class="warn">สร้างแล้ว ใช้แรงงาน ${w.eff} แต้ม แต่ไม่ได้ช่วยเป้าหมายของคลินิก</span></div>`:''}).join('')}</section>
 <section class="pan"><h2><span class="ptitle">การ์ดความรู้ที่ได้</span></h2><div class="sscards">${Object.entries(Object.assign({},D.cards)).map(([k,c])=>`<button data-ss="card" data-id="${k}"><b>${esc(c.t)}</b></button>`).join('')}${['ba_stake','ba_moscow','ba_ac','ba_change'].map(k=>`<button data-ss="card" data-id="${k}"><b>${esc(ssCard(k).t)}</b></button>`).join('')}</div>
 <div class="acts" style="margin-top:14px"><button class="pri" data-ss="simbrief" data-id="${D.id}">เล่นโปรเจคนี้อีกครั้ง</button><button data-ss="role" data-r="${D.role}">กลับหน้า ${esc(RL.s)}</button><button data-ss="home">เลือกตำแหน่งอื่น</button></div></section>`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-ss]');if(!t||!SSON)return;const a=t.dataset.ss,id=t.dataset.id;
 if(a==='simbrief'){SSV={v:'simbrief',r:SIMS[id].role,id};ssRender();return scrollTo(0,0)}
 if(a==='simgo')return simStart(id);
 if(a==='simresume'){SIM=SS.sim;SSV={v:'sim',r:simD().role};SIMT='dash';ssRender();return scrollTo(0,0)}
 if(!SIM||SSV.v!=='sim')return;
 if(a==='tab'){SIMT=id;SIMR=null;return ssRender()}
 if(a==='resx'){SIMR=null;return ssRender()}
 if(a==='act')return simAct(id);
 if(a==='iv')return simAct('iv',id);
 if(a==='it')return simItem(t.dataset.a,id);
 if(a==='ans')return simAns(id,t.dataset.v);
 if(a==='week'){const pend=SIM.mail.filter(m=>!m.done&&m.opts&&m.k!=='q').length;if(pend&&!t.dataset.ok){ssToast('ยังมีอีเมลที่รอคุณตัดสินใจ กดอีกครั้งเพื่อจบสัปดาห์');t.dataset.ok=1;return}return simEndWeek()}});

// ----- achievements -----
const ACG={sales:'การขายและลูกค้า',gov:'งานภาครัฐ',del:'ส่งมอบโครงการ',fin:'การเงิน',ppl:'คนและทีม',str:'กลยุทธ์และการอยู่รอด',lrn:'การเรียนรู้'};
const ATIER={b:['ทองแดง',10],s:['เงิน',25],g:['ทอง',50]};
const aWon=()=>S.deals.filter(d=>d.stage==='won'),aGov=d=>{const c=CLIENTS[d.id];return !!(c&&String(c.type||'').startsWith('gov'))},aDone=d=>d.stage==='won'&&d.proj&&d.proj.done>=d.proj.effort;
const aN=(x,g)=>[Math.min(+x||0,g),g],aB=x=>[x?1:0,1];
const ACH=[
 {id:'deal1',g:'sales',t:'ดีลแรก',d:'เซ็นสัญญากับลูกค้ารายแรก',tr:'b',c:'spin',f:()=>aN(aWon().length,1)},
 {id:'deal5',g:'sales',t:'นักปิดการขาย',d:'ได้งานรวม 5 ดีล',tr:'s',c:'pipeline',f:()=>aN(aWon().length,5)},
 {id:'deal15',g:'sales',t:'เครื่องจักรการขาย',d:'ได้งานรวม 15 ดีล',tr:'g',c:'meddic',f:()=>aN(aWon().length,15)},
 {id:'listen',g:'sales',t:'นักฟังตัวจริง',d:'รู้ข้อมูลที่ลูกค้าซ่อนไว้ครบทุกข้อในดีลเดียว',tr:'s',c:'listen',f:()=>aB(S.deals.some(d=>{const c=CLIENTS[d.id];return c&&c.facts&&Object.keys(c.facts).length&&(d.facts||[]).length>=Object.keys(c.facts).length}))},
 {id:'nogo',g:'sales',t:'กล้าปฏิเสธ',d:'ตัดสินใจ No-Go กับลีดที่ไม่คุ้ม',tr:'b',c:'qualify',f:()=>aB(S.deals.some(d=>d.nogo))},
 {id:'big',g:'sales',t:'ดีลใหญ่',d:'ได้งานมูลค่า 3,000,000 บาทขึ้นไปในดีลเดียว',tr:'g',c:'zopa',f:()=>aN(Math.max(0,...aWon().map(d=>d.price||0)),3e6)},
 {id:'ma3',g:'sales',t:'ลูกค้าประจำ',d:'มีสัญญา MA พร้อมกัน 3 ราย',tr:'s',c:'ma',f:()=>aN((S.ma||[]).length,3)},
 {id:'bid1',g:'gov',t:'ยื่นซองครั้งแรก',d:'ยื่นซอง e-Bidding อย่างน้อย 1 งาน',tr:'b',c:'egp',f:()=>aB(S.deals.some(d=>aGov(d)&&['bid','won','lost'].includes(d.stage)))},
 {id:'gov1',g:'gov',t:'ชนะประมูลรัฐ',d:'ชนะงานภาครัฐ 1 งาน',tr:'s',c:'ebid',f:()=>aN(aWon().filter(aGov).length,1)},
 {id:'gov3',g:'gov',t:'คู่ค้าภาครัฐ',d:'ชนะงานภาครัฐรวม 3 งาน',tr:'g',c:'refprice',f:()=>aN(aWon().filter(aGov).length,3)},
 {id:'govref',g:'gov',t:'ผลงานรัฐของตัวเอง',d:'ส่งมอบงานรัฐจนมีผลงานอ้างอิง 1,000,000 บาท ยื่นประมูลเองได้',tr:'g',c:'ebid',f:()=>aN(refMax(),1e6)},
 {id:'clean',g:'gov',t:'มือสะอาด',d:'ปฏิเสธข้อเสนอฮั้วประมูล',tr:'s',c:'egp',sec:'เหตุการณ์ลับเกี่ยวกับนายหน้าประมูล',f:()=>aB(!!S.clean)},
 {id:'ko',g:'del',t:'เริ่มต้นดี',d:'Kick-off ครบทุกหัวข้อ (ขอบเขต เกณฑ์ตรวจรับ การสื่อสาร ความเสี่ยง)',tr:'b',c:'kickoff',f:()=>aB(S.deals.some(d=>d.ko&&Object.keys(d.ko).length>=4))},
 {id:'uat',g:'del',t:'ทดสอบก่อนส่ง',d:'เตรียม UAT กับลูกค้าก่อนส่งมอบ',tr:'b',c:'uat',f:()=>aB(S.deals.some(d=>d.uat))},
 {id:'cr',g:'del',t:'คุมขอบเขตได้',d:'บันทึก Change Request อย่างเป็นทางการ',tr:'b',c:'scope',f:()=>aB(S.deals.some(d=>(d.crs||[]).length))},
 {id:'ship1',g:'del',t:'ส่งงานครบ',d:'ส่งมอบโครงการครบทุกงวด 1 งาน',tr:'b',c:'evm',f:()=>aN(S.deals.filter(aDone).length,1)},
 {id:'ship5',g:'del',t:'ส่งมอบสม่ำเสมอ',d:'ส่งมอบโครงการครบ 5 งาน',tr:'s',c:'evm',f:()=>aN(S.deals.filter(aDone).length,5)},
 {id:'ship12',g:'del',t:'โรงงานซอฟต์แวร์',d:'ส่งมอบโครงการครบ 12 งาน',tr:'g',c:'systems',f:()=>aN(S.deals.filter(aDone).length,12)},
 {id:'qual',g:'del',t:'งานคุณภาพ',d:'ส่งมอบโครงการที่คุณภาพ 85 ขึ้นไป',tr:'s',c:'tm',f:()=>aB(S.deals.some(d=>aDone(d)&&d.proj.q>=85))},
 {id:'pnl',g:'fin',t:'กำไรเดือนแรก',d:'มีเดือนที่รายได้มากกว่าค่าใช้จ่าย',tr:'b',c:'pnl',f:()=>aB(S.hist.some(h=>h.rev>h.cost))},
 {id:'profit',g:'fin',t:'กำไรในงบ',d:'กำไรสะสมเป็นบวก',tr:'b',c:'pnl',f:()=>aB(S.fin.rev-S.fin.cost>0)},
 {id:'year',g:'fin',t:'ปีที่ทำกำไร',d:'ปิดงบปีใดปีหนึ่งด้วยกำไร',tr:'s',c:'cit',f:()=>aB((S.years||[]).some(y=>y.pf>0))},
 {id:'cash3',g:'fin',t:'เงินสดสามล้าน',d:'มีเงินสดในบัญชี 3,000,000 บาท',tr:'s',c:'cashcycle',f:()=>aN(Math.max(0,S.cash),3e6)},
 {id:'cash10',g:'fin',t:'สิบล้านในมือ',d:'มีเงินสดในบัญชี 10,000,000 บาท',tr:'g',c:'cashcycle',f:()=>aN(Math.max(0,S.cash),1e7)},
 {id:'runway',g:'fin',t:'นอนหลับสบาย',d:'Runway 12 เดือนขึ้นไป',tr:'s',c:'runway',f:()=>{const h=lst(S.hist),c=h?h.cost:0;return aN(c>0?Math.floor(Math.max(0,S.cash)/c):0,12)}},
 {id:'collect',g:'fin',t:'เก็บเงินเก่ง',d:'ลูกค้าจ่ายตามใบแจ้งหนี้ 10 ใบ โดยไม่มีหนี้สูญ',tr:'s',c:'aging',f:()=>{const I=S.inv||[];return I.some(x=>x.st==='bad')?[0,10]:aN(I.filter(x=>x.st==='paid').length,10)}},
 {id:'mrr',g:'fin',t:'รายได้ประจำ',d:'รายได้ MA รวม 100,000 บาทต่อเดือน',tr:'g',c:'mrr',f:()=>aN((S.ma||[]).reduce((a,m)=>a+(m.fee||0),0),1e5)},
 {id:'nodebt',g:'fin',t:'ปลอดหนี้',d:'ผ่าน 12 เดือนโดยไม่มีหนี้ครอบครัวและไม่ใช้ OD',tr:'s',c:'debtequity',f:()=>aB(S.month>12&&!(S.loan>0)&&!(S.odUsed>0))},
 {id:'team10',g:'ppl',t:'ทีมสิบคน',d:'มีพนักงาน 10 คน',tr:'b',c:'hiring',f:()=>aN(S.team.length,10)},
 {id:'team20',g:'ppl',t:'บริษัทขนาดกลาง',d:'มีพนักงาน 20 คน',tr:'s',c:'roles',f:()=>aN(S.team.length,20)},
 {id:'happy',g:'ppl',t:'ทีมมีความสุข',d:'หลังเดือนที่ 6 ทุกคนขวัญกำลังใจ 80 ขึ้นไป (ทีม 5 คนขึ้นไป)',tr:'s',c:'herzberg',f:()=>aB(S.month>6&&S.team.length>=5&&S.team.every(p=>p.m>=80))},
 {id:'grow',g:'ppl',t:'ปั้นคน',d:'ฝึกหรือให้ประสบการณ์จนพนักงานทักษะขึ้นถึงระดับ 5',tr:'s',c:'train',f:()=>aB(!!S.grown)},
 {id:'oo',g:'ppl',t:'หัวหน้าที่รับฟัง',d:'คุย 1:1 ครบทุกคนในทีม (ทีม 4 คนขึ้นไป)',tr:'b',c:'oneonone',f:()=>aN(S.team.filter(p=>p.oo).length,Math.max(4,S.team.length))},
 {id:'five1',g:'str',t:'นักวิเคราะห์ตลาด',d:'ทำ Five Forces อย่างน้อย 1 ตลาด',tr:'b',c:'porter5',f:()=>aN(Object.keys(S.five||{}).length,1)},
 {id:'five3',g:'str',t:'เห็นทั้งกระดาน',d:'ทำ Five Forces ครบ 3 กลุ่มลูกค้า',tr:'s',c:'porter5',f:()=>aN(Object.keys(S.five||{}).length,3)},
 {id:'growth',g:'str',t:'มีทิศทางเติบโต',d:'เลือกแผนเติบโตแบบ Ansoff',tr:'b',c:'ansoff',f:()=>aB(!!S.growth)},
 {id:'replan',g:'str',t:'ปรับตามสถานการณ์',d:'ทบทวนและออกแผนกลยุทธ์ฉบับใหม่',tr:'b',c:'swot',f:()=>aB((S.plans||[]).length>=2)},
 {id:'dir10',g:'str',t:'ผู้นำที่ชัดเจน',d:'สั่งการผู้บริหารรวม 10 ครั้ง',tr:'s',c:'raci',f:()=>aN(S.dirUsed||0,10)},
 {id:'rep80',g:'str',t:'แบรนด์ที่ตลาดรู้จัก',d:'มีหนังสือรับรองผลงาน 5 ฉบับ',tr:'g',c:'reflet',f:()=>aN(portN(),5)},
 {id:'y1',g:'str',t:'รอดครบปี',d:'บริหารครบ 12 เดือนโดยเงินสดไม่ติดลบ',tr:'b',c:'runway',f:()=>aN(S.cash>=0?S.month-1:0,12)},
 {id:'y3',g:'str',t:'ผ่านพ้นสามปี',d:'บริหารครบ 36 เดือนโดยเงินสดไม่ติดลบ',tr:'g',c:'planfall',f:()=>aN(S.cash>=0?S.month-1:0,36)},
 {id:'y5',g:'str',t:'บริษัทห้าปี',d:'บริหารครบ 60 เดือน (โหมดไม่จำกัด)',tr:'g',c:'systems',sec:'เล่นต่อแบบไม่จำกัดให้นานพอ',f:()=>aN(S.cash>=0?S.month-1:0,60)},
 {id:'c15',g:'lrn',t:'นักเรียนรู้',d:'ปลดล็อกการ์ดความรู้ 15 ใบ',tr:'b',c:'decision',f:()=>aN(S.cards.length,15)},
 {id:'c50',g:'lrn',t:'นักเรียนตัวยง',d:'ปลดล็อกการ์ดความรู้ 50 ใบ',tr:'s',c:'decision',f:()=>aN(S.cards.length,50)},
 {id:'c100',g:'lrn',t:'ปรมาจารย์ CEO',d:'ปลดล็อกการ์ดความรู้ 100 ใบ',tr:'g',c:'decision',f:()=>aN(S.cards.length,100)},
 {id:'quiz10',g:'lrn',t:'ตอบถูกสิบข้อ',d:'ตอบแบบทดสอบประจำเดือนถูก 10 ข้อ',tr:'s',c:'finlit',f:()=>aN((S.quiz||[]).filter(x=>x.ok).length,10)},
 {id:'dec',g:'lrn',t:'ตัดสินใจอย่างมีหลัก',d:'คะแนนกระบวนการตัดสินใจเฉลี่ย 70 ขึ้นไป (10 ครั้งขึ้นไป)',tr:'g',c:'decision',f:()=>{const dl=S.dlog||[];return dl.length<10?aN(dl.length*7,70):aN(Math.round(dl.reduce((a,e)=>a+e.score,0)/dl.length),70)}},
 {id:'comp',g:'lrn',t:'CEO รอบด้าน',d:'สมรรถนะ CEO ครบ 8 ด้าน ทุกด้าน 60 ขึ้นไป',tr:'g',c:'acumen',f:()=>aN(Object.keys(COMP).filter(k=>(compV(k)||0)>=60).length,8)}
];
const ARANK=[[0,'CEO ฝึกหัด'],[100,'CEO มือใหม่'],[300,'CEO มืออาชีพ'],[600,'CEO แถวหน้า'],[900,'CEO ระดับตำนาน']];
let AFILT='all';
function achPts(){return ACH.filter(a=>(S.ach||{})[a.id]).reduce((x,a)=>x+ATIER[a.tr][1],0)}
function checkAch(){if(!S.profile)return;const first=!S.ach;S.ach=S.ach||{};const nw=[];
 ACH.forEach(a=>{if(S.ach[a.id])return;let r;try{r=a.f()}catch(e){return}if(r[0]>=r[1]){S.ach[a.id]=S.month;if(!first)nw.push(a)}});
 nw.forEach(a=>{log(`ปลดล็อกความสำเร็จ: ${a.t} (+${ATIER[a.tr][1]} แต้ม)`);UI.achToast({t:a.t,tr:a.tr,tier:ATIER[a.tr][0],pts:ATIER[a.tr][1]})})}
// renderAch() is React now (src/ui/Achievements.tsx)
// ---- rep.js ----
