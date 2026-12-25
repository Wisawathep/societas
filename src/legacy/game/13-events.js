// ---------- events ----------
function runEvent(){
 if(S.over){S.event=null;S.evPend=null;return}const e=S.event;if(!e)return;S.event=null;
 if(XEV[e.k]){const X=XEV[e.k];let h,b;try{h=X.h(e);b=X.b(e)}catch(err){return showQueue()}S.evCur=e;S.evShown=e;modal('',{k:'event',ek:e.k,mail:evMail(e,h,b),h,b,opts:X.o,card:X.card[0]});return}
 const bt=ENGINE.baseText(S,e.k,id=>CLIENTS[id]),E=bt&&{...ENGINE.EVENTS.base[e.k],...bt};
 if(!E)return;e.card=E.card;S.evShown=e;
 modal('',{k:'event',ek:e.k,mail:evMail(e,E.h,E.b),h:E.h,b:E.b,opts:E.o,card:E.card});
}
const EVQ=Object.fromEntries(Object.entries(ENGINE.EVENTS.base).map(([k,x])=>[k,x.q]));
function evChoose(k,v){S.evShown=null;
 if(XEV[k]){const X=XEV[k],e=S.evCur||{k};const sc=cxScores(k,X.q[1])[v]??1;comp(X.q[0],sc*50);X.card.forEach(learn);let out='';REPCTX=repCtxOf(k,e);REPWHY=e.h||'';try{out=X.fx[v](e)||''}catch(err){out='ตัดสินใจแล้ว'}out+=cxAfter(k,X.q[1],v);S.evCur=null;log(out);evMailDone(out);
  modal('',{k:'evResult',out,sc:mode()!=='blind'?sc:null});save();return}
 {REPCTX=repCtxOf(k,S.evCur||{});REPWHY='';const q=EVQ[k];if(q){let sc=cxScores(k,q[1])[v]??1;S.cxNote=cxAfter(k,q[1],v);if(k==='late'&&v==='fact'&&S.cash<outflow())sc=2;comp(q[0],sc*50);S.evq=sc}}
 let out=ENGINE.baseEvent(S,k,v,XENV);
 if(S.cxNote){out=(out||'ตัดสินใจแล้ว')+S.cxNote;S.cxNote=null}log(out||'ตัดสินใจแล้ว');evMailDone(out||'ตัดสินใจแล้ว');const evq=S.evq;S.evq=null;modal('',{k:'evResult',out:out||'ตัดสินใจแล้ว',sc:evq!=null&&mode()!=='blind'?evq:null});
}

