// ---------- AI-generated clients grounded in real rules ----------
const TEMPL={
 sme:{type:'priv',tl:'ธุรกิจ SME ไทย',budget:[250000,900000],pay:1,rules:['เจ้าของตัดสินใจเอง และมักมีคู่สมรสหรือหุ้นส่วนร่วมอนุมัติเงิน','รับมัดจำ 30-50% ได้ จ่ายตามงวด','หัก ณ ที่จ่าย 3% และจ่าย VAT 7% เพิ่ม','ไม่มีฝ่ายไอที ต้องการคนอธิบายภาษาง่าย'],sectors:['ร้านอาหาร 5 สาขา','โรงเรียนกวดวิชา','ฟิตเนส 3 สาขา','แบรนด์เสื้อผ้าออนไลน์','บริษัทขนส่งขนาดเล็ก','ร้านวัสดุก่อสร้าง','โรงแรมบูทีค','คลินิกความงาม']},
 corp:{type:'priv',tl:'บริษัทขนาดกลาง',budget:[900000,2800000],pay:2,rules:['ฝ่ายจัดซื้อเทียบราคาอย่างน้อย 3 ราย','งบเกินเพดานต้องผ่านผู้บริหารระดับสูงหรือบอร์ด ใช้เวลาเพิ่ม','มัดจำไม่เกิน 30% เครดิต 30-60 วันหลังวางบิล','หัก ณ ที่จ่าย 3% และ VAT 7%'],sectors:['โรงพยาบาลเอกชน','บริษัทนายหน้าประกัน','เชนร้านค้าปลีก','บริษัทอสังหาริมทรัพย์','บริษัทโลจิสติกส์','โรงงานอาหารส่งออก']},
 govs:{type:'govs',tl:'หน่วยงานรัฐ วิธีเฉพาะเจาะจง',budget:[200000,500000],pay:2,rules:['วงเงินไม่เกิน 500,000 บาท ใช้วิธีเฉพาะเจาะจงตามระเบียบฯ 2560','ไม่มีมัดจำ จ่ายหลังคณะกรรมการตรวจรับ','ต้องลงนามสัญญาก่อนสิ้นปีงบประมาณ 30 ก.ย.','หัก ณ ที่จ่าย 1% และ VAT 7%'],sectors:['องค์การบริหารส่วนตำบล','โรงพยาบาลชุมชน','คณะในมหาวิทยาลัยรัฐ','สำนักงานจังหวัด','โรงเรียนมัธยมขนาดใหญ่']}};
const pick=a=>a[Math.floor(rnd()*a.length)];
function offlineClient(T,sector,budget){const gov=T.type==='govs';
 return {name:sector+(gov?': ระบบงานออนไลน์':': ระบบจัดการหลังร้าน'),who:gov?'หัวหน้าฝ่ายบริหารงานทั่วไป':'เจ้าของกิจการ',persona:`ลูกค้าจาก${sector} ${gov?'ยึดระเบียบ กังวลการตรวจสอบ':'ใช้ Excel และ LINE เป็นหลัก ไม่ถนัดเทคโนโลยี'}`,
 opening:`สวัสดีครับ ทาง${sector}อยากได้ระบบใหม่ งบประมาณไม่เกิน ${budget.toLocaleString('th-TH')} บาทครับ`,
 facts:{process:{k:'วิธีทำงานตอนนี้',v:gov?'รับเรื่องด้วยกระดาษ ส่งต่อด้วยมือ':'จดลงสมุดแล้วกรอก Excel ทุกเย็น',q:'ตอนนี้ทำงานส่วนนี้กันยังไงครับ',s:'S'},
  pain:{k:'Pain จริง',v:gov?'ติดตามเรื่องไม่ได้ ถูกตำหนิจากผู้บริหาร':'ข้อมูลไม่ตรงกันระหว่างสาขา ของขาดบ่อย',q:'ปัญหาที่ทำให้ปวดหัวที่สุดคืออะไรครับ',s:'P'},
  impact:{k:'ผลกระทบ',v:gov?'ประชาชนร้องเรียนซ้ำ ผลประเมินหน่วยงานลดลง':'เสียลูกค้าประจำเพราะของไม่พอขาย',q:'ถ้าปัญหานี้ยังอยู่ จะกระทบอะไรบ้างครับ',s:'I'},
  value:{k:'มูลค่าถ้าแก้ได้',v:gov?'ลดงานเจ้าหน้าที่ได้วันละ 2 ชั่วโมง':'ยอดขายน่าจะเพิ่มราว 5% ต่อเดือน',q:'ถ้าแก้ได้ จะได้อะไรเพิ่มบ้างครับ',s:'N'},
  dm:{k:'ผู้ตัดสินใจ',v:gov?'หัวหน้าหน่วยงานเป็นผู้อนุมัติสั่งจ้าง':'หุ้นส่วนที่ดูแลการเงินต้องอนุมัติด้วย',q:'การอนุมัติงบครั้งนี้ต้องผ่านใครบ้างครับ',s:'S'}},
 opt:{over:'ระบบเต็มรูปแบบทุกฟังก์ชัน',basic:'ระบบพื้นฐานตามที่ขอ',fit:gov?'ระบบรับและติดตามเรื่อง พร้อมคู่มือและอบรม':'ระบบสต็อกกลางเชื่อมทุกสาขา พร้อมแจ้งเตือนของใกล้หมด'},realism:''}}
async function genClient(auto,forceT){
 const P=S.profile,w=P.focus==='gov'?['govs','govs','sme','corp']:P.focus==='st'?['sme','sme','corp','govs']:['sme','corp','corp','govs'];
 let ww=w.slice();const cm=cal(S.month);if([7,8,9].includes(cm))ww=ww.concat(['govs','govs']);if([10,11].includes(cm))ww=ww.filter(x=>x!=='govs').concat(['sme']);
 const tk=forceT||pick(mktW(ww)),T=TEMPL[tk],sector=pick(T.sectors),budget=Math.round((T.budget[0]+rnd()*(T.budget[1]-T.budget[0]))*(tk==='govs'?1:1+Math.min(.8,(S.month-1)/30))*(1+(((S.mkt||{})[tk]||1)-1)*.4)/10000)*10000;
 let g=null;
 if(sample){const prompt=`สร้างลูกค้าสมมติ 1 รายสำหรับเกมจำลอง CEO Software House ในไทย ต้องสมจริงตามกติกาจริงต่อไปนี้ ห้ามขัดกับกติกา:\nประเภท: ${T.tl}\nธุรกิจ: ${sector}\nงบประมาณ (ตายตัว ห้ามเปลี่ยน): ${budget} บาท\nกติกาจริง:\n- ${T.rules.join('\n- ')}\n\nใช้ชื่อสมมติ ห้ามใช้ชื่อบริษัทหรือบุคคลจริง ภาษาไทย\nตอบ JSON: {"name":"ชื่อหน่วยงาน/บริษัทสมมติ: ชื่อโครงการ","who":"ชื่อและตำแหน่งผู้ติดต่อ","persona":"บุคลิก อายุ วิธีพูด 1-2 ประโยค","opening":"ประโยคแรกที่ลูกค้าพูด บอกสิ่งที่อยากได้ (มักไม่ใช่สิ่งที่ต้องการจริง) และงบ","facts":{"process":{"k":"วิธีทำงานตอนนี้","v":"","q":"คำถามที่ควรถาม","s":"S"},"pain":{"k":"Pain จริง","v":"","q":"","s":"P"},"impact":{"k":"ผลกระทบ","v":"","q":"","s":"I"},"value":{"k":"มูลค่าถ้าแก้ได้","v":"มีตัวเลขเป็นเงินหรือเวลา","q":"","s":"N"},"dm":{"k":"ผู้ตัดสินใจ","v":"ตามกติกาการอนุมัติข้างบน","q":"","s":"S"},"extra":{"k":"หัวข้อ","v":"ข้อจำกัดหรือความเสี่ยงที่ซ่อนอยู่ เช่น เส้นตาย ข้อมูลส่วนบุคคล หรือระบบเดิม","q":"","s":"S"}},"opt":{"over":"ขอบเขตใหญ่เกินจำเป็นตามที่ลูกค้าขอ","basic":"ขอบเขตเล็กที่ไม่แก้ Pain","fit":"ขอบเขตที่แก้ Pain จริงพอดีงบ"},"realism":"1 ประโยค อธิบายว่าสถานการณ์นี้พบได้จริงในไทยอย่างไร"}`;
  const s0=S,a=await AI.askJson(sample,prompt);if(!a.ok&&a.revoked)sample=null;if(S!==s0)return null; // another company loaded while waiting (review bugs #9)
  g=a.ok?AI.parseGenClient(a.data):null}
 g=g||AI.parseGenClient(offlineClient(T,sector,budget)); // AI text checked and cut in src/ai; offline text goes through the same check
 const cut=(x,n)=>String(x||'').slice(0,n),facts=g.facts;
 const fitE=Math.max(8,Math.round(budget*.55/15000)),id='ai'+Date.now().toString(36);
 const c={ai:true,tl:' '+T.tl,rules:T.rules,realism:cut(g.realism,240),name:cut(g.name,80),type:T.type,who:cut(g.who,60),budget,pay:T.pay,persona:cut(g.persona,300),opening:cut(g.opening,300),facts,
  options:[{id:'over',name:cut(g.opt.over,90),effort:Math.round(fitE*2.2),fit:.45},{id:'basic',name:cut(g.opt.basic,90),effort:Math.max(5,Math.round(fitE*.55)),fit:.55},{id:'fit',name:cut(g.opt.fit,90),effort:fitE,fit:.95,need:'pain'}]};
 S.custom=S.custom||{};S.custom[id]=c;CLIENTS[id]=c;
 S.deals.push({id,stage:'lead',facts:[],meet:0,cm:S.month});log(`${c.name} ติดต่อเข้ามา (${T.tl})`);mail(c.who+' · '+c.name.split(':')[0].slice(0,40),tk==='govs'?'gov':'client',`ขอใบเสนอราคา: ${c.name}`,c.opening+'\n\nงบที่แจ้งไว้ '+B(budget),{need:true,chk:'lead:'+id,act:{l:'ไปที่ดีลนี้',go:'sales'}});
 if(tk==='govs')learn('specific');if(tk==='corp')learn('quote');
 render();save();
 if(auto){if(tk==='govs'&&[7,8,9].includes(cm))learn('fiscal');log(`ลูกค้าติดต่อเข้ามาเอง: ${c.name}`);sigPush('inb',1);render();save();return c}
 if($('modal').classList.contains('open')||SSON||VIEW==='title')return c; // the lead is already in mail and sales; don't cover the month summary or a decision (review bugs #10)
 modal(`<p class="note">ลูกค้าใหม่${ok&&sample?' · สร้างโดย AI ตามกติกาจริง':''}</p><h2><span class="ptitle">${esc(c.name)}</span></h2><div class="msg them" style="max-width:100%">"${esc(c.opening)}"</div><p class="note">ประเภท: ${esc(T.tl)} · งบที่บอก ${B(budget)}</p><ul class="note">${T.rules.map(r=>`<li>${esc(r)}</li>`).join('')}</ul>${adv('spin')}<button class="pri" data-act="closego" data-id="sales">ไปที่ดีล</button>`);
}

