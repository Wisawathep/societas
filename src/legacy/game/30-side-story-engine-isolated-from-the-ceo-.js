// ===== Side Story engine: isolated from the CEO game (own state SS, own save doc saves/side, own overlay) =====
let SS={v:1,best:{},cards:[],cur:null,runs:0},SSL=false,SSON=false,SSV={v:'home',r:null},SSOV=null;
const ssCh=r=>Object.values(SSCH).filter(c=>c.role===r);
const ssSims=r=>Object.values(typeof SIMS==='undefined'?{}:SIMS).filter(c=>c.role===r);
const ssAll=r=>{const o={};ssSims(r).forEach(c=>Object.assign(o,c.cards));ssCh(r).forEach(c=>Object.assign(o,c.cards));return o};
const ssCard=id=>{for(const c of Object.values(SSCH).concat(Object.values(typeof SIMS==='undefined'?{}:SIMS)))if(c.cards[id])return c.cards[id];return null};
const SR=ENGINE.side; // Side Story chapter rules live in src/engine/side.ts
const ssGrade=SR.grade;
let SSRDY=false;
function ssSave(){if(db&&!SSRDY)return;try{if(db)db.doc('saves/side').set({state:JSON.stringify(SS),at:Date.now()})}catch(e){}}
async function ssLoad(){if(SSL||!db){SSRDY=true;return}SSL=true;try{const s=await db.doc('saves/side').get();if(s.exists){const L=JSON.parse(s.data().state);if(L&&L.v===1){SS=L;SS.cards=SS.cards||[];SS.best=SS.best||{}}}}catch(e){}SSRDY=true;if(SSON)ssRender()}
function openSide(){$('modal').classList.remove('open');UI.advClose();SSON=true;$('v-title').hidden=true;$('game').hidden=true;$('v-side').hidden=false;SSV={v:'home',r:null};ssLoad();ssRender();scrollTo(0,0)}
function exitSide(){SSON=false;SSOV=null;$('v-side').hidden=true;go('title')}
function ssStart(id){const C=SSCH[id];
 SS.cur=SR.startRun(id,C);SS.runs=(SS.runs||0)+1;SSV={v:'play',r:C.role};ssSave();ssRender();scrollTo(0,0)}
function ssProbe(pid){const R=SS.cur,r=SR.probe(R,SSCH[R.ch],pid);if(r==='skip')return;if(r==='time')return ssToast('เวลาสืบข้อมูลไม่พอ');ssSave();ssRender()}
function ssPick(n){const R=SS.cur,r=SR.pick(R,SSCH[R.ch],n);if(!r.ok)return;
 if(r.card&&!SS.cards.includes(r.card))SS.cards.push(r.card);ssSave();ssRender()}
function ssNext(){const R=SS.cur;if(SR.next(R,SSCH[R.ch])==='end'){ssFinish();return}ssSave();ssRender();scrollTo(0,0)}
const ssOpts=SR.visibleOptions;
const ssScore=SR.score;
function ssFinish(){const R=SS.cur,C=SSCH[R.ch];SR.finish(SS,C,Date.now());
 SSV={v:'end',r:C.role};ssSave();ssRender();scrollTo(0,0)}
function ssToast(t){UI.sideToast(t)}
function ssPor(look,o){o=Object.assign({},o||{});const L=PLOOK[look]?PLOOK[look][o.alt?1:0]:CLOOK[look]?CLOOK[look][0]:EXL[look]||{hair:'short',bacc:['collar']};if(o.flip)o.flip=L.flip?0:1;return portrait(Object.assign({anim:'idle'},L,o))}
function ssStyle(r){const R=SSR[r];return R?`--hot:${R.c};--acc:${R.c};--acck:${R.k}`:''}
// The Side Story screens are React (src/ui/side/SideStory.tsx); ssRender publishes a snapshot.
function ssRender(){if(!SSON)return;const el=$('v-side');Object.keys(SSCH).forEach(k=>SSCH[k].id=k);
 const sim=SSV.v==='sim'?simView():SSV.v==='simbrief'?simBrief(SSV.id):SSV.v==='simend'?simEnd():null; // the BA project sim still draws HTML (step 14)
 const r=SSV.v==='home'?null:SSV.r;el.setAttribute('style',r?ssStyle(r):'');
 UI.sidePublish({SS,view:SSV,ov:SSOV,ch:SSCH,roles:SSR,order:SSORDER,sims:typeof SIMS==='undefined'?{}:SIMS,simHtml:sim==null?undefined:sim})}
document.addEventListener('click',e=>{const t=e.target.closest('[data-ss]');if(!t)return;const a=t.dataset.ss,id=t.dataset.id;
 if(a==='open')return openSide();if(!SSON)return;if(!SSRDY&&!['exit','home','card','ovclose'].includes(a))return; // review flows #19: wait for saves/side
 if(a==='exit')return exitSide();
 if(a==='home'){SSV={v:'home',r:null};SSOV=null;ssRender();return scrollTo(0,0)}
 if(a==='role'){SSV={v:'role',r:t.dataset.r};ssRender();return scrollTo(0,0)}
 if(a==='start')return ssStart(id);
 if(a==='resume'){if(!SS.cur)return;SSV={v:'play',r:SSCH[SS.cur.ch].role};ssRender();return scrollTo(0,0)}
 if(a==='go'){SS.cur.ph='scene';ssSave();ssRender();return scrollTo(0,0)}
 if(a==='probe')return ssProbe(id);
 if(a==='pick')return ssPick(+t.dataset.n);
 if(a==='next')return ssNext();
 if(a==='card'){SSOV=id;ssRender();return}
 if(a==='ovclose'){SSOV=null;ssRender();return}});
document.addEventListener('keydown',e=>{if(SSON&&SSOV&&e.key==='Escape'){SSOV=null;ssRender()}});

