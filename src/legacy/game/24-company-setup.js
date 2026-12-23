// ---------- company setup ----------
let setupTeam=[];
// the three setup steps are React views (src/ui/Setup.tsx)
let SETUPP=null;function setup(){
 const used=[];const roles=['Senior Developer','Senior Developer','Junior Developer','Junior Developer','Junior Developer','Project Manager (PM)','Business Analyst (BA)','System Analyst (SA)','DevOps Engineer','QA Engineer','UX/UI Designer','Account Manager'];
 setupTeam=roles.map(r=>{let c;do{c=genCand(used)}while(c.r!==r&&used.pop());return c});
 const R=obj=>Object.entries(obj).map(([k,o])=>[k,o.t,o.d]);
 modal('',{k:'setup1',name:SETUPP&&SETUPP.name||'',cur:SETUPP||undefined,colors:Object.entries(COLORS),ceo:R(CEO_BG),focus:R(FOCUS),fund:R(FUND),office:R(OFFICE),lens:R(LENS),modes:R(MODES)});
 $('sNext').onclick=()=>{const g=n=>document.querySelector(`input[name=${n}]:checked`).value;if(!$('sName').value.trim())return UI.setupNameMissing();
  SETUPP={name:$('sName').value.trim().slice(0,40),color:g('sColor'),ceo:g('sCeo'),focus:g('sFocus'),fund:g('sFund'),office:g('sOff'),mode:g('sMode'),len:+g('sLen'),vision:$('sVision').value.trim().slice(0,120)};planStep()};
}
function planStep(){const P=SETUPP,def=S.draftPlan||{strat:'diff',gm:40,rev:400000,swot:{}};learn('strategy');
 modal('',{k:'setup2',plan:def,strats:Object.entries(STRAT).map(([k,o])=>[k,o.t,o.d])});
 $('pNext').onclick=()=>{S.draftPlan=readPlan();setupTeamStep()};
}
function setupTeamStep(){
 const P=SETUPP,F=FUND[P.fund];
 modal('',{k:'setup3',name:P.name,cash:F.cash,office:OFFICE[P.office].c,tools:CFG.TOOLS,fundPay:F.pay||0,sso:[CFG.SSO_RATE,ssoCap()],
  cands:setupTeam.map(c=>({id:c.id,n:c.n,r:c.r,yrs:c.yrs,claim:c.claim,x:ROLES.find(r=>r.r===c.r).x,s:c.s,on:(c.r==='Senior Developer'||c.r==='Junior Developer')&&setupTeam.filter(x=>x.r===c.r).indexOf(c)===0}))});
 $('sGo').onclick=()=>{const ids=[...document.querySelectorAll('#cands input:checked')].map(i=>i.value),t=setupTeam.filter(c=>ids.includes(c.id));if(t.filter(c=>/Developer/.test(c.r)).length<2)return;startCompany(t)};
}
function startCompany(t){
 S.profile=SETUPP;SETUPP=null;S.over=false;S.broke=false;const P=S.profile,F=FUND[P.fund];
 Object.assign(S,{cash:F.cash,loan:F.loan||0,equity:F.eq||0,rep:50+OFFICE[P.office].rep,od:P.ceo==='fin',month:1,ap:CFG.AP});
 S.used=t.map(c=>c.n);
 S.team=t.map(c=>({id:c.id,n:c.n,r:c.r,s:c.s,k:c.k,m:70+(P.focus==='st'?5:0),tr:c.tr,h:0}));
 const lie=t.filter(c=>c.claim>c.k);
 S.sched=P.focus==='gov'?{1:'district',2:'gov',3:'clinic',5:'factory',6:'startup'}:P.focus==='st'?{1:'startup',2:'clinic',3:'gov',5:'factory',6:'district'}:{1:'clinic',2:'gov',3:'factory',5:'startup',6:'district'};
 S.mkt={govs:1,sme:1,corp:1,y:1,news:['ตลาดปีแรกทรงตัวทุกกลุ่ม ข่าวตลาดจะอัปเดตทุกมกราคม'],hist:[]};mail('คุณอรุณี (เมนเทอร์)','exec','ยินดีด้วยกับบริษัทใหม่','ทุกเดือนให้เริ่มที่ CEO Dashboard ดูเรื่องที่ต้องตัดสินใจและความเสี่ยงก่อน\nอีเมลจากลูกค้า ทีม สำนักงานบัญชี และหน่วยงานรัฐจะเข้ามาที่นี่ เอกสารทุกฉบับเก็บในแฟ้มเอกสาร\nเดือนละครั้งลองทำแบบทดสอบในหน้าเรียนรู้และประเมิน แล้วดูว่าระบบเห็นจุดบอดอะไรของเรา');
 S.leads=['clinic','gov','startup','factory','district'];addLead(S.sched[1]);
 S.market=[genCand(S.used),genCand(S.used),genCand(S.used)];
 S.tsched=[ri(6,9)];S.plans=[{...(S.draftPlan||{strat:'diff',gm:40,rev:400000,swot:{}}),v:1,m:1}];S.draftPlan=null;S.comp={};S.dlog=[];
 S.run=Date.now();S.log=[{m:1,t:`ก่อตั้ง ${P.name} ด้วยเงินทุน ${B(F.cash)} ทีม ${t.length} คน`}];
 if(lie.length){S.log.unshift({m:1,t:`ทำงานไปสักพักพบว่าทักษะจริงของ ${lie.map(c=>c.n).join(', ')} ต่ำกว่าที่เรซูเม่บอก`});learn('hiring')}
 S.queue=['runway',...S.queue.filter(x=>x!=='runway')];learn('roles');if(S.equity)learn('dilution');
 close();go('hq');
}
function hire(id,o){
 const R=ENGINE.hire(S,id,o,rnd);if(!R)return;const c=R.c;
 if(!R.ok){toast(`${c.n} ปฏิเสธข้อเสนอ ${B(R.offer)} และรับงานที่อื่น`);save();return}
 log(`จ้าง ${c.n} (${c.r}) เงินเดือน ${B(R.offer)}${c.known?'':' โดยไม่ได้สัมภาษณ์'}`);
 if(R.overstated){log(`ผ่านไปไม่กี่วัน พบว่าทักษะจริงของ ${c.n} อยู่ที่ ${c.k}/5 ไม่ใช่ ${c.claim}/5 ตามเรซูเม่`);learn('hiring')}
 if(S.deals.some(d=>d.stage==='won'&&d.proj&&d.proj.done<d.proj.effort))learn('brooks');
 render();save();showQueue();
}
function interview(id){if(!S.market.some(x=>x.id===id)||!spend(1))return;const c=ENGINE.interview(S,id);log(`สัมภาษณ์ ${c.n}: ทักษะจริง ${c.k}/5 (เรซูเม่บอก ${c.claim}/5) นิสัย: ${c.tr}`);learn('hiring');render();save();showQueue()}
function fire(id){
 const p=S.team.find(x=>x.id===id);if(!p)return;const {ten,sev,tot}=ENGINE.severance(S,p);
 modal('',{k:'fire',name:p.n,ten,sev,tot});
 $('fGo').onclick=()=>{ENGINE.dismiss(S,p,rnd,{learn,xcost:(l,a)=>xcost(l,a),review:k=>revAdd(k),repAdj:(x,s,w)=>repAdj(x,s,w)});log(`เลิกจ้าง ${p.n} จ่ายค่าชดเชยและค่าจ้างแทนการบอกกล่าวรวม ${B(tot)}`);learn('severance');close()};
}
// finance() is React now (src/ui/Finance.tsx); renderView still queues the forecast card
function afterMonth(){
 $('modal').classList.remove('open');render();
 if(S.over){S.event=null;S.evPend=null;S.evShown=null;S.annual=false;S.inbound=false;CHAIN=false;go('company');showQueue();return} // review flows #16
 // deferred proposals decided now
 const d=!S.over&&S.deals.find(x=>x.stage==='proposed'&&x.decide<=S.month&&!x.negP&&!x.negS&&CLIENTS[x.id].type!=='gov');
 if(d){resolveProp(d);return}
 if(S.annual){S.annual=false;annualReview();return}
 if(S.event){runEvent();return}
 CHAIN=false;showQueue();
}


