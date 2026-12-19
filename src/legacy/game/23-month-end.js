// ---------- month end ----------
function endMonth(){
 if(S.over)return;const lines=[],b0=S.cash;let mRev=0,mCost=0,mIn=0,mDC=0;
 const cost=(l,a)=>{S.cash-=a;mCost+=a;lines.push([l,-a])};
 // finance steps run in the TS engine (src/engine/finance.ts); EF adds each step's totals here
 const EF=(f,...x)=>{const c=ENGINE.newClose(S);c.lines=lines;f(S,c,...x);mRev+=c.rev;mCost+=c.cost;mIn+=c.cin;mDC+=c.dc;c.learn.forEach(k=>learn(k))};
 syncV6();dirPre(lines);
 // projects + revenue recognition (percentage of completion)
 const act=S.deals.filter(d=>d.stage==='won'&&d.proj&&d.proj.done<d.proj.effort&&!d.paused);
 let otCost=0;
 (S.ma||[]).forEach(m=>{if(m.until===S.month-1&&!m.w&&!m.rn&&CLIENTS[m.id]){m.rn=1;const d=deal(m.id),q=d&&d.proj?d.proj.q:70;if(rnd()<clamp((q-30)/60+(dirOn('farm')?.15:0),.3,.95)){m.until+=12;m.rn=0;lines.push([`${CLIENTS[m.id].who} ต่อสัญญา MA อีก 12 เดือน`,0]);learn('mrr')}else lines.push([`${CLIENTS[m.id].who} ไม่ต่อสัญญา MA`,0])}});
 S.ma=(S.ma||[]).filter(m=>m.until>=S.month);let load=S.ma.reduce((a,m)=>a+m.pts,0)*(has('DevOps Engineer')?.6:1);const load0=load;
 act.forEach(d=>{const p=d.proj,c=CLIENTS[d.id],boost=S.managed.includes(d.id)?1.15:1,before=p.done;
  const mem=S.team.filter(x=>x.as===d.id),add0=projV(d),qa=(mem.some(x=>x.r==='QA Engineer')?15:0)+(mem.some(x=>x.r==='DevOps Engineer')?10:0);
  let add=add0*(cal(S.month)===4?.85:1)*dirVel();if(load>0&&add>0){const x=Math.min(load,add);add-=x;load-=x}
  if(!add0)lines.push([`ไม่มีใครทำงาน ${c.name} เดือนนี้`,0]);if(mem.some(x=>nc(x,d))){learn('brooks');lines.push([`${projName(d.id)}: มีคนเพิ่งย้ายเข้าโครงการที่เดินอยู่ ต้องเรียนรู้งานและคนเดิมต้องสอน เดือนนี้ช้าลง (Brooks's Law)`,0])}if(wipF()<1&&d===act[0]){learn('littles');lines.push([`ทำ ${actDeals().length} โครงการพร้อมกัน เกินที่ทีมบริหารได้ (${wipLim()}) ทุกโครงการช้าลง ${Math.round((1-wipF())*100)}% (Little's Law)`,0])}
  {const qm=mem.filter(x=>x.r==='QA Engineer');if(qm.length){const cap=qaCap(d),tot=add+(p.wait||0),pass=Math.min(tot,cap);p.wait=tot-pass;add=pass;if(p.wait>.5){learn('toc');lines.push([`${projName(d.id)}: งานรอทดสอบ ${Math.round(p.wait)} แต้ม QA ตรวจไม่ทัน (คอขวด)`,0])}}else if(p.wait){add+=p.wait;p.wait=0}}
  {const dc=mem.reduce((a,m)=>a+m.s+Math.min(m.s*CFG.SSO_RATE,ssoCap())+(p.ot?m.s*.25:0),0);p.cost=(p.cost||0)+dc;mDC+=dc}
  if(!mem.some(x=>x.r==='QA Engineer'))p.debt=(p.debt||0)+add*.08*(p.ot?1.5:1)*dirDebt();
  if(!d.ko&&S.month>(d.wonM||0)){p.q=clamp(p.q-2,20,100);lines.push([`${projName(d.id)}: ยังไม่มี Kick-off ทีมกับลูกค้าเข้าใจขอบเขตไม่ตรงกัน คุณภาพลดลง`,0])}
  p.done=Math.min(p.effort,p.done+add);if(p.ot){otCost+=mem.reduce((x,m)=>x+m.s*.25,0);learn('ot')}
  const r=Math.max(0,d.price*p.done/p.effort-(p.rec||0));p.rec=(p.rec||0)+r;mRev+=r;
  p.q=clamp(p.q+(S.managed.includes(d.id)?4:0)+(mem.some(x=>x.r==='Project Manager (PM)')?3:0)+(mem.some(x=>x.r==='Business Analyst (BA)')?2:0)+(mem.some(x=>x.r==='System Analyst (SA)')?2:0)+mem.filter(x=>x.tr==='ละเอียด').length*2-(p.ot?5:0)-(d.id==='startup'&&d.type!=='tm'&&!d.facts.includes('change')?3:0),20,100);
  const t=TERMS[d.term]||{d:0,m:.4,f:.3};
  const mile=c.type==='gov'?[[.33,.3],[.66,.4],[1,.3]]:[[.5,t.m],[1,t.f]];
  p.ms=p.ms||[];mile.forEach(([th,pct],i)=>{if(pct&&!p.ms.includes(i)&&p.done>=th*p.effort){p.ms.push(i);(p.msM=p.msM||{})[i]=S.month;
   const fail=rnd()*100>p.q+10+qa+(d.ko&&d.ko.acc?15:0)+(d.uat&&S.month-d.uat<=2?15:0);const m=S.month+(c.pay||1)+(fail?1:0);
   addRecv(d,pct,`งวดที่ ${i+1}`,m);lines.push([`ส่งมอบงวด ${i+1}: ${c.who}${fail?' (ตรวจรับไม่ผ่านรอบแรก ต้องแก้ เงินเลื่อน)':''}`,0])}});
  p.hd=(p.hd||[]).concat(Math.round(p.done));
  if(p.done>=p.effort){d.doneM=S.month;lines.push([`ส่งมอบงานครบ: ${c.name}`,0]);if(d.pbond&&!d.pbRet){d.pbRet=1;S.bonds-=d.pbond;S.cash+=d.pbond;lines.push(['ได้รับหลักประกันสัญญาคืนหลังส่งมอบครบ',d.pbond])}if(d.ip==='keep'){S.lib=S.lib||{};S.lib[mseg(c)]=(S.lib[mseg(c)]||0)+1;lines.push(['เก็บโมดูลจากโครงการนี้เข้าคลังโค้ดของบริษัท งานกลุ่มเดียวกันครั้งหน้าจะเร็วขึ้น',0])}if(p.bc&&d.price){d.actGM=(d.price-(p.cost||0)/(p.ds||1))/d.price;lines.push([`${projName(d.id)}: กำไรขั้นต้นตอนเสนอ ${Math.round((d.estGM||0)*100)}% → จริง ${Math.round(d.actGM*100)}%`,0]);if(d.actGM<(d.estGM||0)-.1)learn('planfall');outc('ops',d.actGM>=(d.estGM||0)-.05?80:40)}{const bug=Math.round(p.debt||0);if(bug>0){S.ma.push({id:d.id,fee:0,pts:Math.min(3,1+bug/4),until:S.month+2,w:true,bug:true});repAdj(-Math.min(5,bug),d.id,'พบบั๊กหลังส่งมอบ: '+c.name);lines.push([`พบบั๊กหลังส่งมอบ ${bug} จุด (ทีมไม่มี QA ทดสอบ) ต้องแก้ฟรี 2 เดือน`,0])}}if(c.type.startsWith('gov')){S.ma.push({id:d.id,fee:0,pts:1,until:S.month+12,w:true});lines.push(['เริ่มระยะรับประกันความชำรุดบกพร่อง 12 เดือน (แก้ฟรี กันคน 1 แต้มงาน/เดือน)',0]);learn('ma')}else d.maOffer=true;repAdj(p.q>70?6:-4,d.id,(p.q>70?'ส่งมอบงานคุณภาพดี: ':'ส่งมอบงานที่ลูกค้าไม่ค่อยพอใจ: ')+c.name);portAdd(d,c,p)}
  if(!c.type.startsWith('gov')&&p.done<p.effort&&p.planM&&S.month-p.start+1>p.planM+1){repAdj(-1,d.id,'งานช้ากว่าแผนที่บอกลูกค้า: '+c.name);lines.push([`${projName(d.id)} ช้ากว่าแผนที่บอกลูกค้า ลูกค้าเริ่มไม่พอใจ`,0])}
  if(c.type==='gov'&&p.done<p.effort&&d.due&&S.month>=d.due){cost('ค่าปรับส่งงานช้า ('+projName(d.id)+')',d.price*CFG.GOV_FINE_MONTH);d.fineT=(d.fineT||0)+d.price*CFG.GOV_FINE_MONTH;learn('extension')}
 });
 if(load0>0)lines.push([`ดูแลระบบหลังส่งมอบ (MA/รับประกัน) ใช้แรงทีม ${load0.toFixed(1)} แต้มงาน`,0]);
 S.ma.filter(m=>m.fee>0).forEach(m=>{const c=CLIENTS[m.id];mRev+=m.fee;S.recv.push({id:m.id,l:`${c.who}: ค่า MA`,a:m.fee*(1-whtR(deal(m.id),c)),v:m.fee*CFG.VAT,wht:m.fee*whtR(deal(m.id),c),m:S.month+1});
  if(m.sla&&rnd()<.2){if(has('DevOps Engineer'))lines.push([`ระบบ ${c.who} มีปัญหา ทีม DevOps แก้ทันตาม SLA`,0]);else{const f=m.fee*.1;S.cash-=f;mCost+=f;repAdj(-1,m.id,'ระบบลูกค้าล่ม แก้ไม่ทัน SLA');lines.push([`ระบบ ${c.who} ล่ม แก้ไม่ทัน SLA ถูกหักค่าบริการ 10%`,-f])}}});
 // receivables
 EF(ENGINE.collectReceivables);
 // costs
 EF(ENGINE.remitVat);EF(ENGINE.calendarItems,act.length);
 EF(ENGINE.payOperating);
 dirMonth(cost,lines,act);repTick(lines,act);{const gr=growthMonth(cost,lines);if(gr){S.cash+=gr;mRev+=gr;mIn+=gr}}
 EF(ENGINE.payOtAndTraining,otCost);
 EF(ENGINE.debtService);
 // morale
 const om=OFFICE[S.profile.office].m,teach=cnt('สอนเก่ง');
 S.team.forEach(p=>{const pd=act.find(d=>d.id===p.as);p.tm=(p.tm||0)+1;if(pd)p.bm=(p.bm||0)+1;p.m=clamp(p.m+(pd?(pd.proj.ot?-8:1):p.as==='train'?3:p.as==='sales'?0:-2)+om+teach-(p.tr==='ย้ายงานบ่อย'?2:0),0,100)});
 const busy=S.team.filter(p=>act.some(d=>d.id===p.as)).length,util=S.team.length?Math.round(busy/S.team.length*100):0;if(util<50||util===100)learn('util');
 act.forEach(d=>{d.proj.ot=false;if(d.proj.done>=d.proj.effort)S.team.forEach(p=>{if(p.as===d.id)p.as=''})});
 // gov result
 let gov=S.deals.filter(x=>CLIENTS[x.id]&&CLIENTS[x.id].type==='gov'&&x.stage==='bid'&&x.decide===S.month).map(govResult).join('<br>');if(gov)mail('ระบบ e-GP','gov','ประกาศผลการพิจารณา e-Bidding',gov.replace(/<br>/g,'\n').replace(/<[^>]+>/g,''));
 S.deals.filter(x=>CLIENTS[x.id]&&CLIENTS[x.id].type==='gov'&&['tor','prep'].includes(x.stage)&&x.close&&x.close<=S.month).forEach(x=>{x.stage='lost';x.nogo=true;lines.push([`หมดเวลายื่นซอง: ${projName(x.id)}`,0])});
 const st=deal('startup');if(st&&st.stage==='won'&&!st.bust&&S.month>=st.wonM+3&&st.term!=='50/50'&&rnd()<.35)st.bust=true;
 const idle=busy===0;
 {const c=ENGINE.newClose(S);Object.assign(c,{rev:mRev,cost:mCost,cin:mIn,dc:mDC});ENGINE.recordMonth(S,c)}
 {const o2=outflow(),rw2=o2?S.cash/o2:9;if(rw2<2)S.lowRw=(S.lowRw||0)+1;outc('fin',rw2>=3?80:rw2>=1.5?50:20);outc('ops',util>=60&&util<=90?80:util>=40?55:30);outc('people',avgM());const ng=forecast(3).find(r=>r.end<0);if(ng){S.fneg=(S.fneg||0)+1;mail('CFO','exec','เตือน: Cash Flow Forecast ติดลบ',`ถ้าเป็นไปตามแผน เงินสดจะติดลบในเดือน ${ng.m} ครับ\nควรเร่งเก็บเงิน ขอมัดจำงานใหม่ ชะลอการจ้าง หรือเตรียมวงเงิน OD`,{act:{l:'ดู Forecast',go:'finance'}})}if(ng)lines.push([`CFO เตือน: forecast บอกว่าเงินสดจะติดลบเดือน ${ng.m}`,0])}
 lst(S.hist).lg=lgScores();
 if(cal(S.month)%3===0&&S.okr&&S.okr.q===qid())okrScore(lines);
 if(ENGINE.bankruptcyCheck(S))log('จ่ายเงินเดือนไม่ได้ บริษัทต้องหยุดกิจการ')
 const done=LEN()>0&&S.month>=LEN();
 EF(ENGINE.taxYear,done);
 if(S.month===1)learn('pnd');if(S.month===2)learn('company');if(S.month===13){learn('greiner');learn('okr')}if(S.team.length>=6)learn('oneonone');if(avgM()<55)learn('psysafe');if(act.length>=3)learn('kanban');if(act.some(d=>(d.proj.debt||0)>3))learn('techdebt');if(forecast(3).some(r=>r.end<0))learn('scenario');if(S.team.length>=4&&S.month>=5)learn('busfactor');if((S.vatDue||0)>0&&S.month>=3)learn('vatin');
 if(S.recv.length&&S.cash<2*burn())learn('cashcycle');
 if(mRev>0&&mIn<mRev*.5)learn('pnl');
 if(avgM()<50)S.event={k:'burnout'};
 EF(ENGINE.closeVat);
 log(`ปิดเดือน: เงินสดเปลี่ยนแปลง ${B(S.cash-b0)} คงเหลือ ${B(S.cash)}`);
 mailMonth(lst(S.hist),lines);
 // next month
 S.team.forEach(p=>{if(S.deals.some(d=>d.id===p.as&&d.stage==='won')){p.xp=(p.xp||0)+1;if(p.xp>=10&&p.k<5){p.xp=0;p.k++;if(p.k>=5)S.grown=1;log(`${p.n} เก่งขึ้นจากประสบการณ์ทำงานจริง ทักษะเป็น ${p.k}/5`)}}});
 S.month++;S.ap=CFG.AP-(S.growth&&S.growth.k==='div'?1:0);if(cal(S.month)===1)marketNews();
 if(cal(S.month)===10)S.tsched=(S.tsched||[]).concat([S.month+ri(1,4),S.month+ri(5,9)]);
 if((S.tsched||[]).includes(S.month)){S.tsched=S.tsched.filter(m=>m!==S.month);genTender()}
 S.team=S.team.filter(p=>{if(p.leaving&&p.leaving<=S.month){log(`${p.n} ทำงานวันสุดท้ายแล้ว`);return false}return true});
 {const open=S.deals.filter(d=>['lead','qual','met','proposed','tor','prep','bid'].includes(d.stage)).length;const pr=clamp(.12+(Math.max(repSeg('corp'),repSeg('sme'))-40)/200+nSales()*.1+(S.month>12?.06:0)+([7,8,9].includes(cal(S.month))?.08:0)+(dirOn('mkt')?.15:0)+(S.growth&&S.growth.k==='pen'?.08:0),.05,.6);if(S.month>2&&open<4&&rnd()<pr)S.inbound=true}
 S.deals.filter(d=>d.stage==='won'&&d.proj&&d.proj.done>=d.proj.effort&&d.id!=='gov'&&(d.rep2||0)<2).forEach(d=>{if(!S.deals.some(x=>x.parent===d.id&&!['won','lost'].includes(x.stage))&&S.month-(d.doneM||S.month)>=2&&rnd()<.1*d.proj.q/80*(dirOn('farm')?2:1))phase2(d)});S.managed=[];S.free=0;S.freeUsed=false;S.freeTo=null;S.rest=false;S.asSnap=Object.fromEntries(S.team.map(p=>[p.id,p.as||'']));bonusFade();
 if(S.sched[S.month])addLead(S.sched[S.month]);
 S.market=S.market.filter(c=>c.known).slice(-2);{const n0=S.market.length;while(S.market.length<mktN())S.market.push(genCand(S.used));sigPush('apps',Math.max(0,S.market.length-n0))}
 if(!S.event){const pool=[],star=S.team.slice().sort((a,b)=>b.k-a.k)[0];
  if(star&&S.month>=3&&!(S.poached&&S.month-(S.poachM||0)<12))pool.push('poach');
  if(S.deals.some(d=>d.stage==='won'&&d.id!=='gov'&&d.proj&&d.proj.done<d.proj.effort))pool.push('cr');
  if(S.recv.some(r=>r.m<=S.month+1&&r.id!=='startup')&&!(has('Account Manager')&&rnd()<.5))pool.push('late');
  if(st&&st.stage==='won'&&!st.evented&&S.month>=st.wonM+2){pool.push('startupcash');pool.push('startupcash')}
  const ds=deal('district');if(ds&&ds.stage==='won'&&!ds.evented&&S.month>=ds.wonM+2)pool.push('pdpa');
  Object.entries(XEV).forEach(([k,X])=>{if((S.evSeen||{})[k]>S.month-10)return;try{if(X.c())pool.push(k)}catch(err){}});
  if(XEV.govterm.c()){S.event={k:'govterm'};S.event.t=XEV.govterm.t()}
  else if(S.equity&&(S.month===7||S.month===12)){S.event={k:'investor'}}
  else if(pool.length&&rnd()<.75){const k=pool[Math.floor(rnd()*pool.length)];S.event={k};(S.evSeen=S.evSeen||{})[k]=S.month;if(XEV[k]&&XEV[k].t){try{S.event.t=XEV[k].t()}catch(err){S.event=null}}if(k==='poach'){S.poached=true;S.poachM=S.month;S.poachId=star.id}if(k==='startupcash')st.evented=true;if(k==='pdpa')ds.evented=true}}
 const net=S.cash-b0,own=Math.round((1-S.equity)*100);
 
 CHAIN=true;modal(`<h2><span class="ptitle">ปิดเดือน ${S.month-1}</span></h2><table>${lines.map(([l,a])=>`<tr><td>${esc(l)}</td><td class="${a<0?'bad':a>0?'ok':''}">${a?B(a):''}</td></tr>`).join('')}<tr><td><b>เงินสดเปลี่ยนแปลง</b></td><td><b class="${net<0?'bad':'ok'}">${B(net)}</b></td></tr><tr><td><b>เงินสดคงเหลือ</b></td><td><b>${B(S.cash)}</b></td></tr></table>
 <p class="note">งบกำไรขาดทุนเดือนนี้: รายได้ตามงานที่ทำเสร็จ ${B(mRev)} − ค่าใช้จ่าย ${B(mCost)} = <b class="${mRev-mCost<0?'bad':'ok'}">${B(mRev-mCost)}</b> (ต่างจากเงินสดที่เปลี่ยนแปลง ${B(net)})</p>
 <p class="${util<50?'warn':''}">Utilization เดือนนี้ ${util}% (${busy} จาก ${S.team.length} คนทำงานที่เก็บเงินลูกค้าได้)</p>
 ${gov?`<p>${gov}</p>`:''}
 ${S.over?'<p class="bad big">เกมจบ: จ่ายเงินเดือนไม่ได้</p><p>ลองใหม่โดยดู Runway ก่อนรับงานที่เงินเข้าช้า ขอมัดจำ และเปิดวงเงิน OD ไว้ล่วงหน้า</p>':''}
 ${done&&!S.over?`<p class="ok big">ครบ ${LEN()} เดือน ${esc(S.profile.name)} อยู่รอด</p><p>เงินสด ${B(S.cash)} · กำไรสะสม ${B(S.fin.rev-S.fin.cost)} · หนังสือรับรองผลงาน ${portN()} ฉบับ · คุณถือหุ้น ${own}% · การ์ดความรู้ ${S.cards.length}/${Object.keys(CARDS).length}</p><p class="note">ภาษีเงินได้นิติบุคคลประมาณการ (อัตรา SME) ${B(cit(S.fin.rev-S.fin.cost))} หักเครดิตภาษีหัก ณ ที่จ่ายที่ลูกค้าหักไว้ ${B(S.whtCredit||0)} ${cit(S.fin.rev-S.fin.cost)>(S.whtCredit||0)?'ต้องจ่ายเพิ่ม '+B(cit(S.fin.rev-S.fin.cost)-(S.whtCredit||0)):'ขอคืนภาษีได้ '+B((S.whtCredit||0)-cit(S.fin.rev-S.fin.cost))}</p>`:''}
 <button class="pri" data-act="afterMonth">${S.over||done?'ดูผล':'เริ่มเดือน '+S.month}</button>`);
 if(done){S.over=true;learn('cit')}
 if(S.inbound&&!S.over){S.inbound=false;genClient(true)}
 save();
}
const LEADMSG={gov:'เทศบาลประกาศ e-Bidding ระบบสารบรรณอิเล็กทรอนิกส์บนระบบ e-GP',startup:'สตาร์ทอัพ "ช่างใกล้บ้าน" ติดต่อเข้ามา',factory:'โรงงานชิ้นส่วนรถยนต์ที่ชลบุรีส่งอีเมลขอใบเสนอราคา ERP',district:'สำนักงานเขตเชิญให้เสนอราคาทำเว็บไซต์ (วิธีเฉพาะเจาะจง)',clinic:'คลินิกทันตกรรม 6 สาขาโทรมาสอบถามเรื่องแอปจองคิว'};
function addLead(id){if(S.deals.some(d=>d.id===id))return;S.leads=S.leads.filter(x=>x!==id);S.deals.push(id==='gov'?{id,stage:'tor',facts:[],meet:0}:{id,stage:'lead',facts:[],meet:0});log(LEADMSG[id]);const c0=CLIENTS[id];mail(c0.who,c0.type.startsWith('gov')?'gov':'client',LEADMSG[id],c0.opening||LEADMSG[id],{need:true,chk:(id==='gov'?'tor:':'lead:')+id,act:{l:'ไปที่ดีลนี้',go:'sales'}})}

