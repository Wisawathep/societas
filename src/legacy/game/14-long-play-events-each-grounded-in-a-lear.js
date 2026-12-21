// ---------- long-play events (each grounded in a learning card) ----------
const actP=()=>S.deals.filter(d=>d.stage==='won'&&d.proj&&d.proj.done<d.proj.effort);
const doneP=()=>S.deals.filter(d=>d.stage==='won'&&d.proj&&d.proj.done>=d.proj.effort);

// event rules and text: src/engine/events.ts + src/content/events.json (ENGINE.xevTable keeps the legacy XEV shape)
const XENV={rng:rnd,client:id=>CLIENTS[id],projName:id=>projName(id),money:n=>B(n),rp:x=>rp(x),repAdj:(x,s,w,v)=>repAdj(x,s,w,v),xcost:(l,a,p)=>xcost(l,a,p),learn:k=>learn(k),addRecv:(d,p,l,m)=>addRecv(d,p,l,m),genClient:(i,k)=>genClient(i,k),addLead:id=>addLead(id),blkSet:w=>blkSet(w),invPaid:r=>invPaid(r),abandon:(d,w)=>abandon(d,w),repAll:()=>repAll()};
const XEV=ENGINE.xevTable(()=>S,XENV);
function phase2(d){const c=CLIENTS[d.id];if(!c||c.type==='gov'||!c.facts||!c.options)return;d.rep2=(d.rep2||0)+1;const n=d.rep2+1,id=d.id+'_p'+n+Date.now().toString(36).slice(-3),base=c.name.replace(/ · เฟส \d+$/,'');
 const nc={...c,repeat:true,name:base+' · เฟส '+n,budget:Math.round(c.budget*(.6+rnd()*.6)/10000)*10000,opening:`ระบบที่ทำไปใช้งานได้ดีครับ อยากต่อยอดเฟส ${n} คราวนี้อยากให้ช่วยเรื่องที่ยังค้างอยู่`,options:c.options.map(o=>({...o,effort:Math.max(5,Math.round(o.effort*(.5+rnd()*.4)))}))};
 S.custom=S.custom||{};S.custom[id]=nc;CLIENTS[id]=nc;S.deals.push({id,stage:'met',facts:Object.keys(c.facts),meet:1,parent:d.id});log(`${c.who} ติดต่อกลับมาคุยงานเฟส ${n} (ลูกค้าเดิม รู้ข้อมูลครบแล้ว ทำ Proposal ได้เลย)`);learn('upsell');learn('kam')}
const MENTOR='คุณอรุณี อดีต CEO Software House 15 ปี (ตัวละครสมมติ)';
function mentor(){if(S.mentorM===S.month)return toast('เดือนนี้คุยกับเมนเทอร์ไปแล้ว');
 const y=yr(S.month),locked=Object.keys(CARDS).filter(k=>!S.cards.includes(k)&&!S.queue.includes(k)&&CARDS[k].lv<=y+1);
 if(!locked.length)return toast(Object.keys(CARDS).some(k=>!S.cards.includes(k))?'การ์ดที่เหลือต้องรอให้บริษัทอยู่นานขึ้นอีกปี':'คุณเรียนครบทุกการ์ดแล้ว');
 if(!spend(1))return;S.mentorM=S.month;
 const o=outflow(),rw=o?S.cash/o:9,open=S.deals.filter(d=>['lead','qual','met','proposed'].includes(d.stage)).length,a=actP(),why=[];
 if(rw<4)why.push(['fin',`เงินสดเหลือใช้ได้อีกราว ${rw.toFixed(1)} เดือน วันนี้อยากคุยเรื่องเงินก่อน`]);
 if(open<2)why.push(['sales','ดีลในมือเหลือน้อย มาคุยเรื่องการขายกัน']);
 if(a.some(d=>{const s=pstat(d);return s.spi!=null&&s.spi<.9}))why.push(['pm','มีโปรเจคที่ช้ากว่าแผน มาคุยเรื่องการบริหารโปรเจค']);
 if(avgM()<60)why.push(['people','ทีมดูเหนื่อย มาคุยเรื่องคนกัน']);
 if(S.deals.some(d=>CLIENTS[d.id]&&CLIENTS[d.id].type.startsWith('gov')&&d.stage!=='lost'))why.push(['gov','คุณมีงานภาครัฐในมือ มาคุยเรื่องระเบียบและกฎหมายกัน']);
 if(y>=2)why.push(['strat','บริษัทอยู่มาเกินปีแล้ว ถึงเวลาคิดเรื่องทิศทาง']);
 why.push(['lead','วันนี้อยากคุยเรื่องวิธีคิดของผู้บริหาร']);why.push(['sales','มาคุยเรื่องลูกค้ากัน']);why.push(['pm','มาคุยเรื่องการส่งมอบงานกัน']);why.push(['people','มาคุยเรื่องทีมกัน']);why.push(['fin','มาคุยเรื่องตัวเลขกัน']);why.push(['gov','มาคุยเรื่องกฎหมายที่ CEO ต้องรู้']);why.push(['strat','มาคุยเรื่องกลยุทธ์กัน']);
 const g=why.find(([g])=>locked.some(k=>CARDS[k].g===g))||['lead','วันนี้มีเรื่องหนึ่งอยากเล่าให้ฟัง'];let pool=locked.filter(k=>CARDS[k].g===g[0]);if(!pool.length)pool=locked;const now=pool.filter(k=>CARDS[k].lv<=y);const k=pick(now.length?now:pool);
 S.cards.push(k);comp({sales:'comm',pm:'ops',people:'people',fin:'fin',gov:'risk',strat:'strat',lead:'dec'}[CARDS[k].g]||'biz',70);log(`เรียนกับเมนเทอร์: ${CARDS[k].t}`);render();save();
 advPush({r:'her',t:g[1],k});save();if(UI.advIsOpen())BRIDGE.publish(S);else openAdv()}
function annualReview(){const Y=(S.years||[]).slice(-1)[0];if(!Y)return afterMonth();S.annualShown=true;const P=(S.years||[]).slice(-2,-1)[0],pay=S.team.reduce((a,p)=>a+p.s,0);learn('budget');learn('comp');
 modal('',{k:'annual',y:Y.y,pf:Y.pf,rows:[['รายได้ (ตามงานที่ทำเสร็จ)',B(Y.rev),P&&B(P.rev)],['ค่าใช้จ่าย',B(Y.cost),P&&B(P.cost)],['กำไรก่อนภาษี',B(Y.pf),P&&B(P.pf)],['ภาษีเงินได้นิติบุคคลประมาณ',B(Y.tax),P&&B(P.tax)],['เงินสดสิ้นปี',B(Y.cash),P&&B(P.cash)],['ทีม',Y.team+' คน',P&&P.team+' คน'],['ชื่อเสียง',String(Y.rep),P&&P.rep],['การ์ดความรู้',Y.cards+' ใบ',P&&P.cards+' ใบ']],
  bsc:bscRows(Y),planRev:plan().rev,avgRev:Y.rev/12,pay,raise:ENGINE.HR.annual.raise,bonus:ENGINE.HR.annual.bonus,bonusDefault:Y.pf>0?.5:0})}
function annualDo(){S.annualShown=false;S.annualPend=false;const r=+document.querySelector('input[name=aRaise]:checked').value,b=+document.querySelector('input[name=aBonus]:checked').value,pay=S.team.reduce((a,p)=>a+p.s,0),Y=S.years[S.years.length-1];
 ENGINE.annualPay(S,r,b,(l,a)=>xcost(l,a),learn);S.freeReplan=S.month;Y.raise=r;Y.bonus=b;
 comp('people',r>=3&&r<=8?80:35);comp('fin',b&&(Y.pf<=0||S.cash<outflow()*3)?30:70);
 if(r>=5&&rnd()<.6)revAdd('raise');log(`งบปีที่ ${Y.y+1}: ขึ้นเงินเดือน ${r}% โบนัส ${b} เดือน`);save();
 modal('',{k:'annualDone',y:Y.y+1,r,b,bonusAmt:pay*b,newPay:S.team.reduce((a,p)=>a+p.s,0),lossBonus:!!(b&&Y.pf<=0)})}

