let CANDN=0; // candidates made in the same millisecond used to get the same id (~1 in 900)
// ---------- company profile options ----------
const CEO_BG={dev:{t:'อดีต Developer',d:'ประเมินงานแม่น ทีมเร็วขึ้น +2 แต้มงาน/เดือน แต่ถามลูกค้าได้ 5 ข้อต่อการประชุม',v:2,q:5,ch:0},sales:{t:'อดีตฝ่ายขาย',d:'ถามลูกค้าได้ 8 ข้อต่อการประชุม และลูกค้าตอบรับง่ายขึ้น +5%',v:0,q:8,ch:.05},fin:{t:'อดีตนักการเงิน',d:'ได้วงเงิน OD ตั้งแต่วันแรก ดอกเบี้ยถูกลงครึ่งหนึ่ง',v:0,q:6,ch:0}};
const FOCUS={gov:{t:'งานภาครัฐ',d:'ข้อเสนอเทคนิคได้คะแนนเพิ่ม +8 และงานรัฐมาเร็วขึ้น'},priv:{t:'งานเอกชน',d:'ลูกค้าเอกชนตอบรับง่ายขึ้น +5%'},st:{t:'สตาร์ทอัพและนวัตกรรม',d:'มีลูกค้าสตาร์ทอัพตั้งแต่เดือนแรก ทีมขวัญกำลังใจ +5'}};
const FUND={save:{t:'เงินเก็บของตัวเอง',cash:1000000,d:'1,000,000 บาท ไม่มีหนี้ ถือหุ้น 100%'},loan:{t:'เงินเก็บ + ยืมครอบครัว',cash:1600000,loan:600000,pay:30000,d:'1,600,000 บาท ผ่อนคืนครอบครัวเดือนละ 30,000 บาท'},angel:{t:'นักลงทุน Angel',cash:2500000,eq:.25,d:'2,500,000 บาท แลกหุ้น 25% นักลงทุนขอดูผลทุกครึ่งปี'}};
const OFFICE={wfh:{t:'ทำงานจากบ้าน',c:10000,m:-1,rep:-5,d:'10,000 บาท/เดือน ประหยัด แต่ทีมเหงาและลูกค้าบางรายไม่มั่นใจ'},cowork:{t:'Co-working space',c:35000,m:0,rep:0,d:'35,000 บาท/เดือน กลางๆ'},office:{t:'ออฟฟิศของตัวเอง',c:80000,m:1,rep:5,d:'80,000 บาท/เดือน ดูน่าเชื่อถือ ทีมชอบ'}};
const MODES={guided:{t:'Guided Learning',d:'มีที่ปรึกษา ป้ายความเสี่ยง และหลักคิดก่อนตัดสินใจ เหมาะกับการเริ่มต้น'},real:{t:'Realistic Management',d:'ได้เฉพาะข้อมูลที่ผู้บริหารจริงได้ ไม่มีคำใบ้ล่วงหน้า แต่มีการประเมินหลังตัดสินใจ'},blind:{t:'Blind CEO',d:'ไม่มีคำแนะนำเลย ดูผลประเมินได้ที่ห้องประชุมเท่านั้น'}};
const STRAT={cost:{t:'ราคาประหยัด (Cost Leadership)',d:'ตั้งราคาต่ำกว่าตลาด ลูกค้าตอบรับง่ายเมื่อราคาไม่เกิน 90% ของงบ แต่กำไรบาง',gm:25},diff:{t:'คุณภาพและความเชี่ยวชาญ (Differentiation)',d:'ขายที่คุณภาพและความเข้าใจธุรกิจ งานเริ่มด้วยคุณภาพสูงกว่า และลูกค้ายอมจ่ายแพงขึ้นเมื่อเห็นมูลค่า',gm:40},focus:{t:'เจาะกลุ่มเฉพาะ (Focus)',d:'เชี่ยวชาญกลุ่มลูกค้าที่เลือกไว้ ลูกค้ากลุ่มนั้นตอบรับง่ายขึ้นมาก แต่กลุ่มอื่นยากขึ้น',gm:35}};
const COMP={biz:'Business Acumen',fin:'Financial Literacy',strat:'Strategic Thinking',comm:'Commercial Skills',ops:'Operational Excellence',people:'People Leadership',risk:'Risk Management',dec:'Decision Making'};
const COLORS={red:'#ff2a44',yel:'#ffd400',white:'#ffffff',teal:'#3fe0d0'};
const ROLES=[
 {r:'Project Manager (PM)',k:[2,5],s:[60000,100000],w:.3,p:1,x:'โปรเจคที่ทีม 3 คนขึ้นไปไม่ช้าลงจากการประสานงาน · คุณภาพ +3 · ข้อเสนอรัฐ +4'},
 {r:'Business Analyst (BA)',k:[2,5],s:[45000,75000],w:.3,p:1,x:'ในโปรเจค: Change Request งานเพิ่มครึ่งเดียว คุณภาพ +2 · ช่วยขาย: ถามลูกค้าได้ +2 ข้อ'},
 {r:'System Analyst (SA)',k:[3,5],s:[60000,100000],w:.6,p:1,x:'ออกแบบระบบ: โปรเจคเร็วขึ้น 10% คุณภาพ +2 · ข้อเสนอเทคนิครัฐ +6'},
 {r:'Junior Developer',k:[1,2],s:[25000,42000],w:1,p:3,x:'เขียนโค้ด ถูก เร็วขึ้น 25% ถ้ามี Senior ในโปรเจคเดียวกัน'},
 {r:'Senior Developer',k:[4,5],s:[80000,140000],w:1,p:2,x:'เขียนโค้ดเร็ว และสอน Junior ในโปรเจคเดียวกัน'},
 {r:'DevOps Engineer',k:[3,5],s:[55000,100000],w:.5,p:1,x:'ตรวจรับไม่ผ่านน้อยลง · ลดค่า Cloud 5,000/เดือน'},
 {r:'QA Engineer',k:[2,4],s:[30000,55000],w:.3,p:1,x:'ตรวจรับไม่ผ่านน้อยลงมาก'},
 {r:'UX/UI Designer',k:[2,4],s:[35000,65000],w:.7,p:1,x:'ลูกค้าเอกชนตอบรับง่ายขึ้น +5%'},
 {r:'Account Manager',k:[2,4],s:[40000,70000],w:0,p:1,x:'ช่วยขาย: ถามลูกค้าได้ +2 ข้อ · ลูกค้าจ่ายช้าน้อยลง'}];
const ROLE_MAP={'Mid Developer':'Junior Developer','PM / BA':'Project Manager (PM)','QA Tester':'QA Engineer'};
const RW=r=>(ROLES.find(x=>x.r===r)||{w:.5}).w;
const isDev=r=>/Developer/.test(r);
const TRAITS=[['ละเอียด','คุณภาพงาน +2/เดือน'],['สายเร็ว','ทำงานเร็วกว่าทักษะ'],['ย้ายงานบ่อย','ขวัญกำลังใจลดเร็ว'],['สอนเก่ง','ขวัญกำลังใจทีม +1/เดือน'],['ไม่มีจุดเด่น','']];
const NAMES=['ต้น','ฝน','บอส','มายด์','เจ','แพรว','กอล์ฟ','นัท','ปอ','มิ้นท์','ภูมิ','เบียร์','ฟ้า','โอ๊ต','แนน','ตาล','ปั้น','อาร์ม','ขิม','เอิร์ธ','ใบเตย','ก้อง','จูน','บีม'];
const ri=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
function genCand(used){
 let t=Math.random()*ROLES.reduce((a,x)=>a+x.p,0),ro=ROLES.find(x=>(t-=x.p)<0)||ROLES[3];const kk=ri(ro.k[0],ro.k[1]),k=kk,claim=Math.min(5,k+(Math.random()<.3?1:0));
 const n=NAMES.filter(x=>!used.includes(x));const name=n[ri(0,n.length-1)]||'นิว';used.push(name);
 const s=Math.round((ro.s[0]+(ro.s[1]-ro.s[0])*(claim-ro.k[0]+Math.random())/(ro.k[1]-ro.k[0]+1))/1000)*1000;
 return {id:'c'+Date.now().toString(36)+ri(100,999)+'_'+(++CANDN),n:name,r:ro.r,k,claim,s,tr:TRAITS[ri(0,TRAITS.length-1)][0],yrs:Math.max(1,k*2+ri(-1,2)),known:false};
}

const TERMS={'30/40/30':{d:.3,m:.4,f:.3,pen:.05},'50/50':{d:.5,m:0,f:.5,pen:.12},'0/50/50':{d:0,m:.5,f:.5,pen:0}};

