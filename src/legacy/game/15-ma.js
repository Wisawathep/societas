// ---------- MA ----------
function maOffer(id){const d=deal(id),c=CLIENTS[id];learn('ma');
 modal(`<h2><span class="ptitle">เสนอสัญญาดูแลระบบ (MA)</span></h2><p>${esc(c.name)} ใช้ระบบจริงแล้ว คุณภาพงานตอนส่งมอบ ${Math.round(d.proj.q)}/100</p>
 ${optHTML('ma',[['basic','MA มาตรฐาน 15% ต่อปี (แก้บั๊กในเวลาทำการ)','ต่ำ','ได้ '+B(d.price*.15/12)+'/เดือน กันคน 1 แต้มงาน/เดือน'],['sla','MA พร้อม SLA 20% ต่อปี (ตอบภายใน 4 ชม.)','กลาง','ได้ '+B(d.price*.2/12)+'/เดือน กันคน 2 แต้มงาน ถ้าระบบล่มแล้วแก้ไม่ทันโดนหักเงิน (มี DevOps ช่วยได้)'],['none','ไม่เสนอ ปล่อยให้ลูกค้าดูแลเอง','ต่ำ','ไม่มีรายได้ประจำ ทีมว่างไปทำงานใหม่ได้เต็มที่']])}
 ${adv('ma')}<button data-act="close">ไว้ก่อน</button>`)}
function maChoose(v){const d=S.deals.find(x=>x.maOffer&&!x.maDone);if(!d)return close();const c=CLIENTS[d.id];
 if(v==='none'){d.maDone=true;log(`ไม่เสนอ MA ให้ ${c.who}`);return close()}
 if(!spend(1))return;d.maDone=true;const sla=v==='sla',ch=clamp((d.proj.q-40)/60,.2,.9)*(sla?.8:1);
 if(rnd()<ch){S.ma=S.ma||[];S.ma.push({id:d.id,fee:d.price*(sla?.2:.15)/12,pts:sla?2:1,sla,until:S.month+12});log(`${c.who} เซ็นสัญญา MA ${sla?'พร้อม SLA ':''}${B(d.price*(sla?.2:.15)/12)}/เดือน`);
  modal(`<h2><span class="ptitle">ได้สัญญา MA</span></h2><p>รายได้ประจำ ${B(d.price*(sla?.2:.15)/12)} ต่อเดือน เป็นเวลา 12 เดือน</p><p class="note">บริษัทซอฟต์แวร์ที่อยู่รอดระยะยาวมักมีรายได้ประจำแบบนี้รองรับเงินเดือนส่วนหนึ่ง</p><button class="pri" data-act="close">ต่อ</button>`)}
 else{log(`${c.who} ยังไม่ซื้อ MA`);modal(`<h2><span class="ptitle">ลูกค้ายังไม่ซื้อ MA</span></h2><p>"ระบบยังมีจุดที่ต้องแก้อยู่ ขอดูไปก่อนนะครับ"</p><p class="note">คุณภาพตอนส่งมอบมีผลมากต่อการขาย MA ทีม QA และ PM ช่วยเพิ่มคุณภาพได้</p><button class="pri" data-act="close">รับทราบ</button>`)}}

