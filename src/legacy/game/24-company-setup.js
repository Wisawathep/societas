// ---------- company setup ----------
let setupTeam=[];
let SETUPP=null;function setup(){
 const used=[];const roles=['Senior Developer','Senior Developer','Junior Developer','Junior Developer','Junior Developer','Project Manager (PM)','Business Analyst (BA)','System Analyst (SA)','DevOps Engineer','QA Engineer','UX/UI Designer','Account Manager'];
 setupTeam=roles.map(r=>{let c;do{c=genCand(used)}while(c.r!==r&&used.pop());return c});
 const radio=(g,obj,def)=>`<div class="choices">${Object.entries(obj).map(([k,o])=>`<label><input type="radio" name="${g}" value="${k}" ${k===def?'checked':''}><b>${esc(o.t)}</b><span>${esc(o.d)}</span></label>`).join('')}</div>`;
 modal(`<p class="note">ขั้นที่ 1 จาก 3</p><h2><span class="ptitle">ก่อตั้งบริษัทของคุณ</span></h2>
 <label for="sName">ชื่อบริษัท</label><input id="sName" value="${esc(SETUPP&&SETUPP.name||'')}" maxlength="40" placeholder="พิมพ์ชื่อบริษัทของคุณ" aria-describedby="sNameErr" required><p class="bad" id="sNameErr" hidden>กรุณาตั้งชื่อบริษัทก่อน</p>
 <label style="margin-top:12px">สีประจำบริษัท</label><div class="colors">${Object.entries(COLORS).map(([k,c],i)=>`<label aria-label="สี ${k}"><input type="radio" name="sColor" value="${k}" ${i===0?'checked':''}><span style="background:${c}"></span></label>`).join('')}</div>
 <h3>คุณเคยทำงานด้านไหนมาก่อน</h3>${radio('sCeo',CEO_BG,'dev')}
 <h3>บริษัทจะเน้นลูกค้ากลุ่มไหน</h3>${radio('sFocus',FOCUS,'priv')}
 <h3>เงินทุนเริ่มต้นมาจากไหน</h3>${radio('sFund',FUND,'save')}
 <h3>ทำงานที่ไหน</h3>${radio('sOff',OFFICE,'cowork')}
 <label for="sVision" style="margin-top:12px">วิสัยทัศน์ของบริษัท</label><input id="sVision" maxlength="120" value="ช่วยธุรกิจไทยเลิกทำงานซ้ำด้วยซอฟต์แวร์ที่ใช้ได้จริง">
 <h3>ระยะเวลาเล่น</h3>${radio('sLen',LENS,'36')}
 <h3>โหมดการเรียน</h3>${radio('sMode',MODES,'guided')}
 <button class="pri" id="sNext">ต่อไป: แผนธุรกิจตั้งต้น</button>`);
 $('sNext').onclick=()=>{const g=n=>document.querySelector(`input[name=${n}]:checked`).value;if(!$('sName').value.trim()){$('sNameErr').hidden=false;$('sName').setAttribute('aria-invalid','true');$('sName').focus();$('sName').scrollIntoView({block:'center'});return}
  SETUPP={name:$('sName').value.trim().slice(0,40),color:g('sColor'),ceo:g('sCeo'),focus:g('sFocus'),fund:g('sFund'),office:g('sOff'),mode:g('sMode'),len:+g('sLen'),vision:$('sVision').value.trim().slice(0,120)};planStep()};
}
function planStep(){const P=SETUPP,def=S.draftPlan||{strat:'diff',gm:40,rev:400000,swot:{}};learn('strategy');
 modal(`<p class="note">ขั้นที่ 2 จาก 3</p><h2><span class="ptitle">Initial Business Plan</span></h2><p class="note">แผนนี้จะถูกล็อกไว้เมื่อเปิดบริษัท และใช้เทียบกับผลจริงตลอดเกม ปรับแผนภายหลังได้ แต่ฉบับนี้จะไม่ถูกแก้</p>${planForm(def)}<div class="acts"><button data-act="setupBack">ย้อนกลับ</button><button class="pri" id="pNext">ต่อไป: เลือกทีมแรก</button></div>`);
 $('pNext').onclick=()=>{S.draftPlan=readPlan();setupTeamStep()};
}
function setupTeamStep(){
 const P=SETUPP,F=FUND[P.fund];
 modal(`<p class="note">ขั้นที่ 3 จาก 3</p><h2><span class="ptitle">เลือกทีมแรกของ ${esc(P.name)}</span></h2><p class="note">ทักษะที่เห็นมาจากเรซูเม่ ยังไม่ได้สัมภาษณ์ ทักษะจริงอาจต่ำกว่านี้ · Developer เขียนงานได้เต็มที่ ตำแหน่งอื่นช่วยคนละด้าน ดูผลของแต่ละตำแหน่งได้ใต้ชื่อ</p>
 <div id="cands">${setupTeam.map(c=>`<label class="cand"><input type="checkbox" value="${c.id}" ${(c.r==='Senior Developer'||c.r==='Junior Developer')&&setupTeam.filter(x=>x.r===c.r).indexOf(c)===0?'checked':''}><div><b>${esc(c.n)}</b> · ${esc(c.r)}<br><span class="note">${c.yrs} ปี · เรซูเม่บอกทักษะ ${c.claim}/5 · ${esc(ROLES.find(r=>r.r===c.r).x)}</span></div><div>${B(c.s)}</div></label>`).join('')}</div>
 <p id="sSum" class="note"></p><div class="acts"><button data-act="planBack">ย้อนกลับ</button><button class="pri" id="sGo">เปิดบริษัท</button></div>`);
 const sum=()=>{const ids=[...document.querySelectorAll('#cands input:checked')].map(i=>i.value),t=setupTeam.filter(c=>ids.includes(c.id));
  const pay=t.reduce((a,c)=>a+c.s+Math.min(c.s*CFG.SSO_RATE,ssoCap()),0)+OFFICE[P.office].c+CFG.TOOLS-(t.some(c=>c.r==='DevOps Engineer')?5000:0)+(F.pay||0);
  const dev=t.filter(c=>/Developer/.test(c.r)).length;
  $('sSum').innerHTML=`ทีม ${t.length} คน · เงินออกต่อเดือน ${B(pay)} · เงินทุน ${B(F.cash)} · Runway ≈ <b class="${F.cash/pay<3?'bad':F.cash/pay<5?'warn':'ok'}">${(F.cash/pay).toFixed(1)} เดือน</b>${dev<2?' · <span class="bad">ต้องมี Developer อย่างน้อย 2 คน</span>':''}`;
  $('sGo').disabled=dev<2;return t};
 $('cands').addEventListener('change',sum);sum();
 $('sGo').onclick=()=>{const t=sum();if(t.filter(c=>/Developer/.test(c.r)).length<2)return;startCompany(t)};
}
function startCompany(t){
 S.profile=SETUPP;SETUPP=null;S.over=false;S.broke=false;const P=S.profile,F=FUND[P.fund];
 Object.assign(S,{cash:F.cash,loan:F.loan||0,equity:F.eq||0,rep:50+OFFICE[P.office].rep,od:P.ceo==='fin',month:1,ap:CFG.AP});
 S.used=t.map(c=>c.n);
 S.team=t.map(c=>({id:c.id,n:c.n,r:c.r,s:c.s,k:c.k,m:70+(P.focus==='st'?5:0),tr:c.tr,h:0}));
 const lie=t.filter(c=>c.claim>c.k);
 S.sched=P.focus==='gov'?{1:'district',2:'gov',3:'clinic',5:'factory',6:'startup'}:P.focus==='st'?{1:'startup',2:'clinic',3:'gov',5:'factory',6:'district'}:{1:'clinic',2:'gov',3:'factory',5:'startup',6:'district'};
 S.mkt={govs:1,sme:1,corp:1,y:1,news:['ตลาดปีแรกทรงตัวทุกกลุ่ม ข่าวตลาดจะอัปเดตทุกมกราคม'],hist:[]};mail('คุณอรุณี (เมนเทอร์)','exec','ยินดีด้วยกับบริษัทใหม่','ทุกเดือนให้เริ่มที่ CEO Dashboard ดูเรื่องที่ต้องตัดสินใจและความเสี่ยงก่อน\nอีเมลจากลูกค้า ทีม สำนักงานบัญชี และหน่วยงานรัฐจะเข้ามาที่นี่ เอกสารทุกฉบับเก็บในแฟ้มเอกสาร\nเดือนละครั้งลองทำแบบทดสอบในหน้าเรียนรู้และประเมิน แล้วดูว่าระบบเห็นจุดบอดอะไรของเรา');
 S.leads=['clinic','gov','startup','factory','district'];addLead(S.sched[1]);
 S.market=[genCand(S.used),genCand(S.used),genCand(S.used)];
 S.tsched=[ri(6,9)];S.plans=[{...(S.draftPlan||{strat:'diff',gm:40,rev:400000,swot:{}}),v:1,m:1}];S.draftPlan=null;S.comp={};S.dlog=[];
 S.run=Date.now();S.log=[{m:1,t:`ก่อตั้ง ${P.name} ด้วยเงินทุน ${B(F.cash)} ทีม ${t.length} คน`}];
 if(lie.length){S.log.unshift({m:1,t:`ทำงานไปสักพักพบว่าทักษะจริงของ ${lie.map(c=>c.n).join(', ')} ต่ำกว่าที่เรซูเม่บอก`});learn('hiring')}
 S.queue=['runway',...S.queue.filter(x=>x!=='runway')];learn('roles');if(S.equity)learn('dilution');
 close();go('hq');
}
function hire(id,o){
 const c=S.market.find(x=>x.id===id);if(!c)return;const offer=Math.round(c.s*o/1000)*1000;
 if(o<1&&rnd()<hireNo()){S.market=S.market.filter(x=>x!==c);toast(`${c.n} ปฏิเสธข้อเสนอ ${B(offer)} และรับงานที่อื่น`);save();return}
 S.market=S.market.filter(x=>x!==c);S.team.push({id:c.id,n:c.n,r:c.r,s:offer,k:c.k,m:o<1?62:72,tr:c.tr,h:S.month});
 log(`จ้าง ${c.n} (${c.r}) เงินเดือน ${B(offer)}${c.known?'':' โดยไม่ได้สัมภาษณ์'}`);
 if(!c.known&&c.claim>c.k){log(`ผ่านไปไม่กี่วัน พบว่าทักษะจริงของ ${c.n} อยู่ที่ ${c.k}/5 ไม่ใช่ ${c.claim}/5 ตามเรซูเม่`);learn('hiring')}
 if(S.deals.some(d=>d.stage==='won'&&d.proj&&d.proj.done<d.proj.effort))learn('brooks');
 render();save();showQueue();
}
function interview(id){const c=S.market.find(x=>x.id===id);if(!c||!spend(1))return;c.known=true;log(`สัมภาษณ์ ${c.n}: ทักษะจริง ${c.k}/5 (เรซูเม่บอก ${c.claim}/5) นิสัย: ${c.tr}`);learn('hiring');render();save();showQueue()}
function fire(id){
 const p=S.team.find(x=>x.id===id);if(!p)return;const ten=S.month-(p.h||0),sev=sevM(ten),tot=p.s*(sev+1);
 modal(`<h2><span class="ptitle">เลิกจ้าง ${esc(p.n)}?</span></h2><p>อายุงาน ${ten} เดือน · ค่าชดเชยตามกฎหมาย ${sev?Math.round(sev*30)+' วัน':'ยังอยู่ในช่วงทดลองงาน ไม่ครบ 120 วัน ไม่ต้องจ่าย'} · ค่าจ้างแทนการบอกกล่าวล่วงหน้า 1 งวด</p><p class="big">${B(tot)}</p><p class="note">ทีมที่เหลือจะเสียขวัญกำลังใจ</p><div class="acts"><button class="pri" id="fGo">ยืนยันเลิกจ้าง</button><button data-act="close">ยกเลิก</button></div>`);
 $('fGo').onclick=()=>{if(ten<4)learn('probation');S.cash-=tot;S.fin.cost+=tot;S.team=S.team.filter(x=>x!==p);S.team.forEach(x=>x.m=clamp(x.m-6,0,100));if(rnd()<.6)revAdd('fire');else repAdj(-2,'talent','ข่าวเลิกจ้าง '+p.n);log(`เลิกจ้าง ${p.n} จ่ายค่าชดเชยและค่าจ้างแทนการบอกกล่าวรวม ${B(tot)}`);learn('severance');close()};
}
function finance(){
 if(!S.profile)return;const H=S.hist,F=S.fin;
 const W=640,Hh=200,mx=Math.max(1,...H.map(h=>Math.abs(h.cash))),x=i=>40+i*(W-60)/Math.max(1,H.length-1),y=v=>Hh/2-v/mx*(Hh/2-20);
 const svg=H.length>1?`<svg viewBox="0 0 ${W} ${Hh}" style="width:100%;height:auto" role="img" aria-label="เงินสดคงเหลือรายเดือน"><line x1="40" x2="${W-20}" y1="${y(0)}" y2="${y(0)}" stroke="#555"/><polyline fill="none" stroke="${COLORS[S.profile.color]}" stroke-width="3" points="${H.map((h,i)=>x(i)+','+y(h.cash)).join(' ')}"/>${H.map((h,i)=>`<circle cx="${x(i)}" cy="${y(h.cash)}" r="4" fill="${h.cash<0?'#e8452c':COLORS[S.profile.color]}"/>${(H.length<=14||i%Math.ceil(H.length/12)===0||i===H.length-1)?`<text x="${x(i)}" y="${Hh-4}" text-anchor="middle">ด.${h.m}</text>`:''}`).join('')}</svg>`:'<p class="note">กราฟจะขึ้นหลังจบเดือนที่ 2</p>';
 $('finance').innerHTML=(`<section class="pan"><h2><span class="ptitle">การเงินของ ${esc(S.profile.name)}</span></h2><h3>เงินสดคงเหลือสิ้นเดือน</h3>${svg}
 <div class="grid2" style="margin-top:12px"><div><h3>งบกำไรขาดทุน (สะสม)</h3><table><tr><td>รายได้ตามงานที่ทำเสร็จ</td><td>${B(F.rev)}</td></tr><tr><td>ค่าใช้จ่าย</td><td>${B(-F.cost)}</td></tr><tr><td><b>กำไร (ขาดทุน) ก่อนภาษี</b></td><td><b class="${F.rev-F.cost<0?'bad':'ok'}">${B(F.rev-F.cost)}</b></td></tr><tr><td>ภาษีนิติบุคคลประมาณการ (SME)</td><td>${B(-cit(F.rev-F.cost))}</td></tr><tr><td>ภาษีหัก ณ ที่จ่ายที่ลูกค้าหักไว้ (ใช้เครดิตได้)</td><td>${B(S.whtCredit||0)}</td></tr></table></div>
 <div><h3>ฐานะการเงินตอนนี้</h3><table><tr><td>เงินสด</td><td>${B(S.cash)}</td></tr><tr><td>เงินรอรับจากลูกค้า</td><td>${B(S.recv.reduce((a,r)=>a+r.a,0))}</td></tr><tr><td>หลักประกันที่ถูกล็อก</td><td>${B(S.bonds)}</td></tr><tr><td>VAT ที่ต้องนำส่ง</td><td>${B(-((S.vatDue||0)+(S.vatPrev||0)))}</td></tr><tr><td>รายได้ MA ต่อเดือน</td><td>${B((S.ma||[]).reduce((a,m)=>a+m.fee,0))}</td></tr><tr><td>OD ที่ใช้</td><td>${B(-S.odUsed)}</td></tr><tr><td>หนี้ครอบครัว</td><td>${B(-S.loan)}</td></tr><tr><td>คุณถือหุ้น</td><td>${Math.round((1-S.equity)*100)}%</td></tr></table></div></div>
 ${H.length?`<h3 style="margin-top:12px">รายเดือน <span class="note">12 เดือนล่าสุด</span></h3><div class="scroll"><table><tr><td>เดือน</td><td>รายได้ (งบกำไรขาดทุน)</td><td>เงินรับจริง</td><td>ค่าใช้จ่าย</td><td>เงินสดสิ้นเดือน</td></tr>${H.slice(-12).map(h=>`<tr><td>${mLab(h.m)}</td><td>${B(h.rev)}</td><td>${B(h.cin)}</td><td>${B(h.cost)}</td><td class="${h.cash<0?'bad':''}">${B(h.cash)}</td></tr>`).join('')}</table></div>`:''}
 </section><section class="pan"><h2><span class="ptitle">Cash Flow Forecast</span> <span class="note">6 เดือนข้างหน้า</span></h2>${fcHTML()}</section>
 <section class="pan"><h2><span class="ptitle">ลูกหนี้ (Accounts Receivable)</span></h2>${S.recv.length?`<table><tr><td>รายการ</td><td>ยอดรับสุทธิ (หลังหัก ณ ที่จ่าย)</td><td>สถานะ</td></tr>${S.recv.slice().sort((a,b)=>a.m-b.m).map(r=>`<tr><td>${esc(r.l)}</td><td>${B(r.a)}</td><td>${r.m<=S.month?'<span class="warn">ครบกำหนดสิ้นเดือนนี้</span>':'อีก '+(r.m-S.month)+' เดือน'}</td></tr>`).join('')}</table>`:'<p class="note">ไม่มี</p>'}</section>
 <section class="pan"><h2><span class="ptitle">กำไรรายโปรเจค</span></h2>${S.deals.filter(d=>d.proj).length?`<table><tr><td>โปรเจค</td><td>มูลค่าสัญญา</td><td>รายได้ที่รับรู้</td><td>ต้นทุนคน</td><td>กำไรขั้นต้น</td></tr>${S.deals.filter(d=>d.proj).map(d=>{const p=d.proj,rec=p.rec||0,cs=p.cost||0,g=rec?Math.round((rec-cs)/rec*100):0;return `<tr><td>${esc(projName(d.id))}</td><td>${B(d.price)}</td><td>${B(rec)}</td><td>${B(-cs)}</td><td class="${g<plan().gm?'bad':'ok'}">${rec?g+'%':'-'}</td></tr>`}).join('')}</table><p class="note">เป้ากำไรขั้นต้นตามแผน ${plan().gm}%</p>`:'<p class="note">ยังไม่มีโปรเจค</p>'}</section>`);
 learn('forecast');
}
function afterMonth(){
 $('modal').classList.remove('open');render();
 if(S.over){S.event=null;S.evPend=null;S.evShown=null;S.annual=false;S.inbound=false}
 // deferred proposals decided now
 const d=!S.over&&S.deals.find(x=>x.stage==='proposed'&&x.decide<=S.month&&!x.negP&&!x.negS&&CLIENTS[x.id].type!=='gov');
 if(d){resolveProp(d);return}
 if(S.annual){S.annual=false;annualReview();return}
 if(S.event){runEvent();return}
 CHAIN=false;showQueue();
}


