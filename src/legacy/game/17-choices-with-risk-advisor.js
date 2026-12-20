// ---------- choices with risk + advisor ----------
const RISK={'ต่ำ':'lo','กลาง':'md','สูง':'hi'};
const mode=()=>(S.profile&&S.profile.mode)||'guided';
const plan=()=>(S.plans&&S.plans[S.plans.length-1])||{strat:'diff',gm:40,rev:400000,v:1};
const seg=c=>c.type.startsWith('gov')?'gov':c.type;
const comp=(k,v)=>{S.comp=S.comp||{};const c=S.comp[k]||[0,0];S.comp[k]=[c[0]+clamp(v,0,100),c[1]+1]};
const compV=k=>{const c=(S.comp||{})[k];return c&&c[1]?Math.round(c[0]/c[1]):null};
function compHTML(){return Object.entries(COMP).map(([k,t])=>{const v=compV(k);return `<div class="rbar"><span>${t}</span><i style="width:${v||0}%;background:${v==null?'#444':v<50?'var(--red)':v<70?'var(--yel)':'var(--grn)'}"></i><span>${v==null?'-':v}</span></div>`}).join('')+'<p class="note">คะแนนมาจากกระบวนการตัดสินใจ ไม่ใช่ว่าได้งานหรือกำไรหรือไม่</p>'}
const DIMS=['เข้าใจปัญหา','หาข้อมูลพอ','ผลกระทบการเงิน','ประเมินความเสี่ยง','อธิบายเหตุผลได้'];
function evalDec(kind,title,sc,why){const dims=DIMS.map((n,i)=>[n,sc[i][0],sc[i][1]]),score=Math.round(dims.reduce((a,x)=>a+x[1],0)/10*100);
 S.dlog=S.dlog||[];const e={m:S.month,kind,title,dims,why:String(why||'').slice(0,300),score};S.dlog.unshift(e);S.dlog=S.dlog.slice(0,60);comp('dec',score);learn('decision');return e}
function evalHTML(e){return `<p class="note">สะท้อนการตัดสินใจ · ประเมินจากกระบวนการคิด ไม่ใช่ผลลัพธ์</p><h2><span class="ptitle">${esc(e.title)}</span></h2><table>${e.dims.map(([n,v,t])=>`<tr><td><b>${n}</b><br><span class="note">${esc(t)}</span></td><td style="white-space:nowrap;color:${v===2?'var(--grn)':v===1?'var(--yel)':'var(--red)'}">${'●'.repeat(v)}${'○'.repeat(2-v)}</td></tr>`).join('')}</table><p>คะแนนกระบวนการ <b>${e.score}/100</b>${e.why?` · เหตุผลของคุณ: "${esc(e.why)}"`:' · คุณไม่ได้เขียนเหตุผลไว้'}</p><p class="note">ผลที่จะออกมาต่อจากนี้มีโชคปนอยู่ การตัดสินใจที่ดีอาจออกผลร้ายได้ และกลับกัน</p>`}
let CONT=null;
function reflect(e,then){if(mode()==='blind'){then();return}CONT=then;modal(evalHTML(e)+`<button class="pri" data-act="cont">ดูผลลัพธ์</button>`)}
// project status (Earned Value)
function pstat(d,truth){const p=d.proj;if(p.done>=p.effort)return{s:'Completed',c:'ok'};if(d.paused)return{s:'On Hold',c:'warn'};
 const el=S.month-(p.start||d.wonM||S.month),pv=Math.min(1,el/(p.planM||3))*p.effort;if(pv<=0)return{s:'Not Started',c:'',spi:null};
 const spi=p.done/pv,lv=spi>=.95?0:spi>=.8?1:2,known=truth||d.audit===S.month||S.team.some(x=>x.as===d.id&&x.r==='Project Manager (PM)'),shown=known?lv:Math.max(0,lv-1);
 return{s:['On Track','At Risk','Delayed'][shown],c:['ok','warn','bad'][shown],spi:known?spi:null,known,real:lv}}
// cash flow forecast
function forecast(n=6){const rows=[],est=[];
 actDeals().forEach(d=>{const p=d.proj,c=CLIENTS[d.id],v=Math.max(.5,projV(d)),t=TERMS[d.term]||{m:.4,f:.3},w=c.type.startsWith('gov')?CFG.WHT_GOV:CFG.WHT_PRIVATE;
  (c.type==='gov'?[[.33,.3],[.66,.4],[1,.3]]:[[.5,t.m],[1,t.f]]).forEach(([th,pct],i)=>{if(!pct||(p.ms||[]).includes(i))return;const mo=Math.ceil(Math.max(0,th*p.effort-p.done)/v);est.push({m:S.month+Math.max(0,mo-1)+(c.pay||1),a:ENGINE.netPrice(d.price,c)*pct*(1-w+CFG.VAT)})})});
 let cash=S.cash,vatNext=S.vatPrev||0;
 for(let i=0;i<n;i++){const m=S.month+i;
  const rin=S.recv.filter(r=>i===0?r.m<=m:r.m===m).reduce((a,r)=>a+r.a+(r.v||0),0),ein=est.filter(e=>e.m===m).reduce((a,e)=>a+e.a,0),mai=(S.ma||[]).filter(x=>x.fee>0&&x.until>=m-1&&m>S.month).reduce((a,x)=>a+x.fee*(1-CFG.WHT_PRIVATE+CFG.VAT),0);
  const vatIn=S.recv.filter(r=>i===0?r.m<=m:r.m===m).reduce((a,r)=>a+(r.v||0),0)+ein*CFG.VAT/(1+CFG.VAT);
  const out=outflow()+vatNext;vatNext=vatIn;cash+=rin+ein+mai-out;rows.push({m,rin:rin+mai,ein,out,end:cash})}
 return rows}
function fcHTML(){const F=forecast(),neg=F.find(r=>r.end<0),mx=Math.max(1,...F.map(r=>Math.abs(r.end)));
 return `<table><tr><td>เดือน</td><td>เงินเข้าที่แน่นอน</td><td>เงินเข้าที่คาดการณ์*</td><td>เงินออก</td><td>เงินสดปลายเดือน</td></tr>${F.map(r=>`<tr><td>${r.m}</td><td>${B(r.rin)}</td><td>${B(r.ein)}</td><td>${B(-r.out)}</td><td class="${r.end<0?'bad':''}"><b>${B(r.end)}</b><div class="bar"><i style="width:${Math.abs(r.end)/mx*100}%;background:${r.end<0?'var(--red)':'var(--grn)'}"></i></div></td></tr>`).join('')}</table>
 <p class="note">* คาดการณ์จากความเร็วทีมตอนนี้ว่าจะส่งงวดได้เมื่อไหร่ บวกเวลาตรวจรับและจ่ายเงิน ถ้าตรวจรับไม่ผ่านหรือลูกค้าจ่ายช้า เงินจะเลื่อน · ยังไม่รวมงานใหม่ที่ยังไม่ได้เซ็น</p>
 ${neg?`<p class="bad"><b>คาดว่าเงินสดจะติดลบในเดือน ${neg.m}</b> ถ้าไม่มีเงินเข้าเพิ่มหรือลดค่าใช้จ่าย</p>`:'<p class="ok">6 เดือนข้างหน้าเงินสดไม่ติดลบตามสมมติฐานนี้</p>'}`}

