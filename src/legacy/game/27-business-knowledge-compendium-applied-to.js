// ===== v7: business knowledge compendium applied to mechanics =====
const ssoCap=()=>{const y=S&&S.month?yr(S.month):1;return y<=3?875:y<=6?1000:1150}; // เพดาน 17,500 (2569-71) 20,000 (2572-74) 23,000 (2575-)
const ewhtOn=()=>yr(S.month)<=2; // e-WHT 1% ถึง 31 ธ.ค. 2570 (ปีที่ 1-2 ของเกม)
const whtR=(d,c)=>String(c.type).startsWith('gov')?CFG.WHT_GOV:(d&&d.ewht&&ewhtOn()?CFG.WHT_E:CFG.WHT_PRIVATE);
const sevM=t=>t>=240?400/30:t>=120?10:t>=72?8:t>=36?6:t>=12?3:t>=4?1:0;
const dirShare=()=>{const pay=S.team.reduce((a,p)=>a+p.s+Math.min(p.s*CFG.SSO_RATE,ssoCap()),0);return pay/Math.max(1,burn())};
const libN=c=>((S.lib||{})[mseg(c)]||0);
const libF=c=>1-Math.min(.24,.08*libN(c));
function cpiOf(d){const p=d.proj;if(!p||!p.bc||!p.cost||!p.done)return null;return p.bc*Math.min(1,p.done/p.effort)/(p.cost/(p.ds||1))}
function gmNow(d){const p=d.proj,ci=cpiOf(d);if(!p||!p.bc||!d.price)return null;const eac=ci?p.bc/ci:p.bc;return (d.price-eac)/d.price}
// SME: มูลค่างานรัฐที่ได้ในปีเดียวกันรวมแล้วต้องไม่เกินรายได้ต่อปีของบริษัท จึงจะใช้สิทธิ SME ได้
function govYear(){const y=yr(S.month);return S.deals.filter(d=>d.stage==='won'&&CLIENTS[d.id]&&String(CLIENTS[d.id].type).startsWith('gov')&&yr(d.wonM||1)===y).reduce((a,d)=>a+d.price,0)}
function revRef(){const Y=(S.years||[]).slice(-1)[0],t12=S.hist.slice(-12).reduce((a,h)=>a+h.rev,0);return Math.max(Y?Y.rev:0,t12)}
const smeGov=p=>govYear()+p<=revRef();

// ----- negotiation: BATNA / ZOPA -----
function batna(d){const o=outflow(),rw=o?S.cash/o:9,others=Math.max(0,wPipe()-(PROB[d.stage]||0)*d.price),sc=others/Math.max(1,burn()*3)+rw/6;return {rw,others,sc,lv:sc>=1.3?'แข็ง':sc>=.7?'กลาง':'อ่อน',adj:sc>=1.3?.08:sc>=.7?0:-.08}}
function batnaHTML(d){const b=batna(d),cost=d.estCost||0,oe=((CLIENTS[d.id]||{}).options||[]).find(o=>o.id===d.opt),res=cost?Math.ceil((cost+(oe?oe.effort*ohPt():0))/10000)*10000:0,g15=d.price*.85,gm=v=>v?Math.round((v-cost)/v*100)+'%':'-';
 return `<div class="advice"><b>อำนาจต่อรองของคุณ (BATNA): <span class="${b.lv==='แข็ง'?'ok':b.lv==='อ่อน'?'bad':'warn'}">${b.lv}</span></b><br>ทางเลือกสำรองถ้าดีลนี้ไม่เกิด: งานอื่นในมือ (ถ่วงน้ำหนัก) ${B(b.others)} · Runway ${b.rw.toFixed(1)} เดือน${cost?`<br>ZOPA: ราคาต่ำสุดที่ไม่ขาดทุน (ต้นทุนตรง + ค่าใช้จ่ายส่วนกลาง) ≈ <b>${B(res)}</b> · ราคาเสนอ ${B(d.price)} (GM ${gm(d.price)}) · ถ้าลด 15% เหลือ ${B(g15)} (GM ${gm(g15)})${g15<res?' <b class="bad">ต่ำกว่าราคาต่ำสุด</b>':''}`:''}</div>`}

// ----- MEDDPICC + buying center -----
function medd(d){const c=CLIENTS[d.id]||{},f=d.facts||[],h=k=>f.includes(k);return [
 ['M','Metrics','ตัวเลขผลลัพธ์ที่ลูกค้าอยากได้',h('value')||h('impact')],
 ['E','Economic buyer','คนอนุมัติเงิน',h('dm')],
 ['D','Decision criteria','เกณฑ์ที่ใช้เลือกผู้ขาย',h('quote')||h('accept')||h('method')||h('change')||(h('pain')&&h('value'))],
 ['D','Decision process','ขั้นตอนและกำหนดเวลาตัดสินใจ',h('process')||h('deadline')],
 ['P','Paper process','สัญญา เอกสาร การเบิกจ่าย',h('credit')||h('money')||h('pdpa')||h('method')],
 ['I','Identify pain','ปัญหาที่เจ็บจริง',h('pain')],
 ['C','Champion','คนในองค์กรที่อยากให้เราชนะ',(d.meet||0)>=2||(h('pain')&&h('impact'))],
 ['C','Competition','รู้ว่าแข่งกับใคร',h('quote')||!!(S.five||{})[mseg(c)]]]}
const meddN=d=>medd(d).filter(x=>x[3]).length;
function meddHTML(d){const c=CLIENTS[d.id]||{},M=medd(d),f=d.facts||[],corp=c.type==='priv'&&c.budget>=900000;
 return `<div class="medd"><b>MEDDPICC ${M.filter(x=>x[3]).length}/8</b> ${M.map(([l,n,t,ok])=>`<span class="mchip ${ok?'ok':''}" title="${esc(n+': '+t)}">${l} ${ok?'✓':'?'}</span>`).join('')}
 <div class="note">ผู้มีส่วนในการซื้อ: ผู้ติดต่อ ${esc(c.who||'-')} · ผู้อนุมัติเงิน ${f.includes('dm')?'รู้แล้ว':'<b class="warn">ยังไม่รู้</b>'} · Champion ${M[6][3]?'มีแล้ว':'ยังไม่มี'}${corp?' · ฝ่ายจัดซื้อ (ผู้คัดกรอง) เทียบราคา 3 ราย':''}${String(c.type).startsWith('gov')?' · คณะกรรมการตามระเบียบพัสดุ':''}</div>
 ${mode()==='guided'?`<div class="note">ยังขาด: ${M.filter(x=>!x[3]).map(x=>x[1]).join(', ')||'ครบแล้ว'}</div>`:''}</div>`}

// ----- Theory of Constraints + causal loop -----
function constraint(){const act=actDeals(),o=outflow(),rw=o?S.cash/o:9,C=[];
 if(rw<3)C.push([6,'เงินสด',`Runway ${rw.toFixed(1)} เดือน ทุกการตัดสินใจถูกจำกัดด้วยเงิน`,['เงินสดน้อย','รับงานไม่มีมัดจำไม่ไหว','เลือกงานได้น้อย','รายได้โตช้า'],'finance','ดูการเงิน']);
 const noqa=act.filter(d=>!hasQA(d));if(noqa.length)C.push([3+noqa.length,'QA และการทดสอบ',`${noqa.length} โครงการไม่มี QA ดูแล`,['ไม่มี QA','บั๊กสะสม','ตรวจรับไม่ผ่าน','เงินงวดเลื่อน','เงินสดตึง จ้าง QA ไม่ไหว'],'team','จัดทีม']);
 const jr=S.team.filter(p=>p.r==='Junior Developer').length,sr=S.team.filter(p=>p.r==='Senior Developer').length;if(jr>=3&&jr>sr*3)C.push([4,'Senior Developer',`จูเนียร์ ${jr} คน ซีเนียร์ ${sr} คน`,['ซีเนียร์น้อย','จูเนียร์ติดปัญหารอคนช่วย','งานช้าและบั๊ก','ซีเนียร์งานล้น','ซีเนียร์หมดไฟ'],'team','ดูตลาดแรงงาน']);
 if(act.length>=2&&!has('Project Manager (PM)'))C.push([2+act.length,'การบริหารโครงการ',`${act.length} โครงการพร้อมกัน ไม่มี PM`,['ไม่มี PM','สถานะดูดีเกินจริง','รู้ปัญหาช้า','งานช้าและโดนปรับ'],'projects','ดูโครงการ']);
 const cap=velocity(),dem=act.reduce((a,d)=>a+Math.max(0,d.proj.effort-d.proj.done)/Math.max(1,(d.proj.planM||3)-(S.month-(d.proj.start||S.month))),0);
 if(act.length&&dem>cap*1.15)C.push([5,'กำลังคนส่งมอบ',`งานต้องการ ≈ ${dem.toFixed(0)} แต้ม/เดือน ทีมทำได้ ${cap.toFixed(0)}`,['รับงานเกินกำลัง','งานค้างสะสม (Little\'s Law)','ส่งช้า','ต้องทำ OT','ขวัญตก ทำได้น้อยลง'],'projects','ดูโครงการ']);
 if(S.month>=3&&wPipe()<burn()*3&&act.length<=1)C.push([4,'การขายและ Pipeline',`Pipeline ถ่วงน้ำหนัก ${B(wPipe())} ไม่ถึง 3 เท่าค่าใช้จ่าย`,['งานใหม่ไม่พอ','คนว่าง','ต้นทุนเดินแต่ไม่มีรายได้','เงินสดลด','ไม่มีงบหาลูกค้า'],'sales','ไปหน้าขาย']);
 {const w=act.filter(d=>(d.proj.wait||0)>2);if(w.length)C.push([5,'การทดสอบ (QA)',`งานรอทดสอบ ${Math.round(w.reduce((a,d)=>a+d.proj.wait,0))} แต้ม Developer ทำเสร็จเร็วกว่าที่ QA ตรวจทัน`,['QA น้อย','งานกองรอทดสอบ','ส่งมอบไม่เร็วขึ้นแม้เพิ่ม Developer','งวดเงินเลื่อน'],'team','จัดทีม'])}
 if(wipF()<1)C.push([4,'งานพร้อมกันมากเกินไป (WIP)',`${act.length} โครงการ เกินที่บริหารได้ ${wipLim()} ทุกโครงการช้าลง`,['รับงานพร้อมกันมาก','ทีมสลับงานและประชุมมาก','ทุกงานช้า','เงินงวดเข้าช้า'],'projects','ดูโครงการ']);
 return C.sort((a,b)=>b[0]-a[0])[0]||null}
function consHTML(){const k=constraint();if(!k)return `<div class="cons"><b>คอขวดเดือนนี้</b><span class="note">ยังไม่พบจุดที่จำกัดทั้งระบบชัดเจน ใช้เวลาเตรียมงานถัดไป</span></div>`;
 if(!S.consM||S.consM!==S.month){S.consM=S.month;learnL(['toc','systems'])}
 return `<div class="cons"><b>คอขวดเดือนนี้: ${esc(k[1])}</b><span class="note">${esc(k[2])} · ระบบเร็วได้เท่าจุดที่ช้าที่สุด แก้ตรงนี้ก่อนจุดอื่น</span><div class="loop">${k[3].map(x=>`<span>${esc(x)}</span>`).join('<i>→</i>')}<i>↺</i></div><div class="acts"><button class="sm" data-go="${k[4]}">${esc(k[5])}</button><button class="sm" data-act="card" data-id="toc">หลักคิด</button></div></div>`}

// ----- risk responses (ISO 31000) -----
const RRT={runway:1,forecast:1,aging:1,evm:1,extension:1,testpyr:1};
function rrHTML(r){const x=(S.rr||{})[r.c];if(x&&S.month-x.m<2)return `<br><span class="tag ok">รับมือแล้ว: ${({reduce:'ลดความเสี่ยง',transfer:'โอนความเสี่ยง',accept:'ยอมรับ'})[x.k]} (${mLab(x.m)})</span>`;
 return `<br><span class="rract"><button class="sm" data-act="rr" data-id="${r.c}" data-v="reduce">ลด (1)</button>${RRT[r.c]?`<button class="sm" data-act="rr" data-id="${r.c}" data-v="transfer">โอน</button>`:''}<button class="sm" data-act="rr" data-id="${r.c}" data-v="accept">ยอมรับ</button></span>`}
function rrDo(t,c){const v=t.dataset.v,R=risks().find(r=>r.c===c);if(!R)return;let msg='';
 const late=actDeals().map(d=>[d,pstat(d,true)]).sort((a,b)=>(a[1].spi||1)-(b[1].spi||1))[0];
 if(v==='reduce'){if(!spend(1))return;
  if(['runway','forecast','aging'].includes(c)){const r=S.recv.filter(x=>x.m>S.month&&x.id!=='startup').sort((a,b)=>a.m-b.m)[0];if(r){r.m--;msg=`โทรตามและส่งเอกสารครบ ${r.l} จะเข้าเร็วขึ้น 1 เดือน`}else msg='ไม่มีเงินรอรับให้เร่ง ลดค่าใช้จ่ายแทน'}
  else if((c==='evm'||c==='extension')&&late){S.managed.push(late[0].id);msg=`CEO ลงไปคุม ${projName(late[0].id)} เดือนนี้`}
  else if(c==='testpyr'){const d=actDeals().find(x=>!hasQA(x));if(d){d.proj.debt=(d.proj.debt||0)*.6;msg=`สั่ง Code Review ${projName(d.id)} บั๊กสะสมลดลง`}}
  else if(c==='turnover'){S.team.filter(p=>p.m<50).forEach(p=>p.m=clamp(p.m+5,0,100));msg='คุยกับทีมและลดงานที่ไม่จำเป็น ขวัญคนกลุ่มเสี่ยงดีขึ้น'}
  else if(c==='pipeline'||c==='kam'){S.inbound=true;msg='ออกไปพบลูกค้าเดิมและเครือข่าย น่าจะมีลูกค้าใหม่ติดต่อเข้ามาตอนจบเดือน'}
  else if(c==='busfactor'){S.team.filter(p=>isDev(p.r)&&p.k<4).forEach(p=>p.xp=(p.xp||0)+2);msg='จับคู่ Code review และเขียนเอกสาร ความรู้กระจายไปทีม'}
  else msg='กันเงินและเวลาไว้รับมือเรื่องนี้'}
 else if(v==='transfer'){
  if(['runway','forecast','aging'].includes(c)){const r=S.recv.filter(x=>x.id!=='startup').sort((a,b)=>b.a-a.a)[0];if(!r)return toast('ไม่มีลูกหนี้ที่น่าเชื่อถือให้ทำแฟกตอริ่ง');const fee=r.a*CFG.FACTOR;S.cash+=r.a-fee+(r.v||0);S.vatDue=(S.vatDue||0)+(r.v||0);S.whtCredit=(S.whtCredit||0)+(r.wht||0);S.fin.cost+=fee;invPaid(r);S.recv=S.recv.filter(x=>x!==r);msg=`ขายลูกหนี้ ${r.l} ให้บริษัทแฟกตอริ่ง ได้เงินทันที เสียค่าธรรมเนียม ${B(fee)}`;learn('factoring')}
  else if((c==='evm'||c==='extension')&&late){const d=late[0],p=d.proj,part=Math.max(0,p.effort-p.done)*.1,fee=Math.round(part*costPt()*1.3/1000)*1000;S.cash-=fee;S.fin.cost+=fee;p.done=Math.min(p.effort,p.done+part);msg=`จ้างพาร์ทเนอร์ทำงานบางส่วนของ ${projName(d.id)} จ่าย ${B(fee)}`}
  else if(c==='testpyr'){const d=actDeals().find(x=>!hasQA(x));if(d){S.cash-=40000;S.fin.cost+=40000;d.proj.debt=(d.proj.debt||0)*.5;msg=`จ้างทีมทดสอบภายนอกตรวจ ${projName(d.id)} 40,000 บาท`}}
  else return}
 else msg='ยอมรับความเสี่ยงนี้ไว้ และติดตามต่อ';
 S.rr=S.rr||{};S.rr[c]={k:v,m:S.month};comp('risk',v==='accept'?(R.s>=6?25:R.s>=4?55:75):80);learn('riskresp');log(`รับมือความเสี่ยง "${R.t}": ${msg}`);render();save();showQueue()}

// ----- 1:1 with situational leadership + two-factor -----
function ooOpts(p,C){const ms=mktSal(p),ot=S.deals.some(d=>d.id===p.as&&d.proj&&d.proj.ot),g=mode()==='guided',O=[];
 if(p.s<ms*.95)O.push(['pay','ปรับเงินเดือนให้เท่าตลาด',`+${B(ms-p.s)}/เดือน · ปัจจัยค้ำจุน (Herzberg): ลดความไม่พอใจ แต่ไม่ได้ทำให้อยากทุ่มเท`]);
 O.push(['chal','มอบงานที่ท้าทายและความรับผิดชอบใหม่ (Delegating)',p.k>=4?'เหมาะกับคนเก่งที่พร้อม: เป็นปัจจัยจูงใจโดยตรง':'คนที่ทักษะยังไม่ถึงอาจเครียดถ้าโยนงานยากให้เลย']);
 O.push(['coach','โค้ชและจับคู่สอนงาน (Coaching)',p.k<=3?'เหมาะกับคนที่ยังต้องการทักษะ: ได้ทั้งความสามารถและความมั่นใจ':'คนเก่งแล้วอาจรู้สึกถูกจู้จี้']);
 if(ot||p.m<50)O.push(['support','ลดภาระ ปิด OT ให้ได้พัก (Supporting)','เหมาะเมื่อปัญหาคือความเหนื่อย ไม่ใช่ทักษะ']);
 return `<h3 style="margin-top:12px">คุณจะตอบสนองอย่างไร</h3>${O.map(([v,l,h])=>`<button class="opt" data-act="oo" data-id="${p.id}" data-v="${v}"><b>${esc(l)}</b>${g?`<span class="hint">${esc(h)}</span>`:''}</button>`).join('')}<button data-act="close">แค่รับฟังไว้ก่อน</button>`}
function ooDo(t,id){const p=S.team.find(x=>x.id===id),v=t.dataset.v;if(!p)return close();p.ooOpen=0;const ms=mktSal(p),ot=S.deals.find(d=>d.id===p.as&&d.proj&&d.proj.ot);let dm=0,fit=50,msg='';
 if(v==='pay'){p.s=ms;dm=4;fit=p.m<50&&p.s<ms*.9?70:55;msg=`ปรับเงินเดือน ${p.n} เป็น ${B(ms)} ความไม่พอใจเรื่องเงินหายไป แต่แรงจูงใจในงานยังเท่าเดิม`;learn('herzberg')}
 if(v==='chal'){const ok=p.k>=4||(!p.as&&p.k>=3);dm=ok?10:-3;fit=ok?90:30;msg=ok?`${p.n} ได้รับผิดชอบงานใหญ่ขึ้น ดูมีไฟขึ้นมาก`:`${p.n} รับงานที่ยากเกินทักษะ เครียดขึ้น`;learn('drive')}
 if(v==='coach'){const ok=p.k<=3;dm=ok?7:1;p.xp=(p.xp||0)+(ok?3:1);fit=ok?90:40;msg=ok?`จับคู่ ${p.n} กับคนที่เก่งกว่า เรียนรู้เร็วขึ้น`:`${p.n} รู้สึกว่าไม่จำเป็นต้องมีคนคอยสอน`}
 if(v==='support'){if(ot)ot.proj.ot=false;const ok=!!ot||p.m<50;dm=ok?8:2;fit=ok?85:45;msg=ok?`ให้ ${p.n} พักและปิด OT ขวัญกลับมา`:`${p.n} ไม่ได้เหนื่อย แค่อยากได้อย่างอื่น`}
 p.m=clamp(p.m+dm,0,100);comp('people',fit);learn('situational');log(`1:1 ${p.n}: ${msg}`);
 modal(`<h2><span class="ptitle">ผลการคุย</span></h2><p>${esc(msg)}</p><p class="note">ขวัญกำลังใจ ${dm>=0?'+':''}${dm} · ความเหมาะของสไตล์ผู้นำกับคนนี้ ${fit>=80?'สูง':fit>=50?'กลาง':'ต่ำ'} (Situational Leadership: เลือกสไตล์ตามทักษะและความพร้อมของแต่ละคน)</p><button class="pri" data-act="close">ปิด</button>`)}

// ----- Balanced Scorecard (annual) -----
function bscHTML(Y){const y=Y.y,H=S.hist.filter(h=>yr(h.m)===y),rv=H.reduce((a,h)=>a+h.rev,0),dc=H.reduce((a,h)=>a+(h.dc||0),0),D=S.deals.filter(d=>d.stage==='won'&&d.proj&&d.doneM&&yr(d.doneM)===y),
 ont=D.filter(d=>{const c=CLIENTS[d.id];return c&&String(c.type).startsWith('gov')?d.doneM<(d.due||99999):d.doneM<=(d.proj.start||d.wonM)+(d.proj.planM||3)}).length,q=D.length?Math.round(D.reduce((a,d)=>a+d.proj.q,0)/D.length):'-',
 ma=(S.ma||[]).filter(m=>m.fee>0).length,rep=S.deals.filter(d=>d.parent).length,ak=S.team.length?(S.team.reduce((a,p)=>a+p.k,0)/S.team.length).toFixed(1):'-';learn('bsc');
 const r=(a,b)=>`<tr><td>${a}</td><td>${b}</td></tr>`;
 return `<h3>Balanced Scorecard ปีที่ ${y}</h3><table><tr><td>มุมมอง</td><td>ผลลัพธ์</td></tr>${r('การเงิน',`กำไร ${B(Y.pf)} · GM ${rv?pct(rv-dc,rv)+'%':'-'} · เงินสด ${B(Y.cash)}`)}${r('ลูกค้า',`หนังสือรับรองผลงาน ${portN()} ฉบับ · ลูกค้าแนะนำต่อ ${sigSum('ref',12)} ครั้ง · ลูกค้า MA ${ma} ราย · งานต่อยอดจากลูกค้าเดิม ${rep} งาน`)}${r('กระบวนการภายใน',`ส่งมอบ ${D.length} โครงการ ตรงเวลา ${ont} · คุณภาพเฉลี่ย ${q}`)}${r('การเรียนรู้และเติบโต',`ทักษะเฉลี่ย ${ak}/5 · ขวัญ ${Math.round(avgM())} · การ์ดความรู้ ${S.cards.length}`)}</table><p class="note">Kaplan & Norton: ตัวเลขการเงินบอกผลของอดีต อีก 3 มุมบอกว่าปีหน้าจะไปได้ดีแค่ไหน</p>`}

// ----- VRIO -----
function vrioHTML(){const sr=S.team.filter(p=>isDev(p.r)&&p.k>=4),ten=S.team.length?S.team.reduce((a,p)=>a+S.month-(p.h||0),0)/S.team.length:0,maN=(S.ma||[]).filter(m=>m.fee>0).length,lib=Object.values(S.lib||{}).reduce((a,x)=>a+x,0),
 fs=S.profile.focus,dom=S.deals.filter(d=>d.doneM&&CLIENTS[d.id]&&seg(CLIENTS[d.id])===fs).length,g=refMax();
 const R=[['ผลงานกับภาครัฐ',g>0,g>=3000000,g>=5000000,has('Project Manager (PM)')||has('System Analyst (SA)')],
  ['ทีมซีเนียร์',sr.length>=1,sr.length>=3,ten>=18,avgM()>=60],
  ['ฐานลูกค้า MA รายเดือน',maN>=1,maN>=3,(S.ma||[]).some(m=>m.fee>0&&m.until-S.month>12),has('Account Manager')||has('DevOps Engineer')],
  ['คลังโค้ดของบริษัท (IP)',lib>=1,lib>=2,lib>=3,has('System Analyst (SA)')||has('Senior Developer')],
  ['ชื่อเสียงและผลงานอ้างอิง',portN()>=1,portN()>=3&&repAll()>=60,repAll()>=72,has('Account Manager')],
  ['ความรู้เฉพาะกลุ่มลูกค้า',dom>=1,dom>=2,dom>=3,plan().strat==='focus']];
 const res=x=>!x[1]?['เสียเปรียบ','bad']:!x[2]?['เท่าเทียมคู่แข่ง','']:!x[3]?['ได้เปรียบชั่วคราว','warn']:!x[4]?['ได้เปรียบแต่ใช้ไม่เต็มที่','warn']:['ได้เปรียบยั่งยืน','ok'],ck=b=>b?'✓':'✗';
 return `<section class="pan"><h2><span class="ptitle">ทรัพยากรของบริษัท (VRIO)</span></h2><div class="scroll"><table><tr><td>ทรัพยากร</td><td>มีค่า</td><td>หายาก</td><td>เลียนแบบยาก</td><td>องค์กรพร้อมใช้</td><td>ผล</td></tr>${R.map(x=>{const [l,c]=res(x);return `<tr><td>${x[0]}</td><td>${ck(x[1])}</td><td>${ck(x[2])}</td><td>${ck(x[3])}</td><td>${ck(x[4])}</td><td class="${c}"><b>${l}</b></td></tr>`}).join('')}</table></div><p class="note">Barney (1991): ความได้เปรียบที่ยั่งยืนมาจากทรัพยากรที่ครบทั้ง 4 ข้อ ไม่ใช่จากการทำทุกอย่างเหมือนคู่แข่ง</p><button class="sm" data-act="card" data-id="vrio">หลักคิด</button></section>`}

// ----- balance sheet + CCC -----
function bsHTML(){const F=FUND[S.profile.fund]||{cash:0},cap=F.cash-(F.loan||0)+(S.capIn||0),ar=S.recv.reduce((a,r)=>a+r.a+(r.wht||0)+(r.v||0),0);
 let ca=0,cl=0;S.deals.filter(d=>d.stage==='won'&&d.proj&&d.price).forEach(d=>{const c=CLIENTS[d.id];if(!c)return;const t=TERMS[d.term]||{d:0,m:.4,f:.3},mile=String(c.type)==='gov'?[.3,.4,.3]:[t.m,t.f],bil=d.price*(((t.d&&c.type!=='gov')?t.d:0)+(d.proj.ms||[]).reduce((a,i)=>a+(mile[i]||0),0)),rec=d.proj.rec||0;if(rec>bil)ca+=rec-bil;else cl+=bil-rec});
 const wht=Math.max(0,(S.whtCredit||0)-(S.whtUsed||0)),bond=S.bonds||0,A=[['เงินสด',S.cash],['ลูกหนี้การค้า (รวม VAT)',ar],['งานที่ทำแล้วยังไม่วางบิล',ca],['ภาษีถูกหัก ณ ที่จ่าย (เครดิตภาษี)',wht],['เงินวางหลักประกัน',bond],['ภาษีซื้อรอหัก (VAT)',S.vatIn||0]],
 L=[['VAT รอนำส่ง',(S.vatPrev||0)+(S.vatDue||0)],['VAT ขายที่ยังไม่ถึงกำหนด (ในลูกหนี้)',S.recv.reduce((a,r)=>a+(r.v||0),0)],['เงินรับล่วงหน้าจากลูกค้า',cl],['เงินเบิกเกินบัญชี (OD)',S.odUsed||0],['เงินยืมครอบครัว',S.loan||0],['ภาษีเงินได้ค้างจ่าย',((S.citDue||{}).a||0)+((S.pnd51||{}).a||0)]],
 tA=A.reduce((a,x)=>a+x[1],0),tL=L.reduce((a,x)=>a+x[1],0),eq=tA-tL;
 const r3=S.hist.slice(-3),rd=r3.reduce((a,h)=>a+h.rev,0)/Math.max(1,r3.length*30),dso=rd?Math.round((ar-S.recv.reduce((a,r)=>a+(r.v||0),0))/rd):null,duo=rd?Math.round(ca/rd):null,ccc=dso!=null?dso+duo-15:null,cd=burn()/30;
 const row=x=>`<tr><td>${x[0]}</td><td>${B(x[1])}</td></tr>`;learnL(['balance','ccc']);
 return `<section class="pan"><h2><span class="ptitle">งบแสดงฐานะการเงิน (Balance Sheet)</span> <span class="note">ณ ต้น ${mLab(S.month)} · ประมาณการ</span></h2><div class="grid2"><div><h3>สินทรัพย์</h3><table>${A.filter(x=>x[1]).map(row).join('')}<tr><td><b>รวมสินทรัพย์</b></td><td><b>${B(tA)}</b></td></tr></table></div><div><h3>หนี้สินและส่วนของเจ้าของ</h3><table>${L.filter(x=>x[1]).map(row).join('')}<tr><td><b>รวมหนี้สิน</b></td><td><b>${B(tL)}</b></td></tr><tr><td>ทุนที่ลงไว้</td><td>${B(cap)}</td></tr><tr><td>กำไร (ขาดทุน) สะสม</td><td class="${eq-cap<0?'bad':'ok'}">${B(eq-cap)}</td></tr><tr><td><b>รวมส่วนของเจ้าของ</b></td><td><b class="${eq<0?'bad':''}">${B(eq)}</b></td></tr></table></div></div>
 <p class="note">สินทรัพย์ = หนี้สิน + ส่วนของเจ้าของ เสมอ · ส่วนของเจ้าของติดลบแปลว่าขาดทุนจนทุนหมด แม้ยังมีเงินสดอยู่</p>
 <h3 style="margin-top:12px">วงจรเงินสด (Cash Conversion Cycle)</h3>${ccc!=null?`<div class="kv"><div><span>เก็บเงินลูกค้า (DSO)</span><b>${dso} วัน</b></div><div><span>งานทำแล้วรอวางบิล</span><b>${duo} วัน</b></div><div><span>จ่ายเงินเดือนช้ากว่าการทำงาน</span><b>≈ 15 วัน</b></div><div><span>CCC</span><b class="${ccc>60?'bad':ccc>30?'warn':'ok'}">${ccc} วัน</b></div><div><span>เงินทุนหมุนเวียนที่ต้องมี</span><b>${B(Math.max(0,ccc)*cd)}</b></div></div><p class="note">CCC = DSO + วันที่งานรอวางบิล − วันที่จ่ายเงินเดือนช้ากว่าที่ใช้แรงงาน · ยิ่งยาว ยิ่งต้องมีเงินสดสำรองมาก ลดได้ด้วยมัดจำ วางบิลตามงวดถี่ขึ้น และเร่งตรวจรับ</p>`:'<p class="note">จบเดือนที่มีรายได้ก่อนจึงคำนวณได้</p>'}<div class="acts"><button class="sm" data-act="card" data-id="balance">หลักคิดงบดุล</button><button class="sm" data-act="card" data-id="ccc">หลักคิด CCC</button></div></section>`}

// ----- PESTEL + Cynefin tags on events -----
const EVTAG={outage:['T','Chaotic'],ipask:['L','Complicated'],undercut:['E','Complex'],conflict:['S','Complex'],promote:['S','Complicated'],leavereq:['L','Clear'],weekend:['S','Complex'],pocask:['E','Complicated'],leak:['L','Chaotic'],subcon:['E','Complicated'],resign:['S','Complex'],estimate:['T','Complicated'],uatdelay:['E','Complex'],sunk:['E','Complicated'],referral:['S','Clear'],acquire:['E','Complex'],broker:['P','Clear'],poach:['S','Complex'],cr:['L','Complicated'],late:['E','Complicated'],burnout:['S','Complex'],investor:['E','Complicated'],pdpa:['L','Chaotic'],startupcash:['E','Complex']};
const PEN={P:'การเมือง/นโยบาย',E:'เศรษฐกิจ',S:'สังคม/คน',T:'เทคโนโลยี',En:'สิ่งแวดล้อม',L:'กฎหมาย'};
const CYN={Clear:'รู้คำตอบอยู่แล้ว ทำตามหลักที่ถูกต้อง',Complicated:'มีคำตอบที่ดี แต่ต้องวิเคราะห์หรือถามผู้เชี่ยวชาญ',Complex:'ไม่มีคำตอบที่แน่นอน ลองทีละน้อยแล้วดูผล',Chaotic:'ลงมือหยุดความเสียหายก่อน แล้วค่อยวิเคราะห์'};
function pcHTML(x){if(!x||(!x.pe&&!x.cy))return '';return `<div class="pctag">${x.pe?`<span class="mchip">PESTEL: ${x.pe} ${esc(PEN[x.pe]||'')}</span>`:''}${x.cy?`<span class="mchip">Cynefin: ${x.cy}</span><span class="note">${esc(CYN[x.cy]||'')}</span>`:''}</div>`}

// ----- new knowledge cards -----
Object.assign(CARDS,{
 vrio:{g:'strat',lv:2,t:'VRIO: ความได้เปรียบที่คู่แข่งลอกไม่ได้',th:'Jay Barney (1991) เสนอว่าทรัพยากรจะสร้างความได้เปรียบยั่งยืนเมื่อครบ 4 ข้อ: Valuable มีค่ากับลูกค้า, Rare หายาก, Inimitable เลียนแบบยากหรือใช้เวลานาน, Organized องค์กรจัดระบบพร้อมใช้ประโยชน์ ขาดข้อไหนความได้เปรียบก็ลดระดับลง',ex:'สถานการณ์จำลอง: ซอฟต์แวร์เฮาส์ที่ทำระบบโรงพยาบาลมา 8 ปีมีผลงานอ้างอิง ข้อมูลเชิงลึกเรื่องขั้นตอนงาน และทีมที่รู้มาตรฐานข้อมูลสุขภาพ คู่แข่งใหม่ลดราคาได้ แต่สร้างประสบการณ์ 8 ปีไม่ได้ในทันที',src:'https://doi.org/10.1177/014920639101700108',use:'ทุกสิ้นปี ถามว่าเรามีอะไรที่คู่แข่งต้องใช้เวลา 2-3 ปีถึงจะมีบ้าง ถ้าไม่มีเลย แปลว่ากำลังแข่งด้วยราคาอย่างเดียว'},
 cynefin:{g:'lead',lv:2,t:'Cynefin: ปัญหาต่างชนิดต้องใช้วิธีต่างกัน',th:'Dave Snowden แบ่งสถานการณ์เป็น Clear (มีแนวปฏิบัติชัด), Complicated (ต้องวิเคราะห์หรือใช้ผู้เชี่ยวชาญ), Complex (เหตุและผลเห็นได้หลังเกิด ต้องทดลองเล็กๆ) และ Chaotic (ต้องลงมือหยุดความเสียหายก่อน) ผู้นำที่พลาดมักใช้วิธีเดียวกับทุกปัญหา',ex:'Snowden และ Boone อธิบายกรอบนี้ใน Harvard Business Review (2007) ตัวอย่างในงานซอฟต์แวร์: ระบบลูกค้าล่มกลางดึกเป็น Chaotic ต้องกู้ระบบก่อนหาสาเหตุ ส่วนการประเมินเวลาโครงการใหม่เป็น Complicated',src:'https://hbr.org/2007/11/a-leaders-framework-for-decision-making',use:'ก่อนตัดสินใจ ถามตัวเองก่อนว่าเรื่องนี้เป็นปัญหาชนิดไหน แล้วค่อยเลือกวิธี'},
 toc:{g:'pm',lv:2,t:'Theory of Constraints: แก้ที่คอขวด',th:'Eliyahu Goldratt ใน The Goal (1984) ชี้ว่าทุกระบบมีจุดจำกัดหนึ่งจุดที่กำหนดผลผลิตทั้งระบบ ขั้นตอน 5 ข้อ: หาคอขวด ใช้คอขวดให้เต็มที่ ปรับส่วนอื่นให้รับใช้คอขวด ขยายคอขวด แล้วหาคอขวดใหม่ การปรับปรุงจุดที่ไม่ใช่คอขวดไม่ช่วยให้ระบบเร็วขึ้น',ex:'สถานการณ์จำลอง: บริษัทจ้าง Developer เพิ่ม 3 คน แต่มี QA คนเดียว งานไปกองรอทดสอบ ส่งมอบไม่เร็วขึ้นเลย จนจ้าง QA เพิ่ม 1 คน งานจึงไหล',src:'https://en.wikipedia.org/wiki/Theory_of_constraints',use:'ทุกเดือนถามว่าอะไรคือจุดเดียวที่ถ้าดีขึ้น ทั้งบริษัทจะดีขึ้น แล้วใช้เงินและเวลากับจุดนั้นก่อน'},
 littles:{g:'pm',lv:3,t:"Little's Law: รับงานมากไม่ได้แปลว่าเสร็จมาก",th:'John Little พิสูจน์ (1961) ว่า งานค้างในระบบ = อัตรางานเข้า × เวลาที่งานอยู่ในระบบ ถ้าทีมทำได้เท่าเดิมแต่รับงานเพิ่ม เวลาที่แต่ละงานใช้จะยาวขึ้นตามสัดส่วน ทุกโครงการจึงช้าลงพร้อมกัน',ex:'ทีม Kanban ทั่วโลกใช้หลักนี้จำกัด Work in Progress เช่น ไม่เกิน 2 โครงการต่อทีม เพื่อให้งานเสร็จเร็วและเงินงวดเข้าเร็ว',src:'https://en.wikipedia.org/wiki/Little%27s_law',use:'ก่อนรับงานใหม่ ดูว่าทีมมีงานค้างกี่แต้ม ถ้าเกินกำลัง เลื่อนวันเริ่มหรือจ้างคนก่อนรับ'},
 riskresp:{g:'lead',lv:2,t:'4 วิธีรับมือความเสี่ยง',th:'ตามแนว ISO 31000 และ PMBOK ความเสี่ยงแต่ละข้อรับมือได้ 4 แบบ: หลีกเลี่ยง (ไม่ทำสิ่งที่เสี่ยง), ลด (ลดโอกาสหรือผลกระทบ), โอน (ให้คนอื่นรับ เช่น ประกัน แฟกตอริ่ง จ้างช่วง) และยอมรับ (รู้แล้วติดตาม) การยอมรับความเสี่ยงสูงโดยไม่ทำอะไรคือการเดิมพัน ไม่ใช่การบริหาร',ex:'ธนาคารและบริษัทประกันในไทยใช้ Risk Register ที่ระบุวิธีรับมือและเจ้าของความเสี่ยงทุกข้อ ตามแนว ISO 31000:2018',src:'https://www.iso.org/iso-31000-risk-management.html',use:'ทุกความเสี่ยงคะแนนสูง ต้องมีคำตอบว่าเราเลือกรับมือแบบไหน และใครรับผิดชอบ'},
 smepref:{g:'gov',lv:2,t:'สิทธิ SME ในงานจัดซื้อรัฐ',th:'ระเบียบกระทรวงการคลังให้สิทธิ SME ที่ขึ้นทะเบียนกับ สสว. ถ้าเสนอราคาสูงกว่ารายใหญ่ไม่เกิน 10% ให้ SME ได้งาน แต่มูลค่างานรัฐที่ได้รวมต่อปีต้องไม่เกินรายได้ต่อปีของบริษัทเอง',ex:'Bangkok Post รายงานมาตรการช่วย SME ในการประมูลรัฐ: SME คือผู้ประกอบการรายได้ไม่เกิน 500 ล้านบาทต่อปี และหน่วยงานต้องเลือก SME ถ้าราคาสูงกว่ารายใหญ่ไม่เกิน 10%',src:'https://www.bangkokpost.com/business/2611374/new-measures-to-help-smes-in-state-auctions',use:'ขึ้นทะเบียน SME ไว้ก่อนยื่นซอง และวางแผนรายได้ให้รองรับขนาดงานรัฐที่อยากได้'},
 techpass:{g:'gov',lv:2,t:'Price Performance: ผ่านเทคนิคก่อนจึงแข่งราคา',th:'งานจ้างที่ใช้เกณฑ์ราคาประกอบเกณฑ์อื่น ผู้ยื่นต้องได้คะแนนข้อเสนอทางเทคนิคไม่ต่ำกว่า 70 จาก 100 ก่อน จึงจะนำราคามาคิดคะแนนรวมตามน้ำหนักใน TOR ราคาถูกแค่ไหนก็ไม่ช่วยถ้าเทคนิคไม่ผ่าน',ex:'แบบเอกสารประกวดราคาของกรมบัญชีกลางที่หน่วยงานรัฐใช้ กำหนดเกณฑ์ขั้นต่ำด้านเทคนิค 70 คะแนนก่อนพิจารณาราคา (ตามคู่มือการจัดซื้อจัดจ้างที่หน่วยงานเผยแพร่)',src:'https://unisearch.chula.ac.th/wp-content/uploads/2025/09/คู่มือ-PRocurement-Management-handbookwebsite.pdf',use:'อ่าน TOR ทุกข้อและเขียนข้อเสนอเทคนิคให้ครบก่อนคิดเรื่องราคา'},
 ewht:{g:'fin',lv:2,t:'e-Withholding Tax: หัก 1% แทน 3%',th:'ถ้าผู้จ่ายค่าบริการจ่ายผ่านระบบ e-Withholding Tax ของธนาคาร อัตราหัก ณ ที่จ่ายค่าบริการลดจาก 3% เหลือ 1% (มาตรการขยายถึง 31 ธ.ค. 2570) ภาษีที่ถูกหักยังเป็นเครดิตตอนยื่น ภ.ง.ด.50 เท่าเดิม แต่เงินสดเข้าบริษัทเร็วขึ้น',ex:'กฎกระทรวงฉบับที่ 402 ประกาศ 9 ต.ค. 2569 ขยายอัตรา 1% สำหรับการจ่ายผ่าน e-WHT ตั้งแต่ 1 ม.ค. 2569 ถึง 31 ธ.ค. 2570',src:'https://www.forvismazars.com/th/en/insights/doing-business-in-thailand/tax/thailand-extends-1-e-withholding-tax-rate',use:'ชวนลูกค้าที่ใช้ธนาคารรองรับ e-WHT จ่ายผ่านระบบ เงินเข้าเร็วขึ้น 2% ของค่าบริการ'},
 buying:{g:'sales',lv:2,t:'Buying Center: ใครบ้างที่มีส่วนในการซื้อ',th:'Webster และ Wind (1972) อธิบายว่าการซื้อของบริษัทมีหลายบทบาท: ผู้ใช้, ผู้มีอิทธิพล, ผู้ซื้อ (จัดซื้อ), ผู้ตัดสินใจ, ผู้คัดกรองข้อมูล และผู้ริเริ่ม คนที่คุยกับเราบ่อยที่สุดมักไม่ใช่คนเซ็น',ex:'สถานการณ์จำลอง: ผู้จัดการโรงงานชอบข้อเสนอมาก แต่ฝ่ายจัดซื้อต้องเทียบ 3 ราย และ MD เป็นคนอนุมัติงบ ดีลค้างเพราะไม่มีใครคุยกับ MD เลย',src:'https://doi.org/10.1177/002224297203600205',use:'ทุกดีลเขียนชื่อให้ครบ: ใครใช้ ใครเลือก ใครจ่าย ใครขวาง และใครอยากให้เราชนะ'}});

// ----- v7.1 consistency fixes -----
// 1-2: one GM basis (direct cost) and cost rates at target utilization
const dcPt=()=>S.team.reduce((a,p)=>a+p.s+Math.min(p.s*CFG.SSO_RATE,ssoCap()),0)/Math.max(1,teamV()*CFG.UTIL_T);
const ohPt=()=>Math.max(0,costPt()-dcPt());
// 3: information asymmetry: without a PM or an audit, the team's report looks better than reality
const knownP=d=>d.audit===S.month||S.team.some(x=>x.as===d.id&&x.r==='Project Manager (PM)');
function viewP(d){const p=d.proj;if(!p||knownP(d))return p;if(p.bias==null)p.bias=+(.1+rnd()*.15).toFixed(2);const f=v=>Math.min(p.effort*.97,v*(1+p.bias));return {...p,done:Math.max(p.done,f(p.done)),hd:(p.hd||[]).map(f)}}
const cpiK=d=>knownP(d)?cpiOf(d):null,gmK=d=>knownP(d)?gmNow(d):null;
// 4: Brooks's Law for anyone who joins a running project; 8: WIP limit
const nc=(p,d)=>!!(S.asSnap&&d.proj&&d.proj.done>0&&S.asSnap[p.id]!==undefined&&S.asSnap[p.id]!==d.id&&p.h!==S.month);
const wipLim=()=>2+S.team.filter(p=>p.r==='Project Manager (PM)').length;
const wipF=()=>{const n=actDeals().length,l=wipLim();return n>l?Math.max(.75,1-.07*(n-l)):1};
const qaCap=d=>S.team.filter(x=>x.as===d.id&&x.r==='QA Engineer').reduce((a,x)=>a+x.k*(0.6+x.m/250)*1.6*(x.h===S.month?.5:1),0)*3;
// 5: Cynefin Complex events: context decides which option works, a small probe reveals it
const isCx=k=>(EVTAG[k]||[])[1]==='Complex';
function cxSwap(k){S.cx=S.cx||{};const id=k+'@'+S.month;if(S.cx[id]==null)S.cx[id]=rnd()<.3?1:0;return !!S.cx[id]}
function cxScores(k,q){if(!isCx(k)||!cxSwap(k))return q;const o={...q},b=Object.keys(q).find(x=>q[x]===2),m=Object.keys(q).find(x=>q[x]===1);if(b&&m){o[b]=1;o[m]=2}return o}
function cxAfter(k,q,v){if(!isCx(k))return '';const sw=cxSwap(k),pb=S.probe&&S.probe.k===k&&S.probe.m===S.month;S.probe=null;
 if(!sw)return pb?' · การทดลองยืนยันว่าแนวทางนี้เหมาะกับสถานการณ์นี้':'';
 const best=Object.keys(q).find(x=>q[x]===2),mid=Object.keys(q).find(x=>q[x]===1);
 if(v===mid){repAdj(2,REPCTX,REPWHY||'ทางที่เลือกได้ผลดีกว่าที่คาด');S.team.forEach(p=>p.m=clamp(p.m+3,0,100));return ' · สถานการณ์ครั้งนี้ต่างจากตำรา และทางที่คุณเลือกได้ผลดีกว่าที่คาด (Complex: เหตุและผลเห็นชัดหลังลงมือ)'}
 if(v===best){repAdj(-2,REPCTX,REPWHY||'คำตอบตามตำราไม่เข้ากับบริบท');S.team.forEach(p=>p.m=clamp(p.m-3,0,100));return ' · คำตอบตามตำราได้ผลไม่เต็มที่ เพราะบริบทครั้งนี้ต่างไป ถ้าทดลองเล็กๆ ก่อนจะเห็นสัญญาณนี้'}
 return ''}
function probeDo(k){if(S.probe&&S.probe.k===k&&S.probe.m===S.month)return;if(!spend(1))return;S.probe={k,m:S.month};learn('cynefin');comp('risk',85);
 const q=(XEV[k]?XEV[k].q[1]:(EVQ[k]||[])[1])||{},sc=cxScores(k,q),best=Object.keys(sc).find(x=>sc[x]===2),opts=Object.keys(q).filter(x=>x!==best),sig=rnd()<.85||!opts.length?best:pick(opts);
 const el=document.querySelector(`#modal [data-k="${k}"][data-v="${sig}"] b`),pr=document.querySelector('#modal [data-act=probe]');
 if(pr)pr.outerHTML=`<div class="advice"><b>ผลการทดลองเล็กๆ:</b> ลองคุยกับคนที่เกี่ยวข้องและลองทางเล็กๆ ก่อน สัญญาณบอกว่าแนวทาง "${esc(el?el.textContent:sig)}" น่าจะได้ผลกับสถานการณ์นี้ (สัญญาณจากการทดลองไม่แม่น 100%)</div>`;render()}
const probeBtn=k=>isCx(k)&&!(S.probe&&S.probe.k===k&&S.probe.m===S.month)?`<button class="opt" data-act="probe" data-k="${k}"><b>ทดลองเล็กๆ ก่อนตัดสินใจ (1 แต้ม)</b><span class="hint">Cynefin: เรื่องนี้เป็นปัญหาแบบ Complex ไม่มีคำตอบตายตัว ลองก่อนแล้วดูผล</span></button>`:'';
// 6: business outcomes are tracked apart from decision quality
const outc=(k,v)=>{S.outc=S.outc||{};const c=S.outc[k]||[0,0];S.outc[k]=[c[0]+clamp(v,0,100),c[1]+1]};
const outcV=k=>{const c=(S.outc||{})[k];return c&&c[1]?Math.round(c[0]/c[1]):null};
function outcHTML(){const O=[['fin','เงินสดและ Runway'],['ops','การใช้กำลังคน และกำไรจริงเทียบที่เสนอ'],['people','ขวัญกำลังใจทีม'],['strat','ผล OKR']];
 return `<section class="pan"><h2><span class="ptitle">ผลลัพธ์ธุรกิจ</span> <span class="note">แยกจากคะแนนการตัดสินใจ</span></h2>${O.map(([k,t])=>{const v=outcV(k);return `<div class="rbar"><span>${t}</span><i style="width:${v||0}%;background:${v==null?'#444':v<50?'var(--red)':v<70?'var(--yel)':'var(--grn)'}"></i><span>${v==null?'-':v}</span></div>`}).join('')}<p class="note">ผลลัพธ์ดีอาจมาจากโชค ผลลัพธ์แย่อาจมาจากการตัดสินใจที่ถูกแต่เจอเหตุสุดวิสัย คะแนนความสามารถ CEO จึงนับจากกระบวนการตัดสินใจเท่านั้น (Annie Duke: อย่าตัดสินการตัดสินใจจากผลลัพธ์)</p></section>`}
// 7: at most 3 learning pop-ups a month; cards unlocked by just opening a screen go to "read later"
const learnL=a=>{(Array.isArray(a)?a:[a]).forEach(k=>{if(CARDS[k]&&!S.cards.includes(k)&&!S.queue.includes(k)){S.cards.push(k);S.unread=[...new Set([...(S.unread||[]),k])]}})};
function cardCap(){if(!S.cardN||S.cardN.m!==S.month)S.cardN={m:S.month,n:0};if(S.cardN.n<CFG.CARD_CAP)return false;
 S.queue.forEach(k=>{if(!S.cards.includes(k))S.cards.push(k)});S.unread=[...new Set([...(S.unread||[]),...S.queue])];S.queue=[];return true}
// 12: a bonus lifts morale for a while, then fades
function bonusFade(){const b=S.bonusFade;if(!b)return;if(S.month-b.m>3){S.bonusFade=null;return}S.team.forEach(p=>p.m=clamp(p.m-b.a/3,0,100))}
// 13: OKR with player-set targets; health KPIs kept apart
const qid=()=>`Q${Math.ceil(cal(S.month)/3)} ปี ${yr(S.month)}`;
const qStartM=()=>S.month-((cal(S.month)-1)%3);
const qHist=b=>S.hist.filter(h=>h.m>=b.m&&h.m<=b.m+2);
const lastQRev=()=>S.hist.slice(-3).reduce((a,h)=>a+h.rev,0);
const maN=()=>(S.ma||[]).filter(m=>m.fee>0).length,avgK=()=>S.team.length?S.team.reduce((a,p)=>a+p.k,0)/S.team.length:0;
const KRS={
 rev:['รายได้ไตรมาสนี้ (บาท)',()=>Math.round(Math.max(plan().rev*3,lastQRev()*1.2)/10000)*10000,b=>qHist(b).reduce((a,h)=>a+h.rev,0),'≥',1,()=>lastQRev()],
 gm:['กำไรขั้นต้นไตรมาสนี้ (%)',()=>plan().gm,b=>{const H=qHist(b),r=H.reduce((a,h)=>a+h.rev,0);return r?pct(r-H.reduce((a,h)=>a+(h.dc||0),0),r):0},'≥',0,()=>{const H=S.hist.slice(-3),r=H.reduce((a,h)=>a+h.rev,0);return r?pct(r-H.reduce((a,h)=>a+(h.dc||0),0),r):0}],
 win:['ปิดดีลใหม่ (ราย)',()=>2,b=>S.deals.filter(d=>d.stage==='won'&&(d.wonM||0)>=b.m).length,'≥',0,()=>S.deals.filter(d=>d.stage==='won'&&(d.wonM||0)>S.month-3).length],
 pipe:['Pipeline ถ่วงน้ำหนัก (บาท)',()=>Math.round(burn()*3/10000)*10000,()=>wPipe(),'≥',1,()=>wPipe()],
 ma:['ลูกค้า MA รายเดือน (ราย)',()=>maN()+1,()=>maN(),'≥',0,()=>maN()],
 skill:['ทักษะเฉลี่ยของทีม (เต็ม 5)',()=>+(avgK()+.3).toFixed(1),()=>+avgK().toFixed(1),'≥',0,()=>+avgK().toFixed(1)]};
const OBJ=['เติบโตอย่างมีกำไร','ส่งมอบดีจนลูกค้าบอกต่อ','ทีมแข็งแรงพร้อมโต','เงินสดมั่นคง'];
const kpiH=()=>[['ใบแจ้งหนี้เกินกำหนด',(S.inv||[]).filter(v=>v.st==='open'&&S.month>v.due).length,'0 ใบ'],['โครงการ Delayed',actDeals().filter(d=>pstat(d,true).real===2&&knownP(d)).length,'0 โครงการ'],['ขวัญกำลังใจเฉลี่ย',Math.round(avgM()),'อย่างน้อย 65']];
function okrOpen(){learn('okr');const fm=x=>x?B(x):'0';
 modal(`<p class="note">ไตรมาส ${qid()} · ไม่ใช้แต้มเวลา</p><h2><span class="ptitle">ตั้ง OKR ไตรมาสนี้</span></h2><label for="okO">Objective (เป้าหมายเชิงคุณภาพ)</label><select id="okO">${OBJ.map(o=>`<option>${o}</option>`).join('')}</select>
 <p class="note" style="margin-top:10px">เลือก Key Result 2-3 ข้อ แล้วตั้งตัวเลขเอง ตามแนวของ Doerr เป้าที่ดีควรท้าทายจนทำได้ราว 60-70% ไม่ใช่ทำได้ 100% ทุกครั้ง</p>${Object.entries(KRS).map(([k,x])=>`<label class="cand"><input type="checkbox" name="okr" value="${k}"><div><b>${esc(x[0])}</b><br><span class="note">ไตรมาสก่อน/ตอนนี้ ${x[4]?fm(x[5]()):x[5]()} · เป้าแนะนำ ${x[4]?fm(x[1]()):x[1]()}</span><br><input type="number" id="okt-${k}" value="${x[1]()}" step="${x[4]?10000:k==='skill'?0.1:1}" style="max-width:200px"></div></label>`).join('')}
 <h3 style="margin-top:12px">KPI สุขภาพที่ต้องรักษาตลอด (ไม่ใช่ OKR)</h3><table>${kpiH().map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>เกณฑ์ ${r[2]}</td></tr>`).join('')}</table><p class="note">OKR คือเรื่องที่อยากเปลี่ยนให้ดีขึ้น ส่วน KPI สุขภาพคือเรื่องที่ห้ามหลุด ถ้านำมาเป็น OKR จะได้ 100% ง่ายๆ และไม่ได้ผลักองค์กรไปข้างหน้า</p>
 <div class="acts"><button class="pri" data-act="okrdo">ตั้ง OKR</button><button data-act="close">ไว้ก่อน</button></div>`)}
function okrDo(){const ks=[...document.querySelectorAll('input[name=okr]:checked')].map(i=>i.value).slice(0,3);if(ks.length<2)return toast('เลือก Key Result อย่างน้อย 2 ข้อ');
 const tg={};let st=0;ks.forEach(k=>{const x=KRS[k],v=+(($('okt-'+k)||{}).value)||x[1](),b=x[5]();tg[k]=v;const r=b>0?v/b:v>0?2:1;st+=r>=1.1&&r<=2?1:r>2?.5:0});
 S.okr={q:qid(),obj:$('okO').value,krs:ks,tg,b:{m:qStartM(),cards:S.cards.length}};comp('strat',50+Math.round(st/ks.length*40));
 log(`ตั้ง OKR ${S.okr.q}: ${S.okr.obj} (${ks.length} KR)${st/ks.length>=.6?' เป้าท้าทายพอดี':' เป้าบางข้อง่ายหรือยากเกินไป'}`);close()}
function okrScore(lines){const o=S.okr;if(!o||o.done)return;const R=o.krs.filter(k=>KRS[k]).map(k=>{const x=KRS[k],v=x[2](o.b),t=o.tg[k],r=t?clamp(v/t,0,1):v>=t?1:0;return [x[0],v,t,r,x[4]]});if(!R.length){o.done=true;return}const sc=R.reduce((a,r)=>a+r[3],0)/R.length;
 o.done=true;o.sc=sc;(S.okrHist=S.okrHist||[]).push({q:o.q,obj:o.obj,sc});outc('strat',sc*100);
 lines.push([`OKR ${o.q} "${o.obj}" ได้ ${Math.round(sc*100)}%`,0]);
 mail('CEO Office','exec',`สรุป OKR ${o.q}: ${Math.round(sc*100)}%`,`Objective: ${o.obj}\n${R.map(r=>`• ${r[0]}: ได้ ${r[4]?B(r[1]):r[1]} จากเป้า ${r[4]?B(r[2]):r[2]} (${Math.round(r[3]*100)}%)`).join('\n')}\n\nตามแนวของ Google ได้ 60-70% ถือว่าตั้งเป้าท้าทายพอดี ได้ 100% ทุกครั้งแปลว่าเป้าง่ายเกินไป`)}
Object.assign(CARDS,{
 baddebt:{g:'fin',lv:2,t:'หนี้สูญ: รายได้ที่บันทึกแล้วแต่เก็บเงินไม่ได้',th:'ตามเกณฑ์คงค้าง รายได้ถูกบันทึกตอนทำงานเสร็จ ถ้าลูกค้าปิดกิจการหรือไม่จ่าย ต้องบันทึกเป็นค่าใช้จ่ายหนี้สูญ ไม่ใช่ลบรายได้ย้อนหลัง บริษัทที่รอบคอบจะตั้งค่าเผื่อหนี้สงสัยจะสูญไว้ก่อนสำหรับลูกหนี้ที่เสี่ยง',ex:'ทางภาษี การตัดหนี้สูญเป็นรายจ่ายได้ต้องทำตามหลักเกณฑ์ในกฎกระทรวงฉบับที่ 186 (พ.ศ. 2534) เช่น มีหลักฐานว่าติดตามทวงถามแล้ว',src:'https://www.rd.go.th/',use:'ลูกค้าที่เงินทุนไม่มั่นคง (เช่น สตาร์ทอัพก่อนระดมทุน) ขอมัดจำสูงขึ้น และอย่าปล่อยให้ลูกหนี้ค้างหลายงวด'}});

// ----- city skyline background (original inline SVG) -----
function citySVG(t){const W=1600,H=520,sd=t==='title'?7:t==='head'?11:3;let a=sd*9301+49297;const r=()=>{a=(a*9301+49297)%233280;return a/233280},ri=(x,y)=>Math.floor(x+r()*(y-x+1)),k=t==='head'?.72:1,hd=t==='head';
 const P={title:{far:'#8f0016',mid:'#3a0009',near:'#0a0a0a',sun:'#fff',sunO:0,cl:0,win:'#ffd400',glow:'#ffffff00'},head:{far:'#a50019',mid:'#5c000e',near:'#0a0a0a',sun:'#fff',sunO:.9,cl:.25,win:'#ffd400',glow:'#ffffff00'},game:{far:'#33090f',mid:'#1a1a1a',near:'#070707',sun:'#e0001b',sunO:.55,cl:.12,win:'#ffd400',glow:'#b3001866'}}[t];
 let o=`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="cg${t}" cx=".5" cy="1" r=".75"><stop offset="0" stop-color="${P.glow}"/><stop offset="1" stop-color="#00000000"/></radialGradient><linearGradient id="cb${t}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><pattern id="ch${t}" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="1.6" fill="#000" opacity=".35"/></pattern></defs>`;
 o+=`<rect width="${W}" height="${H}" fill="url(#cg${t})"/>`;
 // sun with halftone and stripes
 const sy=hd?400:250,sr=hd?90:150;if(P.sunO)o+=`<g class="csun" opacity="${P.sunO}"><circle cx="1180" cy="${sy}" r="${sr}" fill="${P.sun}"/><circle cx="1180" cy="${sy}" r="${sr}" fill="url(#ch${t})"/>${(hd?[]:[0,1,2,3]).map(i=>`<rect x="1020" y="${300+i*22}" width="320" height="${4+i*3}" fill="${t==='head'?'#e0001b':'#0a0a0a'}"/>`).join('')}</g>`;
 // searchlights
 o+=`<g class="cbeam"><polygon class="cb1" points="380,520 330,0 430,0" fill="url(#cb${t})"/><polygon class="cb2" points="1320,520 1270,0 1370,0" fill="url(#cb${t})"/></g>`;
 // halftone clouds drifting
 o+=`<g class="cloud" opacity="${P.cl}">${[[200,120,260],[760,70,200],[1350,140,240]].map(([x,y,w])=>`<rect x="${x}" y="${y}" width="${w}" height="26" rx="13" fill="#fff"/><rect x="${x+40}" y="${y-16}" width="${w*.5}" height="24" rx="12" fill="#fff"/>`).join('')}</g>`;
 // far layer
 o+=`<g fill="${P.far}">`;for(let x=-20;x<W;){const w=ri(34,80),h=ri(150,330)*k;o+=`<rect x="${x}" y="${H-h}" width="${w}" height="${h}"/>`;if(r()<.25)o+=`<polygon points="${x+w/2-6},${H-h} ${x+w/2},${H-h-ri(30,70)*k} ${x+w/2+6},${H-h}"/>`;x+=w+ri(-6,8)}o+='</g>';
 // airplane
 o+=`<g class="plane"><circle cx="0" cy="60" r="2.5" fill="#fff"/><circle class="blink" cx="-8" cy="60" r="2.5" fill="#ff2a44"/></g>`;
 // mid layer with windows and a crane
 let wins='';o+=`<g fill="${P.mid}">`;for(let x=-10;x<W;){const w=ri(60,130),h=ri(90,250)*k,y=H-h;o+=`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  for(let wy=y+14;wy<H-20;wy+=18)for(let wx=x+8;wx<x+w-10;wx+=14)if(r()<(hd?.12:.22))wins+=`<rect x="${wx}" y="${wy}" width="6" height="8"${r()<.18?` class="wf" style="animation-delay:-${(r()*9).toFixed(1)}s"`:''}/>`;
  x+=w+ri(4,22)}o+='</g>';o+=`<g fill="${P.win}" opacity=".5">${wins}</g>`;
 if(!hd)o+=`<g stroke="${P.mid}" stroke-width="5" fill="none"><path d="M1460 520 V250 M1460 262 H1300 M1460 262 H1520 M1460 250 L1400 262 M1460 250 L1500 262"/></g><g class="hook"><line x1="1340" y1="262" x2="1340" y2="330" stroke="${P.mid}" stroke-width="2"/><rect x="1326" y="330" width="28" height="12" fill="${P.mid}"/></g><circle class="blink" cx="1460" cy="246" r="4" fill="#ff2a44"/>`;
 const hx=hd?1000:250;
 // near layer
 o+=`<g fill="${P.near}">`;let tops='';for(let x=-10;x<W;){const w=ri(70,150),h=ri(50,170)*(hd?.9:1),y=H-h;if(x>hx-30&&x<hx+170){x=hx+180;continue}o+=`<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  if(r()<.35)o+=`<rect x="${x+w*.2}" y="${y-22}" width="22" height="22" rx="3"/><rect x="${x+w*.2+4}" y="${y-30}" width="14" height="10"/>`;
  else if(r()<.5){o+=`<rect x="${x+w*.7}" y="${y-48}" width="3" height="48"/>`;tops+=`<circle class="blink" style="animation-delay:-${(r()*2).toFixed(1)}s" cx="${x+w*.7+1.5}" cy="${y-50}" r="3.5" fill="#ff2a44"/>`}
  x+=w+ri(0,12)}o+='</g>'+tops;
 // company HQ (grows with the team)
 o+=`<g class="hqb" data-hq="${t}" data-k="${k}"><rect class="hqbody" x="${hx}" y="300" width="150" height="220" fill="${P.near}"/><rect class="hqcap" x="${hx}" y="300" width="150" height="10" fill="#e0001b"/><rect class="hqant" x="${hx+72}" y="250" width="5" height="50" fill="${P.near}"/><circle class="blink" cx="${hx+74.5}" cy="248" r="4" fill="#ff2a44"/><g class="hqw"></g><g class="hqsign"${hd?' display="none"':''}><polygon points="232,${t==='title'?420:430} 418,${t==='title'?408:418} 418,${t==='title'?444:454} 232,${t==='title'?456:466}" fill="#fff"/><text class="hqname" x="325" y="${t==='title'?440:450}" text-anchor="middle" font-family="Anton,Kanit,sans-serif" font-size="24" fill="#0a0a0a" transform="rotate(-3.7 325 ${t==='title'?440:450})">SOCIETAS</text></g></g>`;
 // elevated train
 o+=`<rect x="0" y="${H-18}" width="${W}" height="6" fill="${P.near}"/><g class="train"><rect x="0" y="${H-40}" width="260" height="20" rx="4" fill="${P.near}"/>${Array.from({length:12},(_,i)=>`<rect x="${10+i*20}" y="${H-35}" width="12" height="7" fill="${P.win}" opacity=".75"/>`).join('')}</g>`;
 return o+'</svg>'}
function cityHQ(){const n=S&&S.team?S.team.length:0,P=S&&S.profile,col=P&&COLORS[P.color]?COLORS[P.color]:'#e0001b',h0=Math.min(330,140+n*16+Math.min(60,(S.month||1)*2));
 document.querySelectorAll('[data-hq]').forEach(g=>{if(g.dataset.hq==='title')return;const h=Math.round(h0*(+g.dataset.k||1)),y=520-h,b=g.querySelector('.hqbody'),bx=+b.getAttribute('x'),c=g.querySelector('.hqcap'),a=g.querySelector('.hqant'),l=g.querySelector('.blink'),w=g.querySelector('.hqw'),nm=g.querySelector('.hqname');
  b.setAttribute('y',y);b.setAttribute('height',h);c.setAttribute('y',y);c.setAttribute('fill',col);a.setAttribute('y',y-50);l.setAttribute('cy',y-52);
  if(nm&&P)nm.textContent=String(P.name||'SOCIETAS').slice(0,18);
  if(w.dataset.k!==n+'@'+h){w.dataset.k=n+'@'+h;let s='',i=0;const rows=Math.max(1,Math.floor((h-(g.dataset.hq==='head'?30:110))/22));for(let ry=0;ry<rows;ry++)for(let cx=0;cx<5;cx++){const on=i++<n*2;s+=`<rect x="${bx+14+cx*26}" y="${y+24+ry*22}" width="14" height="10" fill="${on?'#ffd400':'#222'}" opacity="${on?.85:1}"${on&&cx%2?` class="wf" style="animation-delay:-${(i%7)*1.3}s"`:''}/>`}w.innerHTML=s}})}

{const c=document.getElementById('city'),t=document.querySelector('.tcity');if(c)c.innerHTML=citySVG('game');if(t)t.innerHTML=citySVG('title');const hc=document.querySelector('.hcity');if(hc)hc.innerHTML=citySVG('head').replace('xMidYMax slice','xMaxYMax slice')}
