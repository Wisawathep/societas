// ================= v6: hybrid business sim + virtual company =================
const SEGN={govs:'ภาครัฐ',sme:'ธุรกิจ SME',corp:'บริษัทขนาดกลาง-ใหญ่'};
const mseg=ENGINE.segment;
const lst=a=>a[a.length-1];
const pct=(a,b)=>b?Math.round(a/b*100):0;
const wPipe=()=>ENGINE.weightedPipeline(S.deals,CLIENTS);
const hasQA=d=>S.team.some(x=>x.as===d.id&&x.r==='QA Engineer');

// ----- virtual company: mail -----
const MTAG={client:'ลูกค้า',gov:'ภาครัฐ',team:'ทีม',acc:'บัญชี',bank:'ธนาคาร',mkt:'ข่าวตลาด',inv:'นักลงทุน',exec:'ผู้บริหาร'};
function mail(from,tag,subj,body,o={}){S.mail=S.mail||[];const id='m'+(S.mailN=(S.mailN||0)+1);
 S.mail.unshift({id,m:S.month,from,tag,subj,body:String(body||''),read:false,need:!!o.need,done:!o.need,chk:o.chk||null,act:o.act||null,res:'',pe:o.pe||(tag==='mkt'?'E':null),cy:o.cy||null});
 if(S.mail.length>150)S.mail.length=150;return id}
const EVX={cr:['ลูกค้าที่กำลังทำโครงการ','client'],late:['ฝ่ายบัญชีของลูกค้า','client'],startupcash:['คุณแพร (สตาร์ทอัพ)','client'],poach:['ฝ่าย HR','team'],burnout:['หัวหน้าทีมพัฒนา','team'],investor:['นักลงทุน','inv'],pdpa:['ผู้แจ้งเหตุภายนอก','client'],broker:['สายโทรศัพท์ไม่ระบุชื่อ','gov'],
 outage:['ทีม DevOps','team'],ipask:['ลูกค้า','client'],undercut:['ฝ่ายขาย','team'],conflict:['หัวหน้าทีมพัฒนา','team'],promote:['ฝ่าย HR','team'],leavereq:['ฝ่าย HR','team'],weekend:['ลูกค้า','client'],pocask:['ลูกค้า','client'],leak:['ทีมงาน','team'],subcon:['บริษัทพาร์ทเนอร์','client'],resign:['ฝ่าย HR','team'],estimate:['COO','exec'],uatdelay:['ลูกค้า','client'],sunk:['COO','exec'],referral:['ลูกค้าเดิม','client'],acquire:['นักลงทุน','inv']};
function evMail(e,h,b){const f=EVX[e.k]||['ทีมงาน','team'];const tg=EVTAG[e.k]||[];if(e.mid&&(S.mail||[]).some(m=>m.id===e.mid&&!m.done))S.evMail=e.mid;else{S.evMail=mail(f[0],f[1],h,b,{need:true,chk:'ev',pe:tg[0],cy:tg[1]});e.mid=S.evMail;S.mail[0].read=true}e.h=h;if(tg.length)learn1(['cynefin','pestel']);
 return `<p class="note">อีเมลเข้า · ต้องตัดสินใจ</p><div class="mailhd"><span><b>จาก</b> ${esc(f[0])}</span><span><b>ถึง</b> CEO</span><span><b>ส่งเมื่อ</b> ${esc(mLab(S.month))}</span></div>${pcHTML({pe:tg[0],cy:tg[1]})}`}
function evMailDone(out){const x=(S.mail||[]).find(m=>m.id===S.evMail);if(x){x.done=true;x.res=String(out||'')}S.evMail=null}

// ----- sync: invoices, mail states, market -----
function syncV6(){if(!S.profile)return;if(!S.mail&&!S.hist.length)S.mail=[];if(!S.mail){S.mail=[];mail('คุณอรุณี (เมนเทอร์)','exec','บริษัทมีระบบงานใหม่','ตอนนี้บริษัทมี CEO Dashboard กล่องอีเมล แฟ้มเอกสาร หน้าขายและลูกค้า โครงการ บุคลากร กลยุทธ์และ BI และหน้าเรียนรู้และประเมิน\nเริ่มจาก CEO Dashboard ทุกเดือน แล้วลองสั่งการผู้บริหารในห้องประชุมเดือนละ 2 ข้อ')}S.inv=S.inv||[];
 if(!S.mkt)S.mkt={govs:1,sme:1,corp:1,y:yr(S.month),news:['ตลาดปีนี้ทรงตัวทุกกลุ่ม (ข้อมูลเริ่มต้น)'],hist:[]};
 S.deals.forEach(d=>{if(d.cm==null)d.cm=S.month});
 S.recv.forEach(r=>{if(!r.no){const no=(S.invN=(S.invN||0)+1);r.no=no;S.inv.unshift({no,id:r.id,l:r.l,base:Math.round(r.a+(r.wht||0)),vat:Math.round(r.v||0),wht:Math.round(r.wht||0),net:Math.round(r.a),im:S.month,due:r.m,cur:r.m,st:'open'})}else{const v=S.inv.find(x=>x.no===r.no);if(v&&v.st==='open')v.cur=r.m}});
 if(S.inv.length>90)S.inv.length=90;
 S.mail.forEach(x=>{if(!x.need||x.done||!x.chk||x.chk==='ev')return;const [k,id]=x.chk.split(':');
  if(k==='p'){const p=S.team.find(q=>q.id===id);if(!p||(p.oo||0)>=x.m)x.done=true;return}
  const d=deal(id);if(!d||(k==='lead'&&d.stage!=='lead')||(k==='tor'&&!['tor','prep'].includes(d.stage))||(k==='ko'&&(d.ko||!d.proj||d.proj.done>=d.proj.effort)))x.done=true});
 S.mail.forEach(x=>{if(x.chk==='ev'&&!x.done&&x.id!==S.evMail)x.done=true});
}
function invPaid(r,bad){const v=(S.inv||[]).find(x=>x.no===r.no);if(v){v.st=bad?'bad':'paid';v.pm=S.month}}

// ----- CEO dashboard -----
function decisions(){const D=[],o=outflow(),rw=o?S.cash/o:9;
 S.deals.forEach(d=>{const c=CLIENTS[d.id];if(!c)return;const nm=projName(d.id);
  if(d.stage==='lead')D.push([2,`ประเมิน Go/No-Go: ${nm}`,'ลูกค้าใหม่รอคำตอบ ประเมินความคุ้มค่าก่อนใช้เวลาไปมาก','qualify',d.id,'ประเมิน (1)']);
  if(d.stage==='qual')D.push([1,`นัด Discovery: ${nm}`,'ผ่าน Go แล้ว แต่ยังไม่รู้ Pain จริง','meet',d.id,'นัดประชุม (2)']);
  if(d.stage==='met')D.push([2,`ทำ Proposal: ${nm}`,`รู้ข้อมูลลูกค้า ${d.facts.length}/${Object.keys(c.facts||{}).length} เรื่อง`,'propose',d.id,'ทำ Proposal (2)']);
  if(['tor','prep'].includes(d.stage)&&d.close)D.push([d.close<=S.month?3:2,`ตัดสินใจยื่นซอง: ${nm}`,`ปิดรับซองสิ้นเดือน ${d.close}${d.close<=S.month?' (เดือนนี้)':''}`,d.stage==='tor'?'tor':'bidprep',d.id,d.stage==='tor'?'อ่าน TOR (1)':'เตรียมซอง (2)']);
  if(d.stage==='won'&&d.proj&&!d.ko&&d.proj.done<d.proj.effort)D.push([3,`ประชุม Kick-off: ${nm}`,'ยังไม่ได้ตกลงขอบเขตและเกณฑ์ตรวจรับ คุณภาพลดทุกเดือนที่ไม่มี','kickoff',d.id,'Kick-off (1)']);
  if(d.maOffer&&!d.maDone)D.push([1,`เสนอ MA: ${nm}`,'ส่งมอบแล้ว ลูกค้ายังไม่มีสัญญาดูแลระบบ','maoffer',d.id,'เสนอ MA (1)'])});
 actDeals().forEach(d=>{const st=pstat(d);if(st.c==='bad'||st.c==='warn')D.push([st.c==='bad'?3:2,`โครงการ ${st.s}: ${projName(d.id)}`,st.known?`SPI ${st.spi!=null?st.spi.toFixed(2):'-'}`:'ทีมรายงานมา ความจริงอาจแย่กว่านี้','go','projects','ดูโครงการ'])});
 const bench=S.team.filter(p=>!p.as);if(bench.length&&actDeals().length)D.push([1,`มีคนว่าง ${bench.length} คน`,bench.map(p=>p.n).join(', ')+' ยังไม่ได้ทำงานที่เก็บเงินได้','go','projects','จัดคนลงงาน']);
 S.team.filter(p=>p.m<45&&(p.oo!==S.month||p.ooOpen===S.month)).forEach(p=>D.push([2,`${p.n} ขวัญกำลังใจต่ำ (${Math.round(p.m)})`,'เสี่ยงลาออก ควรคุยตัวต่อตัว','oneone',p.id,'คุย 1:1 (1)']));
 if(rw<3)D.push([3,`Runway เหลือ ${rw.toFixed(1)} เดือน`,'ดู forecast เร่งเก็บเงิน หรือเปิดวงเงิน OD','go','finance','ดูการเงิน']);
 if(!(S.dir&&S.dir.m===S.month)&&S.month>=2)D.push([1,'ยังไม่ได้สั่งการผู้บริหารเดือนนี้','เลือกได้ 2 คำสั่ง ไม่ใช้แต้ม มีผลตอนจบเดือน','go','meeting','ไปห้องประชุม']);
 if(S.month>=4&&!Object.keys(S.five||{}).length)D.push([1,'ยังไม่ได้วิเคราะห์ตลาด (Five Forces)','รู้ว่าตลาดไหนน่าเล่นก่อนเลือกทิศทางเติบโต','go','strategy','ไปหน้ากลยุทธ์']);
 if(S.quizM!==S.month&&S.month>=2)D.push([1,'แบบทดสอบประจำเดือน','ใช้ตัวเลขบริษัทของคุณเอง ไม่ใช้แต้ม','quiz','','ทำแบบทดสอบ']);
 if((!S.okr||S.okr.q!==qid())&&S.month>=2)D.push([cal(S.month)%3===1?2:1,'ตั้ง OKR ไตรมาสนี้','เลือกเป้าหมายและตัววัด 2-3 ข้อ ประเมินผลตอนสิ้นไตรมาส ไม่ใช้แต้ม','okr','','ตั้ง OKR']);
 pendList().forEach(([k,id])=>{if(k==='ev')D.push([4,`รอคุณตัดสินใจ: ${S.evPend.h||'เรื่องด่วน'}`,'คุณเลื่อนเรื่องนี้ไว้ ต้องตัดสินใจก่อนจบเดือน','pendev','','ตัดสินใจตอนนี้']);if(k==='neg')D.push([4,`ลูกค้ารอคำตอบ: ${projName(id)}`,'ลูกค้ายื่นเงื่อนไขมา ต้องตอบก่อนจบเดือน','pendneg',id,'ตอบลูกค้า']);if(k==='annual')D.push([4,'สรุปประจำปีและงบปีหน้า','ยังไม่ได้ตัดสินใจขึ้นเงินเดือนและโบนัส ต้องทำก่อนจบเดือน','pendannual','','เปิดสรุปปี'])});
 return D.sort((a,b)=>b[0]-a[0])}
function risks(){const R=[],o=outflow(),rw=o?S.cash/o:9,F=forecast(),neg=F.find(r=>r.end<0);
 if(rw<2)R.push([3,3,'เงินสดไม่พอจ่ายเงินเดือน',`Runway ${rw.toFixed(1)} เดือน`,'เร่งเก็บหนี้ ขอมัดจำ เปิด OD ชะลอการจ้าง','runway']);else if(rw<4)R.push([2,3,'เงินสดบาง',`Runway ${rw.toFixed(1)} เดือน`,'ดู forecast ก่อนรับงานที่ไม่มีมัดจำ','runway']);
 if(neg)R.push([2,3,'Forecast ติดลบ',`คาดว่าเงินสดติดลบเดือน ${neg.m}`,'หาเงินเข้าก่อนเดือนนั้น หรือลดค่าใช้จ่าย','forecast']);
 actDeals().forEach(d=>{const st=pstat(d),c=CLIENTS[d.id];if(st.c==='bad'||st.c==='warn')R.push([st.c==='bad'?3:2,st.c==='bad'?3:2,`${projName(d.id)} ล่าช้า`,st.known?`SPI ${st.spi!=null?st.spi.toFixed(2):'-'}`:'ข้อมูลจากทีมรายงาน','เพิ่มคนก่อนช้ามาก ตัดขอบเขตกับลูกค้า หรือ OT ระยะสั้น','evm']);
  if(c.type==='gov'&&d.due&&d.due-S.month<=1)R.push([3,2,`${projName(d.id)} ใกล้ครบสัญญารัฐ`,`ครบกำหนด ${mLab(d.due-1)} ค่าปรับ 0.1% ต่อวัน`,'ขอขยายเวลาถ้ามีเหตุตามระเบียบ หรือทุ่มคน','extension']);
  if(!hasQA(d)&&d.proj.done>d.proj.effort*.3)R.push([2,2,`${projName(d.id)} ไม่มี QA`,'บั๊กสะสมโดยไม่มีใครเห็น จะโผล่ตอนตรวจรับ','ลง QA หรือสั่ง Code Review','testpyr'])});
 const devs=S.team.filter(p=>isDev(p.r)),top=devs.slice().sort((a,b)=>b.k-a.k)[0];if(top&&top.k>=4&&devs.filter(p=>p.k>=4).length===1&&S.team.length>=3)R.push([2,3,`พึ่ง ${top.n} คนเดียว`,'Developer ทักษะสูงมีคนเดียว (Bus factor = 1)','ให้สอนงาน เขียนเอกสาร จับคู่ Code review','busfactor']);
 const rv=S.deals.filter(d=>d.proj&&d.proj.rec),tot=rv.reduce((a,d)=>a+d.proj.rec,0),mx=rv.slice().sort((a,b)=>b.proj.rec-a.proj.rec)[0];if(S.month>=6&&tot&&mx&&mx.proj.rec/tot>.5)R.push([2,2,'พึ่งลูกค้ารายเดียว',`${projName(mx.id)} ${pct(mx.proj.rec,tot)}% ของรายได้`,'หาลูกค้ากลุ่มอื่นเพิ่ม','kam']);
 const od=(S.inv||[]).filter(v=>v.st==='open'&&S.month>v.due);if(od.length)R.push([2,2,`ลูกหนี้เกินกำหนด ${od.length} ใบ`,B(od.reduce((a,v)=>a+v.net,0)),'ส่งเอกสารให้ครบ โทรตาม หรือแฟกตอริ่ง','aging']);
 const wv=wPipe();if(S.month>=3&&wv<burn()*3)R.push([2,3,'งานในมือไม่พอ',`Pipeline ถ่วงน้ำหนัก ${B(wv)} น้อยกว่าค่าใช้จ่าย 3 เดือน`,'หาลูกค้าใหม่ ทำการตลาด ดูแลลูกค้าเดิม','pipeline']);
 const low=S.team.filter(p=>p.m<50);if(low.length)R.push([low.length>1?3:2,2,'คนเสี่ยงลาออก',low.map(p=>p.n).join(', '),'คุย 1:1 ลด OT ดูเงินเดือนเทียบตลาด','turnover']);
 [['citDue','ภ.ง.ด.50'],['pnd51','ภ.ง.ด.51']].forEach(([k,l])=>{const x=S[k];if(x&&x.a>0&&x.m-S.month<=2)R.push([3,1,`ภาษีที่ต้องจ่าย: ${l}`,`${B(x.a)} ใน ${mLab(x.m)}`,'กันเงินไว้ล่วงหน้า','pnd50'])});
 return R.map(r=>({l:r[0],i:r[1],s:r[0]*r[1],t:r[2],d:r[3],m:r[4],c:r[5]})).sort((a,b)=>b.s-a.s)}
const LV=['','ต่ำ','กลาง','สูง'];
function growthCost(){return S.growth&&S.growth.k==='pdev'&&S.month-S.growth.m<6?80000:0}
function dashFin(){const H=S.hist,h=lst(H)||{rev:0,cost:0,dc:0},y=yr(S.month),Y=H.filter(x=>yr(x.m)===y),yv=Y.reduce((a,x)=>a+x.rev,0),yc=Y.reduce((a,x)=>a+x.cost,0),ydc=Y.reduce((a,x)=>a+(x.dc||0),0);
 const pay=S.team.reduce((a,p)=>a+p.s,0),sso=S.team.reduce((a,p)=>a+Math.min(p.s*CFG.SSO_RATE,ssoCap()),0);
 const ex=[['เงินเดือน',pay],['ประกันสังคม',sso],['ออฟฟิศ',off()],['เครื่องมือ/Cloud',tools()],['ผ่อนเงินยืม',S.loan>0?FUND.loan.pay:0],['ดอกเบี้ย OD',S.odUsed*odRate()],['ลงทุนสินค้า',growthCost()]].filter(x=>x[1]>0),mx=Math.max(1,...ex.map(x=>x[1]));
 return `<div class="kv"><div><span>รายได้เดือนก่อน</span><b>${B(h.rev)}</b></div><div><span>กำไรเดือนก่อน</span><b class="${h.rev-h.cost<0?'bad':'ok'}">${B(h.rev-h.cost)}</b></div><div><span>รายได้ปีนี้</span><b>${B(yv)}</b></div><div><span>กำไรปีนี้</span><b class="${yv-yc<0?'bad':'ok'}">${B(yv-yc)}</b></div><div><span>กำไรขั้นต้นปีนี้</span><b>${yv?pct(yv-ydc,yv)+'%':'-'}</b></div><div><span>เป้ารายได้ต่อเดือน</span><b>${B(plan().rev)}</b></div></div>
 <h3 style="margin-top:14px">ค่าใช้จ่ายประจำเดือน ${B(ex.reduce((a,x)=>a+x[1],0))}</h3>${ex.map(([l,v])=>`<div class="rbar w"><span>${l}</span><i style="width:${v/mx*100}%"></i><span>${B(v)}</span></div>`).join('')}<p class="note">รายได้นับตามงานที่ทำเสร็จ (เกณฑ์คงค้าง) ไม่ใช่เงินที่เข้า ดูความต่างในหน้าการเงิน</p>`}
function renderDash(){if(!S.profile||!$('dDec'))return;syncV6();
 const D=decisions(),R=risks(),M=(S.mail||[]).slice(0,4),un=(S.mail||[]).filter(x=>!x.read).length;
 const bt=(a,id,l)=>a==='go'?`<button class="sm" data-go="${id}">${esc(l)}</button>`:`<button class="sm" data-act="${a}" data-id="${esc(id)}">${esc(l)}</button>`;
 $('dDec').innerHTML=consHTML()+(D.length?D.slice(0,8).map(([u,t,d,a,id,l])=>`<div class="tip l${u>=3?3:u===2?2:1}"><b>${esc(t)}</b><span>${esc(d)}</span>${bt(a,id,l)}</div>`).join('')+(D.length>8?`<p class="note">และอีก ${D.length-8} เรื่อง</p>`:''):'<p class="note">ไม่มีเรื่องค้าง ใช้เวลาไปหาลูกค้าใหม่หรือพัฒนาทีม</p>');
 $('dRisk').innerHTML=R.length?`<table><tr><td>ความเสี่ยง</td><td>โอกาส</td><td>ผลกระทบ</td></tr>${R.slice(0,7).map(r=>`<tr><td><b class="${r.s>=6?'bad':r.s>=4?'warn':''}">${esc(r.t)}</b><br><span class="note">${esc(r.d)}${mode()!=='blind'?' · รับมือ: '+esc(r.m):''}</span>${CARDS[r.c]?` <button class="sm" data-act="card" data-id="${r.c}">หลักคิด</button>`:''}${rrHTML(r)}</td><td>${LV[r.l]}</td><td>${LV[r.i]}</td></tr>`).join('')}</table><p class="note">Risk Register: คะแนน = โอกาสเกิด × ผลกระทบ ทบทวนทุกเดือน</p>`:'<p class="note">ยังไม่พบความเสี่ยงสำคัญ</p>';
 $('dFin').innerHTML=dashFin();
 $('dMail').innerHTML=(M.length?M.map(x=>`<button class="mrow${x.read?'':' unread'}" data-act="mopen" data-id="${x.id}"><span class="mtag">${MTAG[x.tag]||x.tag}</span><b>${esc(x.subj)}</b><span class="note">${esc(x.from)} · เดือน ${x.m}</span></button>`).join(''):'<p class="note">ยังไม่มีอีเมล</p>')+`<button class="sm" data-go="inbox">เปิดกล่องอีเมล${un?' ('+un+' ยังไม่อ่าน)':''}</button>`}

// ----- Sales & client -----
function reqHTML(d){const c=CLIENTS[d.id],F=c.facts,ks=Object.keys(F),G={S:'Situation: สภาพปัจจุบัน',P:'Problem: ปัญหา',I:'Implication: ผลกระทบ',N:'Need-payoff: มูลค่า'};
 return `<div class="deal"><div class="dhd">${clientAv(d.id,70,84)}<h3>${esc(c.name)}</h3></div><div class="grid2">${Object.entries(G).map(([s,l])=>{const all=ks.filter(k=>F[k].s===s),kn=all.filter(k=>d.facts.includes(k));return `<div><b>${l}</b> <span class="note">${kn.length}/${all.length}</span>${kn.map(k=>`<div class="note">• ${esc(F[k].k)}: ${esc(F[k].v)}</div>`).join('')||'<div class="note">ยังไม่รู้</div>'}</div>`}).join('')}</div>${meddHTML(d)}
 <p class="note">${F.dm&&!d.facts.includes('dm')?'ยังไม่รู้ว่าใครอนุมัติเงิน (MEDDIC: Economic buyer) · ':''}${F.pain&&!d.facts.includes('pain')?'ยังไม่รู้ Pain จริง ขอบเขตที่ตรงใจลูกค้าจะยังไม่ปรากฏ · ':''}${d.facts.length>=ks.length?'ข้อมูลครบ พร้อมทำ Proposal':''}</p></div>`}
// renderSales() is React now (src/ui/Sales.tsx); syncV6() stays in renderView.

// ----- Project management -----
function burnSVG(d){const p=d.proj,hd=[0,...(p.hd||[])],pm=p.planM||3,n=Math.max(pm,hd.length-1,1),W=300,H=140,x=i=>34+i*(W-44)/n,y=v=>H-22-v/p.effort*(H-44);
 return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="ความคืบหน้าเทียบแผน"><line x1="34" x2="${W-10}" y1="${y(p.effort)}" y2="${y(p.effort)}" stroke="#555" stroke-dasharray="3 3"/><line x1="34" x2="${W-10}" y1="${y(0)}" y2="${y(0)}" stroke="#444"/><polyline fill="none" stroke="#999" stroke-width="2" stroke-dasharray="6 4" points="${x(0)},${y(0)} ${x(pm)},${y(p.effort)}"/><polyline fill="none" stroke="var(--hot)" stroke-width="3" points="${hd.map((v,i)=>x(i)+','+y(Math.min(v,p.effort))).join(' ')}"/><text x="34" y="14">เส้นประ = แผน · แดง = งานเสร็จจริง</text><text x="${W-10}" y="${H-6}" text-anchor="end">${n} เดือน</text><text x="34" y="${H-6}">เริ่ม</text></svg>`}
function projCard(d){const p=viewP(d),c=CLIENTS[d.id],st=pstat(d),v=projV(d),rem=p.effort-p.done,eta=v>0?S.month+Math.ceil(rem/v)-1:null,st0=p.start||d.wonM||S.month,pe=st0+(p.planM||3)-1,due=c.type==='gov'&&d.due?d.due-1:pe;
 const mem=S.team.filter(x=>x.as===d.id),others=S.team.filter(x=>x.as!==d.id),t=TERMS[d.term]||{d:0,m:.4,f:.3},mile=c.type==='gov'?[[.33,.3],[.66,.4],[1,.3]]:[[.5,t.m],[1,t.f]];
 const near=mile.some(([th,pc],i)=>pc&&!(p.ms||[]).includes(i)&&p.done>=(th-.15)*p.effort);
 const where=x=>x.as?(x.as==='train'?'ฝึกอบรม':x.as==='sales'?'ช่วยขาย':projName(x.as)):'ว่าง';
 return `<section class="pan"><h2><span class="ptitle">${esc(projName(d.id))}</span> <span class="tag ${st.c}">${st.s}${st.known?'':' · ทีมรายงาน'}</span></h2>
 <p class="note">${esc(c.name)} · มูลค่า ${B(d.price)} · เริ่ม ${mLab(st0)} · แผน ${p.planM||'-'} เดือน (ถึง ${mLab(pe)})${c.type==='gov'&&d.due?' · ครบสัญญา '+mLab(d.due-1):''}${d.ko?' · Kick-off แล้ว':' · <b class="warn">ยังไม่ Kick-off</b>'}</p>
 ${knownP(d)?'':'<p class="note warn">ตัวเลขในส่วนนี้มาจากที่ทีมรายงาน ยังไม่มี PM หรือการตรวจเชิงลึกเดือนนี้ ความจริงอาจช้ากว่านี้</p>'}<div class="grid2"><div>${burnSVG({...d,proj:p})}</div><div class="kv"><div><span>ความคืบหน้า</span><b>${pct(p.done,p.effort)}%</b></div><div><span>SPI</span><b>${st.spi!=null?st.spi.toFixed(2):'?'}</b></div><div><span>CPI</span><b class="${cpiK(d)==null?'':cpiK(d)<.9?'bad':cpiK(d)<1?'warn':'ok'}">${cpiK(d)!=null?cpiK(d).toFixed(2):'?'}</b></div><div><span>กำไรขั้นต้น เสนอ → คาด</span><b class="${gmK(d)!=null&&gmK(d)<(d.estGM||0)-.1?'bad':''}">${d.estGM!=null?Math.round(d.estGM*100)+'%':'-'} → ${gmK(d)!=null?Math.round(gmK(d)*100)+'%':'?'}</b></div><div><span>ความเร็วตอนนี้</span><b>${v.toFixed(1)}/ด.</b></div><div><span>คาดว่าเสร็จ</span><b class="${!eta||eta>due?'bad':'ok'}">${eta?mLab(eta):'ไม่มีคนทำ'}</b></div><div><span>คุณภาพ</span><b>${Math.round(p.q)}</b></div><div><span>บั๊กสะสม</span><b>${hasQA(d)||d.audit===S.month?Math.round(p.debt||0):'?'}</b></div><div><span>งานรอ QA ทดสอบ</span><b class="${(p.wait||0)>2?'warn':''}">${Math.round(p.wait||0)} แต้ม</b></div></div></div>
 <p class="note">ประเมิน Timeline: งานเหลือ ${Math.round(rem)} แต้ม (≈ ${Math.round(rem*5)} Man-day) ÷ ความเร็วทีมชุดนี้ ${v.toFixed(1)} แต้ม/เดือน${eta&&eta>due?' · <b class="bad">เกินแผน ต้องเพิ่มคน ลดขอบเขต หรือคุยกับลูกค้า</b>':''}</p>
 <h3 style="margin-top:12px">Milestone และงวดเงิน</h3><table><tr><td>งวด</td><td>เงื่อนไข</td><td>เงิน (ก่อน VAT)</td><td>สถานะ</td></tr>${t.d&&c.type!=='gov'?`<tr><td>มัดจำ</td><td>เซ็นสัญญา</td><td>${B(d.price*t.d)}</td><td>ออกใบแจ้งหนี้แล้ว</td></tr>`:''}${mile.map(([th,pc],i)=>pc?`<tr><td>งวด ${i+1}</td><td>งานเสร็จ ${Math.round(th*100)}% + ตรวจรับ</td><td>${B(d.price*pc)}</td><td>${(p.ms||[]).includes(i)?`<span class="ok">ส่งมอบแล้ว${(p.msM||{})[i]?' เดือน '+p.msM[i]:''}</span>`:p.done>=(th-.15)*p.effort?'<span class="warn">ใกล้ถึง</span>':'รอ'}</td></tr>`:'').join('')}</table>
 <h3 style="margin-top:12px">ทีมในโครงการ</h3>${mem.map(x=>`<div class="person hasav">${avatar(x)}<div><b>${esc(x.n)}</b> <span class="note">${esc(x.r)} · ทักษะ ${x.k}/5 · ขวัญ ${Math.round(x.m)}</span></div><button class="sm" data-act="unassign" data-id="${x.id}">ถอนออก</button></div>`).join('')||'<p class="bad">ไม่มีใครทำงานนี้</p>'}
 ${others.length?`<label for="ap-${d.id}" class="note">ดึงคนเข้าโครงการ</label><select id="ap-${d.id}" data-addp="${d.id}"><option value="">เลือกคน...</option>${others.map(x=>`<option value="${x.id}">${esc(x.n)} · ${esc(x.r)} · ทักษะ ${x.k} · ตอนนี้: ${esc(where(x))}</option>`).join('')}</select>`:''}
 <h3 style="margin-top:12px">Change Request</h3>${(d.crs||[]).length?`<table>${d.crs.map(r=>`<tr><td>เดือน ${r.m}: ${({free:'ทำให้ฟรี',crq:'ทำเป็น CR คิดเงินเพิ่ม',later:'เลื่อนไปเฟส 2'})[r.v]||esc(r.v)}</td><td>${r.v==='later'?'-':'+'+r.e+' แต้มงาน'}</td></tr>`).join('')}</table>`:'<p class="note">ยังไม่มีคำขอเปลี่ยนแปลง</p>'}
 <div class="acts" style="margin-top:10px">${!d.ko?`<button class="pri" data-act="kickoff" data-id="${d.id}">ประชุม Kick-off (1)</button>`:''}<button data-act="audit" data-id="${d.id}" ${d.audit===S.month?'disabled':''}>ตรวจเชิงลึก (1)</button>${near?`<button data-act="uat" data-id="${d.id}" ${d.uat===S.month?'disabled':''}>เตรียม UAT กับลูกค้า (1)</button>`:''}<button data-act="manage" data-id="${d.id}" ${S.managed.includes(d.id)?'disabled':''}>CEO ลงไปช่วยคุม (1)</button><button data-act="ot" data-id="${d.id}" class="${p.ot?'on':''}">OT เดือนนี้: ${p.ot?'เปิด':'ปิด'}</button></div></section>`}
function renderProjects(){const el=$('projx');if(!el||!S.profile)return;const A=S.deals.filter(d=>d.stage==='won'&&d.proj&&CLIENTS[d.id]),act=A.filter(d=>d.proj.done<d.proj.effort),done=A.filter(d=>d.proj.done>=d.proj.effort).slice(-5),free=S.team.filter(p=>!p.as);
 el.innerHTML=`<section class="pan"><h2><span class="ptitle">ภาพรวมกำลังคน</span></h2><div class="kv"><div><span>โครงการที่ทำอยู่</span><b>${act.length}</b></div><div><span>กำลังทีมรวม</span><b>${teamV().toFixed(1)} แต้ม/ด.</b></div><div><span>งานค้างทั้งหมด</span><b>${Math.round(act.reduce((a,d)=>a+d.proj.effort-d.proj.done,0))} แต้ม</b></div><div><span>คนว่าง</span><b class="${free.length&&act.length?'warn':''}">${free.length}</b></div><div><span>งาน MA/รับประกัน</span><b>${(S.ma||[]).length} ระบบ</b></div><div><span>ต้นทุนต่อแต้มงาน</span><b>${B(costPt())}</b></div></div><p class="note">1 แต้มงาน ≈ 5 Man-day · ความเร็วจริงขึ้นกับคนที่จัดลง ทักษะ ขวัญกำลังใจ และตำแหน่งที่ช่วยกัน (Senior สอน Junior, SA ออกแบบ, PM ประสานงาน)</p><div class="acts"><button class="sm" data-act="card" data-id="evm">หลักคิด SPI</button><button class="sm" data-act="card" data-id="scope">Scope Change</button><button class="sm" data-act="card" data-id="uat">UAT</button></div></section>
 ${act.map(projCard).join('')||'<section class="pan"><p class="note">ยังไม่มีโครงการที่กำลังทำ ไปหน้าขายและลูกค้าเพื่อปิดดีล</p></section>'}
 ${done.length?`<section class="pan"><h2><span class="ptitle">ส่งมอบแล้ว</span></h2><table><tr><td>โครงการ</td><td>ส่งมอบ</td><td>คุณภาพ</td><td>Change Request</td></tr>${done.map(d=>`<tr><td>${esc(projName(d.id))}</td><td>${d.doneM?mLab(d.doneM):'-'}</td><td>${Math.round(d.proj.q)}</td><td>${(d.crs||[]).length}</td></tr>`).join('')}</table></section>`:''}`}
function uat(id){const d=deal(id);if(!d||d.uat===S.month||!spend(1))return;d.uat=S.month;learn('uat');learn1(['dod','stakeholder']);comp('ops',80);log(`เตรียม UAT กับ ${CLIENTS[id].who}: ตกลง Test case และวันตรวจรับล่วงหน้า`);render();save();showQueue()}

// ----- Finance & accounting -----
const pit=a=>ENGINE.personalIncomeTax(a,S&&S.month?S.month:0);
// renderFin2() is React now (src/ui/Finance2.tsx)
// ----- Human resources -----
const mktSal=p=>ENGINE.marketSalary(p);
const flight=p=>ENGINE.flightRisk(S,p);
const perf=p=>ENGINE.performance(p);
// renderHR() is React now (src/ui/Hr.tsx)
function oneone(id){const p=S.team.find(x=>x.id===id);if(!p)return;if(!(p.oo===S.month&&p.ooOpen===S.month)){if(p.oo===S.month||!spend(1))return;p.oo=S.month;p.ooOpen=S.month;p.m=clamp(p.m+3,0,100);learn('oneonone');learn1(['sbi','drive','psysafe']);comp('people',75)}
 const ms=mktSal(p),C=[];if(p.m<50)C.push('ช่วงนี้เหนื่อย และไม่แน่ใจว่าบริษัทจะไปทางไหน');if(p.s<ms*.9)C.push(`เพื่อนในตลาดตำแหน่งเดียวกันได้ราว ${B(ms)} มากกว่าตัวเอง`);if(!p.as)C.push('ไม่ค่อยมีงานที่ท้าทาย รู้สึกไม่ได้ใช้ฝีมือ');if(S.deals.some(d=>d.id===p.as&&d.proj&&d.proj.ot))C.push('ทำ OT ติดกันจนไม่มีเวลาส่วนตัว');if(p.k<4)C.push('อยากได้คอร์สหรือคนสอนเพื่อเก่งขึ้น');if(p.tr==='ย้ายงานบ่อย')C.push('ยอมรับว่ามีบริษัทอื่นทักมาบ่อย');if(!C.length)C.push('พอใจกับทีมและงานตอนนี้ อยากรู้ว่าตัวเองจะโตไปทางไหน');
 const f=flight(p);log(`คุย 1:1 กับ ${p.n}: ${C[0]}`);
 modal(`<p class="note">One-on-One · ${esc(mLab(S.month))}</p><h2><span class="ptitle">คุยกับ ${esc(p.n)}</span></h2>${C.map(c=>`<div class="msg them" style="max-width:100%">"${esc(c)}"</div>`).join('')}<p>ความเสี่ยงลาออก: <b class="${f>=3?'bad':f>=2?'warn':'ok'}">${LV[f>=3?3:f>=2?2:1]}</b> · ขวัญกำลังใจ +3 จากการได้คุย</p><p class="note">ผู้จัดการตัวจริงรู้เรื่องพวกนี้จากการถามและฟัง ไม่ใช่จากตัวเลขในระบบ</p>${adv('oneonone')}${ooOpts(p,C)}`)}

// ----- Executive meeting: CTO + directives -----
function ctoRep(){const act=actDeals(),noqa=act.filter(d=>!hasQA(d)),kd=act.filter(d=>hasQA(d)||d.audit===S.month),debt=kd.reduce((a,d)=>a+(d.proj.debt||0),0),single=['Senior Developer','System Analyst (SA)','DevOps Engineer'].filter(r=>S.team.filter(p=>p.r===r).length===1),ak=S.team.length?S.team.reduce((a,p)=>a+p.k,0)/S.team.length:0;
 return ['CTO','เทคโนโลยี',[`ทักษะเฉลี่ยทีม ${ak.toFixed(1)}/5 · กำลังฝึกอบรม ${S.team.filter(p=>p.as==='train').length} คน`,noqa.length?`โครงการที่ไม่มี QA: ${noqa.map(d=>projName(d.id)).join(', ')} (ไม่รู้จำนวนบั๊กจริง)`:act.length?'ทุกโครงการมี QA ดูแล':'',kd.length?`บั๊กสะสมที่มองเห็น ${Math.round(debt)} จุด`:'',has('DevOps Engineer')?'มี DevOps ดูแล Deploy และ SLA':'ไม่มี DevOps ถ้าระบบลูกค้าล่ม แก้ช้าและเสี่ยงโดนหักค่าบริการ',single.length?`ตำแหน่งที่มีคนเดียว (Bus factor 1): ${single.join(', ')}`:''].filter(Boolean)]}
function ctoCtx(){return{โปรเจค:actDeals().map(d=>({ชื่อ:projName(d.id),มีQA:hasQA(d),บั๊กสะสม:hasQA(d)||d.audit===S.month?Math.round(d.proj.debt||0):'ไม่ทราบ',คุณภาพ:Math.round(d.proj.q)})),ทีม:S.team.map(p=>({ตำแหน่ง:p.r,ทักษะ:p.k,หน้าที่:p.as||'ว่าง'})),มีDevOps:has('DevOps Engineer')}}
const DIRS={collect:['CFO','เร่งติดตามหนี้','งวดที่ครบกำหนดเดือนหน้ามีโอกาส 50% เข้ามาเดือนนี้ ลูกค้าบางรายไม่ชอบถูกเร่ง (ชื่อเสียง −1)','ccc'],
 cut:['CFO','คุมค่าใช้จ่ายส่วนกลาง','ค่าเครื่องมือลด 30% เดือนนี้ ขวัญทีม −2','breakeven'],
 crgate:['COO','คำขอเพิ่มงานต้องผ่าน Change Request','คุณภาพทุกโครงการ +2 ลูกค้าเอกชนบางรายหงุดหงิด','scope'],
 crunch:['COO','เร่งส่งงาน (Crunch)','ความเร็วทุกโครงการ +10% ขวัญทีม −4 บั๊กสะสมเพิ่ม 30%','secondorder'],
 debt:['CTO','Tech Debt Sprint','บั๊กสะสมลดครึ่งหนึ่ง แต่ความเร็ว −15% เดือนนี้','techdebt'],
 review:['CTO','บังคับ Code Review และ Automated Test','บั๊กเพิ่มครึ่งเดียว ความเร็ว −5% ค่าเครื่องมือ +3,000','testpyr'],
 mkt:['Sales','ทำการตลาดเชิงรุก','โอกาสลูกค้าติดต่อเข้ามา +15% ค่าใช้จ่าย 15,000','cacltv'],
 farm:['Sales','ดูแลลูกค้าเดิม (Account Farming)','โอกาสได้งานเฟส 2 เป็น 2 เท่า และลูกค้าต่อ MA ง่ายขึ้น','kam'],
 keep:['HR','โปรแกรมรักษาคน','ขวัญทีม +4 ค่าใช้จ่ายคนละ 2,000','turnover'],
 hunt:['HR','ประกาศรับสมัครเชิงรุก','ผู้สมัครในตลาดเดือนหน้า 5 คน ค่าประกาศ 10,000','hiring']};
const dirSel=()=>S.dir&&S.dir.m===S.month?S.dir.ks:[];
const dirOn=k=>(S.dirNow||[]).includes(k);
function dirHTML(){const sel=dirSel();return `<section class="pan"><h2><span class="ptitle">สั่งการเดือนนี้</span> <span class="note">เลือกได้ 2 ข้อ · ไม่ใช้แต้ม · มีผลตอนจบเดือน</span></h2><p class="note">ทุกคำสั่งมีผลที่ตั้งใจและผลข้างเคียง ลองคิดต่อว่า "แล้วจากนั้นจะเกิดอะไร"</p><div class="grid2">${['CFO','COO','CTO','Sales','HR'].map(r=>`<div><h3 style="margin-top:10px">${r}</h3>${Object.entries(DIRS).filter(([,x])=>x[0]===r).map(([k,x])=>`<button class="opt ${sel.includes(k)?'on':''}" data-act="dir" data-id="${k}" aria-pressed="${sel.includes(k)}"><b>${sel.includes(k)?'✓ ':''}${esc(x[1])}</b><span class="hint">${esc(x[2])}</span></button>`).join('')}</div>`).join('')}</div><p class="note">เลือกแล้ว ${sel.length}/2</p></section>`}
function dirToggle(k){if(!DIRS[k])return;S.dir=S.dir&&S.dir.m===S.month?S.dir:{m:S.month,ks:[]};const i=S.dir.ks.indexOf(k);if(i>=0)S.dir.ks.splice(i,1);else{if(S.dir.ks.length>=2)return toast('เลือกได้เดือนละ 2 คำสั่ง ยกเลิกข้อเดิมก่อน');S.dir.ks.push(k);learn(DIRS[k][3]);S.dirUsed=(S.dirUsed||0)+1;log(`CEO สั่งการ ${DIRS[k][0]}: ${DIRS[k][1]}`)}render();save();showQueue()}
function dirPre(lines){S.dirNow=dirSel().slice();if(S.dirNow.length)lines.push(['คำสั่งผู้บริหารเดือนนี้: '+S.dirNow.map(k=>DIRS[k][1]).join(', '),0]);
 if(dirOn('collect')){let n=0;S.recv.filter(r=>r.m===S.month+1&&r.id!=='startup').forEach(r=>{if(rnd()<.5){r.m=S.month;n++}});if(n){repAdj(-1,'sme','ทวงเงินลูกค้าเร็วจนลูกค้ารู้สึกถูกเร่ง');lines.push([`CFO ตามหนี้ได้เร็วขึ้น ${n} รายการ`,0])}}}
const dirVel=()=>(dirOn('crunch')?1.1:1)*(dirOn('debt')?.85:1)*(dirOn('review')?.95:1);
const dirDebt=()=>(dirOn('review')?.5:1)*(dirOn('crunch')?1.3:1);
function dirMonth(cost,lines,act){
 if(dirOn('cut'))cost('ประหยัดค่าเครื่องมือ (คำสั่ง CFO)',-Math.round(tools()*.3));
 if(dirOn('review'))cost('เครื่องมือทดสอบอัตโนมัติ (คำสั่ง CTO)',3000);
 if(dirOn('mkt'))cost('ค่าการตลาด (คำสั่ง Sales)',15000);
 if(dirOn('keep'))cost('โปรแกรมรักษาคน (คำสั่ง HR)',2000*S.team.length);
 if(dirOn('hunt'))cost('ค่าประกาศรับสมัครงาน (คำสั่ง HR)',10000);
 const dm=(dirOn('cut')?-2:0)+(dirOn('crunch')?-4:0)+(dirOn('keep')?4:0);if(dm)S.team.forEach(p=>p.m=clamp(p.m+dm,0,100));
 if(dirOn('crgate')){act.forEach(d=>d.proj.q=clamp(d.proj.q+2,20,100));if(act.some(d=>!CLIENTS[d.id].type.startsWith('gov'))&&rnd()<.3){repAdj(-1,'corp','ลูกค้าบ่นว่าขอแก้นิดเดียวต้องทำเอกสาร');lines.push(['ลูกค้าเอกชนบ่นว่าขอแก้นิดเดียวต้องทำเอกสาร Change Request',0])}}
 if(dirOn('debt'))act.forEach(d=>d.proj.debt=(d.proj.debt||0)*.5)}

// ----- Strategy & BI -----
const MNEWS={govs:[['งบประมาณภาครัฐด้านดิจิทัลเพิ่มขึ้น หน่วยงานเร่งทำระบบบริการออนไลน์',1.25],['งบประมาณผ่านสภาล่าช้า โครงการใหม่ของรัฐเริ่มช้ากว่าปกติ',.75],['ภาครัฐคงงบใกล้เคียงปีก่อน',1]],
 sme:[['ธุรกิจ SME ฟื้นตัว เริ่มลงทุนระบบหลังร้านและการขายออนไลน์',1.2],['เศรษฐกิจชะลอ SME ชะลอการลงทุนไอที หันไปใช้ SaaS สำเร็จรูป',.8],['ตลาด SME ทรงตัว',1]],
 corp:[['องค์กรเร่งทำ Digital Transformation และระบบ AI ภายใน',1.25],['องค์กรใหญ่ตัดงบโครงการใหม่ เน้นดูแลระบบเดิม',.8],['ตลาดองค์กรทรงตัว แต่ฝ่ายจัดซื้อเข้มเรื่องราคา',1]]};
const RIVALS=[
 {n:'ซอฟต์คราฟต์ ตัวอย่าง จำกัด',seg:'sme',p:.8,g:'โตเร็ว ได้ลูกค้าจำนวนมาก',s:'ราคาต่ำ ใช้เทมเพลตสำเร็จรูป ปิดงานเร็ว',a:'เชื่อว่าลูกค้า SME ดูราคาเป็นหลัก',c:'ทีม Junior เยอะ ต้นทุนต่ำ คุณภาพไม่สม่ำเสมอ'},
 {n:'จีโอวี ดิจิทัล ตัวอย่าง จำกัด',seg:'govs',p:.9,g:'เป็นผู้นำงานภาครัฐในภูมิภาค',s:'ยื่นประมูลแทบทุกงาน มีผลงานรัฐหลายสิบล้าน',a:'เชื่อว่าชนะได้ด้วยผลงานอ้างอิงและราคา',c:'รู้ระเบียบพัสดุดี หลักประกันพร้อม แต่ข้อเสนอเทคนิคเป็นแบบเดิม'},
 {n:'เอ็นเตอร์ไพรซ์ โซลูชันส์ ตัวอย่าง จำกัด (มหาชน)',seg:'corp',p:1.25,g:'รักษาส่วนแบ่งลูกค้าองค์กร',s:'ขายแพ็กเกจใหญ่ ERP และ Cloud ครบวงจร',a:'เชื่อว่าองค์กรเลือกแบรนด์ที่ปลอดภัย',c:'แบรนด์แข็ง ทีมใหญ่ แต่ช้าและแพง ไม่สนงานเล็ก'},
 {n:'กลุ่มฟรีแลนซ์และทีมเล็ก',seg:'sme',p:.6,g:'หารายได้เป็นรายงาน',s:'รับทุกงาน ราคาต่ำมาก',a:'เชื่อว่างานเล็กไม่ต้องมีเอกสาร',c:'ยืดหยุ่น ถูก แต่หายง่าย ไม่มีการรับประกัน'}];
const CMOVES=['ซอฟต์คราฟต์ ตัวอย่าง ลดราคาแพ็กเกจระบบหลังร้านลง 20% เพื่อแย่งลูกค้า SME','จีโอวี ดิจิทัล ตัวอย่าง ได้งานรัฐใหญ่ 2 งาน ทีมเต็ม อาจไม่ยื่นงานเล็กช่วงนี้','เอ็นเตอร์ไพรซ์ โซลูชันส์ ตัวอย่าง เปิดหน่วยธุรกิจ AI สำหรับองค์กร','ฟรีแลนซ์หลายรายใช้ AI ช่วยเขียนโค้ด เสนอราคาต่ำลงอีก','บริษัท Outsource จากต่างประเทศเริ่มรับงานในไทยด้วยค่าแรงต่ำกว่า'];
const rival=seg=>pick(RIVALS.filter(r=>r.seg===seg))||RIVALS[0];
function marketNews(){S.mkt=S.mkt||{};const y=yr(S.month),txt=[];Object.entries(MNEWS).forEach(([k,a])=>{const [t,f]=pick(a);S.mkt[k]=f;txt.push(`${SEGN[k]}: ${t}`)});const cm=pick(CMOVES);S.mkt.y=y;S.mkt.news=[...txt,'คู่แข่ง: '+cm];S.mkt.hist=(S.mkt.hist||[]).concat([{y,govs:S.mkt.govs,sme:S.mkt.sme,corp:S.mkt.corp}]);
 mail('ฝ่ายวิเคราะห์ตลาด','mkt',`สรุปภาวะตลาดปีที่ ${y}`,txt.join('\n')+'\n\nความเคลื่อนไหวคู่แข่ง: '+cm+'\n\n(สถานการณ์จำลองสำหรับฝึกอ่านตลาด ไม่ใช่ข้อมูลจริง)',{act:{l:'ดูหน้ากลยุทธ์',go:'strategy'}});learn1(['pestel','competitor'])}
function mktW(ww){const M=S.mkt||{},out=[];ww.forEach(t=>{const f=M[t]||1;if(f<=.8&&rnd()<.5)return;out.push(t);if(f>=1.15)out.push(t)});if(S.growth&&S.growth.k==='mdev'&&S.growth.seg)out.push(S.growth.seg,S.growth.seg);return out.length?out:ww}
const FF=[['rivalry','การแข่งขันในตลาด'],['entry','ภัยจากผู้เล่นรายใหม่'],['subst','สินค้าทดแทน'],['buyer','อำนาจต่อรองของลูกค้า'],['supplier','อำนาจต่อรองของผู้ขายปัจจัย (คนเก่ง, Cloud)']];
const FFA={govs:{rivalry:[3,'งาน e-Bidding เปิดให้ทุกรายแข่ง ราคามักถูกกดใกล้ต้นทุน'],entry:[2,'ต้องมีผลงานรัฐและหลักประกัน เป็นกำแพงสำหรับรายใหม่ แต่ไม่สูงมาก'],subst:[1,'หน่วยงานต้องจัดซื้อตามระเบียบ ทางเลือกอื่นมีน้อย'],buyer:[3,'หน่วยงานกำหนด TOR ราคากลาง ค่าปรับ และจ่ายหลังตรวจรับ'],supplier:[2,'ใช้ Junior ได้มากกว่า แต่ต้องมี SA และ PM ที่เข้าใจระเบียบ']},
 sme:{rivalry:[3,'บริษัทเล็กและฟรีแลนซ์จำนวนมาก แข่งด้วยราคา'],entry:[3,'เปิดรับงานได้ทันที แทบไม่มีกำแพง'],subst:[3,'มี SaaS สำเร็จรูป LINE OA และ Excel เป็นทางเลือกราคาถูก'],buyer:[2,'งบน้อยและอ่อนไหวต่อราคา แต่ลูกค้าแต่ละรายเล็ก ต่อรองแยกกัน'],supplier:[3,'Developer เก่งหายาก เงินเดือนขึ้นเร็ว']},
 corp:{rivalry:[2,'คู่แข่งน้อยลงเพราะต้องมีผลงานองค์กร แต่รายใหญ่ได้เปรียบเรื่องแบรนด์'],entry:[1,'ต้องมีผลงาน มาตรฐานความปลอดภัย และสายป่านยาว'],subst:[2,'ERP และ SaaS สำเร็จรูปเป็นทางเลือก แต่ต้องปรับแต่งมาก'],buyer:[3,'ฝ่ายจัดซื้อเทียบ 3 ราย ขอเครดิต 30–60 วัน'],supplier:[3,'ต้องใช้ Senior และผู้เชี่ยวชาญเฉพาะทาง ค่าตัวสูง']}};
function fiveDo(){const seg=$('ffSeg').value,r=FF.map(([k])=>+$('ff-'+k).value);if(r.some(x=>!x))return toast('ให้คะแนนครบทั้ง 5 แรงก่อน');if(!spend(1))return;
 const A=FFA[seg],hit=FF.filter(([k],i)=>A[k][0]===r[i]).length,near=FF.filter(([k],i)=>Math.abs(A[k][0]-r[i])===1).length,sc=Math.round((hit*2+near)/10*100),attr=FF.reduce((a,[k])=>a+A[k][0],0);
 S.five=S.five||{};S.five[seg]={r,m:S.month,sc};comp('strat',sc);comp('biz',sc);learn('porter5');learn1(['positioning','blueocean']);log(`วิเคราะห์ Five Forces ตลาด${SEGN[seg]}: ตรงกับมุมมองผู้เชี่ยวชาญ ${sc}/100`);
 modal(`<p class="note">Strategy & BI · Five Forces</p><h2><span class="ptitle">${SEGN[seg]}: ${sc}/100</span></h2><table><tr><td>แรง</td><td>คุณประเมิน</td><td>มุมมองผู้เชี่ยวชาญ</td></tr>${FF.map(([k,l],i)=>`<tr><td><b>${l}</b><br><span class="note">${esc(A[k][1])}</span></td><td>${LV[r[i]]}</td><td class="${A[k][0]===r[i]?'ok':'warn'}">${LV[A[k][0]]}</td></tr>`).join('')}</table><p>ความน่าสนใจของตลาด: <b>${attr<=10?'ค่อนข้างดี':attr<=12?'ปานกลาง':'แข่งขันหนัก กำไรบาง'}</b> (ยิ่งแรงกดดันรวมสูง กำไรเฉลี่ยของตลาดยิ่งต่ำ)</p><p class="note">มุมมองผู้เชี่ยวชาญเป็นการประเมินเชิงคุณภาพสำหรับ Software House ขนาดเล็กในไทย ใช้เทียบวิธีคิด ไม่ใช่คำตอบตายตัว</p>${adv('porter5')}<button class="pri" data-act="close">ปิด</button>`)}
const GROWTH={pen:['เจาะตลาดเดิม (Market Penetration)','ขายลูกค้ากลุ่มเดิมให้มากขึ้น โอกาสลูกค้าติดต่อเข้ามา +8% โตช้าเมื่อตลาดอิ่มตัว','ต่ำ'],
 mdev:['ขยายตลาดใหม่ (Market Development)','เลือกลูกค้ากลุ่มใหม่ 1 กลุ่ม กลุ่มนั้นติดต่อมาบ่อยขึ้นมาก แต่ 6 เดือนแรกยังไม่มีผลงานอ้างอิง โอกาสปิดดีล −5%','กลาง'],
 pdev:['พัฒนาสินค้าของตัวเอง (Product Development)','ลงทุนสร้าง SaaS เดือนละ 80,000 บาท 6 เดือน จากนั้นมีรายได้รายเดือน (MRR) ที่โตหรือหดตามตลาด SME','สูง'],
 div:['กระจายธุรกิจ (Diversification)','เปิดสถาบันอบรมไอที ได้รายได้เสริมหลังเดือนที่ 3 แต่ CEO เสียสมาธิ แต้มเวลาเหลือ 9 ทุกเดือน','สูง']};
function growthDo(){const k=document.querySelector('input[name=gw]:checked')?.value,tg=$('gwSeg')?.value,why=($('gwWhy')?.value||'').trim();if(!k)return toast('เลือกทิศทางก่อน');if(S.growth&&S.growth.k===k&&(k!=='mdev'||S.growth.seg===tg))return toast('ทิศทางนี้คือแผนปัจจุบันอยู่แล้ว');if(!spend(2))return;
 if(S.growth&&S.growth.k==='pdev'&&k!=='pdev')log('หยุดพัฒนาสินค้า SaaS เงินที่ลงไปแล้วคือ Sunk cost');
 S.growth={k,m:S.month,seg:k==='mdev'?tg:null,mrr:0};learn('ansoff');if(k==='pdev'){learn('product');learn1(['mrr','chasm'])}if(k==='div')learn1(['corecomp']);
 comp('strat',(why.length>=20?40:15)+(Object.keys(S.five||{}).length?40:0)+(k==='pdev'&&S.cash<burn()*6?0:20));
 S.plans.push({...plan(),v:plan().v+1,m:S.month,reason:`ทิศทางเติบโต: ${GROWTH[k][0]}${k==='mdev'?' → '+SEGN[tg]:''}${why?' · '+why:''}`});
 log(`กำหนดทิศทางเติบโต: ${GROWTH[k][0]}`);render();save();showQueue()}
function growthMonth(cost,lines){const g=S.growth;if(!g)return 0;let r=0;const age=S.month-g.m;
 if(g.k==='pdev'){if(age<6)cost(`ลงทุนพัฒนาสินค้า SaaS (เดือนที่ ${age+1}/6)`,80000);else{if(!g.mrr){g.mrr=15000;lines.push(['เปิดตัวสินค้า SaaS ได้ลูกค้ากลุ่มแรก',0]);learn('mrr')}else{const gr=((S.mkt||{}).sme||1)*(.06+rnd()*.12)-(.03+rnd()*.03);g.mrr=Math.max(0,Math.min(400000,g.mrr*(1+gr)))}r=Math.round(g.mrr);lines.push(['รายได้ SaaS รายเดือน (MRR)',r]);cost('ค่า Cloud และซัพพอร์ตสินค้า',Math.round(r*.2))}}
 if(g.k==='div'&&age>=3){r=30000+Math.round(rnd()*30000);lines.push(['รายได้สถาบันอบรม',r])}
 return r}
// renderStrat2() is React now (src/ui/StrategyBi.tsx)
// ----- Learning & evaluation -----
const LG=[['Business & Strategic Thinking',['biz','strat','dec','comm'],'biz'],['Finance & Business Management',['fin','risk'],'fin'],['Systems Thinking & Software Business',['ops','people'],'sys']];
const avgN=a=>{const v=a.filter(x=>x!=null);return v.length?Math.round(v.reduce((s,x)=>s+x,0)/v.length):null};
function qAcc(c){const q=(S.quiz||[]).filter(x=>!c||x.c===c);return q.length?Math.round(q.filter(x=>x.ok).length/q.length*100):null}
const lgScores=()=>LG.map(([,ks,qc])=>avgN([...ks.map(compV),qAcc(qc)]));
const acumen=()=>{const dl=S.dlog||[];return avgN([compV('biz'),compV('strat'),dl.length?Math.round(dl.reduce((a,e)=>a+e.score,0)/dl.length):null,qAcc('biz')])};
const finlit=()=>avgN([compV('fin'),compV('risk'),qAcc('fin'),qAcc('fin')]);
function blindSpots(){const R=[],dl=S.dlog||[];
 if(dl.length>=3)DIMS.forEach((n,i)=>{const a=dl.reduce((s,e)=>s+e.dims[i][1],0)/dl.length;if(a<1.2)R.push([`มักข้ามขั้น "${n}"`,`เฉลี่ย ${a.toFixed(1)}/2 จาก ${dl.length} การตัดสินใจ`,['spin','meddic','margin','riskreg','pyramid'][i]])});
 const nk=S.deals.filter(d=>d.stage==='won'&&d.proj&&!d.ko&&S.month-(d.wonM||0)>=1).length;if(nk)R.push(['เริ่มงานโดยไม่ Kick-off',`${nk} โครงการ`,'kickoff']);
 if((S.otM||0)>=3)R.push(['ใช้ OT แก้ปัญหาบ่อย',`เปิด OT ไปแล้ว ${S.otM} เดือน OT ทำให้ขวัญตกและบั๊กเพิ่ม (Fixes that Fail)`,'archetype']);
 if((S.lowRw||0)>=2)R.push(['ปล่อยให้ Runway ต่ำซ้ำๆ',`Runway ต่ำกว่า 2 เดือน ${S.lowRw} ครั้ง`,'runway']);
 if((S.fneg||0)>=2)R.push(['เห็นคำเตือน Forecast แต่ยังไม่แก้',`CFO เตือนแล้ว ${S.fneg} ครั้ง`,'forecast']);
 if(S.team.length>=4&&S.month>=6&&!S.team.some(p=>(p.oo||-9)>=S.month-6))R.push(['ไม่ได้คุยตัวต่อตัวกับทีม','6 เดือนล่าสุดไม่มีการคุย 1:1','oneonone']);
 if(S.month>=6&&!Object.keys(S.five||{}).length)R.push(['ยังไม่ได้วิเคราะห์ตลาด',`ผ่านไป ${S.month} เดือนโดยยังไม่ได้ทำ Five Forces`,'porter5']);
 if(S.month>=5&&!S.dirUsed)R.push(['ยังไม่เคยสั่งการผู้บริหาร','ผู้บริหารแต่ละฝ่ายรอทิศทางจาก CEO','eisenhower']);
 const mig=S.deals.filter(d=>d.mig).length;if(mig)R.push(['อ่าน TOR ไม่ครบ',`พลาดขอบเขตแฝงในภาคผนวก ${mig} งาน`,'refprice']);
 const nqa=S.deals.filter(d=>d.proj&&d.proj.done>=d.proj.effort&&(d.proj.debt||0)>3).length;if(nqa)R.push(['ส่งงานโดยไม่มีคนทดสอบ',`${nqa} โครงการมีบั๊กหลุดถึงลูกค้า`,'testpyr']);
 [['fin','การเงิน','finlit'],['biz','ธุรกิจ','acumen'],['sys','ระบบ','systems']].forEach(([c,l,k])=>{const q=(S.quiz||[]).filter(x=>x.c===c);if(q.length>=3&&qAcc(c)<50)R.push([`ความเข้าใจด้าน${l}ยังไม่แน่น`,`ตอบถูก ${qAcc(c)}% จาก ${q.length} ข้อ`,k])});
 const rv=S.deals.filter(d=>d.proj&&d.proj.rec),tot=rv.reduce((a,d)=>a+d.proj.rec,0),mx=rv.slice().sort((a,b)=>b.proj.rec-a.proj.rec)[0];if(S.month>=9&&mx&&tot&&mx.proj.rec/tot>.6)R.push(['รายได้กระจุกที่ลูกค้ารายเดียว',`${projName(mx.id)} ${pct(mx.proj.rec,tot)}%`,'kam']);
 return R}
function lgSVG(){const H=S.hist.filter(h=>h.lg);if(H.length<2)return '<p class="note">จะเห็นกราฟหลังจบเดือนอย่างน้อย 2 เดือน</p>';const W=560,Hh=170,x=i=>40+i*(W-60)/(H.length-1),y=v=>Hh-24-(v||0)/100*(Hh-40),col=['var(--hot)','var(--yel)','#3fe0d0'];
 return `<svg viewBox="0 0 ${W} ${Hh}" width="100%" role="img" aria-label="พัฒนาการคะแนน 3 เป้าหมายการเรียนรู้">${[0,50,100].map(v=>`<line x1="40" x2="${W-20}" y1="${y(v)}" y2="${y(v)}" stroke="#333"/><text x="34" y="${y(v)+4}" text-anchor="end">${v}</text>`).join('')}${LG.map((g,j)=>{const pts=H.map((h,i)=>h.lg[j]==null?'':x(i)+','+y(h.lg[j])).filter(Boolean);return pts.length?`<polyline fill="none" stroke="${col[j]}" stroke-width="3" points="${pts.join(' ')}"/>`:''}).join('')}<text x="40" y="${Hh-4}">เดือน ${H[0].m}</text><text x="${W-20}" y="${Hh-4}" text-anchor="end">เดือน ${lst(H).m}</text></svg><p class="note">${LG.map((g,j)=>`<span style="color:${col[j]}">■</span> ${g[0]}`).join(' · ')}</p>`}
// renderLearn() is React now (src/ui/Learn.tsx)
let QZ=null;
function quizQ(){const o=outflow(),rw=o?S.cash/o:0,cp=Math.max(10000,Math.round(costPt()/1000)*1000),gm=plan().gm/100,r=n=>Math.round(n/1000)*1000,f=burn();
 const ms=Object.keys(SEGN).sort((a,b)=>((S.mkt||{})[b]||1)-((S.mkt||{})[a]||1))[0];
 const Q=[
  {k:'f1',c:'fin',q:`เงินสดตอนนี้ ${B(S.cash)} เงินออกต่อเดือน ${B(o)} ถ้าไม่มีเงินเข้าเลย บริษัทอยู่ได้อีกกี่เดือน`,a:`${rw.toFixed(1)} เดือน`,w:[`${(rw*1.5+1).toFixed(1)} เดือน`,`${(rw/2).toFixed(1)} เดือน`,`${(rw+3).toFixed(1)} เดือน`],ex:'Runway = เงินสด ÷ เงินออกต่อเดือน ไม่รวมเงินที่ลูกค้ายังไม่จ่าย เพราะยังไม่แน่นอน',card:'runway'},
  {k:'f2',c:'fin',q:`งานหนึ่งมีต้นทุนทีม ${B(cp*20)} ต้องการกำไรขั้นต้น ${Math.round(gm*100)}% ควรตั้งราคาเท่าไหร่`,a:B(r(cp*20/(1-gm))),w:[B(r(cp*20*(1+gm))),B(r(cp*20)),B(r(cp*20*(1+gm/2)))],ex:'ราคา = ต้นทุน ÷ (1 − GM) ถ้าใช้ต้นทุน × (1 + GM) กำไรขั้นต้นจริงจะต่ำกว่าเป้า เพราะ GM คิดเทียบกับราคา ไม่ใช่ต้นทุน',card:'margin'},
  {k:'f3',c:'fin',q:'ออกใบแจ้งหนี้ค่าพัฒนาระบบให้ลูกค้าเอกชน 100,000 บาท (ไม่รวม VAT) ลูกค้าจะโอนเงินเข้าบัญชีเท่าไหร่',a:'104,000 บาท',w:['107,000 บาท','97,000 บาท','100,000 บาท'],ex:'ลูกค้าจ่ายค่าบริการ 100,000 + VAT 7,000 แล้วหักภาษี ณ ที่จ่าย 3% ของค่าบริการ (3,000) เหลือโอน 104,000 บาท ส่วน 3,000 เป็นเครดิตภาษีของบริษัท',card:'wht'},
  {k:'f4',c:'fin',q:'VAT 7% ที่ลูกค้าจ่ายมาพร้อมค่าบริการ ควรมองว่าเป็นอะไร',a:'เงินที่เก็บแทนรัฐ ต้องนำส่งเดือนถัดไป',w:['รายได้ของบริษัท','กำไรพิเศษ','เงินมัดจำ'],ex:'VAT ขายเป็นภาษีที่ต้องยื่น ภ.พ.30 และนำส่งภายในวันที่ 15 ของเดือนถัดไป (ยื่นออนไลน์ได้ขยายเวลา) ถ้าใช้เงินก้อนนี้ไปก่อน จะเจอปัญหาเงินสดตอนนำส่ง',card:'vat'},
  {k:'f5',c:'fin',q:`ค่าใช้จ่ายคงที่ต่อเดือน ${B(f)} งานที่รับมีกำไรขั้นต้นเฉลี่ย ${Math.round(gm*100)}% ต้องมีรายได้เดือนละเท่าไหร่จึงคุ้มทุน`,a:B(r(f/gm)),w:[B(r(f)),B(r(f*(1+gm))),B(r(f*gm))],ex:'จุดคุ้มทุน = ต้นทุนคงที่ ÷ อัตรากำไรส่วนเกิน บริษัทบริการมีเงินเดือนเป็นต้นทุนหลัก จึงต้องขายงานต่อเนื่อง',card:'breakeven'},
  {k:'f6',c:'fin',q:'เดือนนี้งบกำไรขาดทุนบอกว่ามีกำไร แต่เงินสดลดลง สาเหตุที่เป็นไปได้มากที่สุดคืออะไร',a:'รายได้รับรู้ตามงานที่ทำ แต่ลูกค้ายังไม่จ่ายเงิน',w:['บัญชีคำนวณผิด','กำไรถูกหักภาษีหมดแล้ว','เงินเดือนไม่นับเป็นค่าใช้จ่าย'],ex:'เกณฑ์คงค้างรับรู้รายได้เมื่อทำงาน ส่วนเงินสดเข้าเมื่อลูกค้าตรวจรับและจ่าย ช่องว่างนี้คือ Cash Conversion Cycle',card:'ccc'},
  {k:'b1',c:'biz',q:'ดีลในขั้น Proposal มูลค่ารวม 1,000,000 บาท (โอกาสปิด 50%) และขั้น Discovery 2,000,000 บาท (25%) Pipeline ถ่วงน้ำหนักเท่าไหร่',a:'1,000,000 บาท',w:['3,000,000 บาท','750,000 บาท','1,500,000 บาท'],ex:'1,000,000×50% + 2,000,000×25% = 1,000,000 บาท ใช้ประมาณรายได้อนาคตแทนการดูมูลค่ารวม',card:'pipeline'},
  {k:'b2',c:'biz',q:'ลูกค้าบอกว่า "อยากได้แอปเหมือนเชนใหญ่" คำถามไหนช่วยหามูลค่าของงานได้ดีที่สุด',a:'"ถ้าปัญหานี้แก้ได้ จะเพิ่มรายได้หรือลดต้นทุนเท่าไหร่ครับ"',w:['"อยากได้สีอะไรครับ"','"มีงบเท่าไหร่ครับ"','"ใช้ iOS หรือ Android ครับ"'],ex:'คำถาม Need-payoff ของ SPIN ทำให้ลูกค้าพูดถึงมูลค่าเอง ใช้อธิบายราคาได้ดีกว่าการเทียบต้นทุน',card:'spin'},
  {k:'b3',c:'biz',q:'บริษัทรับจ้างทำระบบ แล้วตัดสินใจสร้าง SaaS ขายลูกค้ากลุ่มเดิม ตาม Ansoff Matrix คือกลยุทธ์อะไร',a:'Product Development',w:['Market Penetration','Market Development','Diversification'],ex:'สินค้าใหม่ + ตลาดเดิม = Product Development ความเสี่ยงอยู่ที่ต้องลงทุนก่อนมีรายได้',card:'ansoff'},
  {k:'b4',c:'biz',q:'ลูกค้าขอส่วนลด 15% โดยไม่ให้อะไรตอบแทน ตามหลัก BATNA ควรทำอย่างไร',a:'ให้ส่วนลดแลกกับสิ่งที่มีค่ากับเรา เช่น มัดจำเพิ่ม',w:['ลดให้ทันทีเพื่อปิดดีล','ปฏิเสธและเดินออกทันที','ลดให้แต่ตัดขอบเขตเงียบๆ'],ex:'การให้ส่วนลดฟรีสอนลูกค้าว่าราคาต่อได้เสมอ การแลกเปลี่ยนรักษามูลค่าและได้ประโยชน์คืน',card:'batna'},
  {k:'b5',c:'biz',q:'ตามข้อมูลวิเคราะห์ตลาดในหน้ากลยุทธ์ ปีนี้ลูกค้ากลุ่มไหนมีความต้องการสูงที่สุด',a:SEGN[ms],w:Object.keys(SEGN).filter(k=>k!==ms).map(k=>SEGN[k]).concat(['ทุกกลุ่มเท่ากัน']),ex:'CEO ควรอ่านสภาพแวดล้อมก่อนเลือกกลยุทธ์ (Environmental Scanning) ข้อมูลนี้อัปเดตทุกมกราคมในหน้ากลยุทธ์',card:'pestel'},
  {k:'s1',c:'sys',q:'โครงการช้า CEO สั่ง OT ต่อเนื่อง 3 เดือน ผลที่มักตามมาคืออะไร',a:'ทีมล้า บั๊กเพิ่ม ต้องแก้งานซ้ำ จนช้ากว่าเดิม',w:['งานเสร็จเร็วขึ้นตลอดไป','ไม่มีผลอะไร','ลูกค้าจ่ายเงินเร็วขึ้น'],ex:'วงจรแบบ "Fixes that Fail": การแก้ที่ได้ผลระยะสั้นสร้างปัญหาใหม่ที่ย้อนกลับมาทำให้ปัญหาเดิมแย่ลง',card:'archetype'},
  {k:'s2',c:'sys',q:'โครงการช้า 2 เดือน การเพิ่ม Developer ใหม่ 3 คนตอนนี้มักให้ผลอย่างไร',a:'ช่วงแรกช้าลง เพราะต้องสอนงานและประสานงานมากขึ้น',w:['เร็วขึ้น 3 เท่าทันที','เร็วขึ้นตามจำนวนคน','ไม่มีผลใดๆ'],ex:'Brooks\' Law: การเพิ่มคนในโครงการซอฟต์แวร์ที่ช้าอยู่แล้วมักทำให้ช้าลงอีก',card:'brooks'},
  {k:'s3',c:'sys',q:'ถ้าทุกคนในทีมถูกจัดงานเต็ม 100% ตลอดเวลา จะเกิดอะไรขึ้นเมื่อมีงานด่วนเข้ามา',a:'งานด่วนต้องรอคิว ทุกอย่างช้าลงเป็นลูกโซ่',w:['ทีมรับได้ทันที','กำไรเพิ่มขึ้นเสมอ','ลูกค้าจะยกเลิกงานด่วนเอง'],ex:'ระบบที่ไม่มีช่องว่างจะเกิดคิวยาวเมื่อ Utilization ใกล้ 100% บริษัทบริการจึงมักตั้งเป้าราว 70–85%',card:'util'},
  {k:'s4',c:'sys',q:'ไม่มี QA ในโครงการ ผลเสียจะเห็นชัดตอนไหน',a:'ตอนตรวจรับและหลังส่งมอบ',w:['วันแรกที่เริ่มงาน','ไม่มีผลเสีย','ตอนเซ็นสัญญา'],ex:'ผลล่าช้า (Delay): การตัดสินใจวันนี้ส่งผลหลายเดือนต่อมา คนจึงมองไม่เห็นความเชื่อมโยง',card:'systems'},
  {k:'s5',c:'sys',q:'บริษัทมี Senior Developer คนเดียวที่รู้ทุกระบบ ความเสี่ยงนี้เรียกว่าอะไร',a:'Bus factor = 1',w:['Technical debt','Scope creep','Brooks\' Law'],ex:'ถ้าคนเดียวหายไป งานหยุด แก้ด้วยการกระจายความรู้ เอกสาร และ Code review',card:'busfactor'},
  {k:'s6',c:'sys',q:'งานคุณภาพดีทำให้ลูกค้าแนะนำต่อ บริษัทได้งานมากขึ้นและมีเงินจ้างคนเก่ง ซึ่งทำให้งานดีขึ้นอีก วงจรนี้เป็นแบบใด',a:'วงจรเสริมแรง (Reinforcing loop)',w:['วงจรสมดุล (Balancing loop)','ไม่ใช่วงจร','Scope creep'],ex:'วงจรเสริมแรงพาให้ดีขึ้นเรื่อยๆ หรือแย่ลงเรื่อยๆ ถ้าคุณภาพตก วงจรเดียวกันจะหมุนกลับทางลบ',card:'systems'}];
 const c=['fin','biz','sys'][(S.quiz||[]).length%3],pool=Q.filter(x=>x.c===c),seen=(S.quiz||[]).map(x=>x.k);
 return pool.find(x=>!seen.includes(x.k))||pick(pool)}
function quiz(){if(S.quizM===S.month)return toast('เดือนนี้ทำแบบทดสอบแล้ว');QZ=quizQ();QZ.opts=[QZ.a,...QZ.w.slice(0,3)].map((t,i)=>[t,i===0]).sort(()=>rnd()-.5);
 modal(`<p class="note">แบบทดสอบประจำเดือน · ${({fin:'Finance & Business Management',biz:'Business & Strategic Thinking',sys:'Systems Thinking & Software Business'})[QZ.c]}</p><h2><span class="ptitle">คำถาม</span></h2><p>${esc(QZ.q)}</p>${QZ.opts.map(([t],i)=>`<button class="opt" data-act="qans" data-v="${i}"><b>${esc(t)}</b></button>`).join('')}`)}
function qAns(i){if(!QZ||!QZ.opts[i])return close();const ok=QZ.opts[i][1];S.quiz=S.quiz||[];S.quiz.push({m:S.month,c:QZ.c,k:QZ.k,ok});S.quizM=S.month;comp({fin:'fin',biz:'biz',sys:'ops'}[QZ.c],ok?85:30);learn(QZ.card);if(QZ.c==='sys')learn('systems');if(QZ.c==='fin')learn('finlit');if(QZ.c==='biz')learn('acumen');
 const q=QZ;QZ=null;modal(`<h2><span class="ptitle">${ok?'ถูกต้อง':'ยังไม่ถูก'}</span></h2><p>คำตอบ: <b>${esc(q.a)}</b></p><div class="card"><h4>อธิบาย</h4><p>${esc(q.ex)}</p></div><button class="pri" data-act="close">ปิด</button>`)}

// ----- inbox & documents -----
let MSEL=null; // inbox, docs and docList() are React now (src/ui/Docs.tsx)
function docView(k,id){const P=S.profile,d=deal(id),c=d?CLIENTS[d.id]:null,B0=(S.plans||[])[0]||plan();
 const T=rows=>`<table>${rows.filter(Boolean).map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`;
 const sw=x=>x&&Object.values(x).some(Boolean)?T([['จุดแข็ง',esc(x.s||'-')],['จุดอ่อน',esc(x.w||'-')],['โอกาส',esc(x.o||'-')],['อุปสรรค',esc(x.t||'-')]]):'';
 let t='',b='',sub='';
 if(k==='profile'){t='Company Profile และ Initial Business Plan';sub='เอกสารตั้งต้น · ล็อกไว้';b=T([['ชื่อบริษัท',esc(P.name)],['ธุรกิจ','Software House รับพัฒนาระบบให้ลูกค้าเอกชนและภาครัฐ'],['วิสัยทัศน์',esc(P.vision||'-')],['กลุ่มลูกค้าหลัก',esc(FOCUS[P.focus].t)],['ผู้ก่อตั้ง/CEO',esc(CEO_BG[P.ceo].t)],['แหล่งเงินทุน',esc(FUND[P.fund].t)],['สำนักงาน',esc(OFFICE[P.office].t)],['กลยุทธ์',esc(STRAT[B0.strat].t)],['เป้ากำไรขั้นต้น',B0.gm+'%'],['เป้ารายได้ต่อเดือน',B(B0.rev)]])+sw(B0.swot)}
 else if(k==='plan'){const p=S.plans.find(x=>String(x.v)===id);if(!p)return;t=`Strategic Plan v${p.v}`;sub=`ปรับเมื่อเดือน ${p.m}`;b=T([['กลยุทธ์',esc(STRAT[p.strat].t)],['เป้ากำไรขั้นต้น',p.gm+'%'],['เป้ารายได้ต่อเดือน',B(p.rev)],['เหตุผลที่ปรับ',esc(p.reason||'-')]])+sw(p.swot)}
 else if(k==='tor'&&c){t='ขอบเขตของงาน (TOR)';sub=esc(c.who);b=`<p><b>${esc(c.name)}</b> · วงเงินงบประมาณ ${B(c.budget)}</p>`+T(Object.entries(c.tor).map(([kk,f])=>[esc(f.k),d.facts.includes(kk)?esc(f.v):'<i>ยังไม่ได้อ่านส่วนนี้ (อ่าน TOR ในหน้าขาย ใช้ 1 แต้ม)</i>']))}
 else if(k==='req'&&c){t='บันทึก Requirement จาก Discovery';sub=esc(c.name);const F=c.facts,G={S:'Situation',P:'Problem',I:'Implication',N:'Need-payoff'};b=Object.entries(G).map(([s,l])=>{const ks=Object.keys(F).filter(x=>F[x].s===s);return `<h4>${l}</h4>`+(ks.filter(x=>d.facts.includes(x)).map(x=>`<p>• <b>${esc(F[x].k)}:</b> ${esc(F[x].v)}</p>`).join('')||'<p><i>ยังไม่มีข้อมูล</i></p>')}).join('')+`<p class="pnote">รู้ ${d.facts.length} จาก ${Object.keys(F).length} เรื่อง${d.opt?' · ขอบเขตที่เสนอ: '+esc((c.options.find(o=>o.id===d.opt)||{}).name||''):''}</p>`}
 else if(k==='prop'&&c){const o=c.options.find(x=>x.id===d.opt)||{name:'-',effort:d.proj?d.proj.effort:0},md=o.effort*5,tm=TERMS[d.term];t='ใบเสนอราคาและข้อเสนอโครงการ';sub='เสนอ '+esc(c.who);
  b=T([['ลูกค้า',esc(c.name)],['ขอบเขตงาน',esc(o.name)],['ประมาณการแรงงาน',`${md} Man-day`],['ราคา (ไม่รวม VAT)',B(d.price)],['VAT 7%',B(d.price*CFG.VAT)],['รวมทั้งสิ้น',`<b>${B(d.price*(1+CFG.VAT))}</b>`],['งวดเงิน',esc(d.term||'-')+(tm?` (มัดจำ ${Math.round(tm.d*100)}%)`:'')],['รูปแบบสัญญา',d.type==='tm'?'Time & Material (มีเพดานงบ)':'Fixed Price'],['ยืนราคา','30 วัน']])+`<h4>แผนงาน (WBS)</h4>`+T([['วิเคราะห์ Requirement',Math.round(md*.15)+' MD'],['ออกแบบ UX/UI',Math.round(md*.1)+' MD'],['พัฒนาระบบ',Math.round(md*.5)+' MD'],['ทดสอบและ UAT',Math.round(md*.15)+' MD'],['บริหารโครงการ',Math.round(md*.1)+' MD']])+(d.why?`<h4>เหตุผลที่ CEO บันทึกไว้</h4><p>${esc(d.why)}</p>`:'')}
 else if(k==='con'&&c){const gov=c.type==='gov',tm=TERMS[d.term]||{d:0,m:.4,f:.3},o=c.options?c.options.find(x=>x.id===d.opt):null,p=d.proj;t='สัญญาจ้างพัฒนาระบบ';sub=`ลงนาม ${mLab(d.wonM||S.month)}`;
  b=`<p>สัญญานี้ทำขึ้นระหว่าง <b>${esc(c.name)}</b> ("ผู้ว่าจ้าง") กับ <b>${esc(P.name)}</b> ("ผู้รับจ้าง")</p>`+T([['ข้อ 1 ขอบเขตงาน',esc(o?o.name:c.name+' ตาม TOR และข้อเสนอทางเทคนิค')],['ข้อ 2 ค่าจ้าง',`${B(d.price)} ไม่รวม VAT 7% ${B(d.price*CFG.VAT)}`],['ข้อ 3 การจ่ายเงิน',gov?'3 งวด 30/40/30 หลังคณะกรรมการตรวจรับแต่ละงวด หัก ณ ที่จ่าย 1%':[[tm.d,'มัดจำเมื่อเซ็นสัญญา'],[tm.m,'งวดกลางเมื่องานเสร็จครึ่งหนึ่ง'],[tm.f,'งวดสุดท้ายเมื่อส่งมอบ']].filter(x=>x[0]).map(x=>x[1]+' '+Math.round(x[0]*100)+'%').join(' · ')+' (ลูกค้าหัก ณ ที่จ่าย 3%)'],['ข้อ 4 ระยะเวลา',`${p&&p.planM?p.planM:'-'} เดือน นับจาก ${mLab(d.wonM||S.month)}`],['ข้อ 5 การตรวจรับ',d.ko&&d.ko.acc?'ตามเกณฑ์ตรวจรับที่ตกลงในประชุม Kick-off':'ผู้ว่าจ้างตรวจรับตามขอบเขตงาน (ยังไม่ได้กำหนดเกณฑ์ละเอียด)'],['ข้อ 6 การเปลี่ยนแปลงขอบเขต','คำขอเพิ่มเติมต้องทำเป็นหนังสือ ประเมินเวลาและราคาก่อนเริ่มทำ'],['ข้อ 7 ค่าปรับ',gov?'0.1% ของค่าจ้างต่อวันเมื่อส่งงานล่าช้า':'ไม่ได้กำหนดไว้'],['ข้อ 8 หลักประกันสัญญา',gov?`5% ของค่าจ้าง${d.pbond?' ('+B(d.pbond)+')':''} คืนเมื่อพ้นระยะรับประกัน`:'ไม่มี'],['ข้อ 9 รับประกันความชำรุดบกพร่อง',gov?'12 เดือนนับจากวันตรวจรับงวดสุดท้าย':'ตามสัญญา MA (ถ้ามี)'],['ข้อ 10 ทรัพย์สินทางปัญญา','ลิขสิทธิ์งานที่พัฒนาเฉพาะโครงการโอนให้ผู้ว่าจ้างเมื่อชำระครบ ส่วนไลบรารีกลางของผู้รับจ้างให้สิทธิ์ใช้งาน'],['ข้อ 11 ข้อมูลส่วนบุคคล','ผู้รับจ้างเป็นผู้ประมวลผลข้อมูลตาม PDPA ทำข้อตกลงการประมวลผลข้อมูล (DPA) แนบท้าย']])}
 else if(k==='ko'&&c){t='บันทึกการประชุม Kick-off';sub=esc(c.name);b=`<p>ผู้เข้าประชุม: ${esc(c.who)}, CEO ${esc(P.name)}, ทีมโครงการ (${S.team.filter(x=>x.as===d.id).map(x=>esc(x.n)).join(', ')||'-'})</p>`+T(KO.map(([kk,l])=>[d.ko[kk]?'✓ ตกลงแล้ว':'✗ ยังไม่ได้คุย',esc(l)]))}
 else if(k==='inv'){const v=(S.inv||[]).find(x=>String(x.no)===String(id));if(!v)return;const cl=CLIENTS[v.id];t='ใบแจ้งหนี้ / ใบกำกับภาษี';sub='เลขที่ INV-'+String(v.no).padStart(4,'0');
  b=T([['ผู้ขาย',`${esc(P.name)} · เลขประจำตัวผู้เสียภาษี 0-1055-xxxxx-xx-x (สมมติ) · สำนักงานใหญ่`],['ผู้ซื้อ',cl?esc(cl.name):'-'],['วันที่ออก',mLab(v.im)],['ครบกำหนดชำระ',mLab(v.due)],['รายการ',esc(v.l)],['มูลค่าบริการ',B(v.base)],['ภาษีมูลค่าเพิ่ม 7%',B(v.vat)],['รวมทั้งสิ้น',`<b>${B(v.base+v.vat)}</b>`],['ลูกค้าหักภาษี ณ ที่จ่าย',`${B(-v.wht)} (ได้หนังสือรับรองการหัก 50 ทวิ)`],['ยอดโอนจริง',B(v.net+v.vat)],['สถานะ',v.st==='paid'?'ชำระแล้ว '+mLab(v.pm):v.st==='bad'?'หนี้สูญ':'รอชำระ']])+`<p class="pnote">ใบกำกับภาษีเต็มรูปต้องมีคำว่า "ใบกำกับภาษี" ชื่อ ที่อยู่ และเลขผู้เสียภาษีของผู้ขายและผู้ซื้อ เลขที่ วันที่ รายการ และแยกจำนวนภาษีให้ชัด (ประมวลรัษฎากร มาตรา 86/4)</p>`}
 else if(k==='mr'){const h=S.hist.find(x=>String(x.m)===id);if(!h)return;const gp=h.rev-(h.dc||0);t='รายงานผลประกอบการประจำเดือน';sub=mLab(h.m);
  b=T([['รายได้ (ตามงานที่ทำเสร็จ)',B(h.rev)],['ต้นทุนโครงการ',B(-(h.dc||0))],['กำไรขั้นต้น',`${B(gp)} (${h.rev?pct(gp,h.rev):0}%)`],['ค่าใช้จ่ายดำเนินงาน',B(-(h.cost-(h.dc||0)))],['กำไร (ขาดทุน)',`<b>${B(h.rev-h.cost)}</b>`],['เงินสดรับจากลูกค้า',B(h.cin)],['เงินสดปลายเดือน',B(h.cash)]])+`<p class="pnote">กำไรกับเงินสดต่างกันเพราะรายได้รับรู้ตามงานที่ทำ แต่เงินเข้าเมื่อตรวจรับและลูกค้าจ่าย</p>`}
 else if(k==='yr'){const Y=(S.years||[]).find(x=>String(x.y)===id);if(!Y)return;t=`สรุปผลประกอบการปีที่ ${Y.y}`;sub='สำหรับผู้ถือหุ้น';b=T([['รายได้ทั้งปี',B(Y.rev)],['ค่าใช้จ่ายทั้งปี',B(-Y.cost)],['กำไรก่อนภาษี',`<b>${B(Y.pf)}</b>`],['ภาษีเงินได้นิติบุคคล (ประมาณ)',B(Y.tax)],['เงินสดสิ้นปี',B(Y.cash)],['จำนวนพนักงาน',Y.team+' คน'],['ชื่อเสียง',Y.rep+'/100']])}
 if(!t)return;
 modal(`<div class="paper"><div class="phd"><b>${esc(P.name)}</b><span>${sub}</span></div><h3>${t}</h3>${b}<p class="pnote">เอกสารจำลองเพื่อการเรียนรู้</p></div><button class="pri" data-act="close">ปิด</button>`)}
// mail hooks for month end
function mailMonth(h,lines){const pay=S.team.reduce((a,p)=>a+p.s,0),nx=mLab(S.month+1);
 mail('สำนักงานบัญชีของบริษัท','acc',`ปิดบัญชี ${mLab(h.m)} และกำหนดยื่นภาษี`,`สรุปเดือน ${mLab(h.m)}\nรายได้ ${B(h.rev)} · ค่าใช้จ่าย ${B(h.cost)} · กำไร ${B(h.rev-h.cost)}\nเงินสดรับจากลูกค้า ${B(h.cin)} · เงินสดปลายเดือน ${B(h.cash)}\n\nสิ่งที่ต้องยื่นใน ${nx}:\n• ภ.ง.ด.1 ภาษีหัก ณ ที่จ่ายเงินเดือนพนักงาน ภายในวันที่ 7 (ออนไลน์ได้ขยาย)\n• เงินสมทบประกันสังคม ภายในวันที่ 15 (เงินเดือนรวม ${B(pay)})\n• ภ.พ.30 ภาษีมูลค่าเพิ่ม ภายในวันที่ 15 (ออนไลน์ได้ขยาย)${S.vatPrev?' ยอดที่ต้องนำส่ง '+B(S.vatPrev):''}\n\nรายละเอียดงบอยู่ในหน้าการเงินและแฟ้มเอกสาร`,{act:{l:'ดูงบการเงิน',go:'finance'}});
 if(S.odUsed>0)mail('ธนาคาร','bank','แจ้งยอดใช้วงเงินเบิกเกินบัญชี',`ยอดใช้ OD ปัจจุบัน ${B(S.odUsed)} ดอกเบี้ยคิดรายวันและเรียกเก็บทุกสิ้นเดือน กรุณาวางแผนชำระคืน`);
 S.team.filter(p=>p.m<45&&!(S.mail||[]).some(x=>x.chk==='p:'+p.id&&!x.done)).slice(0,1).forEach(p=>mail(p.n,'team','ขอเวลาคุยสักครู่ได้ไหมครับ','ช่วงนี้มีเรื่องอยากปรึกษาเรื่องงานครับ ถ้าพี่ว่างขอคุยสัก 30 นาที',{need:true,chk:'p:'+p.id,act:{l:`คุย 1:1 กับ ${p.n} (1)`,a:'oneone',id:p.id}}))}

