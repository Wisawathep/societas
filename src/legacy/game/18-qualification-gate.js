// ===== qualification gate =====
let QID=null;
function qualify(id){const d=deal(id),c=CLIENTS[id];if(d.qM!==S.month){if(!spend(1))return;d.qM=S.month}learn('qualify');QID=id;
 const fit=seg(c)===S.profile.focus,cap=S.team.filter(p=>!p.as).length,act=actDeals().length,F=forecast(3),low=F.find(r=>r.end<0);
 const rows=[['Budget งบประมาณ',`ลูกค้าบอก ${B(c.budget)}${c.budget<300000?' (งานเล็ก)':''}`],['Authority ผู้มีอำนาจ','ยังไม่รู้ ต้องถามในการประชุม Discovery'],['Need ความต้องการ',`"${c.opening}"`],['Timeline เวลา',c.facts&&c.facts.deadline?'ลูกค้าดูรีบ มีเส้นตายบางอย่าง':'ยังไม่ชัด'],['ตรงกลยุทธ์ไหม',fit?'ตรงกลุ่มลูกค้าที่แผนธุรกิจเลือกไว้':'ไม่ใช่กลุ่มหลักตามแผนธุรกิจ'],['กำลังคน',`ว่าง ${cap} คน · มีโปรเจคอยู่ ${act} งาน`],['เงินสด',low?`forecast บอกว่าเงินจะติดลบเดือน ${low.m} งานที่เงินเข้าเร็วจะช่วยได้`:'3 เดือนข้างหน้ายังไม่ติดลบ']];
 modal(`<p class="note">Decision Gate · ${esc(c.name)}</p><h2><span class="ptitle">รับโอกาสนี้ไหม (Go / No-Go)</span></h2><table class="kvt">${rows.map(([a,b])=>`<tr><td><b>${a}</b></td><td>${esc(b)}</td></tr>`).join('')}</table>
 ${optHTML('qual',[['go','Go: เดินหน้าทำ Discovery กับลูกค้า','กลาง','ใช้แต้มเวลาประชุมและทำข้อเสนอต่ออีกอย่างน้อย 4 แต้ม'],['nogo','No-Go: ปฏิเสธอย่างสุภาพ','ต่ำ','เก็บเวลาไว้ทำงานที่ตรงกลยุทธ์กว่า การไม่รับงานก็เป็นการตัดสินใจที่ดีได้']])}${adv('qualify')}`)}
function qualChoose(v){const d=deal(QID),c=CLIENTS[QID];if(!d)return close();const fit=seg(c)===S.profile.focus,busy=S.team.every(p=>p.as)&&actDeals().length>=2;
 if(v==='go'){d.stage='qual';log(`ประเมินโอกาส ${c.name}: Go`);comp('strat',fit?80:busy?30:55);comp('biz',fit?75:55)}
 else{d.stage='lost';d.nogo=true;log(`ปฏิเสธโอกาส ${c.name} (No-Go)`);comp('strat',fit?(busy?70:40):80);comp('biz',fit?50:75)}
 close()}

