// ---------- config: real-world numbers (verify before trusting) ----------
const CFG={
 SSO_RATE:0.05, SSO_CAP:875,          // ประกันสังคมส่วนนายจ้าง 5% เพดานค่าจ้าง 17,500 (ปี 2569)
 OFFICE:60000, TOOLS:15000,           // ค่าออฟฟิศและเครื่องมือ (สมมติ)
 WHT_PRIVATE:0.03, WHT_GOV:0.01, WHT_E:0.01, TECH_PASS:70, SME_PREF:0.10, UTIL_T:0.75, CARD_CAP:3, FACTOR:0.05,      // หัก ณ ที่จ่ายค่าบริการ: เอกชน 3% รัฐ 1%
 BID_BOND:0.05, PERF_BOND:0.05,       // หลักประกันซองและหลักประกันสัญญา
 OD_LIMIT:500000, OD_RATE:0.006,      // วงเงิน OD และดอกเบี้ยต่อเดือน (ประมาณ)
 FREELANCE:60000, MONTHS:12, AP:10,
 GOV_FINE_MONTH:0.03,                 // ค่าปรับ 0.1% ต่อวัน ≈ 3% ต่อเดือน (ระเบียบฯ 2560 ข้อ 162: 0.01-0.10%/วัน)
 BID_BOND_MIN:5000000,                // หลักประกันซองใช้เฉพาะ e-Bidding วงเงินเกิน 5 ล้านบาท
 VAT:0.07,                            // VAT 7% (ขยายถึง 30 ก.ย. 2570)
 MA_RATE:0.18                         // ค่า MA รายปี ≈ 15-20% ของค่าระบบ (แนวปฏิบัติตลาด)
};
const bidBond=b=>b>CFG.BID_BOND_MIN?b*CFG.BID_BOND:0;
const cit=p=>p<=0?0:Math.min(p,3000000)>300000?(Math.min(p,3000000)-300000)*.15+Math.max(0,p-3000000)*.2:0;

