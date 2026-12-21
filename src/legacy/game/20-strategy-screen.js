// ===== strategy screen =====
// renderStrategy() is React now (src/ui/Strategy.tsx)
function replan(){const cur=plan();if(S.ap<2&&S.freeReplan!==S.month)return toast('แต้มเวลาไม่พอเดือนนี้');learn('variance');
 modal('',{k:'replan',v:cur.v+1,plan:cur,strats:Object.entries(STRAT).map(([k,o])=>[k,o.t,o.d])})}
// the plan form is React (src/ui/Setup.tsx PlanForm, in the replan and setup pop-ups)
const readPlan=()=>({strat:document.querySelector('input[name=pStrat]:checked').value,gm:clamp(+$('pGm').value||0,0,80),rev:Math.max(0,+$('pRev').value||0),swot:{s:$('sws').value.trim(),w:$('sww').value.trim(),o:$('swo').value.trim(),t:$('swt').value.trim()}});
function replanDo(){const why=$('rpWhy').value.trim();if(why.length<5)return toast('เขียนเหตุผลของการปรับแผนก่อน');if(S.freeReplan===S.month)S.freeReplan=null;else if(!spend(2))return;const x=readPlan(),cur=plan();
 S.plans.push({...x,v:cur.v+1,m:S.month,reason:why});comp('strat',S.hist.length>=2&&why.length>=20?85:why.length>=20?65:45);log(`ปรับแผนกลยุทธ์เป็นฉบับที่ ${cur.v+1}: ${why.slice(0,60)}`);close()}

