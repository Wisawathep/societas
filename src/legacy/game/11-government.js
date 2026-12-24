// ---------- government ----------
function readTor(id){
 const d=deal(id),c=CLIENTS[id];if(!d||!spend(1))return;
 const keys=Object.keys(c.tor),left=keys.filter(k=>!d.facts.includes(k));
 const got=left.filter(k=>k!=='mig'||rnd()<.5).slice(0,d.stage==='tor'?6:3);
 got.forEach(k=>d.facts.push(k));d.stage='prep';learn('ebid');
 modal('',{k:'tor',rows:got.map(k=>[c.tor[k].k,c.tor[k].v]),more:!d.facts.includes('mig')});
}
function bidPrep(id){
 const d=deal(id),c=CLIENTS[id];if(!d)return;if(S.ap<2)return toast('แต้มเวลาไม่พอเดือนนี้');if(blk())return toast('บริษัทอยู่ในบัญชีผู้ทิ้งงานถึง '+mLab(S.blk.until)+' ยื่นงานรัฐไม่ได้');const okRef=refMax()>=c.reqV;
 modal('',{k:'bidPrep',id:d.id,name:c.name,type:c.type,budget:c.budget,bond:bidBond(c.budget),sme:smeGov(c.budget*.9),govYear:govYear(),
  okRef,refMax:refMax(),reqV:c.reqV,w:c.w,eff:c.eff+(d.facts.includes('mig')?c.hid:0),mig:d.facts.includes('mig'),cp:dcPt()});
}
function bid(id){
 const d=deal(id),c=CLIENTS[id],way=$('gWay').value,price=+$('gPrice').value||0,extra=+$('gQ').value;
 if(price<100000)return;const bond=bidBond(c.budget);if(bond>ENGINE.funds(S))return toast(`เงินสดไม่พอวางหลักประกันซอง ${B(bond)}`);if(!spend(2+extra))return;
 ENGINE.lockCash(S,bond);learn('bond');
 {const why=($('gWhy')?.value||'').trim(),eff=c.eff+(d.facts.includes('mig')?c.hid:0),sh=ENGINE.jvShare(way),cst=eff*sh*costPt(),net=price*sh,mg=net?(net-cst)/net:0,o2=outflow(),rwA=o2?S.cash/o2:9;
  const ev=evalDec('bid','ยื่นซอง e-Bidding '+projName(id),[d.facts.length>=6?[2,'อ่าน TOR ครบ']:d.facts.length>=4?[1,'อ่าน TOR บางส่วน']:[0,'แทบไม่ได้อ่าน TOR'],d.facts.includes('mig')?[2,'เจองานแฝงในภาคผนวกก่อนตั้งราคา']:[1,'ยังไม่ได้อ่านภาคผนวก อาจมีงานแฝง'],mg>=.15?[2,`กำไรส่วนของคุณ ≈ ${Math.round(mg*100)}%`]:mg>0?[1,`กำไรบาง ≈ ${Math.round(mg*100)}%`]:[0,'ราคานี้ขาดทุนเมื่อเทียบต้นทุนทีม'],(way==='jv'||refMax()>=c.reqV)&&rwA>=3?[2,refMax()>=c.reqV&&way==='self'?'ใช้ผลงานรัฐของบริษัทยื่นเอง และเงินสดพอรองานรัฐ':'ร่วมค้าเพื่อให้ผ่านคุณสมบัติ และเงินสดพอรองานรัฐ']:way==='jv'?[1,`ผ่านคุณสมบัติ แต่ Runway ${rwA.toFixed(1)} เดือน งานรัฐเงินเข้าช้า`]:[0,'ยื่นเองทั้งที่ไม่มีผลงานรัฐตาม TOR'],why.length>=20?[2,'อธิบายเหตุผลได้ชัด']:why?[1,'เหตุผลสั้นเกินไป']:[0,'ไม่ได้เขียนเหตุผล']],why);
  comp('biz',ev.dims[0][1]*50);comp('fin',ev.dims[2][1]*50);comp('risk',ev.dims[3][1]*50);comp('strat',S.profile.focus==='gov'?80:55);d.bidEval=ev}
 Object.assign(d,{way,price,qual:extra,stage:'bid',decide:S.month,estCost:(c.eff+(d.facts.includes('mig')?c.hid:0))*ENGINE.jvShare(way)*dcPt()});
 log(`ยื่นซอง e-Bidding ${projName(id)} ราคา ${B(price)}${bond?' วางหลักประกันซอง '+B(bond):' (ไม่ต้องวางหลักประกันซอง)'}`);
 if(!S.brokerSeen||rnd()<.3){S.brokerSeen=1;S.brokerId=id;S.event={k:'broker'}}render();save();reflect(d.bidEval,()=>runEvent());
}
// one e-Bidding result for the month summary and the e-GP mail (src/ui/GovResult.tsx draws it)
function govResult(d,lines){
 const c=CLIENTS[d.id];ENGINE.moveBond(S,lines,-bidBond(c.budget),'ได้หลักประกันซองคืน: '+projName(d.id));
 if(blk()){d.stage='lost';return {k:'blk',name:projName(d.id)}}if(d.way==='self'&&refMax()<c.reqV){d.stage='lost';learn('appeal');learn('reflet');return {k:'noref',name:projName(d.id),reqV:c.reqV}}
 const q0=ENGINE.govQuality({qual:d.qual,facts:d.facts.length,govFocus:S.profile.focus==='gov',sa:has('System Analyst (SA)'),pm:has('Project Manager (PM)'),ux:has('UX/UI Designer'),hasReference:refMax()>0,org:ENGINE.orgEffects(S).gov})+ENGINE.domainBid(S,c);
 const EB=ENGINE.evaluateBids({price:d.price,budget:c.budget,nComp:c.nComp||3,w:c.w||.5,q0,cheat:!!d.cheat,sme:smeGov(d.price)},rnd);
 const {all,big,qual,pass,score,bi,W}=EB;
 if(!pass[0]){d.stage='lost';learn('techpass');return {k:'tech',name:projName(d.id),q:qual[0]}}
 if(EB.over){d.stage='lost';learn('refprice');return {k:'over',name:projName(d.id),price:d.price,budget:c.budget}}
 let won=EB.won,smeWin=EB.smeWin;if(smeWin)learn('smepref');
 if(EB.smeMissed)learn('smepref');
 if(won){
  const share=ENGINE.jvShare(d.way);d.effort=Math.round((c.eff+c.hid)*share);d.mig=!d.facts.includes('mig');d.due=S.month+(c.months||6)+1;const cut=d.price-EB.price;d.price=EB.price;d.term='gov';d.price*=share;
  win(d);const pb=d.price*CFG.PERF_BOND;ENGINE.moveBond(S,lines,pb,'วางหลักประกันสัญญา 5%: '+projName(d.id));d.pbond=pb;
  return {k:'won',name:projName(d.id),sme:!!smeWin,score:score[0],n:all.length,pb,jv:d.way==='jv',price:d.price,mig:!!d.mig,hid:Math.round(c.hid*share),cut};
 }
 d.stage='lost';learn('appeal');return {k:'lost',name:projName(d.id),score:score[0],best:Math.max(...score.slice(1)),rival:rival('govs').n,pass:pass.filter(Boolean).length,n:all.length,smeMiss:!!(W===1&&big[bi-1]&&!smeGov(d.price)&&d.price<=all[bi]*(1+CFG.SME_PREF))};
}
