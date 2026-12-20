// ---------- modal ----------
let MFOCUS=null;
function modal(html){if(!$('modal').classList.contains('open'))MFOCUS=document.activeElement;$('mbox').innerHTML=`<button class="mx" data-act="mx" aria-label="ปิดหน้าต่างนี้" title="ปิด (Esc)">✕</button>`+html;$('modal').classList.add('open');const h=$('mbox').querySelector('h2');if(h){h.id='mboxh';$('modal').setAttribute('aria-labelledby','mboxh')}else $('modal').removeAttribute('aria-labelledby');$('mbox').querySelector('button:not(.mx),input,textarea')?.focus()}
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
function cardHTML(id){const c=CARDS[id];return `<h3>${esc(c.t)}</h3><div class="card"><h4>ทฤษฎี</h4><p>${esc(c.th)}</p></div><div class="card" style="border-color:var(--teal)"><h4 style="color:var(--teal)">Real-life Example</h4><p>${esc(c.ex)}</p>${c.src?`<p class="note"><a href="${esc(c.src)}" target="_blank" rel="noopener">แหล่งที่มา</a></p>`:''}</div><div class="card" style="border-color:var(--grn)"><h4 style="color:var(--grn)">เอาไปใช้พรุ่งนี้</h4><p>${esc(c.use)}</p></div>`}
function showQueue(){
 if($('modal').classList.contains('open')||!S.queue.length)return;
 if(cardCap())return;S.cardN.n++;const id=S.queue.shift();if(!S.cards.includes(id))S.cards.push(id);
 modal(`<p class="note">Learning Moment · ปลดล็อกการ์ดใหม่${S.queue.length?` · มีอีก ${S.queue.length} ใบ`:''}</p>${cardHTML(id)}<div class="acts"><button class="pri" data-act="close">เข้าใจแล้ว</button>${S.queue.length?`<button data-act="qlater">เก็บอีก ${S.queue.length} ใบไว้อ่านในคลังความรู้</button>`:''}</div>`);
}

