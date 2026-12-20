// ---------- proposal ----------
function propose(id){
 const d=deal(id),c=CLIENTS[id];if(S.ap<2)return toast('แต้มเวลาไม่พอเดือนนี้');
 const cp=dcPt(),oh=ohPt();
 modal(`<h2><span class="ptitle">ทำ Proposal: ${esc(c.name)}</span></h2>
 <label for="pOpt">ขอบเขตงาน</label><select id="pOpt">${c.options.filter(o=>!o.need||d.facts.includes(o.need)).map(o=>`<option value="${o.id}">${esc(o.name)} · ${o.effort} แต้มงาน · ต้นทุนตรง ≈ ${B(o.effort*cp)}</option>`).join('')}</select>
 <div class="grid2" style="margin-top:10px"><div><label for="pPrice">ราคา (บาท ${ENGINE.vatIncluded(c)?'รวม VAT ตามระเบียบรัฐ':'ไม่รวม VAT'})</label><input id="pPrice" type="number" inputmode="numeric" step="10000" value="${c.budget}"></div>
 <div><label for="pTerm">งวดเงิน</label><select id="pTerm">${c.type==='govs'?'<option value="0/50/50">ไม่มีมัดจำ: จ่ายหลังตรวจรับ 2 งวด (ตามระเบียบรัฐ)</option>':'<option value="30/40/30">มัดจำ 30 / ครึ่งทาง 40 / ส่งมอบ 30</option><option value="50/50">มัดจำ 50 / ส่งมอบ 50</option><option value="0/50/50">ไม่มีมัดจำ / ครึ่งทาง 50 / ส่งมอบ 50</option>'}</select></div></div>
 <div style="margin-top:10px"><label for="pType">รูปแบบสัญญา</label><select id="pType"><option value="fixed">Fixed Price</option><option value="tm">Time & Material (มีเพดานงบ)</option></select></div>
 <div style="margin-top:10px"><label for="pIP">ลิขสิทธิ์ซอร์สโค้ด</label><select id="pIP"><option value="client">ยกลิขสิทธิ์ให้ลูกค้า (ปกติในงานจ้างทำ)</option>${c.type==='govs'?'':'<option value="keep">บริษัทเก็บลิขสิทธิ์ ลูกค้าได้สิทธิใช้งาน (นำโค้ดไปใช้ซ้ำได้ แต่ลูกค้าบางรายไม่ชอบ)</option>'}</select></div>
 <p class="note" id="pHint"></p><div id="pWbs"></div>
 <label for="pWhy">เหตุผลในการเลือกขอบเขตและราคานี้ (จะถูกใช้ประเมินการตัดสินใจ)</label><textarea id="pWhy" rows="2" placeholder="เช่น ลูกค้า no-show 25% แก้ได้เพิ่มรายได้เดือนละ 150,000 ราคานี้คืนทุนใน 5 เดือน และได้ GM ตามเป้า"></textarea>
 <div class="acts"><button class="pri" data-act="sendprop" data-id="${id}">ส่ง Proposal (2)</button><button data-act="close">ยกเลิก</button></div>`);
 const upd=()=>{const o=c.options.find(x=>x.id===$('pOpt').value),cost=o.effort*cp,p=ENGINE.netPrice(+$('pPrice').value||0,c);$('pHint').textContent=`ต้นทุนตรง ${B(cost)} · กำไรขั้นต้น ${B(p-cost)} (${p?Math.round((p-cost)/p*100):0}%) · หลังหักค่าใช้จ่ายส่วนกลาง ${p?Math.round((p-cost-o.effort*oh)/p*100):0}% · ระยะเวลา ≈ ${(o.effort/Math.max(1,teamV())).toFixed(1)} เดือนถ้าลงทั้งทีม · ${(o.effort/Math.max(1,teamV()/2)).toFixed(1)} เดือนถ้าลงครึ่งทีม`};
 const wbs=()=>{const o=c.options.find(x=>x.id===$('pOpt').value),md=o.effort*5,cpd=cp/5,gm=plan().gm/100,cost=o.effort*cp,rec=Math.ceil(cost/(1-gm)*(ENGINE.vatIncluded(c)?1+CFG.VAT:1)/10000)*10000;
  $('pWbs').innerHTML=`<table><tr><td>งาน (WBS)</td><td>Man-day</td><td>ต้นทุน</td></tr>${[['วิเคราะห์ Requirement (BA/SA)',.15],['ออกแบบ UX/UI',.1],['พัฒนาระบบ (Developer)',.5],['ทดสอบและ UAT (QA)',.15],['บริหารโครงการ (PM)',.1]].map(([n,f])=>`<tr><td>${n}</td><td>${Math.round(md*f)}</td><td>${B(md*f*cpd)}</td></tr>`).join('')}<tr><td><b>รวม</b></td><td><b>${md}</b></td><td><b>${B(cost)}</b></td></tr></table>
  <p class="note">ต้นทุนตรงต่อ Man-day ≈ ${B(cpd)} (เงินเดือนและประกันสังคมของทีม ÷ กำลังทีม × Utilization เป้า ${Math.round(CFG.UTIL_T*100)}% เพราะไม่มีใครทำงานเก็บเงินได้ 100%) · ค่าใช้จ่ายส่วนกลาง (ออฟฟิศ เครื่องมือ) อีก ≈ ${B(oh/5)}/Man-day · ราคา = ต้นทุนตรง ÷ (1 − GM เป้า ${plan().gm}%) = <b>${B(rec)}</b> · หักส่วนกลางแล้วเหลือกำไร ≈ ${rec?Math.round((rec-cost-o.effort*oh)/rec*100):0}% <button class="sm" type="button" id="pRec">ใช้ราคานี้</button></p>`;
  $('pRec').onclick=()=>{$('pPrice').value=rec;upd()}};
 ['pOpt','pPrice'].forEach(i=>$(i).addEventListener('input',upd));$('pOpt').addEventListener('input',wbs);upd();wbs();
}
function sendProp(id){
 const d=deal(id),c=CLIENTS[id],o=c.options.find(x=>x.id===$('pOpt').value),price=+$('pPrice').value||0,term=$('pTerm').value,type=$('pType').value;
 if(price<50000)return;if(c.type.startsWith('gov')&&blk())return toast('บริษัทอยู่ในบัญชีผู้ทิ้งงาน หน่วยงานรัฐรับข้อเสนอไม่ได้จนถึง '+mLab(S.blk.until));if(!spend(2))return;
 learn('cost');
 const r=d.facts.length/Object.keys(c.facts).length,tol=1+(d.facts.includes('value')?.35:0)+(plan().strat==='diff'?.15:0),p=price/c.budget;
 const ps=p<=tol?1:Math.max(0,1-(p-tol)*3);
 let ch=clamp(.12+.45*o.fit+.3*ps+.2*r-TERMS[term].pen,.05,.95);
 if(id==='startup'&&type==='tm')ch-=.05;
 const P=S.profile;ch+=CEO_BG[P.ceo].ch+(P.focus==='priv'&&c.type!=='govs'?.05:0)+(has('UX/UI Designer')&&c.type!=='govs'?.05:0)+OFFICE[P.office].rep/100;
 ch+=.03*nSales()+(meddN(d)-4)*.015-(($('pIP')||{}).value==='keep'?(c.type==='priv'&&c.budget>=900000?.08:.04):0);if(id==='factory'&&!d.facts.includes('quote'))ch-=.1;if(id==='factory'&&term==='50/50')ch-=.2;ch=clamp(ch,.05,.95);
 {const st=plan().strat;if(st==='cost'&&price<=c.budget*.9)ch+=.08;if(st==='focus')ch+=seg(c)===S.profile.focus?.08:-.05;ch=clamp(ch+repWinAdj(c),.05,.95)}
 if(S.growth&&S.growth.k==='mdev'&&S.growth.seg===mseg(c)&&S.month-S.growth.m<6)ch-=.05;
 if(p>tol)ch*=Math.max(.06,1-(p-tol)*1.6);if(c.type==='govs'&&p>1)ch=.02;ch=clamp(ch,.02,.95);
 const why=($('pWhy')?.value||'').trim(),cst=o.effort*dcPt(),gmA=price?(price-cst)/price:0,o2=outflow(),rwA=o2?S.cash/o2:9,nf=Object.keys(c.facts).length;
 const ev=evalDec('proposal',`ส่งข้อเสนอ: ${c.name}`,[
  d.facts.includes('pain')?[2,'รู้ Pain จริงก่อนเสนอ']:d.facts.length>=2?[1,'รู้สถานการณ์บางส่วน แต่ยังไม่รู้ Pain จริง']:[0,'เสนอโดยแทบไม่รู้ปัญหาของลูกค้า'],
  r>=.8?[2,`รู้ข้อมูล ${d.facts.length}/${nf} เรื่อง`]:r>=.5?[1,`รู้ข้อมูล ${d.facts.length}/${nf} เรื่อง${d.facts.includes('dm')?'':' ยังไม่รู้ผู้ตัดสินใจ'}`]:[0,`รู้ข้อมูลแค่ ${d.facts.length}/${nf} เรื่อง`],
  gmA>=plan().gm/100?[2,`กำไรขั้นต้น ${Math.round(gmA*100)}% ถึงเป้า ${plan().gm}%`]:gmA>=.1?[1,`กำไรขั้นต้น ${Math.round(gmA*100)}% ต่ำกว่าเป้า ${plan().gm}%`]:[0,`กำไรขั้นต้น ${Math.round(gmA*100)}% เสี่ยงขาดทุน`],
  TERMS[term].d>0||rwA>=4?[2,TERMS[term].d>0?'ขอมัดจำ ช่วยเงินสดระหว่างทำงาน':`Runway ${rwA.toFixed(1)} เดือน รับงานไม่มีมัดจำไหว`]:rwA<2?[0,`ไม่มีมัดจำทั้งที่ Runway เหลือ ${rwA.toFixed(1)} เดือน`]:[1,'ไม่มีมัดจำ ควรดู forecast ก่อน'],
  why.length>=20?[2,'อธิบายเหตุผลได้ชัด']:why?[1,'เหตุผลสั้นเกินไป']:[0,'ไม่ได้เขียนเหตุผล']],why);
 comp('comm',(ev.dims[0][1]+ev.dims[1][1])*25);comp('fin',ev.dims[2][1]*50);comp('risk',ev.dims[3][1]*50);comp('biz',ev.dims[0][1]*50);
 Object.assign(d,{opt:o.id,price,term,type,stage:'proposed',why,estCost:cst,ip:($('pIP')||{}).value||'client'});if(d.ip==='keep')learn('copyright');
 if(!d.facts.includes('dm')&&!d.waited){d.waited=true;d.decide=S.month+(id==='factory'&&price>1000000?2:1);log(`${c.who}: "ขอเอาไปคุยกับคนที่บ้าน/หุ้นส่วนก่อนนะ" ข้อเสนอค้างไปเดือนหน้า`);learn('meddic');return reflect(ev,()=>close())}
 d.decide=S.month;reflect(ev,()=>resolveProp(d,ch));
}
function resolveProp(d,ch){
 const c=CLIENTS[d.id];
 if(ch===undefined){const o=c.options.find(x=>x.id===d.opt);ch=ENGINE.proposalChance({fit:o.fit,price:d.price,budget:c.budget,facts:d.facts.length,factsTotal:Object.keys(c.facts).length,termPen:TERMS[d.term].pen})}
 if(rnd()>clamp(ch+(d.vc||0),.02,.97)){d.stage='lost';repAdj(-1,d.id,'แพ้การเสนอราคา: '+c.who);log(`${c.who} ปฏิเสธข้อเสนอ`);const cw=Math.round(c.budget*(.72+rnd()*.2)/10000)*10000;d.compWin=cw;
  modal(`<h2><span class="ptitle">ดีลหลุด</span></h2><p>${esc(c.who)} ตัดสินใจไม่จ้าง</p><p class="note">สาเหตุที่เป็นไปได้: ขอบเขตไม่ตรง Pain จริง ราคาเกินงบโดยลูกค้ายังไม่เห็นมูลค่า หรือรู้ข้อมูลลูกค้าน้อยเกินไป (รู้ ${d.facts.length}/${Object.keys(c.facts).length} เรื่อง)</p><p>ข้อมูลภายหลัง: คู่แข่งที่ได้งาน (${esc(rival(mseg(c)).n)}) เสนอราว ${B(d.compWin)}${d.price>d.compWin*1.2?' ต่ำกว่าคุณมาก ลูกค้ายังไม่เห็นว่าทำไมของคุณคุ้มกว่า':d.price<d.compWin?' แพงกว่าคุณ แสดงว่าลูกค้าเลือกจากความมั่นใจหรือความเข้าใจปัญหา ไม่ใช่ราคา':''}</p><button class="pri" data-act="close">รับทราบ</button>`);return}
 negModal(d)}
function negModal(d){const c=CLIENTS[d.id];S.negCur=d.id;d.negP=false;d.negS=true;if(d.ask==null){d.ask=negAsk(c);sigPush('ask',d.ask)}const aP=Math.round(d.ask*100);
 const disc=d.id==='startup'?'ขอจ่ายเป็นหุ้น 30% ของราคาแทนเงินสดได้ไหมคะ':c.type==='govs'?`ตามระเบียบ คณะกรรมการต้องต่อรองราคาก่อนค่ะ ลดได้ ${aP}% ไหมคะ`:`ขอส่วนลด ${aP}% ได้ไหมครับ`;
 modal(`<h2><span class="ptitle">${esc(c.who)} สนใจ แต่มีเงื่อนไข</span></h2><div class="msg them">"${esc(disc)}"</div><p class="note">ราคาที่เสนอ ${B(d.price)} · งวดเงิน ${d.term}</p>
 ${d.id==='startup'?negHTML([['equity','รับหุ้น 30% แทนเงินสดบางส่วน','สูง','เงินสดลด 30% แลกหุ้นที่อาจไม่มีมูลค่า'],['trade','ไม่รับหุ้น แต่ลด 5% ถ้าจ่ายมัดจำ 50%','ต่ำ','เสียนิดเดียว ได้เงินสดเร็ว'],['firm','ยืนราคา เงินสดเท่านั้น',d.facts.includes('value')?'กลาง':'สูง',d.facts.includes('value')?'ลูกค้าเห็นมูลค่าแล้ว มีโอกาสยอม':'ยังไม่รู้มูลค่าที่ลูกค้าได้ เสี่ยงดีลหลุด']])
 :batnaHTML(d)+negHTML([['give',`ลดให้ ${aP}% ตามที่ขอ`,'กลาง','ได้งานแน่ แต่กำไรหาย และลูกค้าเรียนรู้ว่าต่อได้'],...(String(c.type).startsWith('gov')?[]:[['trade','ลด 5% แลกกับมัดจำ 50%','ต่ำ','หลัก BATNA: ให้ส่วนลดแลกกับสิ่งที่มีค่ากับเรา']]),['firm','ยืนราคา อธิบายมูลค่าที่ลูกค้าจะได้',d.facts.includes('value')?'กลาง':'สูง',d.facts.includes('value')?'คุณรู้มูลค่าที่ลูกค้าได้ ใช้เป็นเหตุผลได้':'ยังไม่รู้มูลค่าที่ลูกค้าได้ เหตุผลจะฟังดูลอย'],['scope','ลด 10% แลกกับตัดขอบเขตงาน 15%','ต่ำ','ลดราคาโดยไม่ลดกำไร: งานน้อยลงตามราคา'],['walk','ปฏิเสธอย่างสุภาพ ไม่รับงานที่ราคานี้',batna(d).lv==='แข็ง'?'กลาง':'สูง','เหมาะเมื่อมีงานอื่นรออยู่ และราคาที่ขอต่ำกว่าราคาต่ำสุดที่รับได้']])}${adv('batna')}`);
}
function negHTML(o){const g=mode()==='guided';return o.map(([v,l,r,h])=>`<button class="opt" data-act="neg" data-v="${v}"><b>${esc(l)}</b>${g?`<span class="risk ${RISK[r]}">ความเสี่ยง${r}</span><span class="hint">${esc(h)}</span>`:''}</button>`).join('')}
function negotiate(v){
 const d=S.deals.find(x=>x.id===S.negCur&&x.stage==='proposed')||S.deals.find(x=>x.stage==='proposed'&&x.decide<=S.month),c=CLIENTS[d.id];let msg='';d.negP=false;S.negCur=null;
 learn(d.id==='startup'?'equity':'batna');
 if(v==='give'){d.price*=1-(d.ask||.15);msg='ลูกค้ายิ้ม แต่ราคานี้กินกำไรไปเกือบหมด'}
 if(v==='equity'){d.equity=d.price*.3;d.price*=.7;msg='คุณได้หุ้นสตาร์ทอัพ แต่เงินสดที่จะได้ลดลง 30%'}
 if(v==='trade'&&!String(c.type).startsWith('gov')){d.price*=.95;d.term='50/50';msg='ลูกค้ายอม: ได้มัดจำ 50% ทันที เงินสดดีขึ้นมาก'}
 if(v==='scope'){d.price*=.9;d.scopeCut=.15;msg='ลูกค้ายอม: ราคาลด 10% และขอบเขตงานลด 15% กำไรต่อแต้มงานเท่าเดิม';learn('zopa')}
 if(v==='walk'){const b=batna(d);d.stage='lost';d.walk=true;comp('fin',b.lv==='แข็ง'?85:b.lv==='กลาง'?60:30);log(`ปฏิเสธเงื่อนไขของ ${c.who} อย่างสุภาพ (BATNA ${b.lv})`);modal(`<h2><span class="ptitle">ไม่รับงานที่ราคานี้</span></h2><p>${b.lv==='อ่อน'?'คุณถอยออกมาทั้งที่งานในมือน้อยและเงินสดบาง ต้องรีบหางานใหม่':'คุณรักษาราคาและเวลาของทีมไว้ให้งานที่คุ้มกว่า'}</p><p class="note">BATNA ${b.lv}: งานอื่นในมือ ${B(b.others)} · Runway ${b.rw.toFixed(1)} เดือน</p><button class="pri" data-act="close">รับทราบ</button>`);return}
 if(v==='firm'){const ok=rnd()<clamp((d.facts.includes('value')?.9:.4)+batna(d).adj,.1,.95);if(ok)msg='ลูกค้าเห็นมูลค่าและยอมจ่ายเต็มราคา';else if(rnd()<.5){d.stage='lost';log(`${c.who} ไม่ยอมราคา ดีลหลุด`);modal(`<h2><span class="ptitle">ดีลหลุด</span></h2><p>ลูกค้ายังไม่เห็นว่าทำไมต้องจ่ายเท่านี้ เพราะคุณยังไม่ได้ทำให้เขาพูดถึงมูลค่าที่จะได้ (คำถามแบบ N)</p><button class="pri" data-act="close">รับทราบ</button>`);return}else{d.price*=.9;msg='ลูกค้าต่อรองจนได้ลด 10%'}}
 win(d);modal(`<h2><span class="ptitle">เซ็นสัญญาแล้ว</span></h2><p>${esc(msg)}</p><p>มูลค่าสัญญา ${B(d.price)} · งวดเงิน ${d.term}</p><p class="note">${c.type==='govs'?'หน่วยงานรัฐหักภาษี ณ ที่จ่าย 1%':d.ewht&&ewhtOn()?'ลูกค้าจ่ายผ่านระบบ e-Withholding Tax หักภาษี ณ ที่จ่ายเพียง 1% (มาตรการถึงสิ้นปี 2570)':'ลูกค้าเอกชนหักภาษี ณ ที่จ่าย 3%'} ทุกครั้งที่จ่าย</p><button class="pri" data-act="close">เริ่มงาน</button>`);
}
function win(d){
 const c=CLIENTS[d.id],o=c.options?c.options.find(x=>x.id===d.opt):null,t=TERMS[d.term]||TERMS['30/40/30'];
 d.stage='won';d.wonM=S.month;repAdj(3,d.id,'ได้งานใหม่: '+c.name);if(d.price>=2000000){newsAdd('news',`ข่าวในวงการ: ${S.profile.name} ได้งาน ${c.name} มูลค่า ${B(d.price)}`);repAdj(1,'talent','ข่าวบริษัทได้งานใหญ่')}
 d.proj={effort:(o?o.effort:d.effort)*(1-(d.scopeCut||0))*libF(c),done:0,q:plan().strat==='diff'?85:80,paidMid:false,due:d.due,start:S.month};
 {d.proj.bc=d.estCost?d.estCost*(1-(d.scopeCut||0)):d.proj.effort*dcPt();d.proj.ds=1;{const np=ENGINE.netPrice(d.price,c);d.estGM=np?(np-d.proj.bc)/np:0}if(!String(c.type).startsWith('gov')&&rnd()<(c.budget>=900000?.6:.35)){d.ewht=true;if(ewhtOn())learn('ewht')}if(libF(c)<1)log(`ใช้โค้ดจากคลังของบริษัท งาน ${projName(d.id)} ลดลง ${Math.round((1-libF(c))*100)}%`)}
 if(t.d&&!String(c.type).startsWith('gov'))addRecv(d,t.d,'มัดจำ',S.month+1);
 log(`เซ็นสัญญากับ ${c.who} มูลค่า ${B(d.price)}`);learn('wht');mail(c.who,c.type.startsWith('gov')?'gov':'client',`ยืนยันการว่าจ้าง: ${c.name}`,`ยินดีเริ่มงานร่วมกันครับ มูลค่าสัญญา ${B(d.price)} (${ENGINE.vatIncluded(c)?'รวม VAT แล้ว':'ไม่รวม VAT'})\nรบกวนนัดประชุม Kick-off เพื่อยืนยันขอบเขตและเกณฑ์ตรวจรับ`,{need:true,chk:'ko:'+d.id,act:{l:'ประชุม Kick-off (1)',a:'kickoff',id:d.id}});
 const bench=S.team.filter(p=>!p.as&&p.r!=='Account Manager'&&p.r!=='Business Analyst (BA)');bench.forEach(p=>p.as=d.id);log(bench.length?`จัด ${bench.map(p=>p.n).join(', ')} ที่ว่างอยู่ลงโปรเจคนี้ ปรับได้ในส่วนทีม`:'ไม่มีใครว่าง ต้องดึงคนจากงานอื่นมาทำโปรเจคนี้');
 {const v=projV(d)||teamV()*.5;d.proj.planM=c.type==='gov'?(c.months||6):Math.max(1,Math.ceil(d.proj.effort/Math.max(1,v)))}
}
function addRecv(d,pct,label,m){ENGINE.addReceivable(S,d,CLIENTS[d.id],pct,label,m)}

