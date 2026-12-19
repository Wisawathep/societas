// ===== Side Story: project-sim mode (CEO-style, weekly turns). Prototype role: BA =====
const SIMS={};
SIMS.ba_p1={role:'ba',id:'ba_p1',t:'ระบบจองคิวคลินิก 10 สัปดาห์',client:'คลินิกทันตกรรมยิ้มใส 5 สาขา (สมมติ)',weeks:10,ap:5,cap:4,devStart:3,
 brief:'ลานซอฟต์เซ็นสัญญาทำระบบจองคิวให้คลินิกยิ้มใส 5 สาขา ราคาคงที่ ส่งมอบใน 10 สัปดาห์ คุณเป็น BA ของโครงการ ทีม dev 3 คนจะเริ่มเขียนโค้ดสัปดาห์ที่ 3 และสร้างงานได้ราว 4 แต้มต่อสัปดาห์ (รวมทั้งโครงการราว 32 แต้ม ไม่พอสร้างทุกอย่างที่ถูกขอ) งานของคุณคือค้นหาความต้องการจริง เขียนให้ทีมสร้างได้ และดูแลคนในคลินิก ให้สิ่งที่ส่งมอบสัปดาห์ที่ 10 สร้างคุณค่าจริง ไม่ใช่แค่ครบตามที่ขอ',
 st:[
  {id:'own',n:'ทพ.วรา',r:'เจ้าของคลินิก (ผู้ตัดสินใจ)',look:'doctor',inf:5,sup:55,con:'อยากเพิ่มรายได้ต่อเก้าอี้ทำฟัน และกลัวลงทุนแล้วไม่คุ้ม'},
  {id:'cnt',n:'คุณนก',r:'หัวหน้าเคาน์เตอร์ (ผู้ใช้หลัก)',look:'shop',inf:2,sup:35,con:'กลัวว่าระบบใหม่จะมาแทนตำแหน่งของทีมเคาน์เตอร์'},
  {id:'dau',n:'คุณมิว',r:'ลูกสาวเจ้าของ ดูแลการตลาด',look:'founder',inf:4,sup:60,con:'อยากให้แบรนด์ดูทันสมัยเหมือนเชนใหญ่'},
  {id:'den',n:'ทพญ.เกด',r:'หัวหน้าทันตแพทย์',look:'doctor',inf:3,sup:45,con:'ไม่อยากให้ระบบจองคิวทับเวลาที่หมอต้องใช้ทำเคสยาว'},
  {id:'acc',n:'พี่ปุ้ม',r:'ฝ่ายบัญชี',look:'officer',inf:2,sup:50,con:'เบื่อการกระทบยอดเงินมัดจำด้วยมือทุกเย็น'}],
 needs:[
  {id:'n1',t:'เตือนนัดทาง LINE ให้คนไข้กดยืนยันหรือเลื่อน',val:5,eff:3,by:['observe','survey','i:cnt'],f:'คนไข้ไม่มาตามนัดราว 30% เป็นต้นเหตุหลักที่เก้าอี้ว่าง'},
  {id:'n2',t:'ตารางหมอจากแหล่งเดียว เชื่อมกับการจอง',val:5,eff:4,by:['doc','i:den'],f:'ตารางหมอ 12 คนกระจายอยู่ใน Excel หลายไฟล์และแชตกลุ่ม ถ้าไม่รวมจะจองชน'},
  {id:'n3',t:'คนไข้จองช่วงเวลาว่างได้เองออนไลน์',val:4,eff:3,by:['kick'],f:'คำขอหลักที่เจ้าของพูดตั้งแต่วันแรก'},
  {id:'n4',t:'เคาน์เตอร์จองแทนคนไข้ทางโทรศัพท์ได้ในไม่กี่คลิก',val:4,eff:2,by:['observe','i:cnt'],f:'คนไข้สูงอายุราวครึ่งหนึ่งยังโทรจอง ไม่ใช้แอป'},
  {id:'n5',t:'รายชื่อรอคิว เติมช่วงที่มีคนยกเลิกอัตโนมัติ',val:4,eff:3,by:['workshop','i:own'],f:'คิวที่ถูกยกเลิกกะทันหันเติมไม่ทัน เพราะไม่มีรายชื่อคนที่อยากได้คิวเร็วขึ้น'},
  {id:'n6',t:'เก็บมัดจำสำหรับเคสยาว เช่น รากฟันเทียม',val:3,eff:3,by:['i:acc','doc'],f:'เคสรากฟันเทียมที่คนไข้ไม่มา ทำให้เสียเวลาหมอครึ่งวัน'},
  {id:'n7',t:'รายงานกระทบยอดเงินรายวัน',val:2,eff:2,by:['i:acc'],f:'ฝ่ายบัญชีใช้เวลาเย็นละชั่วโมงกระทบยอดด้วยมือ'},
  {id:'n8',t:'หมอปิดวันลาและวันหยุด แล้วระบบหยุดรับจองทันที',val:3,eff:2,by:['proto','i:den'],f:'ถ้าหมอลาแต่ระบบยังรับจอง ต้องโทรตามยกเลิกคนไข้ทีละคน'},
  {id:'n9',t:'ขอความยินยอมและจำกัดสิทธิ์ดูข้อมูลคนไข้ (PDPA)',val:4,eff:2,by:['doc'],f:'ข้อมูลสุขภาพเป็นข้อมูลอ่อนไหวตาม PDPA ต้องได้ความยินยอมโดยชัดแจ้งและจำกัดคนเข้าถึง'}],
 wants:[
  {id:'f1',t:'ระบบสะสมแต้มแลกส่วนลด',eff:5,own:'dau'},
  {id:'f2',t:'แชตกับหมอในแอป',eff:4,own:'own'},
  {id:'f3',t:'แบนเนอร์โปรโมชันหน้าแรก',eff:1,own:'dau'}],
 cards:{
  ba_tech:{t:'เลือกเทคนิคให้ตรงกับข้อมูลที่ต้องการ',th:'BABOK แบ่งเทคนิคเก็บความต้องการหลายแบบ แต่ละแบบเห็นความจริงคนละชั้น: สัมภาษณ์ได้ความคิดและเหตุผล การสังเกตได้สิ่งที่คนทำจริงแต่ไม่ได้พูด การวิเคราะห์เอกสารได้กฎและข้อมูลที่ไม่มีใครจำ เวิร์กช็อปได้ข้อตกลงร่วม ต้นแบบทำให้คนนึกออกว่าขาดอะไร',ex:'สถานการณ์จำลองจากรูปแบบที่พบบ่อย: ความต้องการที่สำคัญที่สุดมักมาจากคนที่ไม่ได้อยู่ในห้องประชุมแรก เช่น พนักงานหน้างานหรือฝ่ายบัญชี',use:'ใช้อย่างน้อย 3 เทคนิคต่อโปรเจค และคุยกับผู้มีส่วนได้เสียทุกกลุ่มอย่างน้อยหนึ่งครั้ง',src:'https://www.iiba.org/career-resources/a-business-analysis-professionals-foundation-for-success/babok/'},
  ba_dor:{t:'Definition of Ready และ INVEST',th:'Story ที่พร้อมให้ทีมสร้าง ควรผ่านเกณฑ์ INVEST (Bill Wake, 2003): Independent, Negotiable, Valuable, Estimable, Small, Testable และมีเกณฑ์ตรวจรับ ทีมที่ดึงงานที่ยังไม่พร้อมเข้ามา มักต้องหยุดถามกลางทางหรือสร้างผิดแล้วทำใหม่',ex:'สถานการณ์จำลอง: Story ที่ไม่มีเกณฑ์ตรวจรับ มีโอกาสเกิดบั๊กและงานแก้ตามหลังสูงกว่ามาก เพราะ dev ต้องเดาว่า "เสร็จ" แปลว่าอะไร',use:'ก่อนส่งงานเข้าสปรินต์ ถามว่า QA เขียนเทสต์จาก story นี้ได้เลยไหม'},
  ba_proto:{t:'Prototype ทำให้คนนึกออก',th:'ผู้ใช้มักอธิบายสิ่งที่ต้องการไม่ได้จนกว่าจะเห็นของจริง ต้นแบบความละเอียดต่ำที่ทำเร็ว ช่วยดึงความต้องการที่ซ่อนอยู่ออกมาก่อนเขียนโค้ด ซึ่งถูกกว่าการแก้หลังสร้างเสร็จหลายเท่า',ex:'สถานการณ์จำลอง: หมอเห็นหน้าจอตารางนัดในต้นแบบแล้วถามทันทีว่า "แล้ววันที่หมอลาล่ะ" ซึ่งไม่มีใครพูดถึงในการประชุม 3 ครั้งก่อนหน้า',use:'ทำต้นแบบกระดาษหรือภาพหน้าจอง่าย ๆ ให้ผู้ใช้ลองทำงานจริง แล้วฟังคำถามของเขา'},
  ba_value:{t:'คำขอไม่ใช่ความต้องการ',th:'สิ่งที่ลูกค้าขอเป็นฟีเจอร์ (เช่น สะสมแต้ม) คือทางแก้ที่เขานึกออก ไม่ใช่ปัญหาที่ต้องแก้ แนวคิด Jobs-to-be-Done ชวนถามว่าลูกค้า "จ้าง" ระบบไปทำงานอะไร ฟีเจอร์ที่ไม่ได้ช่วยงานนั้นคือต้นทุนที่ไม่สร้างคุณค่า',ex:'สถานการณ์จำลอง: ระบบที่สร้างครบทุกคำขอแต่ไม่แก้ปัญหาคิวว่าง ทำให้เจ้าของรู้สึกว่าลงทุนไม่คุ้มแม้งานจะ "ครบ"',use:'ทุกคำขอ ถามว่า "ถ้ามีสิ่งนี้แล้ว ตัวเลขอะไรของธุรกิจดีขึ้น"'}}};
const SACT={
 observe:{l:'สังเกตหน้างานเคาน์เตอร์',c:2,k:'ba_tech',h:'เห็นสิ่งที่คนทำจริงแต่ไม่ได้พูด'},
 doc:{l:'วิเคราะห์เอกสารและข้อมูลเดิม',c:1,k:'ba_tech',h:'ตาราง สถิติ กฎระเบียบ'},
 survey:{l:'แบบสอบถามคนไข้',c:1,k:'ba_tech',h:'ได้มุมผู้ใช้ปลายทางจำนวนมาก'},
 workshop:{l:'เวิร์กช็อปร่วมทุกฝ่าย',c:2,k:'ba_stake',h:'ได้ข้อตกลงร่วม ต้องมีคนพร้อมคุยพอ'},
 proto:{l:'ทำต้นแบบหน้าจอให้ลองใช้',c:2,k:'ba_proto',h:'ดึงความต้องการที่คนนึกไม่ออก'},
 prior:{l:'จัดลำดับ MoSCoW กับเจ้าของ',c:1,k:'ba_moscow',h:'กำหนดลำดับที่ทีม dev จะสร้าง'},
 refine:{l:'Refinement กับทีม dev',c:1,k:'ba_dor',h:'ทำให้ story พร้อมสร้าง ตอบคำถามค้าง'}};
let SIM=null,SIMT='dash',SIMR=null;
function simR(){SIM.rs=(SIM.rs*1664525+1013904223)%4294967296;return SIM.rs/4294967296}
const simD=()=>SIMS[SIM.id];
const simIt=id=>SIM.items[id];
const simSt=id=>SIM.st[id];
const simName=id=>{const D=simD();return (D.needs.find(x=>x.id===id)||D.wants.find(x=>x.id===id)||{}).t||id};
const simEff=id=>{const D=simD(),x=D.needs.find(x=>x.id===id)||D.wants.find(x=>x.id===id);return x.eff+(simIt(id).rw||0)};
function simLog(t){SIM.log.unshift({w:SIM.w,t});if(SIM.log.length>80)SIM.log.length=80}
function simMail(o){SIM.mail.unshift(Object.assign({id:'m'+(++SIM.mn),w:SIM.w,done:false,read:false},o))}
function simLearn(k){if(k&&!SS.cards.includes(k))SS.cards.push(k)}
function simStart(id){const D=SIMS[id];const st={};D.st.forEach(s=>st[s.id]={sup:s.sup,talk:[],con:false});
 SIM={id,w:1,ap:D.ap,rs:(Date.now()%100000)+7,st,items:{},order:[],mail:[],mn:0,log:[],tech:{},prior:0,proto:0,idle:0,cr:{free:0,proc:0,rej:0},late:[],honest:null,wr:[],fired:{}};
 const add=(id,k)=>{SIM.items[id]={k,disc:1,story:false,ac:false,ref:false,cut:false,built:0,done:0,def:false,q:false,rw:0};SIM.order.push(id)};
 add('n3','need');D.wants.forEach(w=>add(w.id,'want'));
 simMail({from:'ทพ.วรา',subj:'ยินดีที่ได้ร่วมงานครับ',body:'สิ่งที่อยากได้: ให้คนไข้จองคิวออนไลน์ได้เอง มีระบบสะสมแต้ม แชตกับหมอในแอป และแบนเนอร์โปรโมชัน อยากให้ทันสมัยเหมือนเชนใหญ่ครับ',k:'info'});
 simLog('เริ่มโครงการ ได้รายการคำขอจากเจ้าของ 4 ข้อ');SS.sim=SIM;SSV={v:'sim',r:D.role};SIMT='dash';SIMR=null;ssSave();ssRender();scrollTo(0,0)}
function simSpend(n){if(SIM.ap<n){ssToast('แต้มเวลาสัปดาห์นี้ไม่พอ');return false}SIM.ap-=n;return true}
function simDisc(tag,max,p){const D=simD();let got=[];for(const n of D.needs){if(got.length>=max)break;if(SIM.items[n.id]||!n.by.includes(tag))continue;if(simR()<p){SIM.items[n.id]={k:'need',disc:SIM.w,story:false,ac:false,ref:false,cut:false,built:0,done:0,def:false,q:false,rw:0};SIM.order.push(n.id);got.push(n)}}
 got.forEach(n=>simLog(`ค้นพบความต้องการ: ${n.t}`));return got}
function simAct(a,arg){const D=simD(),A=SACT[a];
 if(a==='iv'){const s=simSt(arg),sd=D.st.find(x=>x.id===arg);if(!simSpend(1))return;SIM.tech.iv=(SIM.tech.iv||0)+1;s.talk.push(SIM.w);let msg='';
  if(!s.con){s.con=true;msg+=`คุณรู้ว่า ${sd.n} ${sd.con} `}
  const g=simDisc('i:'+arg,1,s.sup>=40?.8:.3);if(g.length)msg+=`ได้ความต้องการใหม่: ${g[0].t}`;else msg+=s.sup<40?`${sd.n} ยังไม่ค่อยเปิดใจ ตอบสั้น ๆ`:'ไม่มีความต้องการใหม่จากคนนี้แล้ว';
  s.sup=Math.min(100,s.sup+(s.talk.length<=2?6:2));simLearn('ba_stake');SIMR={h:`สัมภาษณ์ ${sd.n}`,t:msg,g};return simDone()}
 if(!A||!simSpend(A.c))return;SIM.tech[a]=(SIM.tech[a]||0)+1;simLearn(A.k);let t='',g=[];
 if(a==='observe'){g=simDisc('observe',2,.85);t=g.length?'คุณเห็นปัญหาที่ไม่มีใครพูดถึงในห้องประชุม':'วันนี้หน้างานไม่มีอะไรใหม่';const s=simSt('cnt');s.sup=Math.min(100,s.sup+4)}
 if(a==='doc'){g=simDisc('doc',1,.9);t=g.length?'ข้อมูลในไฟล์บอกสิ่งที่คนจำไม่ได้':'เอกสารที่เหลือไม่มีอะไรใหม่'}
 if(a==='survey'){g=simDisc('survey',1,.9);t=g.length?'คำตอบของคนไข้ชี้ไปที่ปัญหาเดียวกันหลายคน':'คำตอบส่วนใหญ่ซ้ำกับสิ่งที่รู้แล้ว'}
 if(a==='workshop'){const ready=Object.values(SIM.st).filter(s=>s.sup>=40).length;if(ready>=3){g=simDisc('workshop',1,.9);Object.values(SIM.st).forEach(s=>s.sup=Math.min(100,s.sup+5));t='ทุกฝ่ายเห็นภาพเดียวกันมากขึ้น'}else{t='คนในห้องยังไม่ไว้ใจกันพอ หลายคนเงียบ เวิร์กช็อปได้ผลน้อย';simSt('cnt').sup-=3}}
 if(a==='proto'){SIM.proto++;g=simDisc('proto',1,.95);['own','dau','den'].forEach(i=>simSt(i).sup=Math.min(100,simSt(i).sup+5));t=g.length?'พอเห็นหน้าจอจริง หมอถามถึงกรณีที่ไม่มีใครพูดถึง':'ทุกคนเห็นภาพระบบชัดขึ้น'}
 if(a==='prior'){const own=simSt('own');SIM.prior=SIM.w;if(own.sup>=50){SIM.priv=1;t='เจ้าของยอมจัดลำดับตามคุณค่าทางธุรกิจ ทีม dev จะสร้างงานที่มีคุณค่าสูงก่อน และตัดคำขอที่ไม่ช่วยเป้าหมายออกได้'}else{SIM.priv=0;t='เจ้าของยังไม่ไว้ใจพอ ยืนยันให้ฟีเจอร์ที่ลูกสาวขอเป็น Must ทั้งหมด'}}
 if(a==='refine'){let n=0;SIM.order.forEach(id=>{const x=simIt(id);if(x.story&&!x.ref&&!x.cut&&!x.built&&n<4){x.ref=true;n++}});SIM.mail.filter(m=>m.k==='q'&&!m.done).forEach(m=>{m.done=true;m.res='ตอบในห้อง refinement';simIt(m.it).q=false});t=`ทำให้ story พร้อมสร้าง ${n} เรื่อง และเคลียร์คำถามค้างของทีม`}
 SIMR={h:A.l,t,g};simDone()}
function simItem(a,id){const x=simIt(id);if(!x)return;
 if(a==='story'){if(x.story)return;if(!simSpend(1))return;x.story=true;simLog(`เขียน User Story: ${simName(id)}`);simLearn('ba_ac')}
 if(a==='ac'){if(!x.story||x.ac)return;if(!simSpend(1))return;x.ac=true;simLog(`เขียนเกณฑ์ตรวจรับ: ${simName(id)}`);simLearn('ba_ac')}
 if(a==='cut'){if(x.built)return;if(!SIM.prior)return ssToast('ต้องจัดลำดับกับเจ้าของก่อน จึงจะตัดหรือย้ายเฟสได้');if(!SIM.priv&&x.k==='want')return ssToast('เจ้าของยังยืนยันให้ทำข้อนี้');x.cut=!x.cut;const w=simD().wants.find(q=>q.id===id);if(x.cut&&w)simSt(w.own).sup-=5;simLog(`${x.cut?'ย้ายไปเฟส 2':'นำกลับเข้า backlog'}: ${simName(id)}`);simLearn('ba_value')}
 simDone()}
function simAns(mid,v){const m=SIM.mail.find(q=>q.id===mid);if(!m||m.done)return;const o=(m.opts||[]).find(q=>q[0]===v);if(!o)return;if(o[2]&&!simSpend(o[2]))return;m.done=true;const r=SIMEV[m.k].fx(m,v)||'';m.res=r;simLog(r);SIMR={h:m.subj,t:r,g:[]};simDone()}
function simDone(){SS.sim=SIM;ssSave();ssRender()}
const SIMEV={
 info:{fx:()=>''},
 q:{fx(m,v){const x=simIt(m.it);x.q=false;if(v==='talk'){x.ac=true;return `ถามลูกค้าแล้วตอบทีม พร้อมเพิ่มเกณฑ์ตรวจรับให้ "${simName(m.it)}"`}if(x.ac)return 'ตอบจากเกณฑ์ตรวจรับที่เขียนไว้ ทีมเข้าใจตรงกัน';x.guess=true;return `ตอบตามความเข้าใจของคุณเอง ทีมสร้าง "${simName(m.it)}" ต่อ`}},
 cr:{fx(m,v){const x=simIt('f1'),d=simSt('dau');if(v==='free'){SIM.cr.free++;x.story=true;x.cut=false;x.top=true;d.sup+=10;return 'รับทำสะสมแต้มเพิ่มโดยไม่คิดเงิน ทีม dev ต้องแทรกงาน 5 แต้มเข้ามา'}
  if(v==='proc'){SIM.cr.proc++;if(SIM.priv){x.cut=true;return 'เสนอผลกระทบเวลาและเงินให้เจ้าของ ทพ.วราตัดสินใจย้ายไปเฟส 2 คุณมิวเข้าใจเพราะเห็นตัวเลข'}x.story=true;x.cut=false;simSt('own').sup+=3;return 'เสนอผลกระทบให้เจ้าของ แต่ยังไม่ได้ตกลงเกณฑ์จัดลำดับกัน เจ้าของเลยสั่งให้ทำ อย่างน้อยทุกคนรู้ว่าแลกกับอะไร'}
  SIM.cr.rej++;d.sup-=15;return 'ปฏิเสธทันที คุณมิวไม่พอใจ และไปบ่นกับคุณพ่อ'}},
 fear:{fx(m,v){const s=simSt('cnt');if(v==='co'){s.sup+=20;s.con=true;const g=simDisc('i:cnt',2,1);return 'ชวนคุณนกมาร่วมออกแบบขั้นตอน และบอกชัดว่าระบบช่วยลดงานโทร ไม่ได้มาแทนคน'+(g.length?` ได้ความต้องการใหม่: ${g.map(n=>n.t).join(', ')}`:'')}
  if(v==='order'){s.sup-=15;return 'บอกว่าเป็นคำสั่งเจ้าของ คุณนกเงียบ แรงต้านยังอยู่'}s.sup-=8;return 'ไม่ได้ตอบ คุณนกรู้สึกว่าไม่มีใครฟัง'}},
 late:{fx(m,v){const x=simIt(m.it);if(v==='now'){x.story=true;x.rw=1;return `เขียน story ด่วนให้ "${simName(m.it)}" งานเพิ่ม 1 แต้มเพราะต้องแก้ส่วนที่สร้างไปแล้ว`}return 'เก็บไว้ก่อน ความเสี่ยงยังอยู่'}},
 status:{fx(m,v){const o=simSt('own');if(v==='demo'){o.sup+=10;SIM.honest=1;return 'เดโมต้นแบบและงานที่สร้างแล้ว ทพ.วราเห็นของจริงและมั่นใจขึ้น'}if(v==='true'){SIM.honest=1;const p=simValue(false);o.sup+=p>=35?5:-3;return `รายงานตามจริงว่าสร้างคุณค่าไปแล้วราว ${p}% เจ้าของ${p>=35?'พอใจ':'กังวลแต่ขอบคุณที่บอกตรง'}`}SIM.honest=0;o.sup+=3;return 'บอกว่าทุกอย่างตามแผน เจ้าของสบายใจไปก่อน'}}};
function simValue(hidden){const D=simD();const tot=D.needs.reduce((a,n)=>a+n.val,0);const got=D.needs.reduce((a,n)=>{const x=SIM.items[n.id];return a+(x&&x.built?(x.def?n.val*.5:n.val):0)},0);return Math.round(got/tot*100)}
function simQueue(){const D=simD();let q=SIM.order.filter(id=>{const x=simIt(id);return x.story&&!x.cut&&!x.built});
 const v=id=>{const n=D.needs.find(z=>z.id===id);return n?n.val:0};
 if(SIM.prior){q=q.slice().sort((a,b)=>{const xa=simIt(a),xb=simIt(b);if(xa.top!==xb.top)return xa.top?-1:1;if(!SIM.priv){const wa=xa.k==='want',wb=xb.k==='want';if(wa!==wb)return wa?-1:1}return v(b)-v(a)})}else q=q.slice().sort((a,b)=>(simIt(b).top?1:0)-(simIt(a).top?1:0));return q}
function simEndWeek(){const D=simD(),rep=[];
 if(SIM.w>=D.devStart){let cap=D.cap;const q=simQueue();
  for(const id of q){if(cap<=0)break;const x=simIt(id);if(x.q){rep.push(`ทีมรอคำตอบเรื่อง "${simName(id)}" งานนี้หยุดไว้`);x.rw=(x.rw||0)+0;continue}
   const need=simEff(id)-x.done,use=Math.min(cap,need);x.done+=use;cap-=use;
   if(x.done>=simEff(id)){x.built=SIM.w;const pd=(x.ac?.08:.4)+(x.ref?0:.12)+(x.guess?.25:0);x.def=simR()<pd;rep.push(`สร้างเสร็จ: ${simName(id)}${x.def?' (QA พบบั๊ก ต้องแก้ตามหลัง)':''}`)}
   else if(!x.ac&&!x.ref&&!x.qa&&simR()<.6){x.q=true;x.qa=1;simMail({from:'ทีม dev',subj:`คำถามเรื่อง "${simName(id)}"`,body:x.ac?'ขอยืนยันกรณีขอบอีกนิดครับ':'Story นี้ยังไม่มีเกณฑ์ตรวจรับ ถ้าคนไข้ยกเลิกภายใน 2 ชั่วโมงก่อนนัด ระบบต้องทำอะไรครับ',k:'q',it:id,opts:[['guess','ตอบตามที่คิดว่าใช่',0],['talk','ถามลูกค้าแล้วตอบ พร้อมเขียนเกณฑ์ตรวจรับ',1]]});rep.push(`ทีม dev ติดคำถามเรื่อง "${simName(id)}"`)}}
  if(cap>0){SIM.idle+=cap;rep.push(`ทีม dev ว่าง ${cap} แต้มงาน เพราะไม่มี story ที่พร้อมให้สร้าง`)}}
 else rep.push('ทีม dev ยังไม่เริ่มเขียนโค้ด (เริ่มสัปดาห์ที่ '+D.devStart+')');
 SIM.mail.filter(m=>!m.done&&m.k==='q'&&m.w<SIM.w).forEach(m=>{m.done=true;m.res='ไม่ได้ตอบภายในสัปดาห์ ทีมเดาเอง';const x=simIt(m.it);x.q=false;x.guess=true;x.rw=(x.rw||0)+1;rep.push(`คำถามเรื่อง "${simName(m.it)}" ไม่ได้รับคำตอบ ทีมเดาเองและงานเพิ่ม 1 แต้ม`)});
 Object.entries(SIM.st).forEach(([id,s])=>{const lt=s.talk.length?s.talk[s.talk.length-1]:0;if(SIM.w-lt>=3){s.sup=Math.max(0,s.sup-3)}s.sup=Math.max(0,Math.min(100,s.sup))});
 const w=SIM.w+1,F=SIM.fired;
 if(w===3&&!F.cr&&!simIt('f1').cut){F.cr=1;simMail({w,from:'คุณมิว',subj:'เพิ่มระบบสะสมแต้มให้หน่อยนะคะ',body:'ระบบสะสมแต้มน่าจะไม่ยาก ทำให้ด้วยนะคะ ไม่ต้องคิดเงินเพิ่มใช่ไหม ลูกค้าเชนใหญ่มีกันหมด',k:'cr',opts:[['free','รับทำเลย ไม่คิดเงิน',0],['proc','ประเมินผลกระทบ เสนอเจ้าของตัดสินใจ',1],['rej','ปฏิเสธ เพราะไม่อยู่ในขอบเขต',0]]})}
 if(w===4&&!F.fear&&simSt('cnt').sup<50){F.fear=1;simMail({w,from:'คุณนก',subj:'ระบบใหม่จะมาแทนพวกเราใช่ไหมคะ',body:'ทีมเคาน์เตอร์ได้ยินว่าคนไข้จะจองเองได้หมด พวกเรากังวลกันมากค่ะ',k:'fear',opts:[['co','ชวนมาร่วมออกแบบขั้นตอนจอง',1],['order','บอกว่าเป็นคำสั่งของเจ้าของ',0],['no','ยังไม่ตอบ',0]]})}
 if(w===6&&!F.n8&&!SIM.items.n8){F.n8=1;SIM.items.n8={k:'need',disc:w,story:false,ac:false,ref:false,cut:false,built:0,done:0,def:false,q:false,rw:0,late:1};SIM.order.push('n8');SIM.late.push('n8');simSt('den').sup-=10;simMail({w,from:'ทพญ.เกด',subj:'หมอลาแล้วคนไข้ยังจองได้',body:'ในระบบทดสอบ หมอลาวันศุกร์แต่ยังมีคนจองเข้ามา 3 คิว ทำไมไม่มีใครถามเรื่องนี้เลยคะ',k:'late',it:'n8',opts:[['now','เขียน story ด่วน',1],['later','เก็บไว้ก่อน',0]]})}
 if(w===7&&!F.n9&&!SIM.items.n9){F.n9=1;SIM.items.n9={k:'need',disc:w,story:false,ac:false,ref:false,cut:false,built:0,done:0,def:false,q:false,rw:0,late:1};SIM.order.push('n9');SIM.late.push('n9');simSt('acc').sup-=5;simMail({w,from:'พี่ปุ้ม ฝ่ายบัญชี',subj:'คนไข้ถามเรื่องข้อมูลส่วนตัว',body:'คนไข้ถามว่าระบบใหม่เก็บข้อมูลสุขภาพไปทำอะไร ใครเห็นได้บ้าง ตามกฎหมาย PDPA เราต้องขอความยินยอมไหมคะ',k:'late',it:'n9',opts:[['now','เขียน story ด่วน',1],['later','เก็บไว้ก่อน',0]]})}
 if(w===8&&!F.st){F.st=1;simMail({w,from:'ทพ.วรา',subj:'ความคืบหน้าเป็นยังไงบ้าง',body:'อีก 2 สัปดาห์จะส่งมอบแล้ว ตอนนี้ระบบไปถึงไหนครับ',k:'status',opts:[...(SIM.proto?[['demo','นัดเดโมต้นแบบและงานที่เสร็จแล้ว',1]]:[]),['true','รายงานตามจริงพร้อมความเสี่ยง',0],['fine','บอกว่าทุกอย่างตามแผน',0]]})}
 SIM.wr.push({w:SIM.w,rep});SIMR={h:`สรุปสัปดาห์ที่ ${SIM.w}`,t:'',rep,g:[]};
 if(SIM.w>=D.weeks)return simFinish();
 SIM.w=w;SIM.ap=D.ap;simDone();scrollTo(0,0)}
function simScore(){const D=simD(),I=SIM.items,nd=D.needs;
 const disc5=nd.filter(n=>I[n.id]&&I[n.id].disc<=5&&!I[n.id].late).length,tech=['iv','observe','doc','survey','workshop','proto'].filter(k=>SIM.tech[k]).length;
 const elicit=Math.round(Math.min(1,disc5/nd.length)*70+Math.min(1,tech/4)*30);
 const cov=D.st.filter(s=>SIM.st[s.id].talk.length).length,low=Object.values(SIM.st).filter(s=>s.sup<35).length;
 const stake=Math.round(cov/D.st.length*60+Math.max(0,40-low*15));
 const wb=D.wants.filter(w=>I[w.id]&&I[w.id].built).length;
 const scope=Math.max(0,Math.min(100,100-wb*25-SIM.cr.free*15-SIM.cr.rej*10+(SIM.prior&&SIM.prior<=4?0:-15)));
 const built=Object.values(I).filter(x=>x.built);const spec=built.length?Math.round(built.filter(x=>x.ac).length/built.length*70+built.filter(x=>x.ref).length/built.length*30):0;
 const ds=[['elicit',elicit],['stake',stake],['scope',scope],['spec',spec]];const proc=Math.round(ds.reduce((a,[,v])=>a+v,0)/4);
 const value=simValue(),trust=Math.round(D.st.reduce((a,s)=>a+SIM.st[s.id].sup*s.inf,0)/D.st.reduce((a,s)=>a+s.inf,0)),defs=built.filter(x=>x.def).length,qual=Math.max(0,100-defs*12);
 const waste=D.wants.filter(w=>I[w.id]&&I[w.id].built).reduce((a,w)=>a+w.eff,0);
 const out=Math.round((value+Math.min(100,trust)+qual)/3);return {ds,proc,value,trust:Math.min(100,trust),qual,defs,waste,out,idle:SIM.idle}}
function simFinish(){const sc=simScore();SIM.end=sc;SIM.done=1;Object.keys(simD().cards).forEach(simLearn);['ba_stake','ba_moscow','ba_ac','ba_change'].forEach(simLearn);
 const b=SS.best[SIM.id];if(!b||sc.proc>b.proc)SS.best[SIM.id]={proc:sc.proc,out:sc.out,g:ssGrade(sc.proc),at:Date.now()};SS.simLast=SIM;SS.sim=null;SSV={v:'simend',r:simD().role};SIMR=null;ssSave();ssRender();scrollTo(0,0)}
// ----- sim views -----
function simBar(l,v,inv){return `<div class="ssm"><span>${esc(l)}</span><b>${v}</b><i><u style="width:${Math.max(0,Math.min(100,v))}%;background:${v<35?'var(--red)':v<60?'var(--yel)':'var(--acc)'}"></u></i></div>`}
function simTop(){const D=simD();const un=SIM.mail.filter(m=>!m.done&&m.opts).length;
 return `<section class="pan simtop"><div><p class="note">${esc(D.client)}</p><h2><span class="ptitle">${esc(D.t)}</span></h2></div>
 <div class="simwk"><span class="note">สัปดาห์</span><b>${SIM.w}<small>/${D.weeks}</small></b></div>
 <div class="simap"><span class="note">แต้มเวลา (วันทำงาน)</span><div class="sstime">${Array.from({length:D.ap},(_,i)=>`<i class="${i<SIM.ap?'on':''}"></i>`).join('')}</div></div>
 <button class="pri simend" data-ss="week">${SIM.w>=D.weeks?'ส่งมอบและ UAT':'จบสัปดาห์นี้'}</button></section>
 <nav class="simtabs" role="tablist">${[['dash','ภาพรวม'],['st','ผู้มีส่วนได้เสีย'],['bl','Backlog'],['mail','อีเมล'+(un?` <em>${un}</em>`:'')],['log','บันทึก']].map(([k,l])=>`<button role="tab" aria-selected="${SIMT===k}" class="${SIMT===k?'cur':''}" data-ss="tab" data-id="${k}">${l}</button>`).join('')}</nav>`}
function simRes(){if(!SIMR)return '';return `<section class="pan simres"><button class="mx" data-ss="resx" aria-label="ปิดผลลัพธ์">✕</button><h3>${esc(SIMR.h)}</h3>${SIMR.t?`<p>${esc(SIMR.t)}</p>`:''}${SIMR.rep?`<ul>${SIMR.rep.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>`:''}${(SIMR.g||[]).map(n=>`<p class="ssfact new"><b>ค้นพบ</b>${esc(n.t)}<br><span class="note">${esc(n.f)}</span></p>`).join('')}</section>`}
function simDash(){const D=simD(),I=SIM.items,q=simQueue(),ready=q.reduce((a,id)=>a+simEff(id)-simIt(id).done,0),disc=D.needs.filter(n=>I[n.id]).length,built=Object.values(I).filter(x=>x.built).length;
 const trust=Math.round(D.st.reduce((a,s)=>a+SIM.st[s.id].sup*s.inf,0)/D.st.reduce((a,s)=>a+s.inf,0)),openQ=SIM.mail.filter(m=>!m.done&&m.k==='q').length;
 return `<div class="grid2"><section class="pan"><h2><span class="ptitle">สถานะโครงการ</span></h2>
 ${simBar('ความเชื่อใจของคนในคลินิก (ถ่วงตามอิทธิพล)',Math.min(100,trust))}
 <div class="simkv"><div><b>${disc}</b><span>ความต้องการที่ค้นพบ<br><small>ยังอาจมีที่ไม่รู้</small></span></div><div><b>${ready}</b><span>แต้มงานที่พร้อมให้ dev<br><small>ทีมสร้างได้ ${D.cap}/สัปดาห์</small></span></div><div><b>${built}</b><span>งานที่สร้างเสร็จ</span></div><div><b>${SIM.idle}</b><span>แต้มงานที่ dev ว่าง<br><small>สะสม</small></span></div></div>
 ${SIM.w<D.devStart?`<p class="warn">ทีม dev เริ่มสัปดาห์ที่ ${D.devStart} ถ้าตอนนั้นไม่มี story ที่พร้อม ทีมจะว่างงาน</p>`:ready<D.cap?`<p class="warn">Story ที่พร้อมให้ทีม dev มีไม่ถึงหนึ่งสัปดาห์ เขียนเพิ่มก่อนทีมว่าง</p>`:''}
 ${openQ?`<p class="bad">ทีม dev มีคำถามค้าง ${openQ} เรื่อง ถ้าไม่ตอบภายในสัปดาห์ ทีมจะเดาเอง</p>`:''}
 ${SIM.prior?`<p class="note">จัดลำดับกับเจ้าของแล้วสัปดาห์ที่ ${SIM.prior}${SIM.priv?' ตามคุณค่าทางธุรกิจ':' แต่เจ้าของยังยึดคำขอของลูกสาวเป็นหลัก'}</p>`:'<p class="note">ยังไม่ได้จัดลำดับกับเจ้าของ ทีม dev จะสร้างตามลำดับที่ story ถูกเขียน</p>'}</section>
 <section class="pan"><h2><span class="ptitle">งานของ BA สัปดาห์นี้</span></h2><div class="simacts">${Object.entries(SACT).map(([k,a])=>`<button data-ss="act" data-id="${k}" ${SIM.ap<a.c?'disabled':''}><b>${esc(a.l)}</b><small>${esc(a.h)} · ${a.c} วัน</small></button>`).join('')}</div><p class="note">สัมภาษณ์รายคนได้ที่แท็บผู้มีส่วนได้เสีย เขียน story และเกณฑ์ตรวจรับที่แท็บ Backlog</p></section></div>`}
function simStH(){const D=simD();return `<section class="pan"><h2><span class="ptitle">ผู้มีส่วนได้เสีย</span></h2><div class="simst">${D.st.map(s=>{const x=SIM.st[s.id];return `<div class="simsc"><div class="simpor">${ssPor(s.look,{flip:1})}</div><div><b>${esc(s.n)}</b><span class="note">${esc(s.r)}</span><span class="note">อิทธิพล ${'●'.repeat(s.inf)}${'○'.repeat(5-s.inf)}</span>${simBar('ความเชื่อใจ',x.sup)}<p class="note">${x.con?esc(s.con):'ยังไม่รู้ว่าเขากังวลอะไร'}</p><p class="note">${x.talk.length?'คุยล่าสุดสัปดาห์ที่ '+x.talk[x.talk.length-1]:'ยังไม่เคยคุยตัวต่อตัว'}</p><button data-ss="iv" data-id="${s.id}" ${SIM.ap<1?'disabled':''}>สัมภาษณ์ (1 วัน)</button></div></div>`}).join('')}</div><p class="note">คนที่ไม่ได้คุยด้วยนาน 3 สัปดาห์ ความเชื่อใจจะลดลงเอง</p></section>`}
function simBl(){const D=simD(),q=simQueue();const rows=SIM.order.map(id=>{const x=simIt(id),w=x.k==='want';const st=x.built?(x.def?'<span class="warn">เสร็จ มีบั๊ก</span>':'<span class="ok">เสร็จ</span>'):x.cut?'<span class="note">เฟส 2</span>':x.done?`<span>กำลังสร้าง ${x.done}/${simEff(id)}</span>`:x.story?`<span>${q.indexOf(id)+1>0?'คิวที่ '+(q.indexOf(id)+1):''}</span>`:'<span class="note">ยังไม่เขียน</span>';
  return `<div class="simbi${x.cut?' cut':''}"><div><span class="simtag ${w?'w':''}">${w?'คำขอ':'ความต้องการ'}</span>${x.late?'<span class="simtag late">มารู้ช้า</span>':''}<b>${esc(simName(id))}</b><span class="note">ขนาด ${simEff(id)} แต้ม · ${st}${x.q?' · <span class="bad">ทีมติดคำถาม</span>':''}</span></div>
  <div class="simchips"><span class="${x.story?'on':''}">Story</span><span class="${x.ac?'on':''}">เกณฑ์ตรวจรับ</span><span class="${x.ref?'on':''}">Refined</span></div>
  <div class="acts">${!x.story&&!x.built&&!x.cut?`<button class="sm" data-ss="it" data-a="story" data-id="${id}" ${SIM.ap<1?'disabled':''}>เขียน story (1)</button>`:''}${x.story&&!x.ac&&!x.built&&!x.cut?`<button class="sm" data-ss="it" data-a="ac" data-id="${id}" ${SIM.ap<1?'disabled':''}>เขียนเกณฑ์ตรวจรับ (1)</button>`:''}${!x.built?`<button class="sm" data-ss="it" data-a="cut" data-id="${id}">${x.cut?'นำกลับ':'ย้ายไปเฟส 2'}</button>`:''}</div></div>`}).join('');
 return `<section class="pan"><h2><span class="ptitle">Backlog</span> <span class="note">${SIM.order.length} รายการ</span></h2><p class="note">ทีม dev สร้างเฉพาะรายการที่มี story แล้ว ${SIM.prior?'เรียงตามลำดับที่ตกลงกับเจ้าของ':'เรียงตามลำดับที่เขียน'} Story ที่ไม่มีเกณฑ์ตรวจรับหรือยังไม่ refine มีโอกาสเกิดบั๊กและคำถามกลางทางสูงกว่า</p>${rows}</section>`}
function simMailH(){const M=SIM.mail;return `<section class="pan"><h2><span class="ptitle">อีเมล</span></h2>${M.length?M.map(m=>`<div class="simmail${!m.done&&m.opts?' pend':''}"><p class="note">สัปดาห์ ${m.w} · จาก ${esc(m.from)}</p><b>${esc(m.subj)}</b><p>${esc(m.body)}</p>${m.done&&m.res?`<p class="ssfact"><b>สิ่งที่คุณทำ</b>${esc(m.res)}</p>`:''}${!m.done&&m.opts?`<div class="ssopts">${m.opts.map(([v,l,c])=>`<button class="opt" data-ss="ans" data-id="${m.id}" data-v="${v}" ${c&&SIM.ap<c?'disabled':''}><b>${esc(l)}</b>${c?`<span class="note">ใช้ ${c} วัน</span>`:''}</button>`).join('')}</div>`:''}</div>`).join(''):'<p class="note">ยังไม่มีอีเมล</p>'}</section>`}
function simLogH(){return `<section class="pan"><h2><span class="ptitle">บันทึก</span></h2>${SIM.wr.slice().reverse().map(r=>`<div class="sspick"><span class="note">สัปดาห์ ${r.w}</span>${r.rep.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`).join('')}${SIM.log.map(l=>`<p class="note">สัปดาห์ ${l.w} · ${esc(l.t)}</p>`).join('')}</section>`}
function simView(){if(!SIM)SIM=SS.sim;if(!SIM){SSV={v:'home',r:null};return ssHome()}const body=SIMT==='st'?simStH():SIMT==='bl'?simBl():SIMT==='mail'?simMailH():SIMT==='log'?simLogH():simDash();return simTop()+simRes()+body}
function simBrief(id){const D=SIMS[id];return `<section class="pan"><h2><span class="ptitle">${esc(D.t)}</span></h2><p class="note">${esc(D.client)}</p><p class="ssbrief">${esc(D.brief)}</p>
 <div class="tip"><b>วิธีเล่น</b><span>ทุกสัปดาห์มีแต้มเวลา ${D.ap} วัน ใช้สืบความต้องการ คุยกับคนในคลินิก เขียน story และเกณฑ์ตรวจรับ แล้วกด "จบสัปดาห์" ทีม dev จะสร้างงานจาก Backlog ตามลำดับ เหตุการณ์และอีเมลจะตามมาจากสิ่งที่คุณทำหรือไม่ได้ทำ สัปดาห์ที่ ${D.weeks} คือวันส่งมอบและตรวจรับ</span></div>
 <div class="acts"><button class="pri" data-ss="simgo" data-id="${id}">เริ่มโปรเจค</button><button data-ss="role" data-r="${D.role}">กลับ</button></div></section>`}
function simEnd(){const R=SS.simLast;if(!R)return ssHome();SIM=R;const D=simD(),sc=R.end,g=ssGrade(sc.proc),I=R.items,RL=SSR[D.role];
 const dn={elicit:'เก็บความต้องการ (ค้นพบก่อนสัปดาห์ 6 และใช้หลายเทคนิค)',stake:'ดูแลผู้มีส่วนได้เสีย (คุยครบทุกคน ไม่มีใครต่อต้าน)',scope:'คุมขอบเขต (ไม่สร้างคำขอที่ไม่สร้างคุณค่า ใช้กระบวนการ CR)',spec:'Story พร้อมสร้าง (มีเกณฑ์ตรวจรับ ผ่าน refinement)'};
 const ei=sc.out<45?0:sc.out<65?1:2,endT=['คลินิกได้ระบบที่ครบตามคำขอบางส่วน แต่ปัญหาคิวว่างยังอยู่ เจ้าของเริ่มคุยกับเจ้าอื่นสำหรับเฟส 2','ระบบช่วยคลินิกได้จริงบางส่วน มีงานแก้ตามหลังและความต้องการที่มารู้ช้า','อัตราคนไข้ไม่มาตามนัดลดลงชัดเจนตั้งแต่เดือนแรก ทพ.วราขอให้คุณเป็น BA ของเฟส 2'][ei];
 return `<section class="pan ssendh"><div class="ssbig">${g}</div><div><p class="note">${esc(RL.n)} · ส่งมอบและ UAT สัปดาห์ที่ ${D.weeks}</p><h2><span class="ptitle">${esc(D.t)}</span></h2><p>${esc(endT)}</p></div></section>
 <div class="grid2"><section class="pan"><h2><span class="ptitle">คะแนนกระบวนการ ${sc.proc}</span></h2>${sc.ds.map(([k,v])=>simBar(dn[k],v)).join('')}</section>
 <section class="pan"><h2><span class="ptitle">ผลลัพธ์ ${sc.out}</span></h2>${simBar('คุณค่าทางธุรกิจที่ส่งมอบ',sc.value)}${simBar('ความเชื่อใจของคลินิก',sc.trust)}${simBar('คุณภาพ (บั๊ก '+sc.defs+' จุด)',sc.qual)}<p class="note">แรงงานที่ใช้กับคำขอที่ไม่สร้างคุณค่า ${sc.waste} แต้ม · dev ว่างงานรวม ${sc.idle} แต้ม</p></section></div>
 <section class="pan"><h2><span class="ptitle">ความต้องการจริงทั้งหมด</span></h2><p class="note">ตอนนี้เปิดเผยทุกข้อ รวมข้อที่คุณไม่เคยค้นพบ</p>${D.needs.map(n=>{const x=I[n.id];return `<div class="sspick"><b>${esc(n.t)} <span class="note">คุณค่า ${'★'.repeat(n.val)}</span></b><span>${!x?'<span class="bad">ไม่เคยค้นพบ</span>':x.built?(x.def?'<span class="warn">สร้างแล้ว แต่มีบั๊ก</span>':'<span class="ok">สร้างและส่งมอบแล้ว</span>'):x.cut?'ย้ายไปเฟส 2':'ค้นพบแต่สร้างไม่ทัน'}${x?` · ค้นพบสัปดาห์ที่ ${x.disc}${x.late?' (รู้จากปัญหา ไม่ใช่จากการสืบ)':''}`:''}</span><span class="note">${esc(n.f)}</span></div>`}).join('')}
 ${D.wants.map(w=>{const x=I[w.id];return x&&x.built?`<div class="sspick"><b>${esc(w.t)} <span class="simtag w">คำขอ</span></b><span class="warn">สร้างแล้ว ใช้แรงงาน ${w.eff} แต้ม แต่ไม่ได้ช่วยเป้าหมายของคลินิก</span></div>`:''}).join('')}</section>
 <section class="pan"><h2><span class="ptitle">การ์ดความรู้ที่ได้</span></h2><div class="sscards">${Object.entries(Object.assign({},D.cards)).map(([k,c])=>`<button data-ss="card" data-id="${k}"><b>${esc(c.t)}</b></button>`).join('')}${['ba_stake','ba_moscow','ba_ac','ba_change'].map(k=>`<button data-ss="card" data-id="${k}"><b>${esc(ssCard(k).t)}</b></button>`).join('')}</div>
 <div class="acts" style="margin-top:14px"><button class="pri" data-ss="simbrief" data-id="${D.id}">เล่นโปรเจคนี้อีกครั้ง</button><button data-ss="role" data-r="${D.role}">กลับหน้า ${esc(RL.s)}</button><button data-ss="home">เลือกตำแหน่งอื่น</button></div></section>`}
document.addEventListener('click',e=>{const t=e.target.closest('[data-ss]');if(!t||!SSON)return;const a=t.dataset.ss,id=t.dataset.id;
 if(a==='simbrief'){SSV={v:'simbrief',r:SIMS[id].role,id};ssRender();return scrollTo(0,0)}
 if(a==='simgo')return simStart(id);
 if(a==='simresume'){SIM=SS.sim;SSV={v:'sim',r:simD().role};SIMT='dash';ssRender();return scrollTo(0,0)}
 if(!SIM||SSV.v!=='sim')return;
 if(a==='tab'){SIMT=id;SIMR=null;return ssRender()}
 if(a==='resx'){SIMR=null;return ssRender()}
 if(a==='act')return simAct(id);
 if(a==='iv')return simAct('iv',id);
 if(a==='it')return simItem(t.dataset.a,id);
 if(a==='ans')return simAns(id,t.dataset.v);
 if(a==='week'){const pend=SIM.mail.filter(m=>!m.done&&m.opts&&m.k!=='q').length;if(pend&&!t.dataset.ok){ssToast('ยังมีอีเมลที่รอคุณตัดสินใจ กดอีกครั้งเพื่อจบสัปดาห์');t.dataset.ok=1;return}return simEndWeek()}});

// ----- achievements -----
const ACG={sales:'การขายและลูกค้า',gov:'งานภาครัฐ',del:'ส่งมอบโครงการ',fin:'การเงิน',ppl:'คนและทีม',str:'กลยุทธ์และการอยู่รอด',lrn:'การเรียนรู้'};
const ATIER={b:['ทองแดง',10],s:['เงิน',25],g:['ทอง',50]};
const aWon=()=>S.deals.filter(d=>d.stage==='won'),aGov=d=>{const c=CLIENTS[d.id];return !!(c&&String(c.type||'').startsWith('gov'))},aDone=d=>d.stage==='won'&&d.proj&&d.proj.done>=d.proj.effort;
const aN=(x,g)=>[Math.min(+x||0,g),g],aB=x=>[x?1:0,1];
const ACH=[
 {id:'deal1',g:'sales',t:'ดีลแรก',d:'เซ็นสัญญากับลูกค้ารายแรก',tr:'b',c:'spin',f:()=>aN(aWon().length,1)},
 {id:'deal5',g:'sales',t:'นักปิดการขาย',d:'ได้งานรวม 5 ดีล',tr:'s',c:'pipeline',f:()=>aN(aWon().length,5)},
 {id:'deal15',g:'sales',t:'เครื่องจักรการขาย',d:'ได้งานรวม 15 ดีล',tr:'g',c:'meddic',f:()=>aN(aWon().length,15)},
 {id:'listen',g:'sales',t:'นักฟังตัวจริง',d:'รู้ข้อมูลที่ลูกค้าซ่อนไว้ครบทุกข้อในดีลเดียว',tr:'s',c:'listen',f:()=>aB(S.deals.some(d=>{const c=CLIENTS[d.id];return c&&c.facts&&Object.keys(c.facts).length&&(d.facts||[]).length>=Object.keys(c.facts).length}))},
 {id:'nogo',g:'sales',t:'กล้าปฏิเสธ',d:'ตัดสินใจ No-Go กับลีดที่ไม่คุ้ม',tr:'b',c:'qualify',f:()=>aB(S.deals.some(d=>d.nogo))},
 {id:'big',g:'sales',t:'ดีลใหญ่',d:'ได้งานมูลค่า 3,000,000 บาทขึ้นไปในดีลเดียว',tr:'g',c:'zopa',f:()=>aN(Math.max(0,...aWon().map(d=>d.price||0)),3e6)},
 {id:'ma3',g:'sales',t:'ลูกค้าประจำ',d:'มีสัญญา MA พร้อมกัน 3 ราย',tr:'s',c:'ma',f:()=>aN((S.ma||[]).length,3)},
 {id:'bid1',g:'gov',t:'ยื่นซองครั้งแรก',d:'ยื่นซอง e-Bidding อย่างน้อย 1 งาน',tr:'b',c:'egp',f:()=>aB(S.deals.some(d=>aGov(d)&&['bid','won','lost'].includes(d.stage)))},
 {id:'gov1',g:'gov',t:'ชนะประมูลรัฐ',d:'ชนะงานภาครัฐ 1 งาน',tr:'s',c:'ebid',f:()=>aN(aWon().filter(aGov).length,1)},
 {id:'gov3',g:'gov',t:'คู่ค้าภาครัฐ',d:'ชนะงานภาครัฐรวม 3 งาน',tr:'g',c:'refprice',f:()=>aN(aWon().filter(aGov).length,3)},
 {id:'govref',g:'gov',t:'ผลงานรัฐของตัวเอง',d:'ส่งมอบงานรัฐจนมีผลงานอ้างอิง 1,000,000 บาท ยื่นประมูลเองได้',tr:'g',c:'ebid',f:()=>aN(refMax(),1e6)},
 {id:'clean',g:'gov',t:'มือสะอาด',d:'ปฏิเสธข้อเสนอฮั้วประมูล',tr:'s',c:'egp',sec:'เหตุการณ์ลับเกี่ยวกับนายหน้าประมูล',f:()=>aB(!!S.clean)},
 {id:'ko',g:'del',t:'เริ่มต้นดี',d:'Kick-off ครบทุกหัวข้อ (ขอบเขต เกณฑ์ตรวจรับ การสื่อสาร ความเสี่ยง)',tr:'b',c:'kickoff',f:()=>aB(S.deals.some(d=>d.ko&&Object.keys(d.ko).length>=4))},
 {id:'uat',g:'del',t:'ทดสอบก่อนส่ง',d:'เตรียม UAT กับลูกค้าก่อนส่งมอบ',tr:'b',c:'uat',f:()=>aB(S.deals.some(d=>d.uat))},
 {id:'cr',g:'del',t:'คุมขอบเขตได้',d:'บันทึก Change Request อย่างเป็นทางการ',tr:'b',c:'scope',f:()=>aB(S.deals.some(d=>(d.crs||[]).length))},
 {id:'ship1',g:'del',t:'ส่งงานครบ',d:'ส่งมอบโครงการครบทุกงวด 1 งาน',tr:'b',c:'evm',f:()=>aN(S.deals.filter(aDone).length,1)},
 {id:'ship5',g:'del',t:'ส่งมอบสม่ำเสมอ',d:'ส่งมอบโครงการครบ 5 งาน',tr:'s',c:'evm',f:()=>aN(S.deals.filter(aDone).length,5)},
 {id:'ship12',g:'del',t:'โรงงานซอฟต์แวร์',d:'ส่งมอบโครงการครบ 12 งาน',tr:'g',c:'systems',f:()=>aN(S.deals.filter(aDone).length,12)},
 {id:'qual',g:'del',t:'งานคุณภาพ',d:'ส่งมอบโครงการที่คุณภาพ 85 ขึ้นไป',tr:'s',c:'tm',f:()=>aB(S.deals.some(d=>aDone(d)&&d.proj.q>=85))},
 {id:'pnl',g:'fin',t:'กำไรเดือนแรก',d:'มีเดือนที่รายได้มากกว่าค่าใช้จ่าย',tr:'b',c:'pnl',f:()=>aB(S.hist.some(h=>h.rev>h.cost))},
 {id:'profit',g:'fin',t:'กำไรในงบ',d:'กำไรสะสมเป็นบวก',tr:'b',c:'pnl',f:()=>aB(S.fin.rev-S.fin.cost>0)},
 {id:'year',g:'fin',t:'ปีที่ทำกำไร',d:'ปิดงบปีใดปีหนึ่งด้วยกำไร',tr:'s',c:'cit',f:()=>aB((S.years||[]).some(y=>y.pf>0))},
 {id:'cash3',g:'fin',t:'เงินสดสามล้าน',d:'มีเงินสดในบัญชี 3,000,000 บาท',tr:'s',c:'cashcycle',f:()=>aN(Math.max(0,S.cash),3e6)},
 {id:'cash10',g:'fin',t:'สิบล้านในมือ',d:'มีเงินสดในบัญชี 10,000,000 บาท',tr:'g',c:'cashcycle',f:()=>aN(Math.max(0,S.cash),1e7)},
 {id:'runway',g:'fin',t:'นอนหลับสบาย',d:'Runway 12 เดือนขึ้นไป',tr:'s',c:'runway',f:()=>{const h=lst(S.hist),c=h?h.cost:0;return aN(c>0?Math.floor(Math.max(0,S.cash)/c):0,12)}},
 {id:'collect',g:'fin',t:'เก็บเงินเก่ง',d:'ลูกค้าจ่ายตามใบแจ้งหนี้ 10 ใบ โดยไม่มีหนี้สูญ',tr:'s',c:'aging',f:()=>{const I=S.inv||[];return I.some(x=>x.st==='bad')?[0,10]:aN(I.filter(x=>x.st==='paid').length,10)}},
 {id:'mrr',g:'fin',t:'รายได้ประจำ',d:'รายได้ MA รวม 100,000 บาทต่อเดือน',tr:'g',c:'mrr',f:()=>aN((S.ma||[]).reduce((a,m)=>a+(m.fee||0),0),1e5)},
 {id:'nodebt',g:'fin',t:'ปลอดหนี้',d:'ผ่าน 12 เดือนโดยไม่มีหนี้ครอบครัวและไม่ใช้ OD',tr:'s',c:'debtequity',f:()=>aB(S.month>12&&!(S.loan>0)&&!(S.odUsed>0))},
 {id:'team10',g:'ppl',t:'ทีมสิบคน',d:'มีพนักงาน 10 คน',tr:'b',c:'hiring',f:()=>aN(S.team.length,10)},
 {id:'team20',g:'ppl',t:'บริษัทขนาดกลาง',d:'มีพนักงาน 20 คน',tr:'s',c:'roles',f:()=>aN(S.team.length,20)},
 {id:'happy',g:'ppl',t:'ทีมมีความสุข',d:'หลังเดือนที่ 6 ทุกคนขวัญกำลังใจ 80 ขึ้นไป (ทีม 5 คนขึ้นไป)',tr:'s',c:'herzberg',f:()=>aB(S.month>6&&S.team.length>=5&&S.team.every(p=>p.m>=80))},
 {id:'grow',g:'ppl',t:'ปั้นคน',d:'ฝึกหรือให้ประสบการณ์จนพนักงานทักษะขึ้นถึงระดับ 5',tr:'s',c:'train',f:()=>aB(!!S.grown)},
 {id:'oo',g:'ppl',t:'หัวหน้าที่รับฟัง',d:'คุย 1:1 ครบทุกคนในทีม (ทีม 4 คนขึ้นไป)',tr:'b',c:'oneonone',f:()=>aN(S.team.filter(p=>p.oo).length,Math.max(4,S.team.length))},
 {id:'five1',g:'str',t:'นักวิเคราะห์ตลาด',d:'ทำ Five Forces อย่างน้อย 1 ตลาด',tr:'b',c:'porter5',f:()=>aN(Object.keys(S.five||{}).length,1)},
 {id:'five3',g:'str',t:'เห็นทั้งกระดาน',d:'ทำ Five Forces ครบ 3 กลุ่มลูกค้า',tr:'s',c:'porter5',f:()=>aN(Object.keys(S.five||{}).length,3)},
 {id:'growth',g:'str',t:'มีทิศทางเติบโต',d:'เลือกแผนเติบโตแบบ Ansoff',tr:'b',c:'ansoff',f:()=>aB(!!S.growth)},
 {id:'replan',g:'str',t:'ปรับตามสถานการณ์',d:'ทบทวนและออกแผนกลยุทธ์ฉบับใหม่',tr:'b',c:'swot',f:()=>aB((S.plans||[]).length>=2)},
 {id:'dir10',g:'str',t:'ผู้นำที่ชัดเจน',d:'สั่งการผู้บริหารรวม 10 ครั้ง',tr:'s',c:'raci',f:()=>aN(S.dirUsed||0,10)},
 {id:'rep80',g:'str',t:'แบรนด์ที่ตลาดรู้จัก',d:'มีหนังสือรับรองผลงาน 5 ฉบับ',tr:'g',c:'reflet',f:()=>aN(portN(),5)},
 {id:'y1',g:'str',t:'รอดครบปี',d:'บริหารครบ 12 เดือนโดยเงินสดไม่ติดลบ',tr:'b',c:'runway',f:()=>aN(S.cash>=0?S.month-1:0,12)},
 {id:'y3',g:'str',t:'ผ่านพ้นสามปี',d:'บริหารครบ 36 เดือนโดยเงินสดไม่ติดลบ',tr:'g',c:'planfall',f:()=>aN(S.cash>=0?S.month-1:0,36)},
 {id:'y5',g:'str',t:'บริษัทห้าปี',d:'บริหารครบ 60 เดือน (โหมดไม่จำกัด)',tr:'g',c:'systems',sec:'เล่นต่อแบบไม่จำกัดให้นานพอ',f:()=>aN(S.cash>=0?S.month-1:0,60)},
 {id:'c15',g:'lrn',t:'นักเรียนรู้',d:'ปลดล็อกการ์ดความรู้ 15 ใบ',tr:'b',c:'decision',f:()=>aN(S.cards.length,15)},
 {id:'c50',g:'lrn',t:'นักเรียนตัวยง',d:'ปลดล็อกการ์ดความรู้ 50 ใบ',tr:'s',c:'decision',f:()=>aN(S.cards.length,50)},
 {id:'c100',g:'lrn',t:'ปรมาจารย์ CEO',d:'ปลดล็อกการ์ดความรู้ 100 ใบ',tr:'g',c:'decision',f:()=>aN(S.cards.length,100)},
 {id:'quiz10',g:'lrn',t:'ตอบถูกสิบข้อ',d:'ตอบแบบทดสอบประจำเดือนถูก 10 ข้อ',tr:'s',c:'finlit',f:()=>aN((S.quiz||[]).filter(x=>x.ok).length,10)},
 {id:'dec',g:'lrn',t:'ตัดสินใจอย่างมีหลัก',d:'คะแนนกระบวนการตัดสินใจเฉลี่ย 70 ขึ้นไป (10 ครั้งขึ้นไป)',tr:'g',c:'decision',f:()=>{const dl=S.dlog||[];return dl.length<10?aN(dl.length*7,70):aN(Math.round(dl.reduce((a,e)=>a+e.score,0)/dl.length),70)}},
 {id:'comp',g:'lrn',t:'CEO รอบด้าน',d:'สมรรถนะ CEO ครบ 8 ด้าน ทุกด้าน 60 ขึ้นไป',tr:'g',c:'acumen',f:()=>aN(Object.keys(COMP).filter(k=>(compV(k)||0)>=60).length,8)}
];
const ARANK=[[0,'CEO ฝึกหัด'],[100,'CEO มือใหม่'],[300,'CEO มืออาชีพ'],[600,'CEO แถวหน้า'],[900,'CEO ระดับตำนาน']];
let AFILT='all',ATQ=[],ATT=null;
function achPts(){return ACH.filter(a=>(S.ach||{})[a.id]).reduce((x,a)=>x+ATIER[a.tr][1],0)}
function checkAch(){if(!S.profile)return;const first=!S.ach;S.ach=S.ach||{};const nw=[];
 ACH.forEach(a=>{if(S.ach[a.id])return;let r;try{r=a.f()}catch(e){return}if(r[0]>=r[1]){S.ach[a.id]=S.month;if(!first)nw.push(a)}});
 nw.forEach(a=>{log(`ปลดล็อกความสำเร็จ: ${a.t} (+${ATIER[a.tr][1]} แต้ม)`);ATQ.push(a)});if(nw.length)showToast()}
function showToast(){const el=$('achToast');if(!el||ATT||!ATQ.length)return;const a=ATQ.shift();
 el.innerHTML=`<span class="medal ${a.tr}" aria-hidden="true"></span><span><small>ปลดล็อกความสำเร็จ · ${ATIER[a.tr][0]} +${ATIER[a.tr][1]}</small><b>${esc(a.t)}</b></span>`;el.hidden=false;
 ATT=setTimeout(()=>{el.hidden=true;ATT=null;showToast()},4200)}
function achCard(a){const got=(S.ach||{})[a.id];let r=[0,1];try{r=a.f()}catch(e){}const pc=Math.min(100,Math.round(r[0]/r[1]*100)),hid=a.sec&&!got;
 const big=r[1]>=1e5?x=>B(x):x=>Math.round(x).toLocaleString('th-TH');
 return `<div class="achc ${got?'got':''} t-${a.tr}"><span class="medal ${got?a.tr:'off'}" aria-hidden="true"></span><div><b>${hid?'ความสำเร็จลับ':esc(a.t)}</b><span class="note">${hid?'คำใบ้: '+esc(a.sec):esc(a.d)}</span>
 ${got?`<span class="adone">ปลดล็อกเดือนที่ ${got} · ${ATIER[a.tr][0]} +${ATIER[a.tr][1]}</span>`:hid?'':`<div class="apb" role="progressbar" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100" aria-label="ความคืบหน้า"><i style="width:${pc}%"></i></div><span class="note">${r[1]>1?big(r[0])+' / '+big(r[1]):'ยังไม่สำเร็จ'} · ${ATIER[a.tr][0]} ${ATIER[a.tr][1]} แต้ม</span>`}
 ${CARDS[a.c]&&!hid?`<button class="sm" data-act="card" data-id="${a.c}">หลักคิด: ${esc(CARDS[a.c].t.split(':')[0])}</button>`:''}</div></div>`}
function renderAch(){const el=$('achx');if(!el||!S.profile)return;checkAch();const A=S.ach||{},got=ACH.filter(a=>A[a.id]),pts=achPts(),max=ACH.reduce((x,a)=>x+ATIER[a.tr][1],0);
 const rk=ARANK.filter(r=>pts>=r[0]).pop(),nx=ARANK.find(r=>r[0]>pts);
 const prog=a=>{try{const r=a.f();return r[0]/r[1]}catch(e){return 0}};
 const near=ACH.filter(a=>!A[a.id]&&!a.sec).map(a=>[a,prog(a)]).filter(x=>x[1]>0).sort((x,y)=>y[1]-x[1]).slice(0,3).map(x=>x[0]);
 const T={b:0,s:0,g:0};got.forEach(a=>T[a.tr]++);
 const show=a=>AFILT==='all'||(AFILT==='got'?!!A[a.id]:!A[a.id]);
 el.innerHTML=`<div class="hero"><section class="pan"><h2><span class="ptitle">ความสำเร็จของ CEO</span></h2>
  <div class="kv"><div><span>แต้มความสำเร็จ</span><b>${pts} / ${max}</b></div><div><span>ปลดล็อกแล้ว</span><b>${got.length} / ${ACH.length}</b></div><div><span>ระดับ</span><b>${rk[1]}</b></div></div>
  <div class="apb big" role="progressbar" aria-valuenow="${Math.round(pts/max*100)}" aria-valuemin="0" aria-valuemax="100" aria-label="แต้มรวม"><i style="width:${pts/max*100}%"></i></div>
  <p class="note">${nx?`อีก ${nx[0]-pts} แต้มจะขึ้นเป็น ${nx[1]}`:'คุณถึงระดับสูงสุดแล้ว'} · เหรียญทอง ${T.g} · เงิน ${T.s} · ทองแดง ${T.b}</p>
  <p class="note">ความสำเร็จวัดจากสิ่งที่ CEO ตัวจริงต้องทำได้ ทุกข้อผูกกับการ์ดหลักคิด กดอ่านได้ว่าทำไมเรื่องนี้สำคัญ</p></section>
  <section class="pan"><h2><span class="ptitle">ใกล้สำเร็จ</span></h2>${near.map(achCard).join('')||'<p class="note">เริ่มเล่นสักพักแล้วจะเห็นเป้าที่ใกล้สำเร็จตรงนี้</p>'}</section></div>
  <div class="acts afilt" role="group" aria-label="กรองความสำเร็จ">${[['all','ทั้งหมด'],['got','ปลดล็อกแล้ว'],['todo','ยังไม่ปลดล็อก']].map(([k,l])=>`<button class="sm${AFILT===k?' on':''}" data-act="afilt" data-id="${k}" aria-pressed="${AFILT===k}">${l}</button>`).join('')}</div>
  ${Object.keys(ACG).map(g=>{const L=ACH.filter(a=>a.g===g),V=L.filter(show);return V.length?`<section class="pan"><h2><span class="ptitle">${ACG[g]}</span> <span class="note">${L.filter(a=>A[a.id]).length}/${L.length}</span></h2><div class="achg">${V.map(achCard).join('')}</div></section>`:''}).join('')||'<p class="note">ไม่มีรายการในตัวกรองนี้</p>'}`}
// ---- rep.js ----
