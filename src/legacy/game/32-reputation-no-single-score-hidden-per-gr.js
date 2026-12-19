// ---------- v9 reputation: no single score. Hidden per-group memory, shown to the player as evidence ----------
const RSEG={govs:'หน่วยงานรัฐ',corp:'เอกชนขนาดกลาง-ใหญ่',sme:'SME และสตาร์ทอัพ',talent:'คนหางาน',bank:'ธนาคารและนักลงทุน'};
const RCLI=['govs','corp','sme'],RBASE={govs:-10,corp:-5,sme:0,talent:0,bank:-5};
const RVOICE={
 govs:['ชื่อบริษัทนี้อยู่ในหนังสือเวียน ระวังไว้ก่อน','ยังไม่เคยเห็นผลงานกับหน่วยงานรัฐ','เคยได้ยินชื่อ ขอดูหนังสือรับรองผลงานก่อน','งานที่ส่งมอบเรียบร้อย เอกสารครบ','หน่วยงานข้างเคียงแนะนำมาว่าส่งงานตรงเวลา'],
 corp:['ได้ยินว่ามีปัญหากับลูกค้าเก่า','บริษัทเล็ก ไม่แน่ใจว่าจะรับงานใหญ่ไหว','น่าสนใจ ขอดูเคสที่เคยทำก่อน','ฝ่ายไอทีของเราเคยได้ยินชื่อในทางดี','คู่ค้าของเราแนะนำมา บอกว่าคุยง่ายและส่งงานจริง'],
 sme:['มีคนในกลุ่มเจ้าของธุรกิจเตือนไว้','ไม่รู้จักเลย ขอเทียบราคากับเจ้าอื่นก่อน','เพื่อนเคยพูดถึงอยู่บ้าง','เพื่อนใช้อยู่ บอกว่าดูแลดี','ใครถามหาคนทำระบบ เพื่อนๆ ก็แนะนำที่นี่'],
 talent:['รีวิวไม่ค่อยดี ขอคิดดูก่อน','ไม่รู้จักบริษัท ขอเงินเดือนสูงไว้ก่อน','สนใจ อยากรู้ว่าจะได้ทำโปรเจคแบบไหน','รุ่นพี่ที่ทำอยู่บอกว่าทีมดี','อยากร่วมงานด้วยมานานแล้ว'],
 bank:['ขอหลักประกันเต็มจำนวนก่อนคุยเรื่องวงเงิน','ขอดูงบการเงินย้อนหลังอย่างน้อย 1 ปี','ยินดีพิจารณา ถ้ามี บสย. ค้ำประกัน','ผู้จัดการสาขาแวะมาถามว่าต้องการวงเงินเพิ่มไหม','ธนาคารเสนอวงเงินพร้อมดอกเบี้ยพิเศษเอง']};
let REPCTX=null,REPWHY='';
function repInit(){if(S.rb)return;const b=typeof S.rep==='number'?S.rep:50;S.rb={};Object.keys(RSEG).forEach(k=>S.rb[k]=clamp(b+RBASE[k],0,100));S.rm=S.rm||[];S.port=S.port||[];S.news=S.news||[];S.sig=S.sig||{}}
const segOf=x=>!x?'all':RSEG[x]?x:x==='all'?'all':CLIENTS[x]?mseg(CLIENTS[x]):'all';
const rHL=e=>e.sev>=2?60:e.x<0?(e.sev?30:18):8;
const rDec=e=>Math.pow(.5,Math.max(0,S.month-e.m)/rHL(e));
function rW(e,s){if(e.s===s)return 1;if(e.s==='all')return RCLI.includes(s)?1:.5;if(RCLI.includes(s)&&RCLI.includes(e.s))return .3;return 0}
function repSeg(s){repInit();let v=S.rb[s]??50;(S.rm||[]).forEach(e=>{const w=rW(e,s);if(w)v+=e.x*w*rDec(e)});
 if(s==='talent'&&S.team.length)v+=(avgM()-65)/3;
 if(s==='bank'){const o=outflow(),r=o?S.cash/o:6;v+=clamp((r-3)*2.5,-12,10);if(blk())v-=5}
 if(s==='govs'&&blk())v=Math.min(v,20);
 return clamp(Math.round(v),0,100)}
const repAll=()=>Math.round(RCLI.reduce((a,s)=>a+repSeg(s),0)/RCLI.length);
function repSync(){S.rep=repAll()}
function repAdj(x,s,why,sev){if(!x)return;repInit();s=segOf(s);sev=sev||(Math.abs(x)>=10?1:0);S.rm.push({m:S.month,s,x,w:String(why||REPWHY||'เหตุการณ์ที่ผ่านมา').slice(0,120),sev});
 if(S.rm.length>160)S.rm=S.rm.filter(e=>Math.abs(e.x*rDec(e))>=.4).slice(-160);
 if(x<=-5)learn('negbias');if(x<=-10)newsAdd('news','ข่าวในวงการ: '+String(why||REPWHY||'บริษัทถูกพูดถึงในทางลบ'));repSync()}
const rp=(x,s)=>repAdj(x,s||REPCTX,REPWHY);
function repCtxOf(k,e){const f=(EVX[k]||[])[1];if(f==='team')return 'talent';if(f==='inv')return 'bank';if(f==='gov')return 'govs';return e&&e.t&&CLIENTS[e.t]?e.t:'all'}
const rLv=v=>v<30?0:v<45?1:v<60?2:v<75?3:4;
// ----- portfolio and reference letters -----
function portAdd(d,c,p){repInit();const sg=mseg(c),late=c.type.startsWith('gov')?!!(d.due&&S.month>d.due):!!(p.planM&&S.month-p.start+1>p.planM+1);
 const term=!!d.termd,ok=!term&&p.q>=55,sat=term||p.q<55||(late&&p.q<70)?'bad':p.q>=72&&!late?'fan':'ok';
 S.port.push({id:d.id,n:c.name,who:c.who,seg:sg,v:Math.round(d.price||0),m:S.month,q:Math.round(p.q),ok,late,sat,trust:ok&&(sg==='govs'||sg==='corp'),wom:0});
 if(ok){learn('reflet');mail(c.who,sg==='govs'?'gov':'client',`หนังสือรับรองผลงาน: ${c.name}`,`ขอรับรองว่าบริษัท ${S.profile.name} ได้ดำเนินงาน ${c.name} มูลค่าสัญญา ${B(d.price||0)} แล้วเสร็จ${late?' (ส่งมอบล่าช้ากว่ากำหนด)':' ตามสัญญา'}\nเอกสารนี้ใช้แนบเป็นผลงานในการเสนอราคาครั้งต่อไปได้`)}}
const portN=()=>(S.port||[]).filter(p=>p.ok).length;
function refMax(){let v=S.govRef||0;(S.port||[]).forEach(p=>{if(p.ok&&p.trust)v=Math.max(v,p.v)});return v}
function repWinAdj(c){const sg=mseg(c),n=(S.port||[]).filter(p=>p.ok&&p.seg===sg).length;return (repSeg(sg)-50)/250+Math.min(.09,n*.03)}
// ----- blacklist (ผู้ทิ้งงาน) -----
const blk=()=>!!(S.blk&&S.month<S.blk.until);
function blkSet(why){S.blk={until:S.month+24,why,m:S.month};learn('blacklist');repAdj(-30,'govs','ถูกแจ้งเวียนชื่อเป็นผู้ทิ้งงาน: '+why,2);repAdj(-6,'all','ข่าวบริษัทถูกขึ้นบัญชีผู้ทิ้งงาน',2);
 mail('หนังสือเวียนผู้ทิ้งงาน (จำลอง)','gov','แจ้งเวียนรายชื่อผู้ทิ้งงาน',`บริษัท ${S.profile.name} ถูกแจ้งเวียนชื่อเป็นผู้ทิ้งงาน เหตุ: ${why}\nหน่วยงานของรัฐทุกแห่งจะไม่รับข้อเสนอจากบริษัทจนถึง ${mLab(S.month+24)}\n\nกฎหมายจริง: พ.ร.บ.จัดซื้อจัดจ้างฯ 2560 มาตรา 109 ให้ปลัดกระทรวงการคลังสั่งให้เป็นผู้ทิ้งงานได้ เมื่อไม่เข้าทำสัญญา ไม่ปฏิบัติตามสัญญา หรือขัดขวางการแข่งขันราคาอย่างเป็นธรรม ระยะเวลาห้ามจริงขึ้นกับกฎกระทรวง ในเกมนี้ใช้ 24 เดือน`)}
function abandon(d,why){const c=CLIENTS[d.id];d.stage='lost';d.aband=true;S.recv=S.recv.filter(r=>r.id!==d.id);S.team.forEach(p=>{if(p.as===d.id)p.as=''});
 if(d.pbond&&!d.pbRet){d.pbRet=1;S.bonds-=d.pbond;S.fin.cost+=d.pbond}
 S.port.push({id:d.id,n:c.name,who:c.who,seg:'govs',v:Math.round(d.price||0),m:S.month,q:0,ok:false,late:true,sat:'bad',trust:false,wom:0,ab:1});blkSet(why);log(`${projName(d.id)}: ${why} ถูกริบหลักประกันสัญญา และถูกแจ้งเป็นผู้ทิ้งงาน`)}
EVX.govterm=['คณะกรรมการตรวจรับ (หน่วยงานรัฐ)','gov'];
const gtDue=()=>actP().find(d=>CLIENTS[d.id]&&CLIENTS[d.id].type.startsWith('gov')&&(d.fineT||0)>=d.price*.1&&!d.gtEv);
XEV.govterm={card:['blacklist','extension'],q:['risk',{plan:2,ext:1,quit:0}],c:()=>!!gtDue(),t:()=>{const d=gtDue();d.gtEv=1;return d.id},
 h:e=>`${projName(e.t)}: ค่าปรับเกิน 10% ของมูลค่าสัญญา`,
 b:e=>{const d=deal(e.t);return `ค่าปรับสะสม ${B(d.fineT||0)} จากมูลค่าสัญญา ${B(d.price)} งานเสร็จราว ${Math.round(d.proj.done/d.proj.effort*100)}% ตามระเบียบ เมื่อค่าปรับเกิน 10% หน่วยงานต้องพิจารณาบอกเลิกสัญญา คณะกรรมการขอให้บริษัทชี้แจงภายใน 15 วัน`},
 o:[['plan','ส่งแผนเร่งงาน ยอมรับค่าปรับ และขอทำต่อจนจบ','กลาง','หน่วยงานมักให้ทำต่อถ้าแผนน่าเชื่อ แต่ทีมต้องทำ OT และค่าปรับยังเดิน'],['ext','ขอขยายเวลา อ้างว่าเหตุล่าช้าไม่ใช่ความผิดของบริษัท','สูง','ได้ผลถ้ามีหลักฐานจริง เช่น Change Request หรือเกณฑ์ตรวจรับที่ตกลงกันไว้'],['quit','หยุดทำ ทิ้งงานนี้','สูง','ถูกริบหลักประกันสัญญา และถูกแจ้งเป็นผู้ทิ้งงาน ห้ามรับงานรัฐหลายปี']],
 fx:{plan:e=>{const d=deal(e.t);d.proj.ot=true;S.team.filter(p=>p.as===e.t).forEach(p=>p.m=clamp(p.m-5,0,100));if(rnd()<.8){repAdj(-2,'govs','ส่งงานรัฐล่าช้าจนค่าปรับเกิน 10%');return 'คณะกรรมการรับแผน ให้ทำต่อ ค่าปรับยังเดินทุกวันจนส่งงาน ทีมเริ่มทำ OT'}abandon(d,'หน่วยงานไม่เชื่อแผนเร่งงานและบอกเลิกสัญญา');return 'หน่วยงานไม่เชื่อแผนเร่งงาน บอกเลิกสัญญา ริบหลักประกัน และแจ้งชื่อเป็นผู้ทิ้งงาน'},
  ext:e=>{const d=deal(e.t);if(((d.crs||[]).length||(d.ko&&d.ko.acc))&&rnd()<.65){d.due=(d.due||S.month)+2;return 'ได้ขยายเวลา 2 เดือน เพราะมีหลักฐานว่างานเพิ่มหรือการตรวจรับล่าช้ามาจากฝั่งหน่วยงาน (ระเบียบให้งดหรือลดค่าปรับได้เมื่อเหตุเกิดจากหน่วยงานของรัฐ)'}repAdj(-3,'govs','ขอขยายเวลางานรัฐโดยไม่มีหลักฐาน');return 'ไม่มีหลักฐานพอ คำขอถูกปฏิเสธ ค่าปรับยังเดิน และคณะกรรมการเริ่มไม่เชื่อใจ'},
  quit:e=>{abandon(deal(e.t),'ไม่ปฏิบัติตามสัญญา (ทิ้งงาน)');return 'บริษัทหยุดทำงาน หน่วยงานบอกเลิกสัญญา ริบหลักประกันสัญญา และแจ้งชื่อเป็นผู้ทิ้งงาน งานรัฐทุกงานปิดลงจนกว่าจะพ้นกำหนด'}}};
// ----- signals, news, reviews -----
function sigPush(k,v){S.sig=S.sig||{};(S.sig[k]=S.sig[k]||[]).push([S.month,v]);if(S.sig[k].length>40)S.sig[k]=S.sig[k].slice(-40)}
const sigSum=(k,n)=>((S.sig||{})[k]||[]).filter(x=>x[0]>S.month-n).reduce((a,x)=>a+x[1],0);
const sigLast=k=>{const a=(S.sig||{})[k]||[];return a.length?a[a.length-1]:null};
function newsAdd(k,t,st){S.news=S.news||[];S.news.unshift({m:S.month,k,t:String(t).slice(0,220),st:st||0});if(S.news.length>30)S.news.length=30}
const REVT={fire:[2,'เพิ่งเห็นเพื่อนโดนเลิกจ้างกลางโปรเจค บรรยากาศหลังจากนั้นเงียบไปเลย'],ot:[2,'งานเยอะ OT แทบทุกสัปดาห์ ได้เงิน OT ครบ แต่ไม่มีเวลาชีวิต'],lowm:[2,'หัวหน้าไม่ค่อยคุยกับทีม ไม่รู้ว่าบริษัทจะไปทางไหน'],raise:[4,'ปลายปีปรับเงินเดือนตามที่บอกไว้ ผู้บริหารพูดตรง'],highm:[5,'ทีมช่วยกันดี ได้ทำงานกับลูกค้าจริง เรียนรู้เร็ว'],train:[4,'บริษัทส่งไปเรียนคอร์สโดยไม่หักเงิน หัวหน้าสนับสนุนให้โต']};
function revAdd(k){const r=REVT[k];if(!r||!S.profile)return;learn('empbrand');const role=S.team.length?pick(S.team).r:'อดีตพนักงาน';newsAdd('rev',`"${r[1]}" (${k==='fire'?'อดีตพนักงาน':role})`,r[0]);
 repAdj(r[0]>=4?2:-3,'talent',`รีวิวบน OfficeTalk ${'★'.repeat(r[0])}: ${r[1]}`);
 if(r[0]<=2)mail('ฝ่าย HR','team','มีรีวิวบริษัทใหม่บนเว็บรีวิวที่ทำงาน',`มีคนเขียนรีวิวบริษัทบน OfficeTalk (เว็บรีวิวที่ทำงานสมมติ) ${'★'.repeat(r[0])}${'☆'.repeat(5-r[0])}\n"${r[1]}"\n\nผู้สมัครงานส่วนใหญ่อ่านรีวิวก่อนตัดสินใจ ช่วงนี้อาจมีคนสมัครน้อยลง หรือขอเงินเดือนสูงขึ้น`)}
const mktN=()=>{const t=repSeg('talent');return clamp(3+(t>=62?1:0)+(t>=75?1:0)-(t<42?1:0)-(t<28?1:0)+(dirOn('hunt')?2:0),1,6)};
const hireNo=()=>{const t=repSeg('talent');return t<35?.65:t<50?.5:t>=70?.3:.42};
function negAsk(c){const v=repSeg(mseg(c));return v>=75?.08:v>=60?.1:v>=45?.15:.2}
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
function repEvid(s){return (S.rm||[]).filter(e=>rW(e,s)>=.5).map(e=>({e,w:rW(e,s)*Math.abs(e.x)*rDec(e)})).filter(o=>o.w>=.5).sort((a,b)=>b.e.m-a.e.m||b.w-a.w).slice(0,3)}
function bankLine(){if(blk())return 'ธนาคารทราบข่าวบริษัทถูกขึ้นบัญชีผู้ทิ้งงาน ขอทบทวนวงเงินทุกฉบับ';const v=repSeg('bank');return (S.od?'มีวงเงิน OD แล้ว · ':'')+RVOICE.bank[rLv(v)]}
function repBrief(){const o={};Object.keys(RSEG).forEach(k=>o[RSEG[k]]=RVOICE[k][rLv(repSeg(k))]);o['หนังสือรับรองผลงาน']=portN();o['ผลงานสัญญาเดียวสูงสุดที่ใช้ยื่นงานรัฐได้']=refMax();if(blk())o['ผู้ทิ้งงาน']='ถึง '+mLab(S.blk.until);return o}
function sigHTML(){const ask=sigLast('ask'),ap=sigLast('apps');return `<table class="kvt"><tr><td>ลูกค้าติดต่อเข้ามาเอง</td><td>${sigSum('inb',3)} ราย ใน 3 เดือน</td></tr><tr><td>ลูกค้าเดิมแนะนำต่อ</td><td>${sigSum('ref',12)} ครั้ง ใน 12 เดือน${sigSum('warn',12)?` · ได้ยินคำบ่นจากลูกค้าเก่า ${sigSum('warn',12)} ครั้ง`:''}</td></tr><tr><td>ส่วนลดที่ลูกค้าขอ</td><td>${ask?`ล่าสุดขอ ${Math.round(ask[1]*100)}% (${mLab(ask[0])})`:'ยังไม่มีการต่อรอง'}</td></tr><tr><td>ผู้สมัครงานใหม่</td><td>${ap?`${ap[1]} คน (${mLab(ap[0])})`:'ยังไม่มีข้อมูล'}</td></tr><tr><td>ท่าทีธนาคาร</td><td>${esc(bankLine())}</td></tr>${blk()?`<tr><td>งานรัฐ</td><td class="bad">อยู่ในบัญชีผู้ทิ้งงานถึง ${mLab(S.blk.until)} (${esc(S.blk.why)})</td></tr>`:''}</table>`}
function repHTML(){repInit();const bl=mode()==='blind';
 const segs=Object.keys(RSEG).map(k=>{const v=repSeg(k),ev=repEvid(k);return `<div class="rsg"><b>${RSEG[k]}</b>${bl?'':`<p class="rsq">"${esc(RVOICE[k][rLv(v)])}"</p>`}${ev.length?`<ul>${ev.map(o=>`<li class="${o.e.x>0?'up':'dn'}">${esc(o.e.w)} <small>${esc(mLab(o.e.m))} · ${rDec(o.e)>.5?'ยังพูดถึงกันอยู่':'เริ่มเงียบลง'}</small></li>`).join('')}</ul>`:'<p class="note">ยังไม่มีเรื่องให้คนกลุ่มนี้พูดถึง</p>'}</div>`}).join('');
 const P=(S.port||[]).slice().reverse(),satL={fan:'พร้อมแนะนำต่อ',ok:'เฉยๆ',bad:'ไม่พอใจ'};
 return `<section class="pan"><h2><span class="ptitle">ชื่อเสียงในสายตาแต่ละกลุ่ม</span></h2><p class="note">ชีวิตจริงไม่มีใครบอกคะแนนชื่อเสียงคุณ คุณรู้ได้จากสิ่งที่คนพูดถึงและท่าทีของเขา เรื่องดีถูกลืมเร็ว เรื่องเสียหายถูกจำนาน${bl?' (โหมด Blind: เห็นแค่หลักฐาน)':''}</p><div class="rsgs">${segs}</div></section>
 <section class="pan"><h2><span class="ptitle">สัญญาณจากตลาด</span></h2>${sigHTML()}</section>
 <section class="pan"><h2><span class="ptitle">ผลงานและหนังสือรับรอง</span> <span class="note">${portN()} ฉบับ</span></h2><p class="note">TOR งานรัฐส่วนใหญ่ขอผลงานประเภทเดียวกันในสัญญาเดียว กับหน่วยงานของรัฐ หรือเอกชนที่หน่วยงานของรัฐเชื่อถือ · ผลงานสัญญาเดียวสูงสุดที่ใช้ได้ตอนนี้ <b>${B(refMax())}</b></p>${P.length?`<table><tr><td>งาน</td><td>มูลค่า</td><td>หนังสือรับรอง</td><td>ลูกค้า</td></tr>${P.map(p=>`<tr><td>${esc(p.n)}<br><span class="note">${RSEG[p.seg]} · ${esc(mLab(p.m))}${p.late?' · ส่งช้า':''}</span></td><td>${B(p.v)}</td><td>${p.ok?(p.trust?'มี (ใช้ยื่นงานรัฐได้)':'มี'):p.ab?'ไม่มี (ทิ้งงาน)':'ไม่มี'}</td><td class="${p.sat==='bad'?'bad':p.sat==='fan'?'ok':''}">${satL[p.sat]}</td></tr>`).join('')}</table>`:'<p class="note">ยังไม่มีงานที่ส่งมอบ ส่งงานแรกให้ดีเพื่อได้หนังสือรับรองผลงาน</p>'}</section>
 <section class="pan"><h2><span class="ptitle">ข่าวและรีวิวที่ทำงาน</span></h2>${(S.news||[]).length?S.news.slice(0,8).map(n=>`<div class="rnews"><small>${esc(mLab(n.m))} · ${n.k==='rev'?'OfficeTalk (เว็บรีวิวที่ทำงานสมมติ) '+'★'.repeat(n.st)+'☆'.repeat(5-n.st):'ข่าวในวงการ'}</small><p>${esc(n.t)}</p></div>`).join(''):'<p class="note">ยังไม่มีใครเขียนถึงบริษัท</p>'}</section>`}
Object.assign(CARDS,{
 repseg:{t:"ชื่อเสียงขึ้นกับว่าใครมอง",th:"Charles Fombrun อธิบายว่าชื่อเสียงองค์กรคือภาพรวมที่ผู้มีส่วนได้เสียแต่ละกลุ่มมีต่อบริษัท ลูกค้า พนักงาน นักลงทุน และภาครัฐ ต่างใช้เกณฑ์ของตัวเอง บริษัทเดียวกันจึงอาจดีมากในสายตากลุ่มหนึ่ง และแย่ในอีกกลุ่ม",ex:"หนังสือ Reputation: Realizing Value from the Corporate Image (Fombrun, Harvard Business School Press, 1996) และการจัดอันดับบริษัทที่น่าชื่นชมของนิตยสาร Fortune ให้ผู้บริหารและนักวิเคราะห์ในแต่ละอุตสาหกรรมประเมินกันเอง ไม่ได้ใช้ตัวเลขเดียวจากคนทั้งประเทศ",src:"https://fortune.com/ranking/worlds-most-admired-companies/",use:"ดูหน้าบริษัทว่าแต่ละกลุ่มพูดถึงคุณอย่างไร แล้วเลือกลงทุนกับกลุ่มที่สำคัญกับกลยุทธ์ เช่น อยากได้งานรัฐต้องมีหนังสือรับรองผลงาน อยากจ้างคนเก่งต้องดูแลรีวิวจากพนักงาน",g:"strat",lv:1},
 negbias:{t:"เรื่องร้ายถูกจำนานกว่าเรื่องดี",th:"Baumeister และคณะ (2001) ทบทวนงานวิจัยจำนวนมากแล้วสรุปว่า Bad is stronger than good เหตุการณ์ลบมีผลแรงและอยู่นานกว่าเหตุการณ์บวกขนาดเท่ากัน ชื่อเสียงจึงสร้างช้าแต่พังเร็ว",ex:"บทความ Bad Is Stronger Than Good ในวารสาร Review of General Psychology (2001) รวบรวมผลจากหลายด้าน ทั้งความสัมพันธ์ การเรียนรู้ และการตัดสินใจ",src:"https://doi.org/10.1037/1089-2680.5.4.323",use:"ก่อนเลือกทางลัดที่เสี่ยงทำให้ลูกค้าเสียหาย ให้คิดว่าเรื่องนี้จะถูกเล่าต่ออีกนานแค่ไหน ส่วนเรื่องดีต้องทำซ้ำสม่ำเสมอคนถึงจะจำได้",g:"lead",lv:1},
 reflet:{t:"หนังสือรับรองผลงาน",th:"TOR งานจัดซื้อจัดจ้างภาครัฐมักกำหนดว่าผู้ยื่นต้องมีผลงานประเภทเดียวกันในสัญญาเดียว มูลค่าไม่น้อยกว่าที่กำหนด เป็นผลงานกับหน่วยงานของรัฐ หรือหน่วยงานเอกชนที่หน่วยงานของรัฐเชื่อถือ และแนบหนังสือรับรองผลงานหรือสำเนาสัญญา",ex:"ตัวอย่างเอกสารประกวดราคาอิเล็กทรอนิกส์ที่เผยแพร่ในระบบ e-GP ของกรมบัญชีกลางใช้ข้อความคุณสมบัติลักษณะนี้เป็นมาตรฐาน",src:"https://www.gprocurement.go.th/",use:"ขอหนังสือรับรองผลงานทุกครั้งที่ส่งมอบเสร็จ และเก็บสัญญาไว้ งานเล็กที่ทำดีวันนี้คือใบเบิกทางสู่งานใหญ่ปีหน้า",g:"gov",lv:1},
 wom:{t:"การบอกต่อแบบปากต่อปาก",th:"ในธุรกิจบริการ B2B ลูกค้าใหม่จำนวนมากมาจากการแนะนำของลูกค้าเดิม ลูกค้าที่พอใจมากจะแนะนำต่อ ส่วนลูกค้าที่ไม่พอใจจะเล่าต่อเร็วกว่าและกว้างกว่า งานวิจัยของ Reichheld ใช้คำถามเดียวว่าจะแนะนำเราให้เพื่อนไหม",ex:"บทความ The One Number You Need to Grow ใน Harvard Business Review (2003) เชื่อมการเติบโตของบริษัทกับสัดส่วนลูกค้าที่บอกต่อ",src:"https://hbr.org/2003/12/the-one-number-you-need-to-grow",use:"งานที่ส่งช้าหรือคุณภาพต่ำไม่ได้เสียแค่ลูกค้ารายนั้น แต่เสียเพื่อนของเขาด้วย ดูแลลูกค้าเก่าหลังส่งมอบ แล้วขอให้แนะนำคนรู้จัก",g:"sales",lv:1},
 empbrand:{t:"แบรนด์นายจ้าง (Employer Brand)",th:"Ambler และ Barrow (1996) เสนอว่าบริษัทมีแบรนด์ในสายตาคนทำงานเหมือนมีแบรนด์ในสายตาลูกค้า ได้แก่ ประโยชน์ด้านงาน เงิน และจิตใจที่พนักงานได้รับ แบรนด์นายจ้างที่ดีทำให้หาคนง่ายขึ้นและจ้างได้ในราคาที่สมเหตุผล",ex:"บทความ The Employer Brand ใน Journal of Brand Management (1996) และเว็บรีวิวที่ทำงานที่ผู้สมัครใช้อ่านก่อนตัดสินใจ (ในเกมใช้ชื่อสมมติ OfficeTalk)",src:"https://doi.org/10.1057/bm.1996.42",use:"การเลิกจ้างแบบไม่ใส่ใจหรือให้ทีมทำ OT ยาวๆ จะกลายเป็นรีวิว และทำให้คนสมัครน้อยลงหรือขอเงินเดือนสูงขึ้นอีกหลายเดือน",g:"people",lv:1},
 signal:{t:"อ่านสัญญาณแทนคะแนน",th:"ทฤษฎี Signaling ของ Michael Spence (1973) อธิบายว่าเมื่อข้อมูลไม่เท่ากัน ฝ่ายหนึ่งต้องอ่านสัญญาณที่สังเกตได้ ผู้บริหารก็เช่นกัน ไม่มีใครบอกคะแนนชื่อเสียง แต่ดูได้จากจำนวนลูกค้าที่ติดต่อเข้ามาเอง ส่วนลดที่ถูกขอ จำนวนผู้สมัครงาน และท่าทีของธนาคาร",ex:"บทความ Job Market Signaling ใน Quarterly Journal of Economics (1973) และในไทย ธนาคารขอดูงบการเงินที่บริษัทยื่นต่อกรมพัฒนาธุรกิจการค้าก่อนพิจารณาวงเงิน",src:"https://doi.org/10.2307/1882010",use:"ทุกเดือนดูหน้าบริษัทส่วนสัญญาณจากตลาด ถ้าลูกค้าขอลดมากขึ้นหรือคนสมัครน้อยลง แปลว่าบางกลุ่มเริ่มมองคุณต่างไปแล้ว",g:"strat",lv:1}});

function renderCompany(){
 const P=S.profile;if(!P)return;repInit();const rank=RANKS.filter(r=>repAll()>=r[0]).pop()[1];
 const won=S.deals.filter(d=>d.stage==='won').length,lost=S.deals.filter(d=>d.stage==='lost').length;
 const roles=ROLES.map(r=>[r.r,S.team.filter(p=>p.r===r.r).length]).filter(x=>x[1]);
 const st={qual:'Qualified',lead:'ติดต่อมา',met:'ประชุมแล้ว',proposed:'รอคำตอบ',won:'ลูกค้าของเรา',lost:'ไม่ได้งาน',tor:'ประกาศ TOR',prep:'อ่าน TOR แล้ว',bid:'ยื่นซองแล้ว'};
 $('company').innerHTML=`<div class="hero"><section class="pan"><h2><span class="ptitle">โปรไฟล์บริษัท</span></h2>
  <h1 style="box-shadow:8px 8px 0 ${COLORS[P.color]}">${esc(P.name)}</h1><br><span class="rank">${rank}</span>
  <table style="margin-top:10px"><tr><td>CEO</td><td>${esc(CEO_BG[P.ceo].t)}</td></tr><tr><td>กลุ่มลูกค้าที่เน้น</td><td>${esc(FOCUS[P.focus].t)}</td></tr><tr><td>เงินทุนเริ่มต้น</td><td>${esc(FUND[P.fund].t)}</td></tr><tr><td>ที่ทำงาน</td><td>${esc(OFFICE[P.office].t)}</td></tr><tr><td>คุณถือหุ้น</td><td>${Math.round((1-S.equity)*100)}%</td></tr><tr><td>หนังสือรับรองผลงาน</td><td>${portN()} ฉบับ</td></tr></table></section>
  <section class="pan"><h2><span class="ptitle">ผลงาน</span></h2><div class="kv"><div><span>ดำเนินการมา</span><b>${Math.min(S.month,LEN()||S.month)} ด.</b></div><div><span>ได้งาน</span><b>${won}</b></div><div><span>ไม่ได้งาน</span><b>${lost}</b></div><div><span>รายได้สะสม</span><b>${B(S.fin.rev)}</b></div><div><span>กำไรสะสม</span><b class="${S.fin.rev-S.fin.cost<0?'bad':''}">${B(S.fin.rev-S.fin.cost)}</b></div><div><span>การ์ดความรู้</span><b>${S.cards.length}/${Object.keys(CARDS).length}</b></div></div></section></div>
  ${repHTML()}<main class="cmain" style="padding:0"><div><section class="pan"><h2><span class="ptitle">ลูกค้า</span></h2>${S.deals.map(d=>`<div class="person hasav">${clientAv(d.id,60,72)}<div><b>${esc(CLIENTS[d.id].name)}</b><br><span class="note">${esc(CLIENTS[d.id].who)}</span></div><div class="note">${st[d.stage]||''}${d.price&&d.stage==='won'?'<br>'+B(d.price):''}</div></div>`).join('')}</section>
  <section class="pan"><h2><span class="ptitle">ความสำเร็จ</span> <span class="note">${Object.keys(S.ach||{}).length}/${ACH.length} · ${achPts()} แต้ม</span> <button class="sm" data-go="achieve">ดูทั้งหมด</button></h2>${ACH.filter(a=>(S.ach||{})[a.id]).sort((x,y)=>S.ach[y.id]-S.ach[x.id]).slice(0,4).map(achCard).join('')||'<p class="note">ยังไม่ได้ปลดล็อก ลองเปิดหน้าความสำเร็จดูว่าเป้าไหนใกล้ที่สุด</p>'}</section></div>
  <div><section class="pan"><h2><span class="ptitle">โครงสร้างทีม</span></h2>${roles.map(([r,n])=>`<div class="rbar"><span>${esc(r)}</span><i style="width:${n/Math.max(1,S.team.length)*100}%"></i><span>${n}</span></div>`).join('')||'<p class="note">ไม่มีพนักงาน</p>'}<p class="note">ทีม ${S.team.length} คน · เงินเดือนรวม ${B(S.team.reduce((a,p)=>a+p.s,0))}</p></section><section class="pan"><h2><span class="ptitle">ความสามารถ CEO</span></h2>${compHTML()}</section></div></main>`;
}
function renderRoles(){
 $('roleSum').innerHTML=ROLES.map(r=>{const n=S.team.filter(p=>p.r===r.r).length;return `<div class="person"><div><b>${esc(r.r)}</b> <span class="note">× ${n}</span><br><span class="note">${esc(r.x)}</span></div></div>`}).join('');
}
function renderCodex(){
 const all=Object.keys(CARDS).length,un=S.unread||[];
 $('codex').innerHTML=`<section class="pan"><h2><span class="ptitle">คลังความรู้</span> <span class="note">ปลดล็อกแล้ว ${S.cards.length} จาก ${all} ใบ${un.length?` · ยังไม่ได้อ่าน ${un.length}`:''}</span></h2><div class="prog"><i style="width:${S.cards.length/all*100}%"></i></div><p class="note">ปลดล็อกการ์ดได้จากเหตุการณ์ การตัดสินใจ และการเรียนกับเมนเทอร์ที่สำนักงาน การ์ดบางใบจะเปิดเมื่อบริษัทอยู่มาหลายปี</p>
 ${Object.entries(CGN).map(([g,gn])=>{const ks=Object.keys(CARDS).filter(k=>CARDS[k].g===g);return `<div class="cgroup"><h3 style="margin-bottom:10px">${gn} <span class="note">${ks.filter(k=>S.cards.includes(k)).length}/${ks.length}</span></h3><div class="cgrid">${ks.map(k=>S.cards.includes(k)?`<button class="tile${un.includes(k)?' newc':''}" data-act="card" data-id="${k}">${esc(CARDS[k].t)}<small>${un.includes(k)?'ใหม่ · ยังไม่ได้อ่าน':'อ่านการ์ด'}</small></button>`:`<button class="tile" disabled>???<small>${CARDS[k].lv>1?'เปิดได้ตั้งแต่ปีที่ '+CARDS[k].lv:'ยังไม่ปลดล็อก'}</small></button>`).join('')}</div></div>`}).join('')}</section>`;
}
async function loadMeets(){
 const el=$('meets');if(!db){el.innerHTML='<p class="note">ต้องเปิดบน claude.ai จึงจะดูบันทึกการประชุมจากฐานข้อมูลได้</p>';return}
 el.innerHTML='<p class="note">กำลังโหลด...</p>';
 try{const snap=await db.collection('meetings').orderBy('at','desc').limit(40).get();
  const rows=snap.docs.map(d=>d.data()).filter(m=>!S.run||m.run===S.run);
  el.innerHTML=rows.length?rows.map(m=>{const c=CLIENTS[m.client]||{who:m.client},q=t=>(m.qtypes||[]).filter(x=>x===t).length;return `<details class="mt"><summary>เดือน ${esc(m.month)} · ${esc(c.who)} · SPIN ${q('S')}/${q('P')}/${q('I')}/${q('N')}</summary><div class="chat">${(m.turns||[]).map(t=>`<div class="msg ${t.r==='me'?'me':t.r==='sys'?'sys':'them'}">${esc(t.t)}</div>`).join('')}</div></details>`}).join(''):'<p class="note">ยังไม่มีการประชุมในเกมนี้</p>'}
 catch(e){el.innerHTML='<p class="note">โหลดไม่สำเร็จ: '+esc(e.message||e)+'</p>'}
}

