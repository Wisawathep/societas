// ---------- state ----------
const fresh=()=>({v:2,profile:null,month:1,cash:0,ap:CFG.AP,rep:50,od:false,odUsed:0,free:0,freeUsed:false,over:false,team:[],deals:[],leads:[],sched:{},recv:[],bonds:0,log:[],cards:[],queue:[],managed:[],event:null,market:[],loan:0,equity:0,hist:[],fin:{rev:0,cost:0,cin:0,cout:0},used:[]});
let S=fresh(), db=null, sample=null, saving=false, dirty=false;

const $=i=>document.getElementById(i);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const B=n=>(Math.round(n)||0).toLocaleString('th-TH')+' ฿';
const rnd=Math.random;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const THM=['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const LEN=()=>S.profile&&S.profile.len!=null?S.profile.len:CFG.MONTHS;
const cal=m=>((m-1)%12)+1, yr=m=>Math.ceil(m/12), mLab=m=>`${THM[cal(m)-1]} ปีที่ ${yr(m)}`;
const LENS={'12':{t:'1 ปี (12 เดือน)',d:'โหมดฝึก จบเร็ว เห็นภาพรวมหนึ่งรอบปี'},'36':{t:'3 ปี (36 เดือน)',d:'แนะนำ ได้เจอรอบภาษี งบประจำปี การขึ้นเงินเดือน และการเติบโต'},'0':{t:'ไม่จำกัด',d:'เล่นไปเรื่อยๆ จนกว่าจะพอ หรือเงินหมด'}};
const learn1=a=>{const k=a.find(k=>CARDS[k]&&!S.cards.includes(k)&&!S.queue.includes(k));if(k)learn(k)};
const deal=id=>S.deals.find(d=>d.id===id);
const log=t=>{S.log.unshift({m:S.month,t});S.log=S.log.slice(0,80);try{logToast(t)}catch(e){}};
let LTQ=[],LTT=null,LTH=null;
function logToast(t){if(!S.profile||$('game').hidden||/^ปลดล็อกความสำเร็จ/.test(t))return;LTQ.push(String(t));if(!LTT)LTT=setTimeout(logToastShow,60)}
function logToastShow(){LTT=null;const q=LTQ;LTQ=[];if(!q.length)return;const el=$('logToast'),sh=q.slice(0,3),more=q.length-sh.length;
 el.innerHTML=`<span class="ltk">บันทึก<em>${esc(mLab(S.month))}</em></span><span class="ltb">${sh.map(x=>`<span>${esc(x)}</span>`).join('')}${more>0?`<small>และอีก ${more} รายการ</small>`:''}</span><span class="ltgo">ดูบันทึก</span>`;
 el.setAttribute('aria-label','บันทึกใหม่: '+q.join(' · ')+' (กดเพื่อดูบันทึก)');el.hidden=false;el.classList.remove('out','in');void el.offsetWidth;el.classList.add('in');
 clearTimeout(LTH);LTH=setTimeout(()=>{el.classList.add('out');LTH=setTimeout(()=>{el.hidden=true;el.classList.remove('in','out')},320)},Math.min(7000,3600+q.length*700))}
document.addEventListener('click',e=>{if(e.target.closest('#logToast')){clearTimeout(LTH);const el=$('logToast');el.hidden=true;el.classList.remove('in','out')}},true);
const learn=id=>{if(!S.cards.includes(id)&&!S.queue.includes(id))S.queue.push(id)};
const off=()=>S.profile?OFFICE[S.profile.office].c:CFG.OFFICE;
const tools=()=>CFG.TOOLS-(has('DevOps Engineer')?5000:0);
const burn=()=>S.team.reduce((a,p)=>a+p.s+Math.min(p.s*CFG.SSO_RATE,ssoCap()),0)+off()+tools();
const outflow=()=>burn()+(S.loan>0?FUND.loan.pay:0);
const ke=p=>(p.k+(p.tr==='สายเร็ว'?.5:0))*(p.h===S.month?.5:1)*RW(p.r);
const teamV=()=>S.team.reduce((a,p)=>a+ke(p)*(0.6+p.m/250),0)*1.6+(S.profile?CEO_BG[S.profile.ceo].v:0);
const velocity=()=>teamV()+S.free;
const pv=p=>ke(p)*(0.6+p.m/250)*1.6;
const actDeals=()=>S.deals.filter(d=>d.stage==='won'&&d.proj&&d.proj.done<d.proj.effort);
const nSales=()=>Math.min(3,S.team.filter(p=>p.as==='sales'&&!(S.sub&&(S.sub.ids||[]).includes(p.id))).reduce((a,p)=>a+(p.r==='Business Analyst (BA)'||p.r==='Account Manager'?2:1),0));
const projV=d=>{const a=actDeals(),first=a[0]&&a[0].id===d.id,mem=S.team.filter(p=>p.as===d.id),sen=mem.some(p=>p.r==='Senior Developer'),pm=mem.some(p=>p.r==='Project Manager (PM)'),sa=mem.some(p=>p.r==='System Analyst (SA)');
 let v=mem.reduce((x,p)=>x+pv(p)*(sen&&p.r==='Junior Developer'?1.25:1)*(nc(p,d)?.5:1),0)*(mem.some(p=>nc(p,d))?.9:1)+(first&&S.profile?CEO_BG[S.profile.ceo].v:0);
 if(mem.length>=3&&!pm)v*=.85;if(sa)v*=1.1;
 return v*wipF()*(d.proj.ot?1.25:1)*(S.managed.includes(d.id)?1.15:1)*(S.rest?.85:1)+(S.freeTo===d.id?S.free:0)};
const projName=id=>({clinic:'คลินิก',gov:'เทศบาล',startup:'สตาร์ทอัพ',factory:'โรงงาน',district:'สำนักงานเขต'}[id]||(CLIENTS[id]?CLIENTS[id].name.split(':')[0].slice(0,30):id));
const costPt=()=>burn()/Math.max(1,teamV()*CFG.UTIL_T);
const has=r=>S.team.some(p=>p.r===r);
const cnt=t=>S.team.filter(p=>p.tr===t).length;
const odRate=()=>CFG.OD_RATE*(S.profile&&S.profile.ceo==='fin'?.5:1);
const avgM=()=>S.team.length?S.team.reduce((a,p)=>a+p.m,0)/S.team.length:0;
const spend=n=>{if(S.ap<n){toast('แต้มเวลาไม่พอเดือนนี้');return false}S.ap-=n;return true};

