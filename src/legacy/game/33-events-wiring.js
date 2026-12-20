// ---------- events wiring ----------
// Actions that change the company; refused once the game is over (bankrupt or time is up).
const OVER_BLOCK=new Set(['annualdo','audit','bid','bidprep','dir','drop','ev','fire','five','growth','hire','iv','kickoff','kodo','machoose','manage','maoffer','meet','neg','odchoose','okr','okrdo','oneone','oo','ot','pendannual','pendev','pendneg','probe','propose','qans','qualchoose','qualify','quiz','replan','replando','rr','sendprop','tor','uat','unassign']);
document.addEventListener('click',e=>{
 if(e.target.closest('#cutin')){clearTimeout(CT);nextCut();return}
 if(!$('mailPop').hidden&&!e.target.closest('.mwrap'))mailPop(false);
 const gv=e.target.closest('[data-go]');if(gv){go(gv.dataset.go);return}
 const t=e.target.closest('[data-act]');if(!t)return;const a=t.dataset.act,id=t.dataset.id;
 if(S.over&&OVER_BLOCK.has(a))return toast('เกมจบแล้ว ดูผลได้ที่หน้าบริษัท'); // review bugs #11
 if(S.profile){const L={qualify:'pipeline',meet:'listen',propose:'vpc',neg:'zopa',kickoff:'raci',hire:'probation',iv:'onboard',fire:'notice',replan:'swot',replando:'ansoff',bidprep:'egp',tor:'refprice',odchoose:'debtequity',machoose:'mrr',audit:'planfall'}[a];if(L)learn(L);
  if(a==='qualchoose')learn(t.dataset.v==='nogo'?'opportunity':'rfp');if(a==='kodo')learn1(['riskreg','premortem','dod','uat','stakeholder']);if(a==='sendprop')learn1(['anchor','margin','pyramid','objection']);if(a==='ot')learn('otlaw');if(a==='meet'&&id==='startup')learn('mvp');if(a==='ev'&&t.dataset.k==='late'&&t.dataset.v==='fact')learn('factoring')}
 if(a==='probe'){probeDo(t.dataset.k);return}
  if(a==='qlater'){S.queue.forEach(k=>{if(!S.cards.includes(k))S.cards.push(k)});S.unread=[...new Set([...(S.unread||[]),...S.queue])];S.queue=[];log('เก็บการ์ดไว้อ่านในคลังความรู้');return close()}
 if(a==='extend'){if(S.broke||S.cash<0||(LEN()>0&&S.month<=LEN()-1))return;S.profile.len=0;S.over=false;if(cal(S.month-1)===12)S.annualPend=true;/* review flows #20 */log('ตัดสินใจบริหารบริษัทต่อ ไม่กำหนดเวลาจบ');$('modal').classList.remove('open');save();go('hq');return}
 if(a==='annualdo')return annualDo();
 if(a==='close')return close();
 if(a==='howto'){menuOpen(false);const sec=$('v-howto').querySelector('section');modal(`<div class="howpop">${sec.innerHTML}</div><div class="acts"><button class="pri" data-act="howx">เข้าใจแล้ว</button></div>`);$('mbox').querySelector('.mx').focus({preventScroll:true});$('mbox').scrollTop=0;$('modal').scrollTop=0;return}
 if(a==='howx'){$('modal').classList.remove('open');return}
 if(a==='slots')return slotModal('load');if(a==='slotx'){$('modal').classList.remove('open');if(VIEW==='title')renderTitle();return}
 if(a==='slotplay'){$('modal').classList.remove('open');return go(S.over?'company':'hq')}
 if(a==='slotload')return slotLoad(+id);
 if(a==='slotnew'){const n=+id,x=SLOTS[n];if(x&&!(n===SLOT&&!S.profile))return slotConfirm('new',n);return slotNew(n)}
 if(a==='slotnewok')return slotNew(+id);
 if(a==='slotdel')return slotConfirm('del',+id);
 if(a==='slotdelok')return slotDel(+id);
 if(a==='newgame'){if(!S.profile)return setup();if(db)return slotModal('new');return modal(`<h2><span class="ptitle">ก่อตั้งบริษัทใหม่?</span></h2><p>บริษัทปัจจุบัน ${esc(S.profile.name)} จะถูกแทนที่${db?' บันทึกการประชุมเดิมยังอยู่ในฐานข้อมูล':' และเกมนี้ไม่ได้บันทึกลงฐานข้อมูล จึงย้อนกลับไม่ได้'}</p><div class="acts"><button class="pri" data-act="reset">เริ่มใหม่</button><button data-act="close">ยกเลิก</button></div>`)}
 if(a==='afilt'){AFILT=id;render();return}
 if(a==='mallread'){(S.mail||[]).forEach(m=>m.read=true);render();save();return}
 if(a==='mopen'){mailPop(false);MSEL=id;const x=(S.mail||[]).find(m=>m.id===id);if(x)x.read=true;if(VIEW!=='inbox')go('inbox');else render();save();return}
 if(a==='closego'){close();go(id);return}
 if(a==='doc')return docView(t.dataset.k,id);
 if(a==='dir')return dirToggle(id);
 if(a==='five')return fiveDo();
 if(a==='growth')return growthDo();
 if(a==='quiz')return quiz();
 if(a==='qans')return qAns(+t.dataset.v);
 if(a==='rr')return rrDo(t,id);if(a==='oo')return ooDo(t,id);if(a==='okr')return okrOpen();if(a==='okrdo')return okrDo();
 if(a==='oneone')return oneone(id);
 if(a==='uat')return uat(id);
 if(a==='unassign'){const p=S.team.find(x=>x.id===id);if(p){p.as='';log(`${p.n}: ถอนออกจากโครงการ`);render();save()}return}
 if(a==='meet')return meet(id);
 if(a==='chip'){if(sample){$('qin').value=t.dataset.q;$('qin').focus()}else ask(t.dataset.q);return}
 if(a==='endmeet')return endMeet();
 if(a==='mx')return mxDo();if(a==='pendev')return pendOpen('ev');if(a==='pendneg')return pendOpen('neg',id);if(a==='pendannual')return pendOpen('annual');
 if(a==='propose')return propose(id);
 if(a==='sendprop')return sendProp(id);
 if(a==='neg')return negotiate(t.dataset.v);
 if(a==='tor')return readTor(id||'gov');
 if(a==='bidprep')return bidPrep(id||'gov');
 if(a==='bid')return bid(id||'gov');
 if(a==='drop'){const dd=deal(id||'gov');dd.stage='lost';dd.nogo=true;log('ตัดสินใจไม่ยื่นซอง '+projName(dd.id));return close()}
 if(a==='ev')return evChoose(t.dataset.k,t.dataset.v);
 if(a==='maoffer')return maOffer(id);
 if(a==='qualify')return qualify(id);
 if(a==='qualchoose')return qualChoose(t.dataset.v);
 if(a==='kickoff')return kickoff(id);
 if(a==='kodo')return kickDo(id);
 if(a==='audit'){const d=deal(id);if(spend(1)){d.audit=S.month;learn('evm');comp('ops',75);const st=pstat(d,true);log(`ตรวจโครงการ ${projName(id)} เชิงลึก: ${st.s}${st.spi!=null?' SPI '+st.spi.toFixed(2):''} · บั๊กสะสม ${Math.round(d.proj.debt||0)} จุด`);render();save();showQueue()}return}
 if(a==='replan')return replan();
 if(a==='replando')return replanDo();
 if(a==='planBack')return planStep();
 if(a==='cont'){const f=CONT;CONT=null;$('modal').classList.remove('open');if(f)f();return}
 if(a==='machoose')return maChoose(t.dataset.v);
 if(a==='odchoose')return odChoose(t.dataset.v);
 if(a==='ot'){const d=deal(id);d.proj.ot=!d.proj.ot;if(d.proj.ot)learn('ot');render();save();showQueue();return}
 if(a==='manage'){if(spend(1)){S.managed.push(id);render();save()}return}
 if(a==='afterMonth')return afterMonth();
 if(a==='card'){S.unread=(S.unread||[]).filter(x=>x!==t.dataset.id);modal(cardHTML(t.dataset.id)+'<button class="pri" data-act="close">ปิด</button>');return}
 if(a==='reset'){S=fresh();$('modal').classList.remove('open');go('title');setup();return}
 if(a==='setupBack')return setup();
 if(a==='iv')return interview(id);
 if(a==='hire')return hire(id,+t.dataset.o);
 if(a==='fire')return fire(id);
});
function menuOpen(on){$('game').classList.toggle('menuopen',on);$('scrim').hidden=!on;$('bMenu').setAttribute('aria-expanded',on?'true':'false')}
// The mail popover content is React (src/ui/Chrome.tsx MailPop); opening it syncs mail and redraws.
function mailPop(on){const p=$('mailPop');if(!p)return;if(on){syncV6();BRIDGE.publish(S)}p.hidden=!on;$('bMail').setAttribute('aria-expanded',on?'true':'false')}
$('bMail').onclick=()=>{const on=$('mailPop').hidden;mailPop(on);if(on)$('mailPop').querySelector('button')?.focus()};
$('bMenu').onclick=()=>menuOpen(!$('game').classList.contains('menuopen'));$('scrim').onclick=()=>menuOpen(false);
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('mailPop').hidden){mailPop(false);$('bMail').focus()}else if($('game').classList.contains('menuopen'))menuOpen(false)});
$('bEnd').onclick=()=>{if(pendGuard())return;S.ap>0?askEnd():endMonth()};
function askEnd(){modal(`<h2><span class="ptitle">ยังเหลือแต้มเวลา ${S.ap} แต้ม</span></h2><p>จบเดือนตอนนี้เลยไหม แต้มที่เหลือจะหายไป</p><div class="acts"><button class="pri" id="yEnd">จบเดือน</button><button data-act="close">กลับไปทำต่อ</button></div>`);$('yEnd').onclick=()=>{$('modal').classList.remove('open');endMonth()}}
document.addEventListener('change',e=>{const id=e.target.dataset&&e.target.dataset.as;if(!id)return;if(S.over){toast('เกมจบแล้ว');render();return}const p=S.team.find(x=>x.id===id);if(!p)return;p.as=e.target.value;if(p.as!=='train')p.tp=0;if(p.r==='Business Analyst (BA)'&&p.as&&p.as!=='train')learn('ba');if(p.r==='DevOps Engineer'&&p.as&&p.as!=='train')learn('devops');log(`${p.n}: ${e.target.selectedOptions[0].textContent}`);render();save();$('as-'+id)?.focus();showQueue()});
document.addEventListener('change',e=>{const pid=e.target.dataset&&e.target.dataset.addp;if(!pid||!e.target.value)return;if(S.over){toast('เกมจบแล้ว');render();return}const p=S.team.find(x=>x.id===e.target.value);if(!p)return;p.as=pid;p.tp=0;if(p.r==='Business Analyst (BA)')learn('ba');const d=deal(pid);if(d&&d.proj&&pstat(d,true).real>=1)learn('brooks');log(`${p.n}: ย้ายเข้าโครงการ ${projName(pid)}`);render();save();showQueue()});
$('aTeam').onclick=()=>{if(!spend(1))return;S.team.forEach(p=>p.m=clamp(p.m+7,0,100));log('CEO ใช้เวลาคุยกับทีมแบบตัวต่อตัว ขวัญกำลังใจดีขึ้น');if(avgM()>0)learn('herzberg');render();save();showQueue()};
$('aFree').onclick=()=>{const a=actDeals();if(!a.length)return toast('ยังไม่มีโปรเจคให้ฟรีแลนซ์ทำ');if(!spend(1))return;S.freeUsed=true;S.freeTo=a.slice().sort((x,y)=>x.proj.done/x.proj.effort-y.proj.done/y.proj.effort)[0].id;const late=S.deals.some(d=>d.stage==='won'&&d.proj&&d.proj.done<d.proj.effort);S.free=late?3:6;if(late)learn('brooks');log(`จ้างฟรีแลนซ์เดือนนี้ ${B(CFG.FREELANCE)}${S.free<6?' (เดือนแรกต้องสอนงาน ได้ความเร็วแค่ครึ่งเดียว)':''}`);render();save();showQueue()};
$('aLead').onclick=async()=>{if(S.prospect===S.month)return toast('เดือนนี้หาลูกค้าไปแล้ว');if(!spend(1))return;S.prospect=S.month;const b=$('aLead');b.disabled=true;b.textContent='กำลังหาลูกค้า...';try{await genClient()}finally{b.textContent='หาลูกค้าใหม่ (1)';render()}};
$('aLead2').onclick=()=>$('aLead').click();
$('aMentor').onclick=()=>mentor();
{const ab=document.querySelector('.appbar'),cb=$('ceoBar'),de=document.documentElement.style,f=()=>{de.setProperty('--abh',ab.offsetHeight+'px');de.setProperty('--cbh',(cb.offsetHeight||0)+'px')};try{const ro=new ResizeObserver(f);ro.observe(ab);ro.observe(cb)}catch(e){}addEventListener('resize',f);f()}
$('aOD').onclick=()=>{if(S.od&&S.odCollat>0)return odClose();if(S.ap<1)return toast('แต้มเวลาไม่พอเดือนนี้');if(S.profile.ceo==='fin'){if(!spend(1))return;S.od=true;log('ธนาคารที่รู้จักอนุมัติ OD จากประวัติของ CEO');render();save();return}odOffer()};
// Esc closes the pop-up wherever focus is, and the page behind it is inert while it is open, so
// Tab cannot reach "end month" behind a month report (review flows #7)
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('modal').classList.contains('open')&&!e.defaultPrevented){e.preventDefault();mxDo()}});
new MutationObserver(()=>{const op=$('modal').classList.contains('open');document.querySelectorAll('#v-title,#v-side,#game>.appbar,#game>header,#game>.shell,#advFab,#advChat').forEach(el=>{el.inert=op});
 if(!op&&MFOCUS){const f=MFOCUS;MFOCUS=null;setTimeout(()=>{if(!$('modal').classList.contains('open')&&f.isConnected&&!f.closest('[inert],[hidden]'))f.focus({preventScroll:true})},0)}}).observe($('modal'),{attributes:true,attributeFilter:['class']});
addEventListener('beforeunload',e=>{if(BOOTED&&!db&&S.profile){e.preventDefault();e.returnValue=''}}); // review flows #18

const migrate=x=>{(x.team||[]).forEach(p=>{if(p.r==='Mid Developer')p.r=p.k>=4?'Senior Developer':'Junior Developer';else if(ROLE_MAP[p.r])p.r=ROLE_MAP[p.r]});(x.market||[]).forEach(c=>{if(c.r==='Mid Developer')c.r=c.k>=4?'Senior Developer':'Junior Developer';else if(ROLE_MAP[c.r])c.r=ROLE_MAP[c.r]});return x};
const loadCustom=x=>{if(x.profile&&!x.plans)x.plans=[{strat:'diff',gm:40,rev:400000,swot:{},v:1,m:1}];Object.entries(x.custom||{}).forEach(([k,c])=>CLIENTS[k]=c);return x};
const start=d=>{WANT=location.hash.slice(1);if(d&&d.v===2)S=loadCustom(migrate(d));go(WANT||'title');boot()};
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data);

