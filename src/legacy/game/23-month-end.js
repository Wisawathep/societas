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
 EF(ENGINE.remitVat);EF(ENGINE.calendarItems,act.length);
 EF(ENGINE.payOperating);
 dirMonth(cost,lines,act);repTick(lines,act);{const gr=growthMonth(cost,lines);if(gr){S.cash+=gr;mRev+=gr;mIn+=gr}}
 EF(ENGINE.payOtAndTraining,otCost);
 EF(ENGINE.debtService);
 // morale
 const {busy,util}=ENGINE.teamMonth(S,act);if(util<50||util===100)learn('util');
 ENGINE.releaseFinished(S,act);
 // gov result
 let gov=ENGINE.bidsDecided(S,ME).map(govResult).join('<br>');if(gov)mail('ระบบ e-GP','gov','ประกาศผลการพิจารณา e-Bidding',gov.replace(/<br>/g,'\n').replace(/<[^>]+>/g,''));
 ENGINE.missedDeadlines(S,lines,ME,projName);
 ENGINE.startupBust(S,rnd);
 const idle=busy===0;
 if(S.tcgM&&S.od&&S.month>S.tcgM&&(S.month-S.tcgM)%12===0)xcost('ค่าธรรมเนียม บสย. ค้ำประกัน OD รายปี',CFG.OD_LIMIT*.0175); // review logic.md L1
 (S.pend||[]).forEach(([l,a])=>{mCost+=a;lines.push([`จ่ายไประหว่างเดือน: ${l} ${B(a)} (นับเป็นค่าใช้จ่ายเดือนนี้)`,0])});S.pend=[];
 {const c=ENGINE.newClose(S);Object.assign(c,{rev:mRev,cost:mCost,cin:mIn,dc:mDC});ENGINE.recordMonth(S,c)}
 {ENGINE.scoreOutcomes(S,util,outc);const ng=forecast(3).find(r=>r.end<0);if(ng){S.fneg=(S.fneg||0)+1;mail('CFO','exec','เตือน: Cash Flow Forecast ติดลบ',`ถ้าเป็นไปตามแผน เงินสดจะติดลบในเดือน ${ng.m} ครับ\nควรเร่งเก็บเงิน ขอมัดจำงานใหม่ ชะลอการจ้าง หรือเตรียมวงเงิน OD`,{act:{l:'ดู Forecast',go:'finance'}})}if(ng)lines.push([`CFO เตือน: forecast บอกว่าเงินสดจะติดลบเดือน ${ng.m}`,0])}
 lst(S.hist).lg=lgScores();
 if(cal(S.month)%3===0&&S.okr&&S.okr.q===qid())okrScore(lines);
 if(ENGINE.bankruptcyCheck(S,{lines}))log('จ่ายเงินเดือนไม่ได้ บริษัทต้องหยุดกิจการ')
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
 ENGINE.gainExperience(S,ME);
 ENGINE.nextMonth(S);if(cal(S.month)===1)marketNews();
 if(ENGINE.tenderDue(S,rnd))genTender();
 ENGINE.dropLeavers(S,ME);
 ENGINE.rollInbound(S,ME);
 ENGINE.phase2Offers(S,ME,phase2);ENGINE.resetMonth(S);
 if(S.sched[S.month])addLead(S.sched[S.month]);
 S.market=S.market.filter(c=>c.known).slice(-2);{const n0=S.market.length;while(S.market.length<mktN())S.market.push(genCand(S.used));sigPush('apps',Math.max(0,S.market.length-n0))}
 ENGINE.drawEvent(S,ME,XEV);
 const net=S.cash-b0,own=Math.round((1-S.equity)*100);
 
 CHAIN=true;modal(`<h2><span class="ptitle">ปิดเดือน ${S.month-1}</span></h2><table>${lines.map(([l,a])=>`<tr><td>${esc(l)}</td><td class="${a<0?'bad':a>0?'ok':''}">${a?B(a):''}</td></tr>`).join('')}<tr><td><b>เงินสดเปลี่ยนแปลง</b></td><td><b class="${net<0?'bad':'ok'}">${B(net)}</b></td></tr><tr><td><b>เงินสดคงเหลือ</b></td><td><b>${B(S.cash)}</b></td></tr></table>
 <p class="note">งบกำไรขาดทุนเดือนนี้: รายได้ตามงานที่ทำเสร็จ ${B(mRev)} − ค่าใช้จ่าย ${B(mCost)} = <b class="${mRev-mCost<0?'bad':'ok'}">${B(mRev-mCost)}</b> (ต่างจากเงินสดที่เปลี่ยนแปลง ${B(net)})</p>
 <p class="${util<50?'warn':''}">Utilization เดือนนี้ ${util}% (${busy} จาก ${S.team.length} คนทำงานที่เก็บเงินลูกค้าได้)</p>
 ${gov?`<p>${gov}</p>`:''}
 ${S.over?'<p class="bad big">เกมจบ: จ่ายเงินเดือนไม่ได้</p><p>ลองใหม่โดยดู Runway ก่อนรับงานที่เงินเข้าช้า ขอมัดจำ และเปิดวงเงิน OD ไว้ล่วงหน้า</p>':''}
 ${done&&!S.over?`<p class="ok big">ครบ ${LEN()} เดือน ${esc(S.profile.name)} อยู่รอด</p><p>เงินสด ${B(S.cash)} · กำไรสะสม ${B(S.fin.rev-S.fin.cost)} · หนังสือรับรองผลงาน ${portN()} ฉบับ · คุณถือหุ้น ${own}% · การ์ดความรู้ ${S.cards.length}/${Object.keys(CARDS).length}</p><p class="note">${(T=>`ภาษีเงินได้นิติบุคคล (คิดทีละปีตามขั้นบันได): ปีที่ปิดบัญชีแล้วรวม ${B(T.closed)}${T.open?` + ปีล่าสุดที่ยังไม่ปิด ประมาณ ${B(T.open)}`:''} · เครดิตภาษีหัก ณ ที่จ่ายที่ยังไม่ได้ใช้ ${B(T.credit)}`)(ENGINE.taxToDate(S))}</p>`:''}
 <button class="pri" data-act="afterMonth">${S.over||done?'ดูผล':'เริ่มเดือน '+S.month}</button>`);
 if(done){S.over=true;learn('cit')}
 if(S.inbound&&!S.over){S.inbound=false;genClient(true)}
 save();
}
const LEADMSG={gov:'เทศบาลประกาศ e-Bidding ระบบสารบรรณอิเล็กทรอนิกส์บนระบบ e-GP',startup:'สตาร์ทอัพ "ช่างใกล้บ้าน" ติดต่อเข้ามา',factory:'โรงงานชิ้นส่วนรถยนต์ที่ชลบุรีส่งอีเมลขอใบเสนอราคา ERP',district:'สำนักงานเขตเชิญให้เสนอราคาทำเว็บไซต์ (วิธีเฉพาะเจาะจง)',clinic:'คลินิกทันตกรรม 6 สาขาโทรมาสอบถามเรื่องแอปจองคิว'};
function addLead(id){if(S.deals.some(d=>d.id===id))return;S.leads=S.leads.filter(x=>x!==id);S.deals.push(id==='gov'?{id,stage:'tor',facts:[],meet:0}:{id,stage:'lead',facts:[],meet:0});log(LEADMSG[id]);const c0=CLIENTS[id];mail(c0.who,c0.type.startsWith('gov')?'gov':'client',LEADMSG[id],c0.opening||LEADMSG[id],{need:true,chk:(id==='gov'?'tor:':'lead:')+id,act:{l:'ไปที่ดีลนี้',go:'sales'}})}

