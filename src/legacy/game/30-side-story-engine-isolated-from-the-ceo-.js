// ===== Side Story engine: isolated from the CEO game (own state SS, own save doc saves/side, own overlay) =====
let SS={v:1,best:{},cards:[],cur:null,runs:0},SSL=false,SSON=false,SSV={v:'home',r:null},SSOV=null;
const SR=ENGINE.side; // Side Story chapter rules live in src/engine/side.ts
let SSRDY=false,SSERR=false,SIMOK=0; // SIMOK: end-week warning shown; the next click ends the week (until the screen redraws)
const ssPut=SAVES.queued(async()=>db.doc('saves/side').set({state:JSON.stringify(SS),at:Date.now()}),UI.sideSaved);
function ssSave(){if(db&&SSRDY)ssPut()}
async function ssLoad(){if(!db){SSRDY=true;return}if(SSL)return;SSL=true;SSERR=false;
 // a failed read is not an empty save: stay read-only until it works (review 2026-12-22 F3)
 try{const s=await SAVES.readDoc(db,'saves/side');if(s==='err')throw s;if(s.exists){const L=JSON.parse(s.data().state);if(L&&L.v===1){SS=L;SS.cards=SS.cards||[];SS.best=SS.best||{}}}}catch(e){SSL=false;SSERR=true;if(SSON)ssRender();return}SSRDY=true;if(SSON)ssRender()}
function openSide(){$('modal').classList.remove('open');UI.advClose();SSON=true;$('v-title').hidden=true;$('game').hidden=true;$('v-side').hidden=false;SSV={v:'home',r:null};ssLoad();ssRender();scrollTo(0,0)}
function exitSide(){SSON=false;SSOV=null;$('v-side').hidden=true;go('title')}
function ssStart(id){const C=SSCH[id];
 SS.cur=SR.startRun(id,C);SS.runs=(SS.runs||0)+1;SSV={v:'play',r:C.role};ssSave();ssRender();scrollTo(0,0)}
function ssProbe(pid){const R=SS.cur,r=SR.probe(R,SSCH[R.ch],pid);if(r==='skip')return;if(r==='time')return ssToast('เวลาสืบข้อมูลไม่พอ');ssSave();ssRender()}
function ssPick(n){const R=SS.cur,r=SR.pick(R,SSCH[R.ch],n);if(!r.ok)return;
 if(r.card&&!SS.cards.includes(r.card))SS.cards.push(r.card);ssSave();ssRender()}
function ssNext(){const R=SS.cur;if(SR.next(R,SSCH[R.ch])==='end'){ssFinish();return}ssSave();ssRender();scrollTo(0,0)}
const ssOpts=SR.visibleOptions;
function ssFinish(){const R=SS.cur,C=SSCH[R.ch];SR.finish(SS,C,Date.now());
 SSV={v:'end',r:C.role};ssSave();ssRender();scrollTo(0,0)}
function ssToast(t){UI.sideToast(t)}
function ssStyle(r){const R=SSR[r];return R?`--hot:${R.c};--acc:${R.c};--acck:${R.k}`:''}
// The Side Story screens are React (src/ui/side/SideStory.tsx); ssRender publishes a snapshot.
function ssRender(){if(!SSON)return;SIMOK=0;const el=$('v-side');Object.keys(SSCH).forEach(k=>SSCH[k].id=k);
 if(SSV.v==='sim'){if(!SIM)SIM=SS.sim;if(!SIM)SSV={v:'home',r:null}}
 if(SSV.v==='simend'){if(SS.simLast)SIM=SS.simLast;else SSV={v:'home',r:null}}
 const r=SSV.v==='home'?null:SSV.r;el.setAttribute('style',r?ssStyle(r):'');
 UI.sidePublish({SS,err:SSERR,view:SSV,ov:SSOV,ch:SSCH,roles:SSR,order:SSORDER,sims:typeof SIMS==='undefined'?{}:SIMS,sim:typeof SIM==='undefined'?undefined:{S:SIM,tab:SIMT,res:SIMR,acts:SACT}})}
document.addEventListener('click',e=>{const t=e.target.closest('[data-ss]');if(!t)return;const a=t.dataset.ss,id=t.dataset.id;
 if(a==='open')return openSide();if(!SSON)return;if(a==='retry'){ssLoad();return ssRender()}if(!SSRDY&&!['exit','home','card','ovclose'].includes(a))return; // review flows #19: wait for saves/side
 if(a==='exit')return exitSide();
 if(a==='home'){SSV={v:'home',r:null};SSOV=null;ssRender();return scrollTo(0,0)}
 if(a==='role'){SSV={v:'role',r:t.dataset.r};ssRender();return scrollTo(0,0)}
 if(a==='start')return ssStart(id);
 if(a==='resume'){if(!SS.cur)return;SSV={v:'play',r:SSCH[SS.cur.ch].role};ssRender();return scrollTo(0,0)}
 if(a==='go'){SS.cur.ph='scene';ssSave();ssRender();return scrollTo(0,0)}
 if(a==='probe')return ssProbe(id);
 if(a==='map'){SR.drawMap(SS.cur,SSCH[SS.cur.ch],t.dataset.o.split(',').map(Number),+t.dataset.w);ssSave();return ssRender()}
 if(a==='pick')return ssPick(+t.dataset.n);
 if(a==='next')return ssNext();
 if(a==='card'){SSOV=id;ssRender();return}
 if(a==='ovclose'){SSOV=null;ssRender();return}});
document.addEventListener('keydown',e=>{if(SSON&&SSOV&&e.key==='Escape'){SSOV=null;ssRender()}});

