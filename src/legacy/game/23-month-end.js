// ---------- month end ----------
function endMonth(){
 if(S.over)return;const lines=[],b0=S.cash;let mRev=0,mCost=0,mIn=0,mDC=0;
 const cost=(l,a)=>{S.cash-=a;mCost+=a;lines.push([l,-a])};
 // finance steps run in the TS engine (src/engine/finance.ts); EF adds each step's totals here
 const EF=(f,...x)=>{const c=ENGINE.newClose(S);c.lines=lines;f(S,c,...x);mRev+=c.rev;mCost+=c.cost;mIn+=c.cin;mDC+=c.dc;c.learn.forEach(k=>learn(k))};
 syncV6();dirPre(lines);
 // month steps outside finance/projects run in src/engine/month.ts
 const ME={rng:rnd,client:id=>CLIENTS[id],dirOn,repAdj,outc,log};
 // projects + revenue recognition (percentage of completion)
 const PJ=ENGINE.newClose(S);PJ.lines=lines;const {act,otCost}=ENGINE.runProjects(S,PJ,{rng:rnd,client:id=>CLIENTS[id],projName,dirOn,repAdj,portAdd,outc,learn});mRev+=PJ.rev;mCost+=PJ.cost;mIn+=PJ.cin;mDC+=PJ.dc;
 {const c=ENGINE.newClose(S);c.lines=lines;ENGINE.billMaintenance(S,c,ME);mRev+=c.rev;mCost+=c.cost}
 // receivables
 EF(ENGINE.collectReceivables);
 // costs
 EF(ENGINE.remitVat);EF(ENGINE.calendarItems,act.length);ENGINE.startTaxDesk(S);ENGINE.startCareers(S);
 EF(ENGINE.payOperating);
 dirMonth(cost,lines,act);repTick(lines,act);EF(ENGINE.growthMonth,rnd);
 EF(ENGINE.payOtAndTraining,otCost);
 EF(ENGINE.debtService);
 EF(ENGINE.orgMonth,act,ME);
 // morale
 const {busy,util}=ENGINE.teamMonth(S,act);if(util<50||util===100)learn('util');
 EF(ENGINE.careerMonth,act);ENGINE.releaseFinished(S,act);
 // gov result
 const gov=ENGINE.bidsDecided(S,ME).map(d=>govResult(d,lines));if(gov.length)mail('ระบบ e-GP','gov','ประกาศผลการพิจารณา e-Bidding',UI.govText(gov));
 ENGINE.missedDeadlines(S,lines,ME,projName);
 if(ENGINE.startupBust(S,ME,lines))learn('baddebt');
 const idle=busy===0;
 EF(ENGINE.odGuaranteeFee);EF(ENGINE.closePending);
 {const c=ENGINE.newClose(S);Object.assign(c,{rev:mRev,cost:mCost,cin:mIn,dc:mDC});ENGINE.recordMonth(S,c)}
 {ENGINE.scoreOutcomes(S,util,outc);}
 lst(S.hist).lg=lgScores();
 if(cal(S.month)%3===0&&S.okr&&S.okr.q===qid())okrScore(lines);
 if(ENGINE.bankruptcyCheck(S,{lines}))log('จ่ายเงินเดือนไม่ได้ บริษัทต้องหยุดกิจการ')
 const done=LEN()>0&&S.month>=LEN();
 EF(ENGINE.taxYear,done);
 if(S.month===1)learn('pnd');if(S.month===2)learn('company');if(S.month===13){learn('greiner');learn('okr')}if(S.team.length>=6)learn('oneonone');if(avgM()<55)learn('psysafe');if(act.length>=3)learn('kanban');if(act.some(d=>(d.proj.debt||0)>3))learn('techdebt');if(S.team.length>=4&&S.month>=5)learn('busfactor');if((S.vatDue||0)>0&&S.month>=3)learn('vatin');
 if(S.recv.length&&S.cash<2*burn())learn('cashcycle');
 if(mRev>0&&mIn<mRev*.5)learn('pnl');
 if(ENGINE.burnoutDue(S))S.event={k:'burnout'};
 EF(ENGINE.closeVat);ENGINE.openFilings(S);ENGINE.domainMonth(S,lines,{client:id=>CLIENTS[id],projName,learn});
 log(`ปิดเดือน: เงินสดเปลี่ยนแปลง ${B(S.cash-b0)} คงเหลือ ${B(S.cash)}`);
 mailMonth(lst(S.hist),lines);
 // next month
 ENGINE.gainExperience(S,ME);
 ENGINE.nextMonth(S);if(cal(S.month)===1)marketNews();
 if(ENGINE.tenderDue(S,rnd))genTender();
 ENGINE.dropLeavers(S,ME);
 ENGINE.rollInbound(S,ME);
 ENGINE.phase2Offers(S,ME,phase2);ENGINE.resetMonth(S);
 if(S.sched[S.month])addLead(S.sched[S.month]);
 S.market=S.market.filter(c=>c.known).slice(-2);{const n0=S.market.length;while(S.market.length<mktN())S.market.push(genCand(S.used));sigPush('apps',Math.max(0,S.market.length-n0))}
 // the month has turned: the same forecast the player sees now (audit 2026-12-24 FN-01)
 if(!S.over&&!done){const ng=forecast(3).find(r=>r.end<0);if(ng){learn('scenario');S.fneg=(S.fneg||0)+1;mail('CFO','exec','เตือน: Cash Flow Forecast ติดลบ',`ถ้าเป็นไปตามแผน เงินสดจะติดลบในเดือน ${ng.m} ครับ\nควรเร่งเก็บเงิน ขอมัดจำงานใหม่ ชะลอการจ้าง หรือเตรียมวงเงิน OD`,{act:{l:'ดู Forecast',go:'finance'}})}if(ng)lines.push([`CFO เตือน: forecast บอกว่าเงินสดจะติดลบเดือน ${ng.m}`,0])}
 ENGINE.drawEvent(S,ME,XEV);
 const net=S.cash-b0,own=Math.round((1-S.equity)*100);
 
 CHAIN=true;modal('',{k:'month',m:S.month-1,next:S.month,lines,net,cash:S.cash,rev:mRev,cost:mCost,util,busy,team:S.team.length,gov,over:!!S.over,
  end:done&&!S.over?{len:LEN(),name:S.profile.name,profit:S.fin.rev-S.fin.cost,refs:portN(),own,cards:S.cards.length,allCards:Object.keys(CARDS).length,tax:ENGINE.taxToDate(S)}:null,done});
 if(done){S.over=true;learn('cit')}
 if(S.inbound&&!S.over){const k=S.inbound;S.inbound=false;genClient(true,k===true?undefined:k)}
 save();
}
const LEADMSG={gov:'เทศบาลประกาศ e-Bidding ระบบสารบรรณอิเล็กทรอนิกส์บนระบบ e-GP',startup:'สตาร์ทอัพ "ช่างใกล้บ้าน" ติดต่อเข้ามา',factory:'โรงงานชิ้นส่วนรถยนต์ที่ชลบุรีส่งอีเมลขอใบเสนอราคา ERP',district:'สำนักงานเขตเชิญให้เสนอราคาทำเว็บไซต์ (วิธีเฉพาะเจาะจง)',clinic:'คลินิกทันตกรรม 6 สาขาโทรมาสอบถามเรื่องแอปจองคิว'};
function addLead(id){if(S.deals.some(d=>d.id===id))return;S.leads=S.leads.filter(x=>x!==id);S.deals.push(id==='gov'?{id,stage:'tor',facts:[],meet:0}:{id,stage:'lead',facts:[],meet:0});log(LEADMSG[id]);const c0=CLIENTS[id];mail(c0.who,c0.type.startsWith('gov')?'gov':'client',LEADMSG[id],c0.opening||LEADMSG[id],{need:true,chk:(id==='gov'?'tor:':'lead:')+id,act:{l:'ไปที่ดีลนี้',go:'sales'}})}

