// ---------- screens ----------
let VIEW='title';
const VIEWS=['hq','achieve','inbox','sales','projects','meeting','team','company','strategy','finance','learn','docs','log','codex','howto'];
function go(v){
 if(SSON){SSON=false;SSOV=null;$('v-side').hidden=true} // the CEO game and Side Story never show together (review flows #5)
 if(!VIEWS.includes(v))v='title';if(!S.profile&&!['codex','howto'].includes(v))v='title';
 VIEW=v;menuOpen(false);mailPop(false);const nb=document.querySelector('#nav [data-go="'+v+'"]');$('crumb').textContent=v==='inbox'?'อีเมล':nb?nb.firstChild.textContent.trim():'';$('v-title').hidden=v!=='title';$('game').hidden=v==='title';
 VIEWS.forEach(x=>$('v-'+x).classList.toggle('on',x===v));
 document.querySelectorAll('#nav [data-go]').forEach(b=>{b.classList.toggle('cur',b.dataset.go===v);b.setAttribute('aria-current',b.dataset.go===v?'page':'false')});
 if(location.hash.slice(1)!==v){try{history[S.profile&&VIEW!=='title'?'pushState':'replaceState'](null,'','#'+v)}catch(e){location.hash=v}} // Back moves between pages (review flows #13)
 render();window.scrollTo(0,0);if(v==='finance')learn('pnl');if(v==='log')loadMeets();if(v!=='title')showQueue();
}
addEventListener('hashchange',()=>go(location.hash.slice(1)));
function renderView(){if(VIEW==='achieve')checkAch();if(VIEW==='sales'&&S.profile)syncV6();if(VIEW==='docs'&&S.profile)syncV6();if(VIEW==='finance'&&S.profile)syncV6();if(VIEW==='strategy'&&S.profile)syncV6();if(VIEW==='finance'&&S.profile)learn('forecast');}
// The title menu is React now (src/ui/TitleMenu.tsx). Callers outside render() (slot load/delete) publish so it redraws.
function renderTitle(){BRIDGE.publish(S)}
// Portraits (bust silhouettes, looks per role/client/executive) are src/ui/portrait.ts + src/content/portraits.json.
const {hsh,portrait,PLOOK,CLOOK,EXL}=UI;
function clientAv(id,w,h){return UI.clientAv(CLIENTS[id],id,w,h)}
const ceoLook=()=>UI.ceoLook(COLORS[S.profile&&S.profile.color]||'var(--hot)');
// Office cards, executive avatars and the client-meeting scene are React (src/ui/Portraits.tsx).
// ---- cut-in for big moments ----
const CQ=[];let CT=null;
function cutin(kind,title,sub){if(CQ.length>=3)return;CQ.push([kind,title,sub]);if(!CT)nextCut()}
function nextCut(){const el=$('cutin');if(!el)return;const x=CQ.shift();if(!x){el.hidden=true;CT=null;return}const [k,t,s]=x;
 const A={win:{arm:'fist'},gov:{arm:'fist'},deliver:{arm:'thumb'},lose:{arm:'facepalm',tilt:8},broke:{tilt:20,anim:'sad'},hire:{arm:'shake'}}[k]||{};
 el.className='cutin '+k;el.innerHTML=`<div class="cband"><div class="cfig">${portrait(Object.assign({anim:'none'},ceoLook(),A))}${k==='hire'?`<span class="cfig2">${portrait({hair:'bob',bacc:['collar'],arm:'shake',flip:1,anim:'none'})}</span>`:''}</div><div class="ctext"><b>${esc(t)}</b>${s?`<span>${esc(s)}</span>`:''}</div></div>`;el.hidden=false;
 CT=setTimeout(nextCut,matchMedia('(prefers-reduced-motion: reduce)').matches?1300:2100)}
let LSTG=null;
function watchCut(){if(!S.profile){LSTG=null;return}const cur={};S.deals.forEach(d=>cur[d.id]=d.stage+'|'+(d.doneM||''));const team=S.team.map(p=>p.id).join(',');
 if(!LSTG){LSTG={d:cur,t:team,o:S.over};return}
 S.deals.forEach(d=>{const was=LSTG.d[d.id],c=CLIENTS[d.id]||{};if(was===undefined)return;const [ws,wm]=was.split('|');
  if(d.stage==='won'&&ws!=='won')cutin(String(c.type).startsWith('gov')?'gov':'win',String(c.type).startsWith('gov')?'ชนะประมูล!':'ปิดดีลได้!',projName(d.id));
  else if(d.stage==='lost'&&ws!=='lost'&&!d.nogo)cutin('lose','ไม่ได้งาน',projName(d.id));
  if(d.doneM&&!wm)cutin('deliver','ส่งมอบครบ!',projName(d.id))});
 const nt=S.team.filter(p=>!LSTG.t.split(',').includes(String(p.id)));if(nt.length&&S.month>1)cutin('hire','ยินดีต้อนรับ',nt.map(p=>p.n).join(', '));
 if(S.over&&!LSTG.o&&S.cash<0)cutin('broke','เงินสดหมด','บริษัทจ่ายเงินเดือนไม่ได้');
 LSTG={d:cur,t:team,o:S.over}}
