// ===== strategy screen =====
// renderStrategy() is React now (src/ui/Strategy.tsx)
function replan(){const cur=plan();if(S.ap<2&&S.freeReplan!==S.month)return toast('แต้มเวลาไม่พอเดือนนี้');learn('variance');
 modal('',{k:'replan',v:cur.v+1,plan:cur,strats:Object.entries(STRAT).map(([k,o])=>[k,o.t,o.d])})}
// planForm: the setup wizard's plan step (the replan pop-up draws src/ui/modals.tsx PlanForm)
function planForm(x){return `<h3>กลยุทธ์การแข่งขัน</h3><div class="choices">${Object.entries(STRAT).map(([k,o])=>`<label><input type="radio" name="pStrat" value="${k}" ${k===x.strat?'checked':''}><b>${esc(o.t)}</b><span>${esc(o.d)}</span></label>`).join('')}</div>
 <div class="grid2"><div><label for="pGm">เป้ากำไรขั้นต้น (%) <span class="note">คิดจากต้นทุนตรงของโครงการ ต้องพอจ่ายค่าออฟฟิศ คนว่าง และเหลือกำไร บริษัทบริการไอทีส่วนใหญ่อยู่ราว 30-50%</span></label><input id="pGm" type="number" min="0" max="80" value="${x.gm}"></div><div><label for="pRev">เป้ารายได้ต่อเดือน (บาท)</label><input id="pRev" type="number" step="50000" value="${x.rev}"></div></div>
 <h3>SWOT</h3><div class="grid2">${[['s','จุดแข็ง (Strengths)','เช่น ทีมเขียนระบบเร็ว'],['w','จุดอ่อน (Weaknesses)','เช่น ยังไม่มีผลงานรัฐ'],['o','โอกาส (Opportunities)','เช่น SME ย้ายจาก Excel'],['t','อุปสรรค (Threats)','เช่น คู่แข่งตัดราคา']].map(([k,n,ph])=>`<div><label for="sw${k}">${n}</label><textarea id="sw${k}" rows="2" placeholder="${ph}">${esc((x.swot||{})[k]||'')}</textarea></div>`).join('')}</div>`}
const readPlan=()=>({strat:document.querySelector('input[name=pStrat]:checked').value,gm:clamp(+$('pGm').value||0,0,80),rev:Math.max(0,+$('pRev').value||0),swot:{s:$('sws').value.trim(),w:$('sww').value.trim(),o:$('swo').value.trim(),t:$('swt').value.trim()}});
function replanDo(){const why=$('rpWhy').value.trim();if(why.length<5)return toast('เขียนเหตุผลของการปรับแผนก่อน');if(S.freeReplan===S.month)S.freeReplan=null;else if(!spend(2))return;const x=readPlan(),cur=plan();
 S.plans.push({...x,v:cur.v+1,m:S.month,reason:why});comp('strat',S.hist.length>=2&&why.length>=20?85:why.length>=20?65:45);log(`ปรับแผนกลยุทธ์เป็นฉบับที่ ${cur.v+1}: ${why.slice(0,60)}`);close()}

