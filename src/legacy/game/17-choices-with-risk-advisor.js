// ---------- choices with risk + advisor ----------
const RISK={'ต่ำ':'lo','กลาง':'md','สูง':'hi'};
const mode=()=>(S.profile&&S.profile.mode)||'guided';
const plan=()=>(S.plans&&S.plans[S.plans.length-1])||{strat:'diff',gm:40,rev:400000,v:1};
const seg=c=>c.type.startsWith('gov')?'gov':c.type;
const comp=(k,v)=>{S.comp=S.comp||{};const c=S.comp[k]||[0,0];S.comp[k]=[c[0]+clamp(v,0,100),c[1]+1]};
const compV=k=>{const c=(S.comp||{})[k];return c&&c[1]?Math.round(c[0]/c[1]):null};
// compHTML: src/ui/Panels.tsx (CompetencyBars)
const DIMS=['เข้าใจปัญหา','หาข้อมูลพอ','ผลกระทบการเงิน','ประเมินความเสี่ยง','อธิบายเหตุผลได้'];
function evalDec(kind,title,sc,why){const dims=DIMS.map((n,i)=>[n,sc[i][0],sc[i][1]]),score=Math.round(dims.reduce((a,x)=>a+x[1],0)/10*100);
 S.dlog=S.dlog||[];const e={m:S.month,kind,title,dims,why:String(why||'').slice(0,300),score};S.dlog.unshift(e);S.dlog=S.dlog.slice(0,60);comp('dec',score);learn('decision');return e}
// the reflection pop-up is a React view (src/ui/modals.tsx reflect)
let CONT=null;
function reflect(e,then){if(mode()==='blind'){then();return}CONT=then;modal('',{k:'reflect',title:e.title,dims:e.dims,score:e.score,why:e.why})}
// project status (Earned Value)
function pstat(d,truth){const p=d.proj;if(d.termd)return{s:'ยุติแล้ว',c:'bad'};if(p.done>=p.effort)return{s:'Completed',c:'ok'};if(d.paused)return{s:'On Hold',c:'warn'};
 const el=S.month-(p.start||d.wonM||S.month),pv=Math.min(1,el/(p.planM||3))*p.effort;if(pv<=0)return{s:'Not Started',c:'',spi:null};
 const spi=p.done/pv,lv=spi>=.95?0:spi>=.8?1:2,known=truth||ENGINE.projectKnown(S,d),shown=known?lv:Math.max(0,lv-1);
 return{s:['On Track','At Risk','Delayed'][shown],c:['ok','warn','bad'][shown],spi:known?spi:null,known,real:lv}}
// cash flow forecast
const forecast=(n=6)=>ENGINE.cashForecast(S,n,id=>CLIENTS[id]);
// fcHTML: src/ui/Panels.tsx (ForecastTable)

