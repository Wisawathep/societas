// ===== Side Story: project-sim mode (CEO-style, weekly turns). Prototype role: BA =====
// Scenarios and actions live in src/content/side/SIMS.json and SACT.json (SIDE module).
const {SIMS,SACT}=SIDE.content();
let SIM=null,SIMT='dash',SIMR=null;
const SM=ENGINE.sim; // project-sim rules live in src/engine/sim.ts
const simH={learn:k=>simLearn(k),toast:m=>ssToast(m)};
const simD=()=>SIMS[SIM.id];
function simLearn(k){if(k&&!SS.cards.includes(k))SS.cards.push(k)}
function simStart(id){SIM=SM.start(SIMS[id],(Date.now()%100000)+7);SS.sim=SIM;SSV={v:'sim',r:SIMS[id].role};SIMT='dash';SIMR=null;ssSave();ssRender();scrollTo(0,0)}
function simAct(a,arg){const r=SM.act(SIM,simD(),SACT,a,arg,simH);if(!r)return;SIMR=r;simDone()}
function simItem(a,id){if(SM.item(SIM,simD(),a,id,simH))simDone()}
function simAns(mid,v){const r=SM.answer(SIM,simD(),mid,v,simH);if(!r)return;SIMR=r;simDone()}
function simDone(){SS.sim=SIM;ssSave();ssRender()}
function simEndWeek(){const {res,finished}=SM.endWeek(SIM,simD());SIMR=res;if(finished)return simFinish();simDone();scrollTo(0,0)}
function simFinish(){SM.finish(SS,SIM,simD(),Date.now(),simLearn);SSV={v:'simend',r:simD().role};SIMR=null;ssSave();ssRender();scrollTo(0,0)}
// The sim screens are React (src/ui/side/Sim.tsx); ssRender publishes SIM, SIMT and SIMR.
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
 if(a==='week'){const pend=SIM.mail.filter(m=>!m.done&&m.opts&&m.k!=='q').length;if(pend&&!SIMOK){ssToast('ยังมีอีเมลที่รอคุณตัดสินใจ กดอีกครั้งเพื่อจบสัปดาห์');SIMOK=1;return}return simEndWeek()}});

// ----- achievements -----
const ACG={sales:'การขายและลูกค้า',gov:'งานภาครัฐ',del:'ส่งมอบโครงการ',fin:'การเงิน',ppl:'คนและทีม',str:'กลยุทธ์และการอยู่รอด',lrn:'การเรียนรู้'};
const ATIER={b:['ทองแดง',10],s:['เงิน',25],g:['ทอง',50]};
const aWon=()=>S.deals.filter(d=>d.stage==='won'),aBid=()=>aWon().filter(d=>(CLIENTS[d.id]||{}).type==='gov').length,aGov=d=>{const c=CLIENTS[d.id];return !!(c&&String(c.type||'').startsWith('gov'))},aDone=d=>d.stage==='won'&&!d.termd&&d.proj&&d.proj.done>=d.proj.effort;
const aN=(x,g)=>[Math.min(+x||0,g),g],aB=x=>[x?1:0,1];
const ACH=[
 {id:'deal1',g:'sales',t:'ดีลแรก',d:'เซ็นสัญญากับลูกค้ารายแรก',tr:'b',c:'spin',f:()=>aN(aWon().length,1)},
 {id:'deal5',g:'sales',t:'นักปิดการขาย',d:'ได้งานรวม 5 ดีล',tr:'s',c:'pipeline',f:()=>aN(aWon().length,5)},
 {id:'deal15',g:'sales',t:'เครื่องจักรการขาย',d:'ได้งานรวม 15 ดีล',tr:'g',c:'meddic',f:()=>aN(aWon().length,15)},
 {id:'listen',g:'sales',t:'นักฟังตัวจริง',d:'รู้ข้อมูลที่ลูกค้าซ่อนไว้ครบทุกข้อในดีลเดียว',tr:'s',c:'listen',f:()=>aB(S.deals.some(d=>{const c=CLIENTS[d.id];return c&&c.facts&&Object.keys(c.facts).length&&(d.facts||[]).length>=Object.keys(c.facts).length}))},
 {id:'nogo',g:'sales',t:'กล้าปฏิเสธ',d:'ตัดสินใจ No-Go กับลีดที่ไม่คุ้ม',tr:'b',c:'qualify',f:()=>aB(S.deals.some(d=>d.nogo))},
 {id:'big',g:'sales',t:'ดีลใหญ่',d:'ได้งานมูลค่า 3,000,000 บาทขึ้นไปในดีลเดียว',tr:'g',c:'zopa',f:()=>aN(Math.max(0,...aWon().map(d=>d.price||0)),3e6)},
 {id:'ma3',g:'sales',t:'ลูกค้าประจำ',d:'มีสัญญา MA พร้อมกัน 3 ราย',tr:'s',c:'ma',f:()=>aN(new Set((S.ma||[]).filter(m=>m.fee>0).map(m=>m.id)).size,3)},
 {id:'bid1',g:'gov',t:'ยื่นซองครั้งแรก',d:'ยื่นซอง e-Bidding อย่างน้อย 1 งาน',tr:'b',c:'egp',f:()=>aB(S.deals.some(d=>d.bidEval))},
 {id:'gov1',g:'gov',t:'ชนะประมูลรัฐ',d:'ชนะ e-Bidding 1 งาน',tr:'s',c:'ebid',f:()=>aN(aBid(),1)},
 {id:'gov3',g:'gov',t:'คู่ค้าภาครัฐ',d:'ชนะ e-Bidding รวม 3 งาน',tr:'g',c:'refprice',f:()=>aN(aBid(),3)},
 {id:'govref',g:'gov',t:'ผลงานรัฐของตัวเอง',d:'ส่งมอบงานรัฐจนมีผลงานอ้างอิง 1,000,000 บาท ยื่นประมูลเองได้',tr:'g',c:'ebid',f:()=>aN(Math.max(0,...(S.port||[]).filter(p=>p.ok&&p.seg==='govs').map(p=>p.v)),1e6)},
 {id:'clean',g:'gov',t:'มือสะอาด',d:'ปฏิเสธข้อเสนอฮั้วประมูล',tr:'s',c:'collusion',sec:'เหตุการณ์ลับเกี่ยวกับนายหน้าประมูล',f:()=>aB(!!S.clean)},
 {id:'ko',g:'del',t:'เริ่มต้นดี',d:'Kick-off ครบทุกหัวข้อ (ขอบเขต เกณฑ์ตรวจรับ การสื่อสาร ความเสี่ยง)',tr:'b',c:'kickoff',f:()=>aB(S.deals.some(d=>d.ko&&Object.keys(d.ko).length>=4))},
 {id:'uat',g:'del',t:'ทดสอบก่อนส่ง',d:'เตรียม UAT กับลูกค้าก่อนส่งมอบ',tr:'b',c:'uat',f:()=>aB(S.deals.some(d=>d.uat))},
 {id:'cr',g:'del',t:'คุมขอบเขตได้',d:'บันทึก Change Request อย่างเป็นทางการ',tr:'b',c:'scope',f:()=>aB(S.deals.some(d=>(d.crs||[]).some(x=>x.v==='crq')))},
 {id:'ship1',g:'del',t:'ส่งงานครบ',d:'ส่งมอบโครงการครบทุกงวด 1 งาน',tr:'b',c:'evm',f:()=>aN(S.deals.filter(aDone).length,1)},
 {id:'ship5',g:'del',t:'ส่งมอบสม่ำเสมอ',d:'ส่งมอบโครงการครบ 5 งาน',tr:'s',c:'evm',f:()=>aN(S.deals.filter(aDone).length,5)},
 {id:'ship12',g:'del',t:'โรงงานซอฟต์แวร์',d:'ส่งมอบโครงการครบ 12 งาน',tr:'g',c:'systems',f:()=>aN(S.deals.filter(aDone).length,12)},
 {id:'qual',g:'del',t:'งานคุณภาพ',d:'ส่งมอบโครงการที่คุณภาพ 85 ขึ้นไป',tr:'s',c:'dod',f:()=>aB(S.deals.some(d=>aDone(d)&&d.proj.q>=85))},
 {id:'pnl',g:'fin',t:'กำไรเดือนแรก',d:'มีเดือนที่รายได้มากกว่าค่าใช้จ่าย',tr:'b',c:'pnl',f:()=>aB(S.hist.some(h=>h.rev>h.cost))},
 {id:'profit',g:'fin',t:'กำไรในงบ',d:'กำไรสะสมเป็นบวก',tr:'b',c:'pnl',f:()=>aB(S.fin.rev-S.fin.cost>0)},
 {id:'year',g:'fin',t:'ปีที่ทำกำไร',d:'ปิดงบปีใดปีหนึ่งด้วยกำไร',tr:'s',c:'cit',f:()=>aB((S.years||[]).some(y=>y.pf>0))},
 {id:'cash3',g:'fin',t:'เงินสดสามล้าน',d:'มีเงินสดในบัญชี 3,000,000 บาท',tr:'s',c:'cashcycle',f:()=>aN(Math.max(0,S.cash),3e6)},
 {id:'cash10',g:'fin',t:'สิบล้านในมือ',d:'มีเงินสดในบัญชี 10,000,000 บาท',tr:'g',c:'cashcycle',f:()=>aN(Math.max(0,S.cash),1e7)},
 {id:'runway',g:'fin',t:'นอนหลับสบาย',d:'Runway 12 เดือนขึ้นไป',tr:'s',c:'runway',f:()=>{const h=lst(S.hist),c=h?h.cost:0;return aN(c>0?Math.floor(Math.max(0,S.cash)/c):0,12)}},
 {id:'collect',g:'fin',t:'เก็บเงินเก่ง',d:'ลูกค้าจ่ายตามใบแจ้งหนี้ 10 ใบ โดยไม่มีหนี้สูญ',tr:'s',c:'aging',f:()=>{const I=S.inv||[];return I.some(x=>x.st==='bad')?[0,10]:aN(I.filter(x=>x.st==='paid').length,10)}},
 {id:'mrr',g:'fin',t:'รายได้ประจำ',d:'รายได้ MA รวม 100,000 บาทต่อเดือน',tr:'g',c:'mrr',f:()=>aN((S.ma||[]).reduce((a,m)=>a+(m.fee||0),0),1e5)},
 {id:'nodebt',g:'fin',t:'ปลอดหนี้',d:'ผ่าน 12 เดือนโดยไม่มีหนี้ครอบครัวและไม่ใช้ OD',tr:'s',c:'debtequity',f:()=>aB(S.month>12&&!(S.loan>0)&&!(S.odUsed>0)&&!S.odEver)},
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
