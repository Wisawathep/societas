// ---------- modal ----------
let MFOCUS=null;
// view: a React pop-up (src/ui/modals.tsx) drawn instead of html
function modal(html,view){if(!$('modal').classList.contains('open'))MFOCUS=document.activeElement;UI.modal(null);$('mbox').innerHTML=`<button class="mx" data-act="mx" aria-label="ปิดหน้าต่างนี้" title="ปิด (Esc)">✕</button>`+(view?'<div id="mboxR" style="display:contents"></div>':html);if(view)UI.modal($('mboxR'),view);$('modal').classList.add('open');const h=$('mbox').querySelector('h2');if(h){h.id='mboxh';$('modal').setAttribute('aria-labelledby','mboxh')}else $('modal').removeAttribute('aria-labelledby');$('mbox').querySelector('button:not(.mx),input,textarea')?.focus({preventScroll:true});$('modal').scrollTop=0}
let CHAIN=false;
function close(){$('modal').classList.remove('open');render();save();setTimeout(CHAIN?afterMonth:showQueue,50)}
// v7.4: close button (top-right). Decisions are postponed, never skipped: they wait on the Dashboard and must be made before the month ends.
function mxDo(){const q=x=>$('mbox').querySelector(x);if(!$('modal').classList.contains('open'))return;
 if(q('#sNext,#pNext,#sGo')&&!S.profile){SETUPP=null;S.draftPlan=null;$('modal').classList.remove('open');if(SLOTBACK){const n=SLOTBACK;SLOTBACK=0;return slotLoad(n,1)}return go('title')}
 if(M&&$('chat'))return endMeet();
 if(M)M=null; // the meeting was covered by another pop-up: Esc closes that one, not the meeting (review flows #9)
 if(q('[data-act="afterMonth"]'))return afterMonth();
 if(q('[data-act="cont"]')){const f=CONT;CONT=null;$('modal').classList.remove('open');if(f)f();return}
 if(q('[data-act="ev"]')&&S.evShown){S.evPend=S.evShown;S.evShown=null;log('เลื่อนการตัดสินใจไว้ก่อน (ต้องตัดสินใจก่อนจบเดือน)');return close()}
 if(q('[data-act="neg"]')){const d=S.deals.find(x=>x.id===S.negCur);if(d){d.negP=true;log(`ยังไม่ตอบเงื่อนไขของ ${CLIENTS[d.id].who} (ต้องตอบก่อนจบเดือน)`)}return close()}
 if(q('[data-act="annualdo"]')){S.annualPend=true;S.annualShown=false;log('เลื่อนการตั้งงบปีหน้าไว้ก่อน (ต้องตัดสินใจก่อนจบเดือน)');return close()}
 if(q('[data-act="qans"]'))QZ=null;
 close()}
function pendList(){const P=[],op=$('modal').classList.contains('open');if(!op&&S.evShown){S.evPend=S.evShown;S.evShown=null}if(!op&&S.annualShown){S.annualPend=true;S.annualShown=false}if(S.evPend)P.push(['ev','']);(S.deals||[]).filter(d=>(d.negP||d.negS&&!op)&&d.stage==='proposed').forEach(d=>P.push(['neg',d.id]));if(S.annualPend)P.push(['annual',''] );return P}
function pendOpen(k,id){if(k==='ev'){const e=S.evPend;if(!e)return;S.evPend=null;S.event=e;return runEvent()}
 if(k==='neg'){const d=S.deals.find(x=>x.id===id&&x.stage==='proposed');if(d)return negModal(d);return}
 if(k==='annual'){S.annualPend=false;return annualReview()}}
function pendGuard(){const P=pendList();if(!P.length)return false;toast('มีเรื่องที่เลื่อนไว้ ต้องตัดสินใจก่อนจบเดือน');pendOpen(...P[0]);return true}
function toast(t){uiToast(t);render()}
// cardHTML: src/ui/modals.tsx (LearningCard)
function showQueue(){
 if($('modal').classList.contains('open')||!S.queue.length)return;
 if(cardCap())return;S.cardN.n++;const id=S.queue.shift();if(!S.cards.includes(id))S.cards.push(id);
 modal('',{k:'unlock',id,more:S.queue.length});
}

