// ---------- state ----------
const fresh=ENGINE.fresh;
let S=fresh(), db=null, sample=null, saving=false, dirty=false;

const $=i=>document.getElementById(i);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const B=n=>(Math.round(n)||0).toLocaleString('th-TH')+' ฿';
const rnd=Math.random;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const THM=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const LEN=()=>S.profile&&S.profile.len!=null?S.profile.len:CFG.MONTHS;
const cal=ENGINE.cal, yr=ENGINE.yr, mLab=ENGINE.mLab;
const LENS={'12':{t:'1 ปี (12 เดือน)',d:'โหมดฝึก จบเร็ว เห็นภาพรวมหนึ่งรอบปี'},'36':{t:'3 ปี (36 เดือน)',d:'แนะนำ ได้เจอรอบภาษี งบประจำปี การขึ้นเงินเดือน และการเติบโต'},'0':{t:'ไม่จำกัด',d:'เล่นไปเรื่อยๆ จนกว่าจะพอ หรือเงินหมด'}};
const learn1=a=>{const k=a.find(k=>CARDS[k]&&!S.cards.includes(k)&&!S.queue.includes(k));if(k)learn(k)};
const deal=id=>S.deals.find(d=>d.id===id);
const log=t=>{S.log.unshift({m:S.month,t});S.log=S.log.slice(0,80);try{logToast(t)}catch(e){}};
// UI notices (not enough time points, game over...) show like the log toast but are not saved
// in the event log (review flows #17)
const uiToast=t=>{try{logToast(t,1)}catch(e){}};
// The log toast is React (src/ui/Toasts.tsx); achievement unlocks have their own toast.
function logToast(t,ui){if(!S.profile||$('game').hidden||/^ปลดล็อกความสำเร็จ/.test(t))return;UI.logToast(String(t),S.month,!!ui)}
const learn=id=>{if(!S.cards.includes(id)&&!S.queue.includes(id))S.queue.push(id)};
const off=()=>ENGINE.officeCost(S);
const tools=()=>ENGINE.toolsCost(S);
const burn=()=>ENGINE.burn(S);
const outflow=()=>ENGINE.outflow(S);
const ke=p=>ENGINE.effSkill(S,p);
const teamV=()=>ENGINE.teamV(S);
const velocity=()=>teamV()+S.free;
const pv=p=>ENGINE.personV(S,p);
const actDeals=()=>ENGINE.activeDeals(S);
const nSales=()=>ENGINE.salesPower(S);
const projV=d=>ENGINE.projectV(S,d);
const projName=id=>({clinic:'คลินิก',gov:'เทศบาล',startup:'สตาร์ทอัพ',factory:'โรงงาน',district:'สำนักงานเขต'}[id]||(CLIENTS[id]?CLIENTS[id].name.split(':')[0].slice(0,30):id));
const costPt=()=>ENGINE.costPerPoint(S);
const has=r=>S.team.some(p=>p.r===r);
const cnt=t=>S.team.filter(p=>p.tr===t).length;
const odRate=()=>ENGINE.odRate(S);
const avgM=()=>ENGINE.avgMorale(S);
// A cost paid between month ends: cash leaves now, the expense joins this month's P&L and tax
// base at endMonth (review logic.md H3). paid=1 when the cash was already handled by the caller.
function xcost(label,a,paid){a=Math.round(a);if(!a)return;if(!paid)S.cash-=a;(S.pend=S.pend||[]).push([label,a])}
const spend=n=>{if(S.over){toast('เกมจบแล้ว ดูผลได้ที่หน้าบริษัท');return false}if(S.ap<n){toast('แต้มเวลาไม่พอเดือนนี้');return false}S.ap-=n;return true};

