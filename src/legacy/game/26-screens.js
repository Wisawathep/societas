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
// Cut-ins for big moments are React (src/ui/CutIn.tsx); render() hands it the state to diff.
function watchCut(){UI.watchCut(S,id=>(CLIENTS[id]||{}).type,projName,ceoLook().tie)}
