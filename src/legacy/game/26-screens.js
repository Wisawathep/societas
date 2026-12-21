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
function renderView(){if(VIEW==='meeting'&&$('execx')&&!$('execx').innerHTML)$('execx').innerHTML=execScene();if(VIEW==='achieve')checkAch();if(VIEW==='sales'&&S.profile)syncV6();if(VIEW==='docs'&&S.profile)syncV6();if(VIEW==='finance'&&S.profile)syncV6();if(VIEW==='strategy'&&S.profile)syncV6();if(VIEW==='finance'&&S.profile)learn('forecast');}
// The title menu is React now (src/ui/TitleMenu.tsx). Callers outside render() (slot load/delete) publish so it redraws.
function renderTitle(){BRIDGE.publish(S)}
// Portraits (bust silhouettes, looks per role/client/executive) are src/ui/portrait.ts + src/content/portraits.json.
const {hsh,portrait,PLOOK,CLOOK,EXL,pLook}=UI;
function avatar(p,w,h){return UI.avatar(p,w,h)}
function cLook(id){return UI.cLook(CLIENTS[id],id)}
function clientAv(id,w,h){return UI.clientAv(CLIENTS[id],id,w,h)}
const ceoLook=()=>UI.ceoLook(COLORS[S.profile&&S.profile.color]||'var(--hot)');
// ---- team roster on the dashboard ----
function pState(p){const d=p.as&&S.deals.find(x=>x.id===p.as);if(p.m<45||p.leaving)return'sad';if(p.as==='train')return'train';if(p.as==='sales')return'sales';if(d)return d.proj&&d.proj.ot?'ot':'work';return'idle'}
const PST={work:['ทำโปรเจค','type'],ot:['ทำ OT','ot'],train:['ฝึกทักษะ','read'],sales:['ไปพบลูกค้า','talk'],idle:['ว่างงาน','phone'],sad:['ขวัญเสีย','sad']};
function pcard(p,i){const st=pState(p),[lab,an]=PST[st],L=pLook(p);
 return `<figure class="pcard st-${st}" title="${esc(p.n)} · ${esc(p.r)}"><span class="pst">${lab}</span>${p.h===S.month?'<span class="pnew">ใหม่</span>':''}${portrait(Object.assign({anim:an,d:-((hsh(p.n)+i*7)%30)/10+'s',sweat:st==='ot'},L,st==='sad'?{tilt:14,arm:'',lean:-3}:{}))}<figcaption><b>${esc(String(p.n).split(' ')[0])}</b><span>${esc(p.r.replace(/ \(.+\)/,''))} · ทักษะ ${p.k}/5</span><i class="pm" style="--m:${p.m}%" role="meter" aria-valuenow="${p.m}" aria-valuemin="0" aria-valuemax="100" aria-label="ขวัญกำลังใจ"></i></figcaption></figure>`}
// renderOffice() is React now (src/ui/Office.tsx); each card is still legacy pcard() HTML.
function execAv(r){return `<span class="av xp">${portrait(Object.assign({w:96,h:115,anim:r==='CTO'?'talk':'idle',d:-(r.length*.4)+'s'},EXL[r]||{}))}</span>`}
function execScene(){return ''}
// ---- client meeting: visual-novel layout ----
function meetScene(){const c=CLIENTS[M.id],L=cLook(M.id),mood=M.busy?'think':M.mood||'stand';
 const arm={think:'chin',cross:'cross'}[mood],anim={think:'idle',open:'nod',cross:'idle',stand:'idle'}[mood],tilt={open:-4,cross:-6,think:3}[mood]||0;
 const say={think:'กำลังคิด...',open:'ลูกค้าเปิดใจ เล่ามากขึ้น',cross:'ลูกค้ากอดอก ยังไม่เปิดใจ',stand:'ลูกค้ารอฟังคำถามของคุณ'}[mood];
 return `<div class="vn"><div class="vme">${portrait(Object.assign({anim:'talk'},ceoLook(),{g:'idea'}))}<b>คุณ (CEO)</b></div><div class="vcl">${portrait(Object.assign({anim,tie:'#fff'},L,{flip:L.flip?0:1},arm?{arm}:{},mood==='stand'?{}:{tilt}))}<b>${esc(String(c.who).slice(0,30))}</b><small>${esc(L.lab)}</small></div><span class="mmood ${mood}">${say}</span></div>`}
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
