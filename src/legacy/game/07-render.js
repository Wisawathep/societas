// ---------- render ----------
const THF=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
let SBAP=null;
function sbarRender(){if(!$('sbYM')||!S.profile)return;const m=S.month,L=LEN();$('sbYM').textContent=`ปีที่ ${yr(m)} เดือนที่ ${cal(m)}`;$('sbMon').textContent=THF[cal(m)-1];$('cbCo').textContent=S.profile.name||'';
 const mx=Math.max(CFG.AP,S.ap);$('sbPips').innerHTML=Array.from({length:mx},(_,i)=>`<i class="${i<S.ap?'':'used'}"></i>`).join('');$('sbApN').textContent=`${S.ap}/${CFG.AP}`;
 const ap=document.querySelector('.ceop .sbap');const pk=S.profile.name+'|'+S.profile.color;if($('ceoPor').dataset.k!==pk){$('ceoPor').dataset.k=pk;$('ceoPor').innerHTML=portrait(Object.assign({anim:'idle',d:'-2s'},ceoLook()))}ap.setAttribute('aria-label',`แต้มเวลา CEO เหลือ ${S.ap} จาก ${CFG.AP}`);document.querySelector('.ceop').classList.toggle('low',S.ap<=2);if(SBAP!==null&&SBAP!==S.ap){ap.classList.remove('bump');void ap.offsetWidth;ap.classList.add('bump')}SBAP=S.ap;
 $('sbProg').textContent=S.over?'จบเกมแล้ว':L?`ผ่านไป ${m} จาก ${L} เดือน`:''}
BRIDGE.provide({avatar,projName});
function render(){try{cityHQ()}catch(e){}
 sbarRender(); // HQ stats, log, receivables, market and team are React screens (src/ui/Hq.tsx)
 $('nCards').textContent=S.cards.length;syncV6();checkAch();watchCut();if(S.profile)$('nAch').textContent=Object.keys(S.ach||{}).length+'/'+ACH.length;if($('nMail')){const un=(S.mail||[]).filter(x=>!x.read).length;$('nMail').textContent=un||'';$('bMail').setAttribute('aria-label','อีเมล'+(un?' '+un+' ฉบับยังไม่อ่าน':''));if(!$('mailPop').hidden)renderMailPop()}
 if(S.profile){const P=S.profile;$('coTitle').textContent=P.name;$('coTitle').style.boxShadow='8px 8px 0 '+COLORS[P.color];$('coname').textContent=`CEO ${CEO_BG[P.ceo].t} · ถนัด${FOCUS[P.focus].t} · ${OFFICE[P.office].t} · ทีม ${S.team.length} คน`+(S.equity?` · นักลงทุนถือหุ้น ${Math.round(S.equity*100)}%`:'')+(S.loan>0?` · หนี้ครอบครัว ${B(S.loan)}`:'')}
 $('ap').innerHTML=`<div class="apbox">${Array.from({length:CFG.AP},(_,i)=>`<i class="${i<S.ap?'':'used'}"></i>`).join('')}</div><div class="note">เหลือ ${S.ap} แต้ม · กำลังทีมรวม ${teamV().toFixed(1)} แต้มงาน/เดือน · ลงโปรเจคอยู่ ${S.team.filter(p=>actDeals().some(d=>d.id===p.as)).length}/${S.team.length} คน · ต้นทุนต่อแต้มงาน ≈ ${B(costPt())}</div>`;
 $('aOD').disabled=S.od;$('aFree').disabled=S.freeUsed;$('aLead').disabled=S.prospect===S.month||S.over;$('aMentor').disabled=S.mentorM===S.month||S.over;$('aLead2').disabled=$('aLead').disabled;
 $('deals').innerHTML=S.deals.map(dealHTML).join('')||'<p class="note">ยังไม่มีดีล ลองกด "หาลูกค้าใหม่"</p>';
 const act=actDeals();
 $('projs').innerHTML=act.length?act.map(d=>{const p=viewP(d),c=CLIENTS[d.id],mem=S.team.filter(x=>x.as===d.id),v=projV(d);const st=pstat(d);return `<div class="proj"><b>${esc(c.name)}</b> <span class="tag ${st.c}">${st.s}${st.known?'':' · ทีมรายงาน'}</span><div class="note">${st.spi!=null?'SPI '+st.spi.toFixed(2)+' · ':''}แผน ${p.planM||'-'} เดือน · ${Math.round(p.done)} / ${p.effort} แต้มงาน (≈ ${Math.round(p.done*5)}/${p.effort*5} Man-day) · คุณภาพ ${Math.round(p.q)} · ทำได้ ${v.toFixed(1)}/เดือน${v>0?' · เสร็จในอีก ≈ '+Math.ceil((p.effort-p.done)/v)+' เดือน':''}${d.id==='gov'?' · กำหนดส่งเดือน '+p.due:''}</div><div class="bar"><i style="width:${p.done/p.effort*100}%"></i></div><div class="note">${mem.length?'ทีม: '+mem.map(x=>esc(x.n)+' ('+esc(x.r)+')').join(', '):'<span class="bad">ยังไม่มีใครทำงานนี้ จัดคนในส่วนทีมด้านล่าง</span>'}</div><div class="acts"><button class="sm" data-act="audit" data-id="${d.id}" ${d.audit===S.month?'disabled':''}>ตรวจเชิงลึก (1)</button><button class="sm" data-act="manage" data-id="${d.id}" ${S.managed.includes(d.id)?'disabled':''}>คุมโปรเจคเดือนนี้ (1)</button><button class="sm ${p.ot?'on':''}" data-act="ot" data-id="${d.id}" aria-pressed="${!!p.ot}">${p.ot?'ยกเลิก OT':'สั่ง OT เดือนนี้'}</button></div></div>`}).join(''):'<p class="note">ยังไม่มีโปรเจค ทีมว่างคือเงินเดือนที่จ่ายโดยไม่มีรายได้</p>';
 BRIDGE.publish(S); // React screens (src/ui) re-render from here; the event log is one of them
 $('game').classList.toggle('noco',!S.profile);
 renderTitle();renderView();renderAdvisor();
 $('bEnd').disabled=S.over;
 const ob=$('overBar');ob.hidden=!S.over;if(S.over)ob.innerHTML=`<b>${S.broke||S.cash<0?'เกมจบ: เงินสดติดลบ จ่ายเงินเดือนไม่ได้':'ครบ '+LEN()+' เดือนแล้ว'}</b><span>ดูสรุปผลงานและความสำเร็จได้ที่หน้าบริษัท</span><button data-go="company">ดูโปรไฟล์บริษัท</button>${!S.broke&&S.cash>=0?'<button data-act="extend">เล่นต่อแบบไม่จำกัด</button>':''}<button data-act="newgame">ก่อตั้งบริษัทใหม่</button>`;
}
const STAGES={lead:0,qual:1,met:2,proposed:3,won:4,lost:4,tor:0,prep:1,bid:3};
function dealHTML(d){
 const c=CLIENTS[d.id],tg={govs:'<span class="tag gov">ภาครัฐ · เฉพาะเจาะจง</span>',gov:'<span class="tag gov">ภาครัฐ · e-Bidding</span>',priv:'<span class="tag priv">เอกชน</span>',st:'<span class="tag st">สตาร์ทอัพ</span>'}[c.type];
 const st=STAGES[d.stage]??0,steps=`<div class="steps">${[0,1,2,3,4].map(i=>`<i class="${i<=st?'on':''}"></i>`).join('')}</div>`;
 const known=d.facts.map(k=>{const f=(c.facts||c.tor)[k];return `<div>• <b>${esc(f.k)}:</b> ${esc(f.v)}</div>`}).join('');
 let acts='',status='';
 if(c.type==='gov'){
  status={tor:'ประกาศ TOR แล้ว ยังไม่ได้ตัดสินใจ'+(d.close?` · ปิดรับซองสิ้นเดือน ${d.close}`:''),prep:'อ่าน TOR แล้ว ต้องตัดสินใจเรื่องคุณสมบัติ'+(d.close?` · ปิดรับซองสิ้นเดือน ${d.close}`:''),bid:'ยื่นซองแล้ว รอผลสิ้นเดือน',won:'ได้งาน',lost:'ไม่ได้งาน'}[d.stage];
  if(d.stage==='tor')acts=`<button data-act="tor" data-id="${d.id}">อ่าน TOR (1)</button>`;
  if(d.stage==='won'&&d.proj&&!d.ko&&d.proj.done<d.proj.effort)acts=`<button class="pri" data-act="kickoff" data-id="${d.id}">ประชุม Kick-off (1)</button>`;
  if(d.stage==='prep')acts=`<button data-act="tor" data-id="${d.id}">อ่าน TOR อีกรอบ (1)</button><button class="pri" data-act="bidprep" data-id="${d.id}">เตรียมยื่นซอง (2)</button><button data-act="drop" data-id="${d.id}">ไม่ยื่น</button>`;
 }else{
  status={lead:'New Lead · ยังไม่ได้ประเมินโอกาส',qual:'Qualified · พร้อมทำ Discovery',met:'Discovery · ประชุมแล้ว',proposed:'Proposal · รอคำตอบ',won:'Won · เซ็นสัญญาแล้ว',lost:d.nogo?'No-Go · ตัดสินใจไม่รับ':'Lost · ไม่ได้งาน'}[d.stage];
  if(d.stage==='lead')acts=`<button class="pri" data-act="qualify" data-id="${d.id}">ประเมิน Go/No-Go (1)</button>`;
  if(d.stage==='won'&&d.proj&&!d.ko&&d.proj.done<d.proj.effort)acts=`<button class="pri" data-act="kickoff" data-id="${d.id}">ประชุม Kick-off (1)</button>`;
  if(d.maOffer&&!d.maDone)acts=`<button class="pri" data-act="maoffer" data-id="${d.id}">เสนอสัญญา MA (1)</button>`;
  if(d.stage==='qual'||d.stage==='met')acts=`<button data-act="meet" data-id="${d.id}">นัดประชุม Discovery (2)</button>${d.stage==='met'?`<button class="pri" data-act="propose" data-id="${d.id}">ทำ Proposal (2)</button>`:''}`;
 }
 if(d.price)status+=` · มูลค่า ${B(d.price)}`;
 const ai=c.ai?`<details class="aiNote"><summary>โจทย์สร้างโดย AI · อิงกติกา${esc(c.tl)}</summary><ul>${c.rules.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>${c.realism?`<p class="note">${esc(c.realism)}</p>`:''}</details>`:'';
 const ma=(S.ma||[]).find(m=>m.id===d.id);if(ma)status+=ma.w?' · อยู่ในระยะรับประกัน':` · MA ${B(ma.fee)}/เดือน${ma.sla?' (SLA)':''}`;
 return `<div class="deal"><div class="dhd">${clientAv(d.id)}<div><h3>${esc(c.name)}</h3>${ai}<div class="meta">${tg}<span class="tag">${esc(c.who)}</span><span class="tag">งบที่บอก ${B(c.budget)}</span></div></div></div>${steps}<div class="note">${esc(status)}</div>${known?`<div class="facts">${known}</div>`:''}<div class="acts">${acts}</div></div>`;
}

