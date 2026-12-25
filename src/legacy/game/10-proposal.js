// ---------- proposal ----------
function propose(id){
 const d=deal(id),c=CLIENTS[id];if(S.ap<2)return toast('แต้มเวลาไม่พอเดือนนี้');
 modal('',{k:'proposal',id,name:c.name,type:c.type,budget:c.budget,cp:dcPt(),oh:ohPt(),tv:teamV(),gm:plan().gm,
  opts:c.options.filter(o=>!o.need||d.facts.includes(o.need)).map(o=>({id:o.id,name:o.name,effort:o.effort,need:!!o.need})),tips:mode()==='blind'?null:{pain:d.facts.includes('pain'),value:d.facts.includes('value')}});
}
function sendProp(id){
 const d=deal(id),c=CLIENTS[id],o=c.options.find(x=>x.id===$('pOpt').value),price=+$('pPrice').value||0,term=$('pTerm').value,type=$('pType').value;
 if(price<50000)return;if(c.type.startsWith('gov')&&blk())return toast('บริษัทอยู่ในบัญชีผู้ทิ้งงาน หน่วยงานรัฐรับข้อเสนอไม่ได้จนถึง '+mLab(S.blk.until));if(!spend(2))return;
 learn('cost');
 const r=d.facts.length/Object.keys(c.facts).length,P=S.profile;
 // win chance: src/engine/sales.ts; kept on the deal so a deferred answer uses the same number (review 2026-12-22 LG-07)
 const ch=ENGINE.winChance({fit:o.fit,price,budget:c.budget,type:c.type,facts:d.facts.length,factsTotal:Object.keys(c.facts).length,knowsValue:d.facts.includes('value'),termPen:TERMS[term].pen,strat:plan().strat,inFocus:ENGINE.inFocus(P.focus,c),rep:repWinAdj(c),trust:repSeg(mseg(c)),newMarket:!!(S.growth&&S.growth.k==='mdev'&&S.growth.seg===mseg(c)&&S.month-S.growth.m<6),
  bonus:(type==='tm'?-.05:0)+CEO_BG[P.ceo].ch+(P.focus==='priv'&&c.type!=='govs'?.05:0)+(has('UX/UI Designer')&&c.type!=='govs'?.05:0)+OFFICE[P.office].rep/100+ENGINE.domainWin(S,c)+ENGINE.briefWin(d)+.03*nSales()+ENGINE.provenBonus(S,mseg(c))+(meddN(d)-4)*.015-(($('pIP')||{}).value==='keep'?(c.type==='priv'&&c.budget>=900000?.08:.04):0)-(id==='factory'&&!d.facts.includes('quote')?.1:0)-(id==='factory'&&term==='50/50'?.2:0)});
 const why=($('pWhy')?.value||'').trim(),cst=o.effort*dcPt(),np=ENGINE.netPrice(price,c),gmA=np?(np-cst)/np:0,o2=outflow(),rwA=o2?S.cash/o2:9,nf=Object.keys(c.facts).length;
 const ev=evalDec('proposal',`ส่งข้อเสนอ: ${c.name}`,[
  d.facts.includes('pain')?[2,'รู้ Pain จริงก่อนเสนอ']:d.facts.length>=2?[1,'รู้สถานการณ์บางส่วน แต่ยังไม่รู้ Pain จริง']:[0,'เสนอโดยแทบไม่รู้ปัญหาของลูกค้า'],
  r>=.8?[2,`รู้ข้อมูล ${d.facts.length}/${nf} เรื่อง`]:r>=.5?[1,`รู้ข้อมูล ${d.facts.length}/${nf} เรื่อง${d.facts.includes('dm')?'':' ยังไม่รู้ผู้ตัดสินใจ'}`]:[0,`รู้ข้อมูลแค่ ${d.facts.length}/${nf} เรื่อง`],
  gmA>=plan().gm/100?[2,`กำไรขั้นต้น ${Math.round(gmA*100)}% ถึงเป้า ${plan().gm}%`]:gmA>=.1?[1,`กำไรขั้นต้น ${Math.round(gmA*100)}% ต่ำกว่าเป้า ${plan().gm}%`]:[0,`กำไรขั้นต้น ${Math.round(gmA*100)}% เสี่ยงขาดทุน`],
  TERMS[term].d>0||rwA>=4?[2,TERMS[term].d>0?'ขอมัดจำ ช่วยเงินสดระหว่างทำงาน':`Runway ${rwA.toFixed(1)} เดือน รับงานไม่มีมัดจำไหว`]:rwA<2?[0,`ไม่มีมัดจำทั้งที่ Runway เหลือ ${rwA.toFixed(1)} เดือน`]:[1,'ไม่มีมัดจำ ควรดู forecast ก่อน'],
  why.length>=20?[2,'อธิบายเหตุผลได้ชัด']:why?[1,'เหตุผลสั้นเกินไป']:[0,'ไม่ได้เขียนเหตุผล']],why);
 comp('comm',(ev.dims[0][1]+ev.dims[1][1])*25);comp('fin',ev.dims[2][1]*50);comp('risk',ev.dims[3][1]*50);comp('biz',ev.dims[0][1]*50);
 Object.assign(d,{opt:o.id,price,term,type,stage:'proposed',why,estCost:cst,ch,ip:($('pIP')||{}).value||'client'});if(d.ip==='keep')learn('copyright');
 if(!d.facts.includes('dm')&&!d.waited){d.waited=true;d.decide=S.month+(id==='factory'&&price>1000000?2:1);log(`${c.who}: "ขอเอาไปคุยกับคนที่บ้าน/หุ้นส่วนก่อนนะ" ข้อเสนอค้างไปเดือนหน้า`);learn('meddic');return reflect(ev,()=>close())}
 d.decide=S.month;reflect(ev,()=>resolveProp(d,ch));
}
function resolveProp(d,ch){
 const c=CLIENTS[d.id];
 if(ch===undefined)ch=d.ch;
 if(ch===undefined){/* sent before d.ch existed */const o=c.options.find(x=>x.id===d.opt);ch=ENGINE.proposalChance({fit:o.fit,price:d.price,budget:c.budget,facts:d.facts.length,factsTotal:Object.keys(c.facts).length,termPen:TERMS[d.term].pen})}
 if(rnd()>clamp(ch+(d.vc||0),.02,.97)){d.stage='lost';repAdj(d.price>c.budget?-2:-1,d.id,'แพ้การเสนอราคา: '+c.who);log(`${c.who} ปฏิเสธข้อเสนอ`);const cw=Math.round(c.budget*(.72+rnd()*.2)/10000)*10000;d.compWin=cw;
  modal('',{k:'propLost',who:c.who,known:d.facts.length,total:Object.keys(c.facts).length,rival:rival(mseg(c)).n,compWin:d.compWin,price:d.price});return}
 negModal(d)}
function negModal(d){const c=CLIENTS[d.id];S.negCur=d.id;d.negP=false;d.negS=true;if(d.ask==null){d.ask=negAsk(c);sigPush('ask',d.ask)}const aP=Math.round(d.ask*100);
 const disc=ENGINE.negotiationAsk(d,c),O=ENGINE.negotiationOptions(S,d,c,batna(d));
 modal('',{k:'neg',who:c.who,disc,price:d.price,term:d.term,batna:d.id==='startup'?null:batnaData(d),opts:O});
}
function negotiate(v){
 const d=S.deals.find(x=>x.id===S.negCur&&x.stage==='proposed')||S.deals.find(x=>x.stage==='proposed'&&x.decide<=S.month),c=CLIENTS[d.id];let msg='';d.negP=false;S.negCur=null;
 learn(d.id==='startup'?'equity':'batna');
 const R=ENGINE.negotiate(S,d,c,v,rnd,()=>batna(d));if(v==='scope')learn('zopa');
 if(R.out==='walk'){const b=R.b;comp('fin',b.lv==='แข็ง'?85:b.lv==='กลาง'?60:30);log(`ปฏิเสธเงื่อนไขของ ${c.who} อย่างสุภาพ (BATNA ${b.lv})`);modal('',{k:'negWalk',lv:b.lv,others:b.others,rw:b.rw});return}
 if(R.out==='lost'){log(`${c.who} ไม่ยอมราคา ดีลหลุด`);modal('',{k:'negLost'});return}
 msg=R.msg;
 win(d);modal('',{k:'signed',msg,price:d.price,term:d.term,wht:c.type==='govs'?'gov':d.ewht&&ewhtOn()?'ewht':'priv'});
}
function win(d){
 const c=CLIENTS[d.id],lib=ENGINE.libFactor(S,mseg(c));
 const bench=ENGINE.startContract(S,d,c,rnd,{repAdj:(x,s,w)=>repAdj(x,s,w),news:(k,x)=>newsAdd(k,x),learn,log,addRecv:(a,p,l,m)=>addRecv(a,p,l,m),money:B,lib,dcPt:dcPt(),strategy:plan().strat,ewhtOn:ewhtOn()});
 if(lib<1)log(`ใช้โค้ดจากคลังของบริษัท งาน ${projName(d.id)} ลดลง ${Math.round((1-lib)*100)}%`);
 log(`เซ็นสัญญากับ ${c.who} มูลค่า ${B(d.price)}`);learn('wht');mail(c.who,c.type.startsWith('gov')?'gov':'client',`ยืนยันการว่าจ้าง: ${c.name}`,`ยินดีเริ่มงานร่วมกันครับ มูลค่าสัญญา ${B(d.price)} (${ENGINE.vatIncluded(c)?'รวม VAT แล้ว':'ไม่รวม VAT'})\nรบกวนนัดประชุม Kick-off เพื่อยืนยันขอบเขตและเกณฑ์ตรวจรับ`,{need:true,chk:'ko:'+d.id,act:{l:'ประชุม Kick-off (1)',a:'kickoff',id:d.id}});
 log(bench.length?`จัด ${bench.map(p=>p.n).join(', ')} ที่ว่างอยู่ลงโครงการนี้ ปรับได้ในส่วนทีม`:'ไม่มีใครว่าง ต้องดึงคนจากงานอื่นมาทำโครงการนี้');
}
function addRecv(d,pct,label,m){ENGINE.addReceivable(S,d,CLIENTS[d.id],pct,label,m)}

