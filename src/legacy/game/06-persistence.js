// ---------- persistence ----------
function save(){dirty=true;flush()}
const note=t=>{$('saveNote').textContent=t;$('tsave').textContent=t};
// v7.5 save slots: saves/slot1..slot5 (slot1 = the old single save), saves/meta {cur} = slot in use
const NSLOT=5;let SLOT=1,SLOTS={},SLOTBACK=0,FLUSHWAIT=0,BOOTED=false;
const slotSum=()=>{const P=S.profile||{};return {name:P.name||'',month:S.month,cash:Math.round(S.cash||0),over:!!S.over,len:P.len==null?null:P.len,color:P.color||'',at:Date.now()}};
async function flush(){
 try{window.claude?.hot?.snapshot(()=>S)}catch(e){}
 if(!db||saving||!dirty)return;if(!S.profile){dirty=false;return}saving=true;dirty=false;
 try{const n=SLOT,sum=slotSum();await db.doc('saves/slot'+n).set({state:JSON.stringify(S),month:S.month,sum,at:sum.at});SLOTS[n]=sum;note('บันทึกลงสล็อต '+n+' แล้ว · เดือน '+S.month)}
 catch(e){note('บันทึกไม่สำเร็จ จะลองใหม่: '+(e.message||e));dirty=true;saving=false;FLUSHWAIT=Math.min(60000,(FLUSHWAIT||1500)*2);setTimeout(flush,FLUSHWAIT);return} // retry with backoff (review bugs #12)
 FLUSHWAIT=0;saving=false;if(dirty)flush();
}
function slotRead(sn){if(sn==='err'||!sn)return {err:1};if(!sn.exists)return null;const d=sn.data();if(d.sum)return d.sum;
 try{const L=JSON.parse(d.state);return {name:L.profile?L.profile.name:'',month:L.month,cash:Math.round(L.cash||0),over:!!L.over,len:L.profile?L.profile.len:null,color:L.profile?L.profile.color:'',at:d.at||0}}catch(e){return {err:1}}}
async function slotFlush(){while(saving)await new Promise(r=>setTimeout(r,60));if(S.profile&&db){dirty=true;await flush()}}
function slotUse(n){SLOT=n;LSTG=null;ATQ.length=0;M=null;CHAIN=false;CONT=null;if(db)db.doc('saves/meta').set({cur:n,at:Date.now()}).catch(()=>{})}
const slotTime=t=>{if(!t)return '';const d=new Date(t);return d.toLocaleDateString('th-TH',{day:'numeric',month:'short'})+' '+d.toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'})};
let SLM='load';
function slotModal(mode){SLM=mode;
 const cur=S.profile?SLOT:0;
 const rows=Array.from({length:NSLOT},(_,i)=>{const n=i+1,x=SLOTS[n],me=n===SLOT;
  const info=x&&x.err?'<span class="bad">อ่านสล็อตนี้ไม่ได้ ลองเปิดเกมใหม่อีกครั้ง</span>':x?`<b>${esc(x.name||'ไม่มีชื่อบริษัท')}</b><span class="note">เดือนที่ ${esc(x.month)}${x.len?' จาก '+esc(x.len):''} · เงินสด ${B(x.cash)}${x.over?' · จบเกมแล้ว':''}</span><span class="note">บันทึกล่าสุด ${slotTime(x.at)}</span>`:'<b class="note">ช่องว่าง</b>';
  const acts=!db||(x&&x.err)?'':x?((me&&S.profile?(mode==='new'?'':`<button class="sm pri" data-act="slotplay">เล่นต่อ</button>`):(mode==='new'?'':`<button class="sm pri" data-act="slotload" data-id="${n}">โหลด</button>`))+`<button class="sm" data-act="slotnew" data-id="${n}">${mode==='new'?'เขียนทับด้วยบริษัทใหม่':'เริ่มใหม่ทับช่องนี้'}</button><button class="sm" data-act="slotdel" data-id="${n}">ลบ</button>`):`<button class="sm ${mode==='new'?'pri':''}" data-act="slotnew" data-id="${n}">ก่อตั้งบริษัทใหม่ที่ช่องนี้</button>`;
  return `<div class="slot${me&&S.profile?' cur':''}"><span class="slotn">${n}</span><div class="slotinfo">${me&&S.profile?'<span class="slottag">กำลังเล่น</span>':''}${info}</div><div class="acts">${acts}</div></div>`}).join('');
 modal(`<h2><span class="ptitle">${mode==='new'?'เลือกช่องสำหรับบริษัทใหม่':'สล็อตเซฟ'}</span></h2><p class="note">มี ${NSLOT} ช่อง แต่ละช่องเก็บบริษัทแยกกัน เกมบันทึกอัตโนมัติลงช่องที่กำลังเล่น${mode==='new'?' เลือกช่องว่างเพื่อเก็บบริษัทเดิมไว้':''}</p>${db?'':'<p class="warn">เปิดนอก claude.ai จึงบันทึกไม่ได้</p>'}<div class="slots">${rows}</div><div class="acts"><button data-act="slotx">ปิด</button></div>`)}
function slotConfirm(kind,n){const x=SLOTS[n];modal(`<h2><span class="ptitle">${kind==='del'?'ลบสล็อต '+n+'?':'เขียนทับสล็อต '+n+'?'}</span></h2><p>บริษัท <b>${esc(x&&x.name||'')}</b> (เดือนที่ ${esc(x&&x.month)}) ${kind==='del'?'จะถูกลบถาวร':'จะถูกแทนที่ด้วยบริษัทใหม่ทันทีที่ก่อตั้งเสร็จ'} ย้อนกลับไม่ได้</p><div class="acts"><button class="pri" data-act="${kind==='del'?'slotdelok':'slotnewok'}" data-id="${n}">${kind==='del'?'ลบถาวร':'เขียนทับ'}</button><button data-act="slots">ยกเลิก</button></div>`)}
async function slotLoad(n,stay){if(!db)return;await slotFlush();let L=null;try{const sn=await db.doc('saves/slot'+n).get();if(sn.exists)L=JSON.parse(sn.data().state)}catch(e){}
 if(!(L&&L.v===2&&L.profile)){note('โหลดสล็อต '+n+' ไม่สำเร็จ');return};slotUse(n);S=loadCustom(migrate(L));$('modal').classList.remove('open');note('โหลดสล็อต '+n+' · เดือน '+S.month);go(stay?'title':S.over?'company':'hq')}
async function slotNew(n){await slotFlush();SLOTBACK=S.profile?SLOT:0;slotUse(n);S=fresh();dirty=false;$('modal').classList.remove('open');go('title');setup()}
async function slotDel(n){if(!db)return;if(n===SLOT){while(saving)await new Promise(r=>setTimeout(r,60));dirty=false}
 try{await db.doc('saves/slot'+n).delete()}catch(e){{note('ลบไม่สำเร็จ: '+(e.message||e));return}}SLOTS[n]=null;const cur=n===SLOT;if(cur){S=fresh();LSTG=null}note('ลบสล็อต '+n+' แล้ว');if(cur&&VIEW!=='title')go('title');else if(VIEW==='title')renderTitle();slotModal(SLM)} // review flows #15
let WANT=''; // page in the address bar at load: reopened once the save is loaded (review flows #13)
async function boot(){
 // AI first: the no-DB early return below used to skip it, so AI never worked without saves
 try{sample=await window.claude?.use?.('sample')}catch(e){sample=null}
 try{
  db=await window.claude?.use?.('db');
  if(!db){note('เปิดนอก claude.ai: เล่นได้แต่ไม่บันทึก');$('tsave').classList.add('nodb');return}
  const t=setTimeout(()=>{note('ฐานข้อมูลตอบช้า เล่นต่อได้ จะบันทึกเมื่อเชื่อมต่อได้')},10000);
  try{const m=await db.doc('saves/meta').get();const c=m.exists?+m.data().cur:1;if(c>=1&&c<=NSLOT)SLOT=c}catch(e){}
  const snaps=await Promise.all(Array.from({length:NSLOT},(_,i)=>db.doc('saves/slot'+(i+1)).get().catch(()=>'err')));clearTimeout(t);
  snaps.forEach((sn,i)=>{SLOTS[i+1]=slotRead(sn)});
  const snap=snaps[SLOT-1];
  let L=null;if(snap&&snap!=='err'&&snap.exists){try{L=JSON.parse(snap.data().state)}catch(e){}}
  // a company founded while the DB was still answering is kept, in a free slot if this one is taken (review bugs #6)
  if(S.profile){if(L&&L.profile){const free=Array.from({length:NSLOT},(_,i)=>i+1).find(n=>!SLOTS[n]);if(free)SLOT=free}save()}
  else if(L&&L.v===2&&L.profile){S=loadCustom(migrate(L));$('modal').classList.remove('open');note('โหลดสล็อต '+SLOT+' · เดือน '+S.month);if(!SSON)go(VIEW==='title'&&WANT?WANT:VIEW);
   // a month report closed by a reload: carry on with its event or annual review (review flows #10)
   if(!SSON&&!S.over&&(S.event||S.annual))setTimeout(()=>{if(!$('modal').classList.contains('open')){CHAIN=true;afterMonth()}},0)}
  else note('เกมใหม่ บันทึกอัตโนมัติลงสล็อต '+SLOT+' ทุกครั้งที่ตัดสินใจ');
  if(VIEW==='title')renderTitle();
 }catch(e){note('เชื่อมฐานข้อมูลไม่ได้: '+(e.message||e))}
 finally{BOOTED=true;if(VIEW==='title')renderTitle()} // title buttons wait for the save slots (review bugs #6)
}

