// ===== Side Story engine: isolated from the CEO game (own state SS, own save doc saves/side, own overlay) =====
let SS={v:1,best:{},cards:[],cur:null,runs:0},SSL=false,SSON=false,SSV={v:'home',r:null},SSOV=null;
const ssCh=r=>Object.values(SSCH).filter(c=>c.role===r);
const ssSims=r=>Object.values(typeof SIMS==='undefined'?{}:SIMS).filter(c=>c.role===r);
const ssAll=r=>{const o={};ssSims(r).forEach(c=>Object.assign(o,c.cards));ssCh(r).forEach(c=>Object.assign(o,c.cards));return o};
const ssCard=id=>{for(const c of Object.values(SSCH).concat(Object.values(typeof SIMS==='undefined'?{}:SIMS)))if(c.cards[id])return c.cards[id];return null};
const ssGrade=s=>s>=85?'S':s>=70?'A':s>=50?'B':'C';
function ssSave(){try{if(db)db.doc('saves/side').set({state:JSON.stringify(SS),at:Date.now()})}catch(e){}}
async function ssLoad(){if(SSL||!db)return;SSL=true;try{const s=await db.doc('saves/side').get();if(s.exists){const L=JSON.parse(s.data().state);if(L&&L.v===1){SS=L;SS.cards=SS.cards||[];SS.best=SS.best||{}}}}catch(e){}if(SSON)ssRender()}
function openSide(){SSON=true;$('v-title').hidden=true;$('game').hidden=true;$('v-side').hidden=false;SSV={v:'home',r:null};ssLoad();ssRender();scrollTo(0,0)}
function exitSide(){SSON=false;SSOV=null;$('v-side').hidden=true;go('title')}
function ssStart(id){const C=SSCH[id];const m={};C.m.forEach(([k,,v])=>m[k]=v);const d={};C.dims.forEach(([k])=>d[k]=[0,0]);
 SS.cur={ch:id,t:C.time,f:[],m,d,i:0,ph:'brief',picks:[],last:null};SS.runs=(SS.runs||0)+1;SSV={v:'play',r:C.role};ssSave();ssRender();scrollTo(0,0)}
function ssProbe(pid){const R=SS.cur,C=SSCH[R.ch],p=C.probes.find(x=>x.id===pid);if(!p||R.f.includes(pid))return;if(R.t<p.c)return ssToast('เวลาสืบข้อมูลไม่พอ');R.t-=p.c;R.f.push(pid);R.newF=pid;ssSave();ssRender()}
function ssPick(n){const R=SS.cur,C=SSCH[R.ch],S0=C.sc[R.i];const vis=ssOpts(S0,R);const o=vis[n];if(!o)return;
 const b=o.need?(R.f.includes(o.need)?o.y:o.n):{};const X=Object.assign({},o,b);
 const mx={};S0.o.forEach(q=>[q,q.y||{},q.n||{}].forEach(z=>Object.entries(z.d||{}).forEach(([k,v])=>mx[k]=Math.max(mx[k]||0,v))));
 Object.entries(mx).forEach(([k,v])=>{if(!v)return;if(!R.d[k])R.d[k]=[0,0];R.d[k][1]+=v;R.d[k][0]+=Math.min((X.d||{})[k]||0,v)});
 const dm={};Object.entries(X.m||{}).forEach(([k,v])=>{const b0=R.m[k];R.m[k]=Math.max(0,Math.min(100,b0+v));dm[k]=R.m[k]-b0});
 R.picks.push({i:R.i,l:o.l,r:X.r,used:o.need&&R.f.includes(o.need)?o.need:o.show||null});R.last={l:o.l,r:X.r,dm,k:X.k||null,kn:o.need?R.f.includes(o.need):null,sh:!!o.show};R.ph='res';
 if(X.k&&!SS.cards.includes(X.k))SS.cards.push(X.k);ssSave();ssRender()}
function ssNext(){const R=SS.cur,C=SSCH[R.ch];R.i++;R.last=null;R.newF=null;if(R.i>=C.sc.length){ssFinish();return}R.ph='scene';ssSave();ssRender();scrollTo(0,0)}
function ssOpts(S0,R){return S0.o.filter(o=>!o.show||R.f.includes(o.show))}
function ssScore(R){const ds=Object.entries(R.d).filter(([,v])=>v[1]>0).map(([k,v])=>[k,Math.round(v[0]/v[1]*100)]);const proc=ds.length?Math.round(ds.reduce((a,[,v])=>a+v,0)/ds.length):0;const ms=Object.values(R.m);const out=Math.round(ms.reduce((a,v)=>a+v,0)/ms.length);return {ds,proc,out}}
function ssFinish(){const R=SS.cur,C=SSCH[R.ch],sc=ssScore(R);R.ph='end';R.sc=sc;Object.keys(C.cards).forEach(k=>{if(!SS.cards.includes(k))SS.cards.push(k)});
 const b=SS.best[R.ch];if(!b||sc.proc>b.proc)SS.best[R.ch]={proc:sc.proc,out:sc.out,g:ssGrade(sc.proc),at:Date.now()};SS.last=JSON.parse(JSON.stringify(R));SS.cur=null;SSV={v:'end',r:C.role};ssSave();ssRender();scrollTo(0,0)}
function ssToast(t){const e=$('ssToast');if(!e)return;e.textContent=t;e.hidden=false;clearTimeout(e._t);e._t=setTimeout(()=>e.hidden=true,2600)}
function ssPor(look,o){o=Object.assign({},o||{});const L=PLOOK[look]?PLOOK[look][o.alt?1:0]:CLOOK[look]?CLOOK[look][0]:EXL[look]||{hair:'short',bacc:['collar']};if(o.flip)o.flip=L.flip?0:1;return portrait(Object.assign({anim:'idle'},L,o))}
function ssStyle(r){const R=SSR[r];return R?`--hot:${R.c};--acc:${R.c};--acck:${R.k}`:''}
function ssHead(){const R=SSV.r&&SSR[SSV.r];return `<header class="ssh"><div class="wrap ssh-in"><button class="sslogo" data-ss="home" aria-label="หน้าเลือกตำแหน่ง Side Story">SOCIETAS <i>Side Story</i></button>${R?`<span class="sschip">${esc(R.n)}</span>`:''}<span class="sp"></span><button class="ib" data-ss="exit" aria-label="กลับเมนูหลัก" title="กลับเมนูหลัก"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4H6v16h8"/><path d="M10 12h10M17 9l3 3-3 3"/></svg></button></div></header>`}
function ssHome(){const cur=SS.cur&&SSCH[SS.cur.ch];
 return `<section class="ssintro"><h1>Side Story</h1><p>ลองสวมบทบาทตำแหน่งอื่นในบริษัทซอฟต์แวร์ ทุกเรื่องแยกขาดจากบริษัทในเกม CEO การตัดสินใจที่นี่ไม่มีผลกับเส้นเรื่องหลัก และแต่ละตำแหน่งก็ไม่มีผลต่อกัน</p>
 <p class="note">วิธีเล่น: แต่ละบทมีเวลาสืบข้อมูลจำกัด ข้อมูลที่สืบได้จะเปิดทางเลือกใหม่และเปลี่ยนผลของการตัดสินใจ จบบทแล้วจะได้คะแนนกระบวนการคิด ผลลัพธ์ และการ์ดความรู้ของตำแหน่งนั้น</p>
 ${SS.sim&&SIMS[SS.sim.id]?`<button class="pri ssresume" data-ss="simresume">เล่นโปรเจคต่อ: ${esc(SSR[SIMS[SS.sim.id].role].n)} · ${esc(SIMS[SS.sim.id].t)} · สัปดาห์ ${SS.sim.w}</button>`:''}${cur?`<button class="pri ssresume" data-ss="resume">เล่นต่อ: ${esc(SSR[cur.role].n)} · ${esc(cur.t)}</button>`:''}</section>
 <div class="ssgrid">${SSORDER.map(r=>{const R=SSR[r],ch=ssSims(r).concat(ssCh(r)),done=ch.filter(c=>SS.best[c.id]).length,bg=ch.map(c=>SS.best[c.id]).filter(Boolean).sort((a,b)=>b.proc-a.proc)[0];
  return `<button class="ssrole" data-ss="role" data-r="${r}" style="${ssStyle(r)}"><span class="ssband"></span><span class="sspor">${ssPor(R.look,{h:170,w:142,d:-(hsh(r)%30)/10+'s'})}</span><span class="sstx"><b>${esc(R.s)}</b><span class="ssn">${esc(R.n)}</span><small>${esc(R.tag)}</small><span class="ssmeta">${ssSims(r).length?'มีโปรเจค · ':''}${done}/${ch.length} เรื่อง${bg?` · เกรดดีที่สุด <em>${bg.g}</em>`:''}</span></span></button>`}).join('')}</div>`}
function ssRole(){const r=SSV.r,R=SSR[r],ch=ssCh(r),C=ssAll(r);
 return `<section class="pan ssrh"><div class="sspor big">${ssPor(R.look,{h:260,w:216})}</div><div><p class="note">Side Story · แยกจากเกม CEO</p><h2><span class="ptitle">${esc(R.n)}</span></h2><p>${esc(R.tag)}</p><div class="acts"><button data-ss="home">เลือกตำแหน่งอื่น</button></div></div></section>
 ${ssSims(r).length?`<section class="pan"><h2><span class="ptitle">โปรเจค</span> <span class="note">เล่นแบบ CEO ย่อส่วน ทีละสัปดาห์</span></h2>${ssSims(r).map(c=>{const b=SS.best[c.id],cur=SS.sim&&SS.sim.id===c.id;return `<div class="sschap"><div><p class="note">${c.weeks} สัปดาห์ · ${esc(c.client)}</p><h3>${esc(c.t)}</h3><p class="note">${cur?`กำลังเล่นอยู่ สัปดาห์ที่ ${SS.sim.w} · `:''}${b?`เกรดดีที่สุด <b class="ssg">${b.g}</b> · กระบวนการ ${b.proc} · ผลลัพธ์ ${b.out}`:'ยังไม่เคยเล่น'}</p></div><div class="acts">${cur?`<button class="pri" data-ss="simresume">เล่นต่อ</button>`:''}<button class="${cur?'':'pri'}" data-ss="simbrief" data-id="${c.id}">${cur?'เริ่มใหม่':'เริ่มโปรเจค'}</button></div></div>`}).join('')}</section>`:''}
 <section class="pan"><h2><span class="ptitle">${ssSims(r).length?'บทนำ (เรื่องสั้น)':'บท'}</span></h2>${ch.map((c,i)=>{const b=SS.best[c.id],cur=SS.cur&&SS.cur.ch===c.id;return `<div class="sschap"><div><p class="note">บทที่ ${i+1} · ${esc(c.client)}</p><h3>${esc(c.t)}</h3><p class="note">${b?`เกรดดีที่สุด <b class="ssg">${b.g}</b> · กระบวนการ ${b.proc} · ผลลัพธ์ ${b.out}`:'ยังไม่เคยเล่น'}</p></div><div class="acts">${cur?`<button class="pri" data-ss="resume">เล่นต่อ</button>`:''}<button class="${cur?'':'pri'}" data-ss="start" data-id="${c.id}">${b?'เล่นอีกครั้ง':'เริ่มบทนี้'}</button></div></div>`}).join('')}
 <div class="sschap lock"><div><p class="note">บทที่ ${ch.length+1}</p><h3>กำลังเขียนบทต่อไป</h3></div></div></section>
 <section class="pan"><h2><span class="ptitle">การ์ดความรู้ของ ${esc(R.s)}</span> <span class="note">${Object.keys(C).filter(k=>SS.cards.includes(k)).length}/${Object.keys(C).length}</span></h2><div class="sscards">${Object.entries(C).map(([k,c])=>SS.cards.includes(k)?`<button data-ss="card" data-id="${k}"><b>${esc(c.t)}</b></button>`:`<button disabled><b>???</b><small>ปลดล็อกเมื่อเจอในเรื่อง</small></button>`).join('')}</div></section>`}
function ssMeters(R,C){return C.m.map(([k,l])=>{const v=R.m[k];return `<div class="ssm"><span>${esc(l)}</span><b>${v}</b><i><u style="width:${v}%;background:${v<35?'var(--red)':v<60?'var(--yel)':'var(--acc)'}"></u></i></div>`}).join('')}
function ssSide(R,C){return `<section class="pan ssaside" aria-label="สถานะและการสืบข้อมูล"><h3>เวลาสืบข้อมูล</h3><div class="sstime" aria-label="เหลือ ${R.t} ชั่วโมง">${Array.from({length:C.time},(_,i)=>`<i class="${i<R.t?'on':''}"></i>`).join('')}<span>เหลือ ${R.t} ชม.</span></div>
 <h3>สถานะ</h3>${ssMeters(R,C)}
 <h3>สมุดบันทึก</h3>${R.f.length?R.f.map(id=>{const p=C.probes.find(x=>x.id===id);return `<p class="ssfact${R.newF===id?' new':''}"><b>${esc(p.tech)}</b> ${esc(p.f)}</p>`}).join(''):'<p class="note">ยังไม่มีข้อมูล ข้อมูลที่สืบได้จะเปิดทางเลือกใหม่ในบางฉาก</p>'}
 ${R.ph!=='res'?`<h3>สืบข้อมูลเพิ่ม</h3><div class="ssprobes">${C.probes.filter(p=>!R.f.includes(p.id)).map(p=>`<button data-ss="probe" data-id="${p.id}" ${R.t<p.c?'disabled':''}><b>${esc(p.l)}</b><small>${esc(p.tech)} · ใช้ ${p.c} ชม.</small></button>`).join('')||'<p class="note">สืบครบทุกเรื่องแล้ว</p>'}</div>`:''}</section>`}
function ssPlay(){const R=SS.cur;if(!R){SSV={v:'home',r:null};return ssHome()}const C=SSCH[R.ch],RL=SSR[C.role];let main='';
 if(R.ph==='brief'){main=`<section class="pan"><h2><span class="ptitle">${esc(C.t)}</span></h2><p class="note">${esc(RL.n)} · บทที่ ${ssCh(C.role).indexOf(C)+1} · ${esc(C.client)}</p><p class="ssbrief">${esc(C.brief)}</p>
  <div class="tip"><b>เคล็ดลับ</b><span>คุณมีเวลา ${C.time} ชั่วโมง แต่การสืบทุกเรื่องใช้ ${C.probes.reduce((a,p)=>a+p.c,0)} ชั่วโมง เลือกสิ่งที่คิดว่าจะเปลี่ยนการตัดสินใจได้มากที่สุด สืบเพิ่มระหว่างเรื่องได้ ตราบใดที่เวลายังเหลือ</span></div>
  <div class="acts"><button class="pri" data-ss="go">เริ่มเรื่อง</button></div></section>`}
 else{const S0=C.sc[R.i],[nm,lk]=S0.who;
  main=`<section class="pan"><h2><span class="ptitle">${esc(S0.h)}</span> <span class="note">ฉาก ${R.i+1} จาก ${C.sc.length}</span></h2>
  <div class="vn ssvn"><div class="vme">${ssPor(RL.look,{anim:'talk'})}<b>คุณ (${esc(RL.s)})</b></div><div class="vcl">${ssPor(lk,{flip:1,anim:'idle'})}<b>${esc(nm)}</b></div></div>
  <div class="msg them" style="max-width:100%">${esc(S0.say)}</div>
  ${R.ph==='res'?ssRes(R):`<h3>คุณจะทำอย่างไร</h3><div class="ssopts">${ssOpts(S0,R).map((o,i)=>`<button class="opt" data-ss="pick" data-n="${i}"><b>${esc(o.l)}</b>${o.show?`<span class="ssnew">เปิดได้จากข้อมูลที่คุณสืบมา</span>`:''}</button>`).join('')}</div>${C.sc[R.i].o.some(o=>o.show&&!R.f.includes(o.show))?'<p class="note">ฉากนี้ยังมีทางเลือกที่ซ่อนอยู่ ถ้าคุณรู้ข้อมูลบางอย่าง</p>':''}`}</section>`}
 return `<div class="ssplay">${main}${ssSide(R,C)}</div>`}
function ssRes(R){const L=R.last,C=SSCH[R.ch];const nm=k=>(C.m.find(x=>x[0]===k)||[,''])[1];
 return `<div class="ssres"><p class="note">คุณเลือก</p><p><b>${esc(L.l)}</b></p><div class="card"><h4>ผลที่ตามมา</h4><p>${esc(L.r)}</p></div>
 <div class="ssdm">${Object.entries(L.dm).filter(([,v])=>v).map(([k,v])=>`<span class="${v>0?'ok':'bad'}">${esc(nm(k))} ${v>0?'+':''}${v}</span>`).join('')||'<span class="note">สถานะไม่เปลี่ยน</span>'}</div>
 ${L.kn===true||L.sh?'<p class="note">ข้อมูลที่คุณสืบมามีผลกับฉากนี้</p>':L.kn===false?'<p class="note">ผลนี้อาจต่างไป ถ้าคุณรู้ข้อมูลบางอย่างก่อนตัดสินใจ</p>':''}
 <div class="acts">${L.k?`<button data-ss="card" data-id="${L.k}">หลักคิด: ${esc(ssCard(L.k).t)}</button>`:''}<button class="pri" data-ss="next">${R.i+1>=C.sc.length?'สรุปผลบทนี้':'ฉากต่อไป'}</button></div></div>`}
function ssEnd(){const R=SS.last;if(!R)return ssHome();const C=SSCH[R.ch],RL=SSR[C.role],sc=R.sc,ei=sc.out<45?0:sc.out<65?1:2,g=ssGrade(sc.proc);
 const dn=k=>(C.dims.find(x=>x[0]===k)||[,k])[1],miss=C.probes.filter(p=>!R.f.includes(p.id));
 return `<section class="pan ssendh"><div class="ssbig">${g}</div><div><p class="note">${esc(RL.n)} · จบบท</p><h2><span class="ptitle">${esc(C.t)}</span></h2><p>${esc(C.end[ei])}</p></div></section>
 <div class="grid2"><section class="pan"><h2><span class="ptitle">คะแนนกระบวนการ ${sc.proc}</span></h2><p class="note">วัดจากวิธีคิดและการตัดสินใจ ไม่ใช่โชค</p>${sc.ds.map(([k,v])=>`<div class="ssm"><span>${esc(dn(k))}</span><b>${v}</b><i><u style="width:${v}%;background:${v<40?'var(--red)':v<70?'var(--yel)':'var(--acc)'}"></u></i></div>`).join('')}</section>
 <section class="pan"><h2><span class="ptitle">ผลลัพธ์ ${sc.out}</span></h2><p class="note">ผลลัพธ์มีข้อมูลที่คุณไม่รู้ปนอยู่ การตัดสินใจที่ดีอาจออกผลไม่ดีได้</p>${ssMeters(R,C)}</section></div>
 ${miss.length?`<section class="pan"><h2><span class="ptitle">สิ่งที่คุณไม่ได้สืบ</span></h2><p class="note">ข้อมูลเหล่านี้มีอยู่ตลอด ถ้ารู้ก่อน บางฉากจะมีทางเลือกที่ดีกว่า</p>${miss.map(p=>`<p class="ssfact"><b>${esc(p.l)}</b> ${esc(p.f)}</p>`).join('')}</section>`:'<section class="pan"><p>คุณสืบข้อมูลครบทุกเรื่องในบทนี้</p></section>'}
 <section class="pan"><h2><span class="ptitle">ทางที่คุณเลือก</span></h2>${R.picks.map(p=>`<div class="sspick"><span class="note">ฉาก ${p.i+1} · ${esc(C.sc[p.i].h)}</span><b>${esc(p.l)}</b><span>${esc(p.r)}</span></div>`).join('')}</section>
 <section class="pan"><h2><span class="ptitle">การ์ดความรู้ที่ได้</span></h2><div class="sscards">${Object.entries(C.cards).map(([k,c])=>`<button data-ss="card" data-id="${k}"><b>${esc(c.t)}</b></button>`).join('')}</div>
 <div class="acts" style="margin-top:14px"><button class="pri" data-ss="start" data-id="${C.id||R.ch}">เล่นบทนี้อีกครั้ง</button><button data-ss="role" data-r="${C.role}">กลับหน้า ${esc(RL.s)}</button><button data-ss="home">เลือกตำแหน่งอื่น</button></div></section>`}
function ssCardHTML(id){const c=ssCard(id);if(!c)return '';return `<button class="mx" data-ss="ovclose" aria-label="ปิดหน้าต่างนี้" title="ปิด (Esc)">✕</button><p class="note">การ์ดความรู้ · Side Story</p><h2><span class="ptitle">${esc(c.t)}</span></h2><div class="card"><h4>ทฤษฎี</h4><p>${esc(c.th)}</p></div><div class="card"><h4>${/^กรณีจริง/.test(c.ex)?'ตัวอย่างจริง':'ตัวอย่าง'}</h4><p>${esc(c.ex)}</p></div><div class="card"><h4>ใช้ในงานจริง</h4><p>${esc(c.use)}</p></div>${c.src?`<p class="note"><a href="${esc(c.src)}" target="_blank" rel="noopener">แหล่งอ้างอิง</a></p>`:''}<div class="acts"><button class="pri" data-ss="ovclose">เข้าใจแล้ว</button></div>`}
function ssRender(){if(!SSON)return;const el=$('v-side');Object.keys(SSCH).forEach(k=>SSCH[k].id=k);
 const r=SSV.v==='home'?null:SSV.r;el.setAttribute('style',r?ssStyle(r):'');
 const body=SSV.v==='role'?ssRole():SSV.v==='play'?ssPlay():SSV.v==='end'?ssEnd():SSV.v==='sim'?simView():SSV.v==='simbrief'?simBrief(SSV.id):SSV.v==='simend'?simEnd():ssHome();
 el.innerHTML=ssHead()+`<main class="wrap ssmain">${body}</main><div class="ssov" ${SSOV?'':'hidden'} role="dialog" aria-modal="true"><div class="box">${SSOV?ssCardHTML(SSOV):''}</div></div><div class="sstoast" id="ssToast" role="status" hidden></div>`;
 if(SSOV)el.querySelector('.ssov [data-ss="ovclose"].pri')?.focus()}
document.addEventListener('click',e=>{const t=e.target.closest('[data-ss]');if(!t)return;const a=t.dataset.ss,id=t.dataset.id;
 if(a==='open')return openSide();if(!SSON)return;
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

