// ===== kick-off =====
const KO=[['scope','ยืนยันขอบเขตงานและสิ่งที่ไม่อยู่ในขอบเขต (Scope Baseline)','Change Request ภายหลังงานเพิ่มน้อยลงครึ่งหนึ่ง และลูกค้ายอมรับการคิดเงินเพิ่ม'],['acc','กำหนดเกณฑ์ตรวจรับแต่ละงวด (Acceptance Criteria)','ตรวจรับไม่ผ่านน้อยลงมาก เงินไม่เลื่อน'],['comm','แผนสื่อสาร: ประชุมสถานะทุกสัปดาห์ และผู้ประสานงานฝั่งลูกค้า','ลูกค้าพอใจขึ้น ชื่อเสียงดีขึ้น'],['risk','ทบทวนความเสี่ยงร่วมกัน (Risk Register)','เจอปัญหาเร็วขึ้น คุณภาพงานดีขึ้น'],['pre','Pre-mortem: สมมติว่าโครงการล้มเหลว แล้วช่วยกันไล่หาสาเหตุ','เจอความเสี่ยงแฝงตั้งแต่ต้น คุณภาพดีขึ้นและงานงอกน้อยลง']];
function kickoff(id){const c=CLIENTS[id];learn('kickoff');
 modal(`<h2><span class="ptitle">ประชุม Kick-off: ${esc(c.name)}</span></h2><p class="note">เลือกเรื่องที่จะตกลงกับลูกค้าก่อนเริ่มงาน</p>${KO.map(([k,l,h])=>`<label class="cand"><input type="checkbox" name="ko" value="${k}" checked><div><b>${l}</b>${mode()==='guided'?`<br><span class="note">${h}</span>`:''}</div></label>`).join('')}
 ${adv('kickoff')}<div class="acts"><button class="pri" data-act="kodo" data-id="${id}">จัดประชุม Kick-off (1)</button><button data-act="close">ไว้ก่อน</button></div>`)}
function kickDo(id){const d=deal(id),c=CLIENTS[id];const ks=[...document.querySelectorAll('input[name=ko]:checked')].map(i=>i.value);if(!spend(1))return;
 d.ko={};ks.forEach(k=>d.ko[k]=true);if(d.ko.comm)repAdj(1,d.id,'Kick-off ตกลงช่องทางสื่อสารชัดเจน');if(d.ko.risk)d.proj.q=clamp(d.proj.q+3,20,100);if(d.ko.pre){d.proj.q=clamp(d.proj.q+2,20,100);d.proj.effort*=.97;learn('premortem')}
 comp('ops',Math.min(100,20*ks.length));comp('risk',d.ko.risk?80:40);log(`Kick-off ${c.name}: ตกลง ${ks.length}/${KO.length} เรื่อง`);close()}

