// ---------- meeting (AI client) ----------
let M=null;
function meet(id){
 const d=deal(id),c=CLIENTS[id];if(!spend(2))return;
 // the deal counts as met as soon as the meeting starts, so a reload keeps it (review flows #14)
 if(d.stage==='lead'||d.stage==='qual')d.stage='met';save();
 d.meet++;M={id,turns:[{r:'them',t:c.opening}],left:CEO_BG[S.profile.ceo].q+nSales()+ENGINE.homework(S,c).length,qt:[]};drawMeet();
}
function drawMeet(){
 const d=deal(M.id),c=CLIENTS[M.id];
 modal('',{k:'meet',who:c.who,ai:!!sample,left:M.left,busy:!!M.busy,scene:{id:M.id,c:{name:c.name,who:c.who,type:c.type},mood:M.busy?'think':M.mood||'stand',tie:ceoLook().tie},turns:M.turns.slice(),chips:Object.entries(c.facts).filter(([k])=>!d.facts.includes(k)).map(([k,f])=>f.q),deep:ENGINE.deepAsks(S,c,d.facts).map(x=>x.q)});
 const ch=$('chat');ch.scrollTop=ch.scrollHeight;
 $('qf')?.addEventListener('submit',e=>{e.preventDefault();ask($('qin').value.trim())});
}
async function ask(q){
 if(!q||!M||M.left<=0||M.busy)return;
 const d=deal(M.id),c=CLIENTS[M.id];M.busy=true;M.left--;M.turns.push({r:'me',t:q});M.turns.push({r:'sys',t:'ลูกค้ากำลังคิด...'});drawMeet();
 let res=null,aiFail=false;const deep=ENGINE.deepAsks(S,c,d.facts).find(x=>x.q===q);const m=M,s0=S;
 if(sample){
  const prompt=AI.clientPrompt(c,M.turns,ENGINE.homework(S,c).length,deep&&deep.keys);
  const a=await AI.askJson(sample,prompt);if(!a.ok&&a.revoked)sample=null;res=a.ok?AI.parseClientReply(a.data,Object.keys(c.facts)):null;aiFail=!res; // checked in src/ai
  if(M!==m||S!==s0)return; // meeting closed or another company loaded while waiting (review bugs #4, #9)
 }
 if(!res){
  const off=AI.offlineReply(c.facts,q,deep&&deep.keys);
  // the AI failed on a typed question: give the question back instead of a fake answer (review flows #11)
  if(!off.revealed.length&&aiFail){M.turns.pop();M.turns.pop();M.turns.push({r:'sys',t:'ลูกค้าตอบไม่ได้ชั่วคราว (AI ไม่ตอบ) ไม่นับคำถามนี้ ลองถามใหม่หรือเลือกคำถามแนะนำ'});M.left++;M.busy=false;drawMeet();return}
  res=off;
 }
 if(deep)res.revealed=[...new Set([...res.revealed,...deep.keys])]; // the homework earns these facts
 M.turns.pop();M.turns.push({r:'them',t:res.reply});M.qt.push(res.qtype||'X');
 (Array.isArray(res.revealed)?res.revealed:[]).forEach(k=>{if(c.facts[k]&&!d.facts.includes(k)){d.facts.push(k);M.turns.push({r:'sys',t:'ได้ข้อมูลใหม่: '+c.facts[k].k})}});
 M.mood=(Array.isArray(res.revealed)&&res.revealed.length)?'open':(res.qtype==='X'?'cross':'stand');
 M.busy=false;drawMeet();save();
}
function endMeet(){
 const m=M;if(!m)return;M=null; // once only, even if clicked twice while the transcript saves (review bugs #5)
 const d=deal(m.id),c=CLIENTS[m.id];if(d.stage==='lead'||d.stage==='qual')d.stage='met';
 const all=Object.keys(c.facts),miss=all.filter(k=>!d.facts.includes(k));
 const cnt=t=>m.qt.filter(x=>x===t).length;
 log(`ประชุมกับ ${c.who}: รู้ข้อมูลแล้ว ${d.facts.length}/${all.length} ข้อ`);
 learn('spin');if(d.facts.includes('pain'))learn('jtbd');if(m.id==='district')learn('specific');if(m.id==='factory'&&d.facts.includes('quote'))learn('quote');if(d.facts.includes('pdpa'))learn('pdpa');
 if(db)db.doc(`meetings/${m.id}-${S.month}-${Date.now()}`).set({client:m.id,month:S.month,turns:m.turns,qtypes:m.qt,at:Date.now(),run:S.run||0}).catch(()=>{}); // the summary does not wait for it (review F6, F10)
 modal('',{k:'meetEnd',spin:['S','P','I','N','X'].map(cnt),miss:miss.slice(0,3).map(k=>c.facts[k].k),missN:miss.length});
}

