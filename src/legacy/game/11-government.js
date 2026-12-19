// ---------- government ----------
function readTor(id){
 const d=deal(id),c=CLIENTS[id];if(!d||!spend(1))return;
 const keys=Object.keys(c.tor),left=keys.filter(k=>!d.facts.includes(k));
 const got=left.filter(k=>k!=='mig'||rnd()<.5).slice(0,d.stage==='tor'?6:3);
 got.forEach(k=>d.facts.push(k));d.stage='prep';learn('ebid');
 modal(`<h2><span class="ptitle">อ่าน TOR</span></h2>${got.map(k=>`<p><b>${esc(c.tor[k].k)}:</b> ${esc(c.tor[k].v)}</p>`).join('')}${!d.facts.includes('mig')?'<p class="note">TOR ยาวมาก อาจยังมีรายละเอียดในภาคผนวกที่ยังไม่ได้อ่าน</p>':''}<button class="pri" data-act="close">ปิด</button>`);
}
function bidPrep(id){
 const d=deal(id),c=CLIENTS[id];if(!d)return;if(S.ap<2)return toast('แต้มเวลาไม่พอเดือนนี้');if(blk())return toast('บริษัทอยู่ในบัญชีผู้ทิ้งงานถึง '+mLab(S.blk.until)+' ยื่นงานรัฐไม่ได้');const okRef=refMax()>=c.reqV;
 modal(`<h2><span class="ptitle">เตรียมยื่นซอง e-Bidding</span></h2><p class="note">${esc(c.name)} · วงเงินงบประมาณ ${B(c.budget)} · ${bidBond(c.budget)?'หลักประกันซอง '+B(bidBond(c.budget))+' (ถูกล็อกจนรู้ผล)':'วงเงินไม่เกิน 5 ล้านบาท ไม่ต้องวางหลักประกันซอง'} · ถ้าชนะต้องวางหลักประกันสัญญา 5%<br>สถานะ SME: ${smeGov(c.budget*.9)?'ใช้สิทธิ SME ได้ (งานรัฐปีนี้รวมกับงานนี้ไม่เกินรายได้ต่อปี)':'<b class="warn">ใช้สิทธิ SME ไม่ได้: งานรัฐปีนี้ '+B(govYear())+' รวมงานนี้จะเกินรายได้ต่อปี '+B(revRef())+'</b>'} · ข้อเสนอเทคนิคต้องได้ 70 คะแนนขึ้นไป</p>
 <label for="gWay">วิธียื่น</label><select id="gWay"><option value="jv">กิจการร่วมค้ากับบริษัทที่มีผลงานรัฐ (พาร์ทเนอร์รับส่วนแบ่ง 30%)</option><option value="self" ${okRef?'selected':''}>ยื่นเองในนามบริษัท ${okRef?'(หนังสือรับรองผลงานของคุณผ่านเกณฑ์)':'(ผลงานสัญญาเดียวสูงสุดของคุณ '+B(refMax())+' ยังไม่ถึง '+B(c.reqV)+' จะไม่ผ่านคุณสมบัติ)'}</option></select>
 <div class="grid2" style="margin-top:10px"><div><label for="gPrice">ราคาที่เสนอ (บาท)</label><input id="gPrice" type="number" inputmode="numeric" step="10000" value="${Math.round(c.budget*.92/10000)*10000}"></div><div><label for="gQ">ทุ่มเวลาเขียนข้อเสนอเทคนิค</label><select id="gQ"><option value="0">ปกติ</option><option value="1">เต็มที่ (+1 แต้มเวลา)</option></select></div></div>
 <p class="note" id="gHint"></p><label for="gWhy">เหตุผลของราคาและวิธียื่นนี้</label><textarea id="gWhy" rows="2"></textarea><div class="acts"><button class="pri" data-act="bid" data-id="${d.id}">ยื่นซอง (2)</button><button data-act="close">ยกเลิก</button></div>`);
 const upd=()=>{const eff=c.eff+(d.facts.includes('mig')?c.hid:0),cost=eff*dcPt(),p=+$('gPrice').value||0,net=$('gWay').value==='jv'?p*.7:p;$('gHint').textContent=`${c.w===1?'ตัดสินด้วยราคาต่ำสุด':'ราคา '+c.w*100+'% คุณภาพ '+Math.round(100-c.w*100)+'%'} · งานประมาณ ${eff} แต้มงาน${d.facts.includes('mig')?' (รวมขอบเขตแฝงในภาคผนวก)':''} · ต้นทุนตรง ≈ ${B(cost)} · รายได้ส่วนของคุณ ${B(net)} · กำไร ≈ ${B(net-cost)}`};
 ['gWay','gPrice'].forEach(i=>$(i).addEventListener('input',upd));upd();
}
function bid(id){
 const d=deal(id),c=CLIENTS[id],way=$('gWay').value,price=+$('gPrice').value||0,extra=+$('gQ').value;
 if(price<100000)return;if(!spend(2+extra))return;
 const bond=bidBond(c.budget);S.cash-=bond;S.bonds+=bond;learn('bond');
 {const why=($('gWhy')?.value||'').trim(),eff=c.eff+(d.facts.includes('mig')?c.hid:0),cst=eff*costPt(),net=way==='jv'?price*.7:price,mg=net?(net-cst)/net:0,o2=outflow(),rwA=o2?S.cash/o2:9;
  const ev=evalDec('bid','ยื่นซอง e-Bidding '+projName(id),[d.facts.length>=6?[2,'อ่าน TOR ครบ']:d.facts.length>=4?[1,'อ่าน TOR บางส่วน']:[0,'แทบไม่ได้อ่าน TOR'],d.facts.includes('mig')?[2,'เจองานแฝงในภาคผนวกก่อนตั้งราคา']:[1,'ยังไม่ได้อ่านภาคผนวก อาจมีงานแฝง'],mg>=.15?[2,`กำไรส่วนของคุณ ≈ ${Math.round(mg*100)}%`]:mg>0?[1,`กำไรบาง ≈ ${Math.round(mg*100)}%`]:[0,'ราคานี้ขาดทุนเมื่อเทียบต้นทุนทีม'],(way==='jv'||(S.govRef||0)>=c.reqV)&&rwA>=3?[2,(S.govRef||0)>=c.reqV&&way==='self'?'ใช้ผลงานรัฐของบริษัทยื่นเอง และเงินสดพอรองานรัฐ':'ร่วมค้าเพื่อให้ผ่านคุณสมบัติ และเงินสดพอรองานรัฐ']:way==='jv'?[1,`ผ่านคุณสมบัติ แต่ Runway ${rwA.toFixed(1)} เดือน งานรัฐเงินเข้าช้า`]:[0,'ยื่นเองทั้งที่ไม่มีผลงานรัฐตาม TOR'],why.length>=20?[2,'อธิบายเหตุผลได้ชัด']:why?[1,'เหตุผลสั้นเกินไป']:[0,'ไม่ได้เขียนเหตุผล']],why);
  comp('biz',ev.dims[0][1]*50);comp('fin',ev.dims[2][1]*50);comp('risk',ev.dims[3][1]*50);comp('strat',S.profile.focus==='gov'?80:55);d.bidEval=ev}
 Object.assign(d,{way,price,qual:extra,stage:'bid',decide:S.month,estCost:(c.eff+(d.facts.includes('mig')?c.hid:0))*dcPt()});
 log(`ยื่นซอง e-Bidding ${projName(id)} ราคา ${B(price)}${bond?' วางหลักประกันซอง '+B(bond):' (ไม่ต้องวางหลักประกันซอง)'}`);
 if(!S.brokerSeen||rnd()<.3){S.brokerSeen=1;S.brokerId=id;S.event={k:'broker'}}render();save();reflect(d.bidEval,()=>runEvent());
}
function govResult(d){
 const c=CLIENTS[d.id],bond=bidBond(c.budget);S.bonds-=bond;S.cash+=bond;
 if(blk()){d.stage='lost';return `${esc(projName(d.id))}: บริษัทของคุณ <b>ไม่ผ่านคุณสมบัติ</b> เพราะอยู่ในบัญชีผู้ทิ้งงาน`}if(d.way==='self'&&refMax()<c.reqV){d.stage='lost';learn('appeal');learn('reflet');return `${esc(projName(d.id))}: บริษัทของคุณ <b>ไม่ผ่านคุณสมบัติ</b> เพราะไม่มีหนังสือรับรองผลงานสัญญาเดียวถึง ${B(c.reqV)} ตาม TOR`}
 const nC=c.nComp||3,comp=Array.from({length:nC},()=>c.budget*(.82+rnd()*.15)),big=comp.map(()=>rnd()<.45),W=c.w||.5;
 const all=[d.price,...comp];
 const q0=52+d.qual*12+Math.min(6,d.facts.length)*2.5+(S.profile.focus==='gov'?8:0)+(has('System Analyst (SA)')?6:0)+(has('Project Manager (PM)')?4:0)+(has('UX/UI Designer')?3:0)+(refMax()>0?4:0);
 const qual=[Math.min(98,q0),...comp.map(()=>62+rnd()*28)],pass=qual.map(q=>q>=CFG.TECH_PASS);
 if(!pass[0]){d.stage='lost';learn('techpass');return `${esc(projName(d.id))}: <b class="bad">ไม่ผ่านเกณฑ์เทคนิค</b> ข้อเสนอได้ ${qual[0].toFixed(0)} คะแนน ต่ำกว่าขั้นต่ำ ${CFG.TECH_PASS} จึงไม่ถูกนำราคามาพิจารณา (อ่าน TOR ให้ครบ ทุ่มเวลาเขียนข้อเสนอ และมี SA/PM ช่วย)`}
 const min=Math.min(...all.filter((p,i)=>pass[i]));
 const score=all.map((p,i)=>pass[i]?W*100*min/p+(1-W)*qual[i]:-1);
 let bi=0;score.forEach((s,i)=>{if(s>score[bi])bi=i});
 let won=bi===0&&!d.cheat,smeWin=false;
 if(!won&&!d.cheat&&W===1&&big[bi-1]&&smeGov(d.price)&&d.price<=all[bi]*(1+CFG.SME_PREF)){won=true;smeWin=true;learn('smepref')}
 if(!won&&W===1&&big[bi-1]&&!smeGov(d.price)&&d.price<=all[bi]*(1+CFG.SME_PREF))learn('smepref');
 if(won){
  d.effort=c.eff+c.hid;d.mig=!d.facts.includes('mig');d.due=S.month+(c.months||6)+1;d.price=d.price;d.term='gov';
  const share=d.way==='jv'?.7:1;d.price*=share;
  win(d);const pb=d.price/share*CFG.PERF_BOND;S.cash-=pb;S.bonds+=pb;d.pbond=pb;
  return `${esc(projName(d.id))}: <b class="ok">ชนะ</b> ${smeWin?'ด้วยสิทธิ SME (ราคาสูงกว่ารายใหญ่ไม่เกิน 10%)':'คะแนนคุณ '+score[0].toFixed(1)+' สูงสุดจาก '+all.length+' ราย'} · วางหลักประกันสัญญา ${B(pb)} ${d.way==='jv'?' · ส่วนของคุณหลังแบ่งพาร์ทเนอร์ '+B(d.price):' · ยื่นเองในนามบริษัท ได้เต็มมูลค่า'}${d.mig?'<br><span class="warn">หมายเหตุ: ภาคผนวกที่คุณไม่ได้อ่านกำหนดให้ย้ายเอกสารเก่า 10 ปี งานเพิ่มอีก ${c.hid} แต้มงาน</span>':''}`;
 }
 d.stage='lost';learn('appeal');return `${esc(projName(d.id))}: <b class="bad">ไม่ชนะ</b> คะแนนคุณ ${score[0].toFixed(1)} ผู้ชนะได้ ${Math.max(...score.slice(1)).toFixed(1)} (${esc(rival('govs').n)}) · ผ่านเกณฑ์เทคนิค ${pass.filter(Boolean).length}/${all.length} ราย${W===1&&big[bi-1]&&!smeGov(d.price)&&d.price<=all[bi]*(1+CFG.SME_PREF)?' · <span class="warn">ราคาคุณอยู่ในช่วงสิทธิ SME แต่ใช้สิทธิไม่ได้ เพราะงานรัฐปีนี้รวมจะเกินรายได้ต่อปี</span>':''}`;
}


