// ---------- v9 reputation: no single score. Hidden per-group memory, shown to the player as evidence ----------
// Audience names and their voices are src/content/reputation.json.
const RSEG=ENGINE.REP_SEG_NAMES,RVOICE=ENGINE.REP_VOICES;
let REPCTX=null,REPWHY='';
// rules live in src/engine/reputation.ts
function repInit(){ENGINE.repInit(S)}
const segOf=x=>!x?'all':RSEG[x]?x:x==='all'?'all':CLIENTS[x]?mseg(CLIENTS[x]):'all';
const rHL=ENGINE.halfLife;
const rDec=e=>ENGINE.decay(S.month,e);
const rW=ENGINE.spill;
function repSeg(s){return ENGINE.repSegment(S,s)}
const repAll=()=>ENGINE.repOverall(S);
function repSync(){S.rep=repAll()}
function repAdj(x,s,why,sev){if(!x)return;repInit();s=segOf(s);const r=ENGINE.remember(S,x,s,String(why||REPWHY||'เหตุการณ์ที่ผ่านมา'),sev);
 if(r.negbias)learn('negbias');if(r.news)newsAdd('news','ข่าวในวงการ: '+String(why||REPWHY||'บริษัทถูกพูดถึงในทางลบ'))}
const rp=(x,s)=>repAdj(x,s||REPCTX,REPWHY);
function repCtxOf(k,e){const f=(EVX[k]||[])[1];if(f==='team')return 'talent';if(f==='inv')return 'bank';if(f==='gov')return 'govs';return e&&e.t&&CLIENTS[e.t]?e.t:'all'}
const rLv=ENGINE.repLevel;
// ----- portfolio and reference letters -----
function portAdd(d,c,p){repInit();const sg=mseg(c),late=c.type.startsWith('gov')?!!(d.due&&S.month>d.due):!!(p.planM&&S.month-p.start+1>p.planM+1);
 const term=!!d.termd,ok=!term&&p.q>=55,sat=term||p.q<55||(late&&p.q<70)?'bad':p.q>=72&&!late?'fan':'ok';
 S.port.push({id:d.id,n:c.name,who:c.who,seg:sg,v:Math.round(d.price||0),m:S.month,q:Math.round(p.q),ok,late,sat,trust:ok&&(sg==='govs'||sg==='corp'),wom:0});
 if(ok){learn('reflet');mail(c.who,sg==='govs'?'gov':'client',`หนังสือรับรองผลงาน: ${c.name}`,`ขอรับรองว่าบริษัท ${S.profile.name} ได้ดำเนินงาน ${c.name} มูลค่าสัญญา ${B(d.price||0)} แล้วเสร็จ${late?' (ส่งมอบล่าช้ากว่ากำหนด)':' ตามสัญญา'}\nเอกสารนี้ใช้แนบเป็นผลงานในการเสนอราคาครั้งต่อไปได้`)}}
const portN=()=>ENGINE.portfolioCount(S);
function refMax(){return ENGINE.refMax(S)}
function repWinAdj(c){const sg=mseg(c),n=(S.port||[]).filter(p=>p.ok&&p.seg===sg).length;return (repSeg(sg)-50)/250+Math.min(.09,n*.03)}
// ----- blacklist (ผู้ทิ้งงาน) -----
const blk=()=>ENGINE.blacklisted(S);
function blkSet(why){S.blk={until:S.month+24,why,m:S.month};learn('blacklist');repAdj(-30,'govs','ถูกแจ้งเวียนชื่อเป็นผู้ทิ้งงาน: '+why,2);repAdj(-6,'all','ข่าวบริษัทถูกขึ้นบัญชีผู้ทิ้งงาน',2);
 mail('หนังสือเวียนผู้ทิ้งงาน (จำลอง)','gov','แจ้งเวียนรายชื่อผู้ทิ้งงาน',`บริษัท ${S.profile.name} ถูกแจ้งเวียนชื่อเป็นผู้ทิ้งงาน เหตุ: ${why}\nหน่วยงานของรัฐทุกแห่งจะไม่รับข้อเสนอจากบริษัทจนถึง ${mLab(S.month+24)}\n\nกฎหมายจริง: พ.ร.บ.จัดซื้อจัดจ้างฯ 2560 มาตรา 109 ให้ปลัดกระทรวงการคลังสั่งให้เป็นผู้ทิ้งงานได้ เมื่อไม่เข้าทำสัญญา ไม่ปฏิบัติตามสัญญา หรือขัดขวางการแข่งขันราคาอย่างเป็นธรรม ระยะเวลาห้ามจริงขึ้นกับกฎกระทรวง ในเกมนี้ใช้ 24 เดือน`)}
function abandon(d,why){const c=CLIENTS[d.id];d.stage='lost';d.aband=true;S.recv=S.recv.filter(r=>r.id!==d.id);S.team.forEach(p=>{if(p.as===d.id)p.as=''});
 if(d.pbond&&!d.pbRet){d.pbRet=1;S.bonds-=d.pbond;xcost('หลักประกันสัญญาถูกริบ',d.pbond,1)}
 S.port.push({id:d.id,n:c.name,who:c.who,seg:'govs',v:Math.round(d.price||0),m:S.month,q:0,ok:false,late:true,sat:'bad',trust:false,wom:0,ab:1});blkSet(why);log(`${projName(d.id)}: ${why} ถูกริบหลักประกันสัญญา และถูกแจ้งเป็นผู้ทิ้งงาน`)}
EVX.govterm=['คณะกรรมการตรวจรับ (หน่วยงานรัฐ)','gov'];
// gtDue + XEV.govterm: src/engine/events.ts
// ----- signals, news, reviews -----
function sigPush(k,v){S.sig=S.sig||{};(S.sig[k]=S.sig[k]||[]).push([S.month,v]);if(S.sig[k].length>40)S.sig[k]=S.sig[k].slice(-40)}
const sigSum=(k,n)=>ENGINE.sigSum(S,k,n);
function newsAdd(k,t,st){S.news=S.news||[];S.news.unshift({m:S.month,k,t:String(t).slice(0,220),st:st||0});if(S.news.length>30)S.news.length=30}
const REVT={fire:[2,'เพิ่งเห็นเพื่อนโดนเลิกจ้างกลางโปรเจค บรรยากาศหลังจากนั้นเงียบไปเลย'],ot:[2,'งานเยอะ OT แทบทุกสัปดาห์ ได้เงิน OT ครบ แต่ไม่มีเวลาชีวิต'],lowm:[2,'หัวหน้าไม่ค่อยคุยกับทีม ไม่รู้ว่าบริษัทจะไปทางไหน'],raise:[4,'ปลายปีปรับเงินเดือนตามที่บอกไว้ ผู้บริหารพูดตรง'],highm:[5,'ทีมช่วยกันดี ได้ทำงานกับลูกค้าจริง เรียนรู้เร็ว'],train:[4,'บริษัทส่งไปเรียนคอร์สโดยไม่หักเงิน หัวหน้าสนับสนุนให้โต']};
function revAdd(k){const r=REVT[k];if(!r||!S.profile)return;learn('empbrand');const role=S.team.length?pick(S.team).r:'อดีตพนักงาน';newsAdd('rev',`"${r[1]}" (${k==='fire'?'อดีตพนักงาน':role})`,r[0]);
 repAdj(r[0]>=4?2:-3,'talent',`รีวิวบน OfficeTalk ${'★'.repeat(r[0])}: ${r[1]}`);
 if(r[0]<=2)mail('ฝ่าย HR','team','มีรีวิวบริษัทใหม่บนเว็บรีวิวที่ทำงาน',`มีคนเขียนรีวิวบริษัทบน OfficeTalk (เว็บรีวิวที่ทำงานสมมติ) ${'★'.repeat(r[0])}${'☆'.repeat(5-r[0])}\n"${r[1]}"\n\nผู้สมัครงานส่วนใหญ่อ่านรีวิวก่อนตัดสินใจ ช่วงนี้อาจมีคนสมัครน้อยลง หรือขอเงินเดือนสูงขึ้น`)}
const mktN=()=>{const t=repSeg('talent');return clamp(3+(t>=62?1:0)+(t>=75?1:0)-(t<42?1:0)-(t<28?1:0)+(dirOn('hunt')?2:0),1,6)};
const hireNo=()=>ENGINE.refuseChance(S);
function negAsk(c){return ENGINE.discountAsk(repSeg(mseg(c)))}
function repTick(lines,act){repInit();if(S.month>=2)learn('repseg');
 (act||[]).forEach(d=>{if(d.stage==='won'&&CLIENTS[d.id]&&CLIENTS[d.id].type.startsWith('gov')&&(d.fineT||0)>=d.price*.2&&!d.aband){abandon(d,'ค่าปรับเกิน 20% ของมูลค่าสัญญา หน่วยงานบอกเลิกสัญญา');lines.push([`${projName(d.id)}: หน่วยงานบอกเลิกสัญญาเพราะค่าปรับเกิน 20% และแจ้งชื่อเป็นผู้ทิ้งงาน`,0])}});
 // word of mouth: one story per month at most
 const P=(S.port||[]).filter(p=>S.month-p.m>=1&&S.month-p.m<=18);let told=false;
 for(const p of P){if(told)break;
  if(p.sat==='fan'&&p.wom<2&&rnd()<.1){p.wom++;told=true;learn('wom');sigPush('ref',1);repAdj(2,p.seg,`ลูกค้าเดิมแนะนำต่อ: ${p.who}`);const open=S.deals.filter(d=>['lead','qual','met','proposed'].includes(d.stage)).length;
   mail(p.who,p.seg==='govs'?'gov':'client','แนะนำคนรู้จักให้ครับ',`${p.seg==='govs'?'หน่วยงานข้างเคียงถามหาผู้รับจ้างที่ทำงาน '+p.n.split(':')[0]+' ให้เรา':'เพื่อนของผมกำลังหาทีมทำระบบ เลยแนะนำบริษัทคุณไป'} เขาน่าจะติดต่อมาเร็วๆ นี้ครับ`);
   lines.push([`ลูกค้าเดิม (${p.who}) แนะนำบริษัทให้คนรู้จัก`,0]);if(open<5)try{genClient(true,p.seg)}catch(e){}}
  else if(p.sat==='bad'&&!p.warned&&rnd()<.2){p.warned=1;told=true;learn('wom');sigPush('warn',1);repAdj(-4,p.seg,`ลูกค้าเก่าเล่าต่อในทางลบ: ${p.who}`);
   mail('ฝ่ายขาย','team','ได้ยินเรื่องเราจากงานสัมมนา',`มีคนในวงการเล่าว่า ${p.who} ไม่ค่อยพอใจงาน ${p.n.split(':').pop().trim()} ${p.ab?'เพราะบริษัททิ้งงานกลางทาง':p.late?'เพราะส่งช้ากว่าที่ตกลง':'เพราะคุณภาพไม่ถึงที่คาด'}\nลูกค้ากลุ่มเดียวกันที่เราคุยอยู่อาจได้ยินเรื่องนี้แล้ว คำชมกระจายช้า คำบ่นกระจายเร็ว`);lines.push([`ได้ยินว่า ${p.who} เล่าเรื่องงานของเราในทางลบ`,0])}}
 // employee reviews: one per month at most
 const am=avgM(),ot=(act||[]).some(d=>d.proj&&d.proj.ot);
 if(S.team.length){if(ot&&am<60&&rnd()<.35)revAdd('ot');else if(am<50&&rnd()<.3)revAdd('lowm');else if(am>=75&&rnd()<.12)revAdd('highm');else if(S.team.some(p=>p.as==='train')&&rnd()<.1)revAdd('train')}
 repSync()}
// ----- UI -----
// The reputation panels on the company page are React (src/ui/Reputation.tsx).
function repBrief(){const o={};Object.keys(RSEG).forEach(k=>o[RSEG[k]]=RVOICE[k][rLv(repSeg(k))]);o['หนังสือรับรองผลงาน']=portN();o['ผลงานสัญญาเดียวสูงสุดที่ใช้ยื่นงานรัฐได้']=refMax();if(blk())o['ผู้ทิ้งงาน']='ถึง '+mLab(S.blk.until);return o}
Object.assign(CARDS,{
 repseg:{t:"ชื่อเสียงขึ้นกับว่าใครมอง",th:"Charles Fombrun อธิบายว่าชื่อเสียงองค์กรคือภาพรวมที่ผู้มีส่วนได้เสียแต่ละกลุ่มมีต่อบริษัท ลูกค้า พนักงาน นักลงทุน และภาครัฐ ต่างใช้เกณฑ์ของตัวเอง บริษัทเดียวกันจึงอาจดีมากในสายตากลุ่มหนึ่ง และแย่ในอีกกลุ่ม",ex:"หนังสือ Reputation: Realizing Value from the Corporate Image (Fombrun, Harvard Business School Press, 1996) และการจัดอันดับบริษัทที่น่าชื่นชมของนิตยสาร Fortune ให้ผู้บริหารและนักวิเคราะห์ในแต่ละอุตสาหกรรมประเมินกันเอง ไม่ได้ใช้ตัวเลขเดียวจากคนทั้งประเทศ",src:"https://fortune.com/ranking/worlds-most-admired-companies/",use:"ดูหน้าบริษัทว่าแต่ละกลุ่มพูดถึงคุณอย่างไร แล้วเลือกลงทุนกับกลุ่มที่สำคัญกับกลยุทธ์ เช่น อยากได้งานรัฐต้องมีหนังสือรับรองผลงาน อยากจ้างคนเก่งต้องดูแลรีวิวจากพนักงาน",g:"strat",lv:1},
 negbias:{t:"เรื่องร้ายถูกจำนานกว่าเรื่องดี",th:"Baumeister และคณะ (2001) ทบทวนงานวิจัยจำนวนมากแล้วสรุปว่า Bad is stronger than good เหตุการณ์ลบมีผลแรงและอยู่นานกว่าเหตุการณ์บวกขนาดเท่ากัน ชื่อเสียงจึงสร้างช้าแต่พังเร็ว",ex:"บทความ Bad Is Stronger Than Good ในวารสาร Review of General Psychology (2001) รวบรวมผลจากหลายด้าน ทั้งความสัมพันธ์ การเรียนรู้ และการตัดสินใจ",src:"https://doi.org/10.1037/1089-2680.5.4.323",use:"ก่อนเลือกทางลัดที่เสี่ยงทำให้ลูกค้าเสียหาย ให้คิดว่าเรื่องนี้จะถูกเล่าต่ออีกนานแค่ไหน ส่วนเรื่องดีต้องทำซ้ำสม่ำเสมอคนถึงจะจำได้",g:"lead",lv:1},
 reflet:{t:"หนังสือรับรองผลงาน",th:"TOR งานจัดซื้อจัดจ้างภาครัฐมักกำหนดว่าผู้ยื่นต้องมีผลงานประเภทเดียวกันในสัญญาเดียว มูลค่าไม่น้อยกว่าที่กำหนด เป็นผลงานกับหน่วยงานของรัฐ หรือหน่วยงานเอกชนที่หน่วยงานของรัฐเชื่อถือ และแนบหนังสือรับรองผลงานหรือสำเนาสัญญา",ex:"ตัวอย่างเอกสารประกวดราคาอิเล็กทรอนิกส์ที่เผยแพร่ในระบบ e-GP ของกรมบัญชีกลางใช้ข้อความคุณสมบัติลักษณะนี้เป็นมาตรฐาน",src:"https://www.gprocurement.go.th/",use:"ขอหนังสือรับรองผลงานทุกครั้งที่ส่งมอบเสร็จ และเก็บสัญญาไว้ งานเล็กที่ทำดีวันนี้คือใบเบิกทางสู่งานใหญ่ปีหน้า",g:"gov",lv:1},
 wom:{t:"การบอกต่อแบบปากต่อปาก",th:"ในธุรกิจบริการ B2B ลูกค้าใหม่จำนวนมากมาจากการแนะนำของลูกค้าเดิม ลูกค้าที่พอใจมากจะแนะนำต่อ ส่วนลูกค้าที่ไม่พอใจจะเล่าต่อเร็วกว่าและกว้างกว่า งานวิจัยของ Reichheld ใช้คำถามเดียวว่าจะแนะนำเราให้เพื่อนไหม",ex:"บทความ The One Number You Need to Grow ใน Harvard Business Review (2003) เชื่อมการเติบโตของบริษัทกับสัดส่วนลูกค้าที่บอกต่อ",src:"https://hbr.org/2003/12/the-one-number-you-need-to-grow",use:"งานที่ส่งช้าหรือคุณภาพต่ำไม่ได้เสียแค่ลูกค้ารายนั้น แต่เสียเพื่อนของเขาด้วย ดูแลลูกค้าเก่าหลังส่งมอบ แล้วขอให้แนะนำคนรู้จัก",g:"sales",lv:1},
 empbrand:{t:"แบรนด์นายจ้าง (Employer Brand)",th:"Ambler และ Barrow (1996) เสนอว่าบริษัทมีแบรนด์ในสายตาคนทำงานเหมือนมีแบรนด์ในสายตาลูกค้า ได้แก่ ประโยชน์ด้านงาน เงิน และจิตใจที่พนักงานได้รับ แบรนด์นายจ้างที่ดีทำให้หาคนง่ายขึ้นและจ้างได้ในราคาที่สมเหตุผล",ex:"บทความ The Employer Brand ใน Journal of Brand Management (1996) และเว็บรีวิวที่ทำงานที่ผู้สมัครใช้อ่านก่อนตัดสินใจ (ในเกมใช้ชื่อสมมติ OfficeTalk)",src:"https://doi.org/10.1057/bm.1996.42",use:"การเลิกจ้างแบบไม่ใส่ใจหรือให้ทีมทำ OT ยาวๆ จะกลายเป็นรีวิว และทำให้คนสมัครน้อยลงหรือขอเงินเดือนสูงขึ้นอีกหลายเดือน",g:"people",lv:1},
 signal:{t:"อ่านสัญญาณแทนคะแนน",th:"ทฤษฎี Signaling ของ Michael Spence (1973) อธิบายว่าเมื่อข้อมูลไม่เท่ากัน ฝ่ายหนึ่งต้องอ่านสัญญาณที่สังเกตได้ ผู้บริหารก็เช่นกัน ไม่มีใครบอกคะแนนชื่อเสียง แต่ดูได้จากจำนวนลูกค้าที่ติดต่อเข้ามาเอง ส่วนลดที่ถูกขอ จำนวนผู้สมัครงาน และท่าทีของธนาคาร",ex:"บทความ Job Market Signaling ใน Quarterly Journal of Economics (1973) และในไทย ธนาคารขอดูงบการเงินที่บริษัทยื่นต่อกรมพัฒนาธุรกิจการค้าก่อนพิจารณาวงเงิน",src:"https://doi.org/10.2307/1882010",use:"ทุกเดือนดูหน้าบริษัทส่วนสัญญาณจากตลาด ถ้าลูกค้าขอลดมากขึ้นหรือคนสมัครน้อยลง แปลว่าบางกลุ่มเริ่มมองคุณต่างไปแล้ว",g:"strat",lv:1}});

// renderCompany() and renderRoles() are React now (src/ui/Company.tsx)
// renderCodex() is React now (src/ui/Codex.tsx)
async function loadMeets(){
 const el=$('meets');if(!db){el.innerHTML='<p class="note">ต้องเปิดบน claude.ai จึงจะดูบันทึกการประชุมจากฐานข้อมูลได้</p>';return}
 el.innerHTML='<p class="note">กำลังโหลด...</p>';
 try{const snap=await db.collection('meetings').orderBy('at','desc').limit(40).get();
  const rows=snap.docs.map(d=>d.data()).filter(m=>!S.run||m.run===S.run);
  el.innerHTML=rows.length?rows.map(m=>{const c=CLIENTS[m.client]||{who:m.client},q=t=>(m.qtypes||[]).filter(x=>x===t).length;return `<details class="mt"><summary>เดือน ${esc(m.month)} · ${esc(c.who)} · SPIN ${q('S')}/${q('P')}/${q('I')}/${q('N')}</summary><div class="chat">${(m.turns||[]).map(t=>`<div class="msg ${t.r==='me'?'me':t.r==='sys'?'sys':'them'}">${esc(t.t)}</div>`).join('')}</div></details>`}).join(''):'<p class="note">ยังไม่มีการประชุมในเกมนี้</p>'}
 catch(e){el.innerHTML='<p class="note">โหลดไม่สำเร็จ: '+esc(e.message||e)+'</p>'}
}

