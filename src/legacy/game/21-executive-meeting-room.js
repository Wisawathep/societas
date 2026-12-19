// ===== executive meeting room =====
const PROB={lead:.1,qual:.2,met:.35,proposed:.5,tor:.1,prep:.2,bid:.3};
function renderMeeting(){const el=$('meeting');if(!el||!S.profile)return;const F=forecast(),neg=F.find(r=>r.end<0),o=outflow(),rw=o?S.cash/o:0,H=S.hist;
 const rev=H.reduce((a,h)=>a+h.rev,0),dc=H.reduce((a,h)=>a+(h.dc||0),0),gm=rev?Math.round((rev-dc)/rev*100):null,ar=S.recv.reduce((a,r)=>a+r.a,0);
 const act=actDeals(),busy=S.team.filter(p=>act.some(d=>d.id===p.as)).length,open=S.deals.filter(d=>PROB[d.stage]),won=S.deals.filter(d=>d.stage==='won').length,lost=S.deals.filter(d=>d.stage==='lost'&&!d.nogo).length;
 const wv=open.reduce((a,d)=>a+(d.price||CLIENTS[d.id].budget)*PROB[d.stage],0),low=S.team.filter(p=>p.m<50);
 const R=[['CFO','การเงิน',[`เงินสด ${B(S.cash)} · เงินออกต่อเดือน ${B(o)} · Runway ${rw.toFixed(1)} เดือน`,neg?`ถ้าเป็นไปตาม forecast เงินสดจะติดลบในเดือน ${neg.m} ครับ`:'forecast 6 เดือนยังไม่ติดลบ แต่ตัวเลขนี้ขึ้นกับการตรวจรับตามกำหนด',`ลูกหนี้รอรับ ${B(ar)} · VAT รอนำส่ง ${B((S.vatDue||0)+(S.vatPrev||0))}`,gm==null?'ยังไม่มีข้อมูลกำไรขั้นต้น':`กำไรขั้นต้นสะสม ${gm}% เทียบเป้า ${plan().gm}%`]],
 ['COO','การดำเนินงาน',[...act.map(d=>{const st=pstat(d);return `${projName(d.id)}: ${st.s}${st.known?` (SPI ${st.spi!=null?st.spi.toFixed(2):'-'})`:' (ตามที่ทีมรายงาน)'}${d.ko?'':' · ยังไม่ได้ Kick-off'}`}),act.length?'':'ไม่มีโปรเจคที่กำลังทำ',`Utilization ${S.team.length?Math.round(busy/S.team.length*100):0}% (${busy}/${S.team.length} คนอยู่ในงานที่เก็บเงินได้)`].filter(Boolean)],
 ['Sales','การขาย',[`ดีลที่เปิดอยู่ ${open.length} ดีล · มูลค่าถ่วงน้ำหนักตามโอกาสปิด ${B(wv)}`,`ชนะ ${won} แพ้ ${lost}${won+lost?` · อัตราชนะ ${Math.round(won/(won+lost)*100)}%`:''}`,`สัญญาณตลาด: ลูกค้าติดต่อเข้ามาเอง ${sigSum('inb',3)} ราย ใน 3 เดือน · ลูกค้าเดิมแนะนำต่อ ${sigSum('ref',12)} ครั้งในปีนี้`]],
 ['HR','บุคลากร',[`ทีม ${S.team.length} คน · ขวัญกำลังใจเฉลี่ย ${Math.round(avgM())}`,low.length?`เสี่ยงลาออก: ${low.map(p=>p.n).join(', ')}`:'ยังไม่มีใครเสี่ยงลาออกชัดเจน',`ผู้สมัครในตลาด ${S.market.length} คน`]],ctoRep()];
 el.innerHTML=`<div class="cmain" style="display:grid"><div><section class="pan"><h2><span class="ptitle">ประชุมผู้บริหารประจำเดือน ${S.month}</span></h2><p class="note">แต่ละฝ่ายรายงานจากตัวเลขในระบบ แต่ทีมอาจรายงานโปรเจคดีกว่าความจริง ถ้าไม่มี PM หรือคุณยังไม่ได้ตรวจเชิงลึก</p>
 ${R.map(([r,n,ls])=>`<div class="xrep">${execAv(r)}<div class="tip l1"><b>${r} · ${n}</b>${ls.map(l=>`<span>${esc(l)}</span>`).join('')}</div></div>`).join('')}
 <form id="exf" class="row" style="margin-top:10px"><select id="exr" style="flex:none;width:auto">${R.map(([r])=>`<option>${r}</option>`).join('')}</select><input id="exq" placeholder="${sample?'ถามผู้บริหาร เช่น ถ้าจ้าง Senior เพิ่ม 1 คน เงินพอไหม':'ถาม AI ได้เมื่อเปิดใน claude.ai'}" ${sample?'':'disabled'}><button class="pri" style="flex:none" ${sample?'':'disabled'}>ถาม</button></form><div id="exa"></div></section>${dirHTML()}
 <section class="pan"><h2><span class="ptitle">Cash Flow Forecast</span> <span class="note">6 เดือนข้างหน้า</span></h2>${fcHTML()}<button class="sm" data-act="card" data-id="forecast">หลักคิด</button></section></div>
 <div><section class="pan"><h2><span class="ptitle">ความสามารถ CEO</span> <span class="note">8 ด้าน</span></h2>${compHTML()}</section>
 <section class="pan"><h2><span class="ptitle">บันทึกการตัดสินใจ</span></h2>${(S.dlog||[]).length?S.dlog.slice(0,12).map(e=>`<div class="tip ${e.score>=70?'l1':e.score>=40?'l2':'l3'}"><b>เดือน ${e.m} · ${esc(e.title)} · ${e.score}/100</b><span>${e.dims.filter(x=>x[1]<2).map(x=>x[0]+': '+x[2]).join(' · ')||'กระบวนการครบทุกด้าน'}</span>${e.why?`<span>เหตุผล: ${esc(e.why)}</span>`:''}</div>`).join(''):'<p class="note">ยังไม่มี การส่งข้อเสนอและยื่นซองจะถูกประเมินที่นี่</p>'}</section></div></div>`;
 $('exf').addEventListener('submit',e=>{e.preventDefault();askExec($('exr').value,$('exq').value.trim())})}
async function askExec(role,q){if(!q||!sample)return;const out=$('exa');out.innerHTML='<p class="note">กำลังเตรียมคำตอบ...</p>';
 const ctx={CFO:{เงินสด:Math.round(S.cash),เงินออกต่อเดือน:Math.round(outflow()),forecast:forecast().map(r=>({เดือน:r.m,เงินเข้าแน่นอน:Math.round(r.rin),เงินเข้าคาดการณ์:Math.round(r.ein),เงินออก:Math.round(r.out),ปลายเดือน:Math.round(r.end)})),ลูกหนี้:S.recv.map(r=>({รายการ:r.l,ยอด:Math.round(r.a),เดือน:r.m})),มีOD:S.od,แผน:plan(),ทีม:S.team.map(p=>({ตำแหน่ง:p.r,เงินเดือน:p.s}))},
  COO:{โปรเจค:actDeals().map(d=>{const st=pstat(d);return{ชื่อ:projName(d.id),สถานะที่รายงาน:st.s,รู้ตัวเลขจริงไหม:st.known,SPI:st.spi,งานเสร็จ:Math.round(d.proj.done),งานทั้งหมด:d.proj.effort,คุณภาพ:Math.round(d.proj.q),ทีม:S.team.filter(p=>p.as===d.id).map(p=>p.r+' ทักษะ'+p.k)}}),ทีมว่าง:S.team.filter(p=>!p.as).map(p=>p.r)},
  Sales:{ดีล:S.deals.map(d=>({ลูกค้า:CLIENTS[d.id].name,ขั้น:d.stage,งบ:CLIENTS[d.id].budget,ราคาเสนอ:d.price||null,ข้อมูลที่รู้:d.facts.length})),ชื่อเสียง:repBrief(),กลยุทธ์:STRAT[plan().strat].t},
  HR:{ทีม:S.team.map(p=>({ชื่อ:p.n,ตำแหน่ง:p.r,ทักษะ:p.k,เงินเดือน:p.s,ขวัญ:p.m,หน้าที่:p.as||'ว่าง'})),ตลาดแรงงาน:S.market.map(c=>({ตำแหน่ง:c.r,เงินเดือนที่ขอ:c.s}))},CTO:ctoCtx()}[role];
 const prompt=`คุณคือ ${role} ของ Software House เล็กในไทย ตอบ CEO (มือใหม่ พื้นฐาน developer) เป็นภาษาไทย สุภาพ กระชับ แบบผู้บริหารรายงานหัวหน้า\nข้อมูลจากระบบของบริษัท (JSON, เป็นตัวเลขจริงในเกม ห้ามแต่งตัวเลขใหม่): ${JSON.stringify(ctx)}\nกติกาจริงที่ใช้: ${REALITY().join(' | ')}\nคำถามของ CEO: ${q}\nกติกา: ใช้ตัวเลขข้างบนเท่านั้น ถ้าคำนวณให้แสดงวิธีคิดสั้นๆ ถ้าข้อมูลไม่พอให้บอกว่าต้องการข้อมูลอะไรเพิ่ม เสนอทางเลือกพร้อมความเสี่ยง แต่ CEO เป็นคนตัดสินใจ\nตอบ JSON: {"answer":"","numbers":["ตัวเลขที่ใช้"],"options":[{"name":"","risk":"ต่ำ|กลาง|สูง","why":""}]}`;
 let r=null;try{r=await sample.json(prompt,{cache:false,modelTier:'quick'})}catch(e){if(e&&e.code==='not_granted')sample=null}
 if(!r||typeof r.answer!=='string'){out.innerHTML='<p class="note">ตอบไม่ได้ตอนนี้ ลองอีกครั้ง</p>';return}
 out.innerHTML=`<div class="advice"><b>${role}:</b> ${esc(r.answer)}${(Array.isArray(r.numbers)?r.numbers:[]).length?`<p class="note">ตัวเลขที่ใช้: ${r.numbers.slice(0,5).map(esc).join(' · ')}</p>`:''}${(Array.isArray(r.options)?r.options:[]).slice(0,3).map(o=>`<p>• <b>${esc(o.name||'')}</b> <span class="risk ${RISK[o.risk]||'md'}">ความเสี่ยง${esc(o.risk||'กลาง')}</span><br><span class="note">${esc(o.why||'')}</span></p>`).join('')}</div>`}

function optHTML(k,opts){const g=mode()==='guided',gr=g&&S.month<=6;return probeBtn(k)+opts.map(([v,l,r,h])=>`<button class="opt" data-act="${k==='ma'?'machoose':k==='od'?'odchoose':k==='qual'?'qualchoose':'ev'}" data-k="${k}" data-v="${v}"><b>${esc(l)}</b>${r&&gr?`<span class="risk ${RISK[r]}">ความเสี่ยง${r}</span>`:''}${h&&(g||k==='od'||k==='ma')?`<span class="hint">${esc(h)}</span>`:''}</button>`).join('')}
function adv(card){const c=CARDS[card];return c&&mode()==='guided'?`<div class="advice"><b>ที่ปรึกษา:</b> ${esc(c.use)} <button class="sm" data-act="card" data-id="${card}">หลักคิด: ${esc(c.t)}</button></div>`:''}
function advise(){
 const T=[],o=outflow(),rw=o?S.cash/o:9;
 if(rw<2)T.push([3,`เงินสดพอจ่ายอีกแค่ ${rw.toFixed(1)} เดือน`,'ทางเลือก: ขอมัดจำจากดีลถัดไป เร่งส่งงวดที่ใกล้เสร็จ ตามเงินที่ค้าง เปิด OD หรือลดค่าใช้จ่าย ยิ่งช้ายิ่งเหลือทางเลือกน้อย','runway']);
 else if(rw<4)T.push([2,`Runway ${rw.toFixed(1)} เดือน`,'บริษัทบริการควรมีเงินสำรองอย่างน้อย 3–6 เดือน เพราะเงินลูกค้าเข้าช้ากว่างาน','runway']);
 if(!S.od&&rw<5&&!S.over)T.push([2,'ยังไม่มีวงเงินสำรองจากธนาคาร','ขอ OD ตอนที่ยังไม่ขาดเงิน ธนาคารพิจารณาง่ายกว่า และต้องมีหลักประกันหรือ บสย. ค้ำ','cashcycle']);
 S.deals.forEach(d=>{const c=CLIENTS[d.id];if(c.type==='gov'){
   if(d.stage==='prep'&&!d.facts.includes('mig'))T.push([2,'TOR '+projName(d.id)+' ยังอ่านไม่ครบ','ภาคผนวกมักซ่อนขอบเขตงาน เช่น การย้ายข้อมูลเก่า ถ้าไม่อ่าน ราคาที่เสนออาจขาดทุน','ebid']);
   if(d.stage==='prep'&&refMax()<c.reqV)T.push([2,projName(d.id)+' ต้องมีผลงาน '+B(c.reqV),'หนังสือรับรองผลงานของบริษัทยังไม่ถึงเกณฑ์ ยื่นเองจะไม่ผ่านคุณสมบัติ ทางที่ใช้ได้คือร่วมค้ากับบริษัทที่มีผลงาน','ebid']);return}
  if(d.stage==='lead')T.push([1,`โอกาสใหม่: ${c.name}`,'ประเมิน Go/No-Go ก่อนลงแรง ดูงบ ผู้มีอำนาจ ความต้องการ เวลา และความตรงกับกลยุทธ์','qualify']);
  if(d.stage==='won'&&d.proj&&!d.ko&&d.proj.done<d.proj.effort)T.push([2,`${projName(d.id)} ยังไม่ได้ Kick-off`,'ขอบเขตและเกณฑ์ตรวจรับยังไม่ได้ตกลงกับลูกค้า เสี่ยงทั้งงานงอกและตรวจรับไม่ผ่าน','kickoff']);
  if((d.stage==='met'||d.stage==='qual')&&c.facts){if(c.facts.pain&&!d.facts.includes('pain'))T.push([2,`ยังไม่รู้ Pain จริงของ ${c.who}`,'ถ้าเสนอตอนนี้ คุณจะเห็นแต่ขอบเขตที่ลูกค้าขอ ไม่ใช่ขอบเขตที่แก้ปัญหาจริง ถามว่าปัญหาที่ทำให้ปวดหัวที่สุดคืออะไร','jtbd']);
   else if(c.facts.dm&&!d.facts.includes('dm'))T.push([2,`ยังไม่รู้ว่าใครอนุมัติเงินที่ ${c.who}`,'ข้อเสนอจะค้างเพราะต้องรอคนที่คุณไม่เคยคุย ถามว่านอกจากคุณแล้วมีใครร่วมตัดสินใจไหม','meddic']);
   else if(c.facts.value&&!d.facts.includes('value'))T.push([1,`ยังไม่รู้มูลค่าที่ ${c.who} จะได้`,'ถ้ารู้ว่าแก้ปัญหาแล้วลูกค้าได้เงินเท่าไหร่ คุณจะยืนราคาได้ง่ายขึ้น','batna']);
   else T.push([1,`${c.who} พร้อมให้เสนอราคา`,'ข้อมูลครบพอแล้ว ตั้งราคาจากต้นทุนบวกมูลค่า และขอมัดจำเพื่อเงินสด','cost'])}
  if(d.maOffer&&!d.maDone)T.push([2,`เสนอ MA ให้ ${c.who}`,'งานส่งมอบแล้ว นี่คือโอกาสสร้างรายได้ประจำ','ma'])});
 const act=actDeals(),bench=S.team.filter(p=>!p.as);
 if(bench.length&&S.team.length){const c=bench.reduce((a,p)=>a+p.s,0);T.push([act.length?2:1,`${bench.length} คนไม่มีงานที่เก็บเงินได้`,`เงินเดือนรวม ${B(c)}/เดือน จ่ายโดยไม่มีรายได้ ${act.length?'ย้ายไปช่วยโปรเจค':'ใช้ช่วงนี้ฝึกทักษะหรือช่วยขาย'} ได้ที่หน้าทีม`,'util'])}
 act.forEach(d=>{const m=S.team.filter(p=>p.as===d.id);if(m.length>=3&&!m.some(p=>p.r==='Project Manager (PM)'))T.push([1,`โปรเจค ${projName(d.id)} มี ${m.length} คนแต่ไม่มี PM`,'งานประสานงานจะกินเวลาคนเขียนโค้ด ทีม 3 คนขึ้นไปควรมีคนดูแลขอบเขตและเวลา','roles']);
  if(CLIENTS[d.id].type==='gov'&&d.due&&d.proj&&d.due-S.month<=1&&d.proj.done<d.proj.effort)T.push([3,'งานรัฐ '+projName(d.id)+' ใกล้ครบกำหนด','ส่งช้าโดนปรับ 0.1% ของค่าจ้างต่อวัน พิจารณา OT ฟรีแลนซ์ หรือเจรจาขอขยายเวลาพร้อมเหตุผล','scope'])});
 {const neg=forecast().find(r=>r.end<0);if(neg)T.push([neg.m-S.month<=2?3:2,`Forecast: เงินสดจะติดลบเดือน ${neg.m}`,'ดูรายละเอียดที่ห้องประชุม แล้ววางแผนหาเงินเข้าหรือลดเงินออกตั้งแต่ตอนนี้','forecast'])}
 act.forEach(d=>{const st=pstat(d);if(st.known&&st.real===2)T.push([2,`${projName(d.id)} ช้ากว่าแผน (SPI ${st.spi.toFixed(2)})`,'พิจารณาลดขอบเขตกับลูกค้า เพิ่มคน หรือขอขยายเวลา ก่อนกระทบงวดเงิน','evm'])});
 if((S.vatDue||0)>0)T.push([1,`กันเงิน VAT ${B(S.vatDue)} ไว้นำส่งเดือนหน้า`,'VAT ที่รับมาเป็นเงินของรัฐ ไม่ใช่รายได้','vat']);
 if(avgM()<55)T.push([2,'ทีมเริ่มหมดไฟ','ขวัญกำลังใจต่ำทำให้งานช้าและคนลาออก ใช้แต้มดูแลทีม หรือลด OT','herzberg']);
 return T.sort((a,b)=>b[0]-a[0]).slice(0,5);
}
function renderAdvisorOld(){const el=$('advisor');if(!el||!S.profile)return;if(mode()==='blind'){el.innerHTML='<p class="note">โหมด Blind CEO: ไม่มีที่ปรึกษา ดูรายงานได้ที่ห้องประชุม</p>';return}const T=mode()==='real'?advise().filter(x=>x[0]>=3):advise();
 el.innerHTML=(T.length?T.map(([l,t,w,c])=>`<div class="tip l${l}"><b>${esc(t)}</b><span>${esc(w)}</span>${c&&CARDS[c]?`<button class="sm" data-act="card" data-id="${c}">หลักคิด</button>`:''}</div>`).join(''):'<p class="note">ตอนนี้ไม่มีเรื่องเร่งด่วน</p>')+
 `<form id="advf" class="row" style="margin-top:8px"><input id="advq" placeholder="${sample?'ถามที่ปรึกษา เช่น ควรรับงานโรงงานไหม':'ถามที่ปรึกษา AI ได้เมื่อเปิดใน claude.ai'}" autocomplete="off" ${sample?'':'disabled'}><button class="pri" style="flex:none" ${sample?'':'disabled'}>ถาม</button></form><div id="advAns"></div>`;
 $('advf').addEventListener('submit',e=>{e.preventDefault();askAdvisor($('advq').value.trim())});
}
const REALITY=()=>[`ประกันสังคมนายจ้าง 5% สูงสุด ${ssoCap()} บาท/คน/เดือน`,'หัก ณ ที่จ่ายค่าบริการ: เอกชน 3% รัฐ 1% และเก็บ VAT 7% นำส่งเดือนถัดไป','วิธีเฉพาะเจาะจงใช้ได้เมื่อวงเงินไม่เกิน 500,000 บาท ไม่มีมัดจำ จ่ายหลังตรวจรับ','e-Bidding หลักประกันซอง 5% เฉพาะวงเงินเกิน 5 ล้านบาท หลักประกันสัญญา 5% ค่าปรับส่งช้า 0.01-0.10% ต่อวัน','ค่าชดเชยเลิกจ้างตาม ม.118 และ OT 1.5 เท่า ม.61','ภาษีนิติบุคคล SME: 300,000 แรกยกเว้น ถึง 3 ล้าน 15% เกินนั้น 20%','MA ตลาดราว 15-20% ของค่าระบบต่อปี'];
// ----- v7.5 advisor chat: the advisor panel and the monthly mentor are one character (คุณอรุณี) in a chat opened from a floating button -----
const MLOOK={hair:'bob',hacc:['glasses','graystreak'],bacc:['blazer','pocketsq'],g:'mug',tilt:-3};
let ADVO=false,ADVBUSY=false,ADVSIG='';
const advLog=()=>(S.advLog=S.advLog||[]);
function advPush(o){const L=advLog();L.push(Object.assign({m:S.month},o));if(L.length>40)L.splice(0,L.length-40)}
function advTips(){if(!S.profile||mode()==='blind')return [];return mode()==='real'?advise().filter(x=>x[0]>=3):advise()}
function advFab(){const f=$('advFab');if(!f)return;f.hidden=!S.profile;if(!S.profile){if(ADVO)closeAdv();return}
 if(!f.dataset.p){f.querySelector('.advfp').innerHTML=portrait(Object.assign({anim:'idle',d:'-1.3s'},MLOOK));f.dataset.p=1}
 const n=S.advSeen===S.month?0:advTips().length;$('advNb').textContent=n||'';$('advNb').hidden=!n;
 f.setAttribute('aria-label','แชทกับเมนเทอร์'+(n?` มี ${n} เรื่องที่ควรคิดเดือนนี้`:''));f.classList.toggle('ping',!!n&&!ADVO)}
function renderAdvisor(){advFab();if(ADVO)renderAdvChat()}
function advMsg(x){if(x.r==='me')return `<div class="advm me"><p>${esc(x.t)}</p></div>`;
 let h=`<p>${esc(x.t)}</p>`;
 if(x.k&&CARDS[x.k])h+=`<div class="advcard"><small>บทเรียนเดือนนี้</small><b>${esc(CARDS[x.k].t)}</b><span>${esc(CARDS[x.k].use||'')}</span><button class="sm" data-act="card" data-id="${x.k}">อ่านการ์ดเต็ม</button></div><p class="note">ลองคิดต่อ: เรื่องนี้ใช้กับบริษัทของคุณเดือนนี้ได้ตรงไหน</p>`;
 if(Array.isArray(x.opts)&&x.opts.length)h+=x.opts.map(o=>`<p class="advopt">• <b>${esc(o.name||'')}</b> <span class="risk ${RISK[o.risk]||'md'}">ความเสี่ยง${esc(o.risk||'กลาง')}</span><br><span class="note">${esc(o.why||'')}</span></p>`).join('');
 if(x.pick)h+=`<p><b>ถ้าเป็นฉัน:</b> ${esc(x.pick)}</p>`;
 if(Array.isArray(x.cards)&&x.cards.length)h+=`<div class="advbtns">${x.cards.filter(k=>CARDS[k]).map(k=>`<button class="sm" data-act="card" data-id="${k}">${esc(CARDS[k].t)}</button>`).join('')}</div>`;
 if(x.ai)h+='<p class="note">คำแนะนำจาก AI อิงข้อมูลบริษัทและกติกาในเกม ตรวจสอบกับผู้เชี่ยวชาญก่อนใช้กับธุรกิจจริง</p>';
 return `<div class="advm her">${h}</div>`}
function renderAdvChat(force){const box=$('advMsgs');if(!box||!S.profile)return;const L=advLog(),T=advTips(),bl=mode()==='blind';
 const sig=JSON.stringify([S.month,L.length,ADVBUSY,T.map(x=>x[1]),S.mentorM,S.ap,mode(),!!sample]);if(!force&&sig===ADVSIG)return;ADVSIG=sig;
 const near=box.scrollHeight-box.scrollTop-box.clientHeight<80;
 const old=L.filter(x=>x.m<S.month),now=L.filter(x=>x.m===S.month);let h='',lm=null;
 old.forEach(x=>{if(x.m!==lm){h+=`<p class="advday">${esc(mLab(x.m))}</p>`;lm=x.m}h+=advMsg(x)});
 h+=`<p class="advday">${esc(mLab(S.month))} · เดือนนี้</p>`;
 if(bl)h+=`<div class="advm her"><p>โหมด Blind CEO: ฉันจะไม่เตือนหรือตอบคำถามล่วงหน้า คุณต้องตัดสินใจเอง แต่ยังมาเรียนกับฉันได้เดือนละครั้งนะ</p></div>`;
 else if(T.length)h+=`<div class="advm her"><p>เรื่องที่ฉันว่าควรคิดเดือนนี้${mode()==='real'?' (โหมด Realistic ฉันบอกเฉพาะเรื่องใหญ่)':''}</p>${T.map(([l,t,w,c])=>`<div class="advtip l${l}"><b>${esc(t)}</b><span>${esc(w)}</span>${c&&CARDS[c]?`<button class="sm" data-act="card" data-id="${c}">หลักคิด</button>`:''}</div>`).join('')}</div>`;
 else h+=`<div class="advm her"><p>เดือนนี้ยังไม่เห็นเรื่องเร่งด่วน มีอะไรอยากปรึกษาก็พิมพ์มาได้เลย</p></div>`;
 now.forEach(x=>h+=advMsg(x));
 if(ADVBUSY)h+=`<div class="advm her typing" aria-label="กำลังพิมพ์"><i></i><i></i><i></i></div>`;
 box.innerHTML=h;
 const can=!bl&&!!sample&&!ADVBUSY,mDone=S.mentorM===S.month||S.over;
 $('advChips').innerHTML=`<button class="sm" data-act="advmentor" ${mDone||S.ap<1?'disabled':''}>${mDone?'เดือนนี้เรียนแล้ว':'ขอบทเรียนเดือนนี้ (1 แต้ม)'}</button>`+(can?['เดือนนี้ควรโฟกัสอะไร','เงินสดของเราพอไหม','ควรจ้างคนเพิ่มไหม'].map(q=>`<button class="sm" data-act="advq" data-v="${esc(q)}">${esc(q)}</button>`).join(''):'');
 const q=$('advQ');q.disabled=!can;$('advSend').disabled=!can;q.placeholder=bl?'โหมด Blind ถามที่ปรึกษาไม่ได้':!sample?'ถามได้เมื่อเปิดเกมใน claude.ai':ADVBUSY?'กำลังพิมพ์ตอบ...':'พิมพ์คำถาม เช่น ควรรับงานโรงงานไหม';
 if(force||near)box.scrollTop=box.scrollHeight}
function openAdv(){if(!S.profile)return;ADVO=true;S.advSeen=S.month;const c=$('advChat');c.hidden=false;$('advFab').setAttribute('aria-expanded','true');
 if(!c.dataset.p){c.querySelector('.advhp').innerHTML=portrait(Object.assign({anim:'idle'},MLOOK));c.dataset.p=1}
 advFab();renderAdvChat(1);if(matchMedia('(min-width:561px)').matches&&!$('advQ').disabled)$('advQ').focus();else c.querySelector('#advX').focus();save()}
function closeAdv(){ADVO=false;const c=$('advChat');if(c)c.hidden=true;const f=$('advFab');if(f){f.setAttribute('aria-expanded','false');if(!f.hidden)f.focus()}advFab()}
document.addEventListener('click',e=>{const t=e.target.closest('#advFab,#advX,[data-act=advmentor],[data-act=advq]');if(!t)return;
 if(t.id==='advFab')return ADVO?closeAdv():openAdv();if(t.id==='advX')return closeAdv();
 if(t.dataset.act==='advmentor')return mentor();if(t.dataset.act==='advq')return askAdvisor(t.dataset.v)});
document.addEventListener('submit',e=>{if(e.target.id!=='advForm')return;e.preventDefault();const q=$('advQ').value.trim();if(!q)return;$('advQ').value='';askAdvisor(q)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ADVO&&!e.defaultPrevented&&!$('modal').classList.contains('open'))closeAdv()});

async function askAdvisor(q){if(!q||!sample)return;if(ADVBUSY)return;advPush({r:'me',t:q.slice(0,300)});ADVBUSY=true;renderAdvChat(1);
 const st={เดือน:S.month,เงินสด:Math.round(S.cash),ค่าใช้จ่ายต่อเดือน:Math.round(outflow()),ชื่อเสียง:repBrief(),มีOD:S.od,ทีม:S.team.map(p=>`${p.n} ${p.r} ทักษะ${p.k} เงินเดือน${p.s} งาน:${p.as||'ว่าง'}`),ดีล:S.deals.map(d=>({ลูกค้า:CLIENTS[d.id].name,ขั้น:d.stage,ราคา:d.price||null,สิ่งที่รู้:d.facts.map(k=>((CLIENTS[d.id].facts||CLIENTS[d.id].tor)[k]||{}).k),ความคืบหน้า:d.proj?Math.round(d.proj.done/d.proj.effort*100)+'%':null})),เงินรอรับ:S.recv.map(r=>`${r.l} ${Math.round(r.a)} เดือน${r.m}`)};
 const hist=advLog().slice(-6).map(x=>(x.r==='me'?'ผู้เล่น: ':'คุณอรุณี: ')+x.t).join('\n');
 const prompt=`คุณคือคุณอรุณี เมนเทอร์และที่ปรึกษา อดีต CEO Software House ในไทย 15 ปี (ตัวละครสมมติ) คุยในแชทแบบเป็นกันเอง ช่วยผู้เล่นเกมจำลองที่เป็น CEO มือใหม่ (พื้นฐาน developer) ตอบเป็นภาษาไทย กระชับ เป็นกันเอง\nข้อมูลบริษัทตอนนี้ (JSON): ${JSON.stringify(st)}\nกติกาจริงที่เกมใช้:\n- ${REALITY().join('\n- ')}\nหลักคิดที่มีในคลังความรู้ (id: ชื่อ): ${Object.entries(CARDS).map(([k,c])=>k+': '+c.t).join(' | ')}\n\nบทสนทนาล่าสุด:\n${hist}\n\nคำถามของผู้เล่น: ${q}\n\nกติกา: ให้ทางเลือก 2-3 ทางพร้อมความเสี่ยงของแต่ละทาง และบอกว่าคุณจะเลือกทางไหนเพราะอะไร ใช้เฉพาะข้อมูลข้างบน ถ้าเป็นเรื่องนอกเหนือข้อมูลให้บอกตรงๆ ว่าไม่แน่ใจ ห้ามแต่งตัวเลขกฎหมายใหม่\nตอบเป็น JSON: {"answer":"สรุป 1-2 ประโยค","options":[{"name":"","risk":"ต่ำ|กลาง|สูง","why":""}],"pick":"","cards":["id ของการ์ดที่เกี่ยวข้อง"]}`;
 let r=null;try{r=await sample.json(prompt,{cache:false,modelTier:'quick'})}catch(e){if(e&&e.code==='not_granted')sample=null}
 ADVBUSY=false;if(!r||typeof r.answer!=='string'){advPush({r:'her',t:'ตอนนี้ฉันตอบไม่ได้ ลองถามใหม่อีกครั้งนะ ระหว่างนี้ดูเรื่องที่ควรคิดเดือนนี้ด้านบนไปก่อน'});renderAdvChat(1);return}
 advPush({r:'her',t:String(r.answer).slice(0,600),ai:1,opts:(Array.isArray(r.options)?r.options:[]).slice(0,3).map(o=>({name:String(o&&o.name||'').slice(0,120),risk:String(o&&o.risk||'กลาง').slice(0,6),why:String(o&&o.why||'').slice(0,300)})),pick:r.pick?String(r.pick).slice(0,300):'',cards:(Array.isArray(r.cards)?r.cards:[]).filter(k=>CARDS[k]).slice(0,3)});renderAdvChat(1);save()}

