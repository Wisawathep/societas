// ---------- OD (bank credit) ----------
function odOffer(){
 const fin=S.profile.ceo==='fin';
 modal(`<h2><span class="ptitle">ขอวงเงินเบิกเกินบัญชี (OD)</span></h2><p class="note">ธนาคารไทยมักไม่ให้ OD กับบริษัทเปิดใหม่ที่ยังไม่มีงบการเงิน ถ้าไม่มีหลักทรัพย์ค้ำ</p>
 ${optHTML('od',[['fd','ใช้เงินฝากประจำค้ำ (ล็อกเงินสด 250,000 บาท)','ต่ำ','ได้วงเงิน 500,000 บาท ดอกเบี้ยต่ำ แต่เงินสดหายไปทันที 250,000 บาท'],['tcg','ให้ บสย. ค้ำประกัน (ค่าธรรมเนียม 1.75% ต่อปี)',S.month<3&&!fin?'สูง':'กลาง',S.month<3&&!fin?'ธนาคารอยากเห็นผลงาน 3 เดือนขึ้นไป มีโอกาสถูกปฏิเสธสูง':'จ่ายค่าธรรมเนียม '+B(CFG.OD_LIMIT*.0175)+' โอกาสอนุมัติขึ้นกับชื่อเสียงบริษัท']])}
 ${adv('cashcycle')}<button data-act="close">ยกเลิก</button>`)}
// Closing the line releases the fixed deposit pledged for it (review logic.md M7).
function odClose(){if(S.over)return;if(S.odUsed>0)return toast(`ต้องคืนยอด OD ${B(S.odUsed)} ให้หมดก่อนจึงปิดวงเงินได้`);
 const a=S.odCollat||0;S.bonds=Math.max(0,(S.bonds||0)-a);S.cash+=a;S.odCollat=0;S.od=false;log(`ปิดวงเงิน OD ธนาคารคืนเงินฝากประจำที่ค้ำไว้ ${B(a)}`);render();save()}
function odChoose(v){if(!spend(1))return;const fin=S.profile.ceo==='fin';
 if(v==='fd'){S.cash-=250000;S.bonds+=250000;S.odCollat=250000;S.od=true;log('เปิด OD 500,000 บาท โดยใช้เงินฝากประจำ 250,000 บาทค้ำ');return close()}
 learn('signal');const ch=fin?.9:S.month<3?.2:clamp((repSeg('bank')-30)/50,.2,.85);
 if(rnd()<ch){S.od=true;S.tcgM=S.month;xcost('ค่าธรรมเนียม บสย. ค้ำประกัน OD (ปีแรก)',CFG.OD_LIMIT*.0175);repAdj(1,'bank','ธนาคารอนุมัติวงเงิน OD');log(`ธนาคารอนุมัติ OD ${B(CFG.OD_LIMIT)} โดย บสย. ค้ำประกัน`);modal(`<h2><span class="ptitle">ได้วงเงิน OD</span></h2><p>ดอกเบี้ยราว ${(odRate()*100).toFixed(1)}% ต่อเดือนของยอดที่ใช้</p><button class="pri" data-act="close">ต่อ</button>`)}
 else{repAdj(-2,'bank','ธนาคารปฏิเสธคำขอ OD');log('ธนาคารปฏิเสธคำขอ OD');modal(`<h2><span class="ptitle">ธนาคารปฏิเสธ</span></h2><p>"บริษัทยังมีประวัติสั้นเกินไป ขอดูงบการเงินอย่างน้อย 1 ปีก่อนครับ" (บสย. เก็บค่าธรรมเนียมเฉพาะเมื่ออนุมัติ จึงยังไม่เสียเงิน)</p><p class="note">นี่คือเหตุผลที่ CEO ควรเตรียมแหล่งเงินสำรองตั้งแต่ก่อนเงินจะหมด</p><button class="pri" data-act="close">รับทราบ</button>`)}}

