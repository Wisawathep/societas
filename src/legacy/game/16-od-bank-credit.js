// ---------- OD (bank credit) ----------
function odOffer(){
 const fin=S.profile.ceo==='fin';
 modal('',{k:'odOffer',early:S.month<3&&!fin})}
// Closing the line releases the fixed deposit pledged for it (review logic.md M7).
function odClose(){if(S.over)return;if(S.odUsed>0)return toast(`ต้องคืนยอด OD ${B(S.odUsed)} ให้หมดก่อนจึงปิดวงเงินได้`);
 const a=S.odCollat||0;S.bonds=Math.max(0,(S.bonds||0)-a);S.cash+=a;S.odCollat=0;S.od=false;log(`ปิดวงเงิน OD ธนาคารคืนเงินฝากประจำที่ค้ำไว้ ${B(a)}`);render();save()}
function odChoose(v){if(v==='fd'&&S.cash<ENGINE.OD_DEPOSIT)return toast(`เงินสดไม่พอฝากค้ำ ต้องมี ${B(ENGINE.OD_DEPOSIT)}`);if(!spend(1))return;const fin=S.profile.ceo==='fin';
 if(v==='fd'){ENGINE.openOdDeposit(S);log('เปิด OD โดยใช้เงินฝากประจำค้ำเต็มวงเงิน 250,000 บาท');return close()}
 learn('signal');const ch=fin?.9:S.month<3?.2:clamp((repSeg('bank')-30)/50,.2,.85);
 if(rnd()<ch){S.od=true;delete S.odLim;S.tcgM=S.month;xcost('ค่าธรรมเนียม บสย. ค้ำประกัน OD (ปีแรก)',CFG.OD_LIMIT*.0175);repAdj(1,'bank','ธนาคารอนุมัติวงเงิน OD');log(`ธนาคารอนุมัติ OD ${B(CFG.OD_LIMIT)} โดย บสย. ค้ำประกัน`);modal('',{k:'odWon',rate:odRate()})}
 else{repAdj(-2,'bank','ธนาคารปฏิเสธคำขอ OD');log('ธนาคารปฏิเสธคำขอ OD');modal('',{k:'odLost'})}}

