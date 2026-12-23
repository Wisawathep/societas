// ---------- persistence ----------
function save(){dirty=true;flush()}
const note=t=>{$('saveNote').textContent=t;$('tsave').textContent=t};
// v7.5 save slots: saves/slot1..slot5 (slot1 = the old single save), saves/meta {cur} = slot in use
const NSLOT=5;let SLOT=1,SLOTS={},SLOTBACK=0,FLUSHWAIT=0,BOOTED=false;
const slotSum=()=>{const P=S.profile||{};return {name:P.name||'',month:S.month,cash:Math.round(S.cash||0),over:!!S.over,len:P.len==null?null:P.len,color:P.color||'',at:Date.now()}};
async function flush(){
 try{window.claude?.hot?.snapshot(()=>S)}catch(e){}
 if(!db||saving||!dirty)return;if(!S.profile){dirty=false;return}const n=SLOT;if(unread(n))return UI.saveAlert({k:'unread',n});saving=true;dirty=false;
 try{const sum=slotSum();await SAVES.writeSlot(db,n,S,sum);SLOTS[n]=sum;UI.saveAlert(null);note('บันทึกลงสล็อต '+n+' แล้ว · เดือน '+S.month)}
 catch(e){const stuck=SAVES.hopeless(e);note((stuck?'บันทึกไม่ได้: ':'บันทึกไม่สำเร็จ จะลองใหม่: ')+(e.message||e));dirty=true;saving=false;FLUSHWAIT=Math.min(60000,(FLUSHWAIT||1500)*2);if(stuck||FLUSHWAIT>3000)UI.saveAlert({k:stuck?'stuck':'retry',n});if(stuck)return;setTimeout(flush,FLUSHWAIT);return} // retry with backoff (review bugs #12)
 FLUSHWAIT=0;saving=false;if(dirty)flush();
}
// {err}: could not be read, so never write there; {err,bad}: read, but the save is broken (F2)
const unread=n=>!!(SLOTS[n]&&SLOTS[n].err&&!SLOTS[n].bad);
function slotRead(sn){if(sn==='err'||!sn)return {err:1};if(!sn.exists)return null;const d=sn.data();if(d.sum)return d.sum;
 try{const L=JSON.parse(d.state);return {name:L.profile?L.profile.name:'',month:L.month,cash:Math.round(L.cash||0),over:!!L.over,len:L.profile?L.profile.len:null,color:L.profile?L.profile.color:'',at:d.at||0}}catch(e){return {err:1,bad:1}}}
// true = everything is saved, safe to leave this company (F4)
async function slotFlush(){const w=saving;while(saving)await new Promise(r=>setTimeout(r,60));if(w&&dirty&&FLUSHWAIT)return false;if(S.profile&&db){dirty=true;await flush();return !dirty}return true}
function slotUse(n){SLOT=n;UI.cutReset();UI.achToastReset();M=null;CHAIN=false;CONT=null;if(db)db.doc('saves/meta').set({cur:n,at:Date.now()}).catch(()=>{})}
const slotTime=t=>{if(!t)return '';const d=new Date(t);return d.toLocaleDateString('th-TH',{day:'numeric',month:'short'})+' '+d.toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit'})};
let SLM='load';
const slotWait=()=>modal('',{k:'slotWait'});
function slotModal(mode,msg){SLM=mode;
 modal('',{k:'slots',mode,msg,db:!!db,rows:Array.from({length:NSLOT},(_,i)=>{const n=i+1,x=SLOTS[n];
  return {n,me:n===SLOT&&!!S.profile,x:x&&x.err?{err:true,bad:!!x.bad}:x?{name:x.name,month:x.month,len:x.len,cash:x.cash,over:!!x.over,at:slotTime(x.at)}:null}})})}
function slotConfirm(kind,n){const x=SLOTS[n];modal('',{k:'slotConfirm',kind,n,name:x&&x.name||'',month:x&&x.month,bad:!!(x&&x.bad)})}
function slotStuck(act,n){modal('',{k:'slotStuck',act,n,cur:SLOT,name:S.profile.name})}
async function slotLoad(n,stay,force){if(!db)return;
 const L=await UI.waiting(slotWait,(async()=>{if(!force&&!await slotFlush())return 'stuck';try{const sn=await SAVES.readDoc(db,'saves/slot'+n);return sn.exists?JSON.parse(await SAVES.stateText(sn.data())):null}catch(e){return null}})());
 if(L==='gone')return;if(L==='stuck')return slotStuck('slotload',n);
 if(!(L&&L.v===2&&L.profile)){const x='โหลดสล็อต '+n+' ไม่สำเร็จ';note(x);if($('modal').classList.contains('open'))slotModal(SLM,x+' ฐานข้อมูลไม่ตอบหรือเซฟเสีย ลองใหม่อีกครั้ง');return}slotUse(n);S=loadCustom(migrate(L));dirty=false;UI.saveAlert(null);$('modal').classList.remove('open');note('โหลดสล็อต '+n+' · เดือน '+S.month);go(stay?'title':S.over?'company':'hq')}
async function slotNew(n,force){if(unread(n))return slotModal('new');const ok=force||await UI.waiting(slotWait,slotFlush());if(ok==='gone')return;if(!ok)return slotStuck('slotnewok',n);UI.saveAlert(null);SLOTBACK=S.profile?SLOT:0;slotUse(n);S=fresh();dirty=false;$('modal').classList.remove('open');go('title');setup()}
async function slotDel(n){if(!db)return;if(n===SLOT){while(saving)await new Promise(r=>setTimeout(r,60));dirty=false}
 try{await SAVES.dropSlot(db,n,NSLOT)}catch(e){{note('ลบไม่สำเร็จ: '+(e.message||e));return}}SLOTS[n]=null;const cur=n===SLOT;if(cur){S=fresh();UI.cutReset()}note('ลบสล็อต '+n+' แล้ว');if(cur&&VIEW!=='title')go('title');else if(VIEW==='title')renderTitle();slotModal(SLM)} // review flows #15
// Read the slots that failed again; the current one opens as at start-up (F2)
async function slotRetry(){if(!db)return;const op=$('modal').classList.contains('open');note('กำลังอ่านเซฟอีกครั้ง...');
 await Promise.all(Object.keys(SLOTS).filter(unread).map(async n=>{SLOTS[n]=slotRead(await SAVES.readDoc(db,'saves/slot'+n))}));
 if(!S.profile&&SLOTS[SLOT]&&!SLOTS[SLOT].err)return slotLoad(SLOT,1);
 note(Object.keys(SLOTS).some(unread)?'ยังอ่านเซฟไม่ได้ ลองใหม่อีกครั้งภายหลัง':'อ่านสล็อตเซฟครบแล้ว');if(S.profile&&dirty)flush();if(VIEW==='title')renderTitle();if(op)slotModal(SLM)}
let WANT=''; // page in the address bar at load: reopened once the save is loaded (review flows #13)
async function boot(){
 // AI first: the no-DB early return below used to skip it, so AI never worked without saves
 try{sample=await window.claude?.use?.('sample')}catch(e){sample=null}
 try{
  db=SAVES.timed(await window.claude?.use?.('db'));
  if(!db){note('เปิดนอก claude.ai: เล่นได้แต่ไม่บันทึก');$('tsave').classList.add('nodb');return}
  const t=setTimeout(()=>note('ฐานข้อมูลตอบช้า กำลังรอ...'),4000);
  const [m,...snaps]=await Promise.all([db.doc('saves/meta').get().catch(()=>0),...Array.from({length:NSLOT},(_,i)=>SAVES.readDoc(db,'saves/slot'+(i+1)))]);clearTimeout(t);
  const c=m&&m.exists?+m.data().cur:1;if(c>=1&&c<=NSLOT)SLOT=c;
  snaps.forEach((sn,i)=>{SLOTS[i+1]=slotRead(sn)});
  const snap=snaps[SLOT-1];
  let L=null;if(snap&&snap!=='err'&&snap.exists){try{L=JSON.parse(await SAVES.stateText(snap.data()))}catch(e){}}
  // a company founded while the DB was still answering is kept, in a free slot if this one is taken (review bugs #6)
  if(S.profile){const n=SAVES.slotFor(SLOT,SLOTS,L,S.run,NSLOT);if(n!==SLOT)db.doc('saves/meta').set({cur:SLOT=n,at:Date.now()}).catch(()=>{});save()}
  else if(L&&L.v===2&&L.profile){S=loadCustom(migrate(L));$('modal').classList.remove('open');note('โหลดสล็อต '+SLOT+' · เดือน '+S.month);if(!SSON)go(VIEW==='title'&&WANT?WANT:VIEW);
   // a month report closed by a reload: carry on with its event or annual review (review flows #10)
   if(!SSON&&!S.over&&(S.event||S.annual||dueProp()))setTimeout(()=>{if(!$('modal').classList.contains('open')){CHAIN=true;afterMonth()}},0)}
  else if(SLOTS[SLOT])note('อ่านเซฟในสล็อต '+SLOT+' ไม่ได้ เกมจะไม่เขียนทับเซฟเดิม');
  else note('เกมใหม่ บันทึกอัตโนมัติลงสล็อต '+SLOT+' ทุกครั้งที่ตัดสินใจ');
  if(VIEW==='title')renderTitle();
 }catch(e){note('เชื่อมฐานข้อมูลไม่ได้: '+(e.message||e))}
 finally{BOOTED=true;if(VIEW==='title')renderTitle()} // title buttons wait for the save slots (review bugs #6)
}

