// ---------- render ----------
let SBAP=null;
// Sidebar CEO bar texts and time-point pips are React (src/ui/Chrome.tsx); the portrait and the bump animation stay here.
function sbarRender(){if(!$('sbYM')||!S.profile)return;
 const ap=document.querySelector('.ceop .sbap');const pk=S.profile.name+'|'+S.profile.color;if($('ceoPor').dataset.k!==pk){$('ceoPor').dataset.k=pk;$('ceoPor').innerHTML=portrait(Object.assign({anim:'idle',d:'-2s'},ceoLook()))}ap.setAttribute('aria-label',`แต้มเวลา CEO เหลือ ${S.ap} จาก ${CFG.AP}`);document.querySelector('.ceop').classList.toggle('low',S.ap<=2);if(SBAP!==null&&SBAP!==S.ap){ap.classList.remove('bump');void ap.offsetWidth;ap.classList.add('bump')}SBAP=S.ap}
// consts from later files (e.g. plan) must be wrapped in arrows: they are not initialised yet here
BRIDGE.provide({avatar,projName,clientAv,client:id=>CLIENTS[id],viewP,pstat,view:()=>VIEW,focus:id=>FOCUS[id],color:id=>COLORS[id],repHTML,competencies:()=>Object.entries(COMP).map(([k,t])=>[k,t,compV(k)]),achCard,achs:()=>ACH,achPts,forecast:()=>forecast(),planGm:()=>plan().gm,mailSel:()=>MSEL,pcHTML,achFilter:()=>AFILT,learnScores:()=>({lg:lgScores(),acumen:acumen(),finlit:finlit(),blind:blindSpots(),quizAcc:qAcc()}),outcV:k=>outcV(k),lgSVG,plan:()=>plan(),strat:id=>STRAT[id].t,modeLabel:()=>MODES[mode()].t,mode:()=>mode(),probeShown:k=>!!probeBtn(k),bi:()=>({SEGN,RIVALS,FF,GROWTH}),vrioRows:()=>vrioRows(),bsData:()=>bsData(),reqHTML,wPipe:()=>wPipe(),sigSum:(k,n)=>sigSum(k,n),projV:d=>projV(d),knownP:d=>knownP(d),cpiK:d=>cpiK(d),gmK:d=>gmK(d),hasQA:d=>hasQA(d),teamV:()=>teamV(),costPt:()=>costPt(),decisions:()=>decisions(),risks:()=>risks(),bottleneck:()=>bottleneck(),rrDone:c=>rrDone(c),rrTransfer:c=>!!RRT[c],dashFin:()=>dashFinData(),hasCard:id=>!!CARDS[id],execReports:()=>execReports(),execAv:r=>execAv(r),directives:()=>({dirs:DIRS,sel:dirSel()}),askExec:(r,q)=>askExec(r,q),ai:()=>!!sample,pState:p=>pState(p),pstLabel:k=>PST[k][0],pcard:(p,i)=>pcard(p,i),titleInfo:()=>({booted:BOOTED,db:!!db,slots:Object.values(SLOTS).filter(x=>x&&!x.err).length,nSlot:NSLOT,len:LEN(),nCards:Object.keys(CARDS).length})});
function render(){try{cityHQ()}catch(e){}
 sbarRender(); // HQ panels are React screens (src/ui/*.tsx), drawn at BRIDGE.publish below
 $('nCards').textContent=S.cards.length;syncV6();checkAch();watchCut();if(S.profile)$('nAch').textContent=Object.keys(S.ach||{}).length+'/'+ACH.length;if($('nMail')){const un=(S.mail||[]).filter(x=>!x.read).length;$('nMail').textContent=un||'';$('bMail').setAttribute('aria-label','อีเมล'+(un?' '+un+' ฉบับยังไม่อ่าน':''))} // mail popover is React, redrawn at publish
 if(S.profile){const P=S.profile;$('coTitle').textContent=P.name;$('coTitle').style.boxShadow='8px 8px 0 '+COLORS[P.color];$('coname').textContent=`CEO ${CEO_BG[P.ceo].t} · ถนัด${FOCUS[P.focus].t} · ${OFFICE[P.office].t} · ทีม ${S.team.length} คน`+(S.equity?` · นักลงทุนถือหุ้น ${Math.round(S.equity*100)}%`:'')+(S.loan>0?` · หนี้ครอบครัว ${B(S.loan)}`:'')}
 if($('noDb'))$('noDb').hidden=!(BOOTED&&!db&&S.profile); // review flows #18
 $('aOD').disabled=S.od&&!(S.odCollat>0);$('aOD').textContent=S.od&&S.odCollat>0?'ปิดวงเงิน OD รับเงินฝากค้ำคืน':'ขอวงเงิน OD (1)';$('aFree').disabled=S.freeUsed;$('aLead').disabled=S.prospect===S.month||S.over;$('aMentor').disabled=S.mentorM===S.month||S.over;$('aLead2').disabled=$('aLead').disabled;
 const act=actDeals();
 act.forEach(viewP); // draws the hidden report bias here, as before; deals and projects are React (src/ui/Deals.tsx)
 if(VIEW==='inbox'&&S.profile){syncV6();const M=S.mail||[],sel=M.find(x=>x.id===MSEL)||M[0];if(sel)sel.read=true} // inbox screen is React (src/ui/Docs.tsx)
 if(VIEW==='hq'&&S.profile)pendList(); // dashboard decisions read it; it may move a shown event to pending (as legacy renderDash did)
 BRIDGE.publish(S); // React screens (src/ui) re-render from here; the event log is one of them
 $('game').classList.toggle('noco',!S.profile);
 renderView(); // title menu is ReactrenderAdvisor();
 $('bEnd').disabled=S.over;
 $('overBar').hidden=!S.over; // its content is React (src/ui/Status.tsx)
}

