// ---------- MA ----------
let MAID=null; // the deal of the open offer: several can wait at once (review 2026-12-22 F5)
function maOffer(id){MAID=id;const d=deal(id),c=CLIENTS[id];learn('ma');
 modal('',{k:'maOffer',name:c.name,q:d.proj.q,price:d.price,pt:dcPt(),pts:[0,1].map(x=>ENGINE.maPoints(d.proj.effort,!!x))})}
function maChoose(v){const d=S.deals.find(x=>x.id===MAID&&x.maOffer&&!x.maDone);if(!d)return close();const c=CLIENTS[d.id];
 if(v==='none'){d.maDone=true;log(`ไม่เสนอ MA ให้ ${c.who}`);return close()}
 if(!spend(1))return;d.maDone=true;const sla=v==='sla',ch=clamp((d.proj.q-40)/60,.2,.9)*(sla?.8:1);
 if(rnd()<ch){S.ma=S.ma||[];S.ma.push({id:d.id,fee:d.price*(sla?.2:.15)/12,pts:ENGINE.maPoints(d.proj.effort,sla),sla,until:S.month+11});log(`${c.who} เซ็นสัญญา MA ${sla?'พร้อม SLA ':''}${B(d.price*(sla?.2:.15)/12)}/เดือน`);
  modal('',{k:'maWon',fee:d.price*(sla?.2:.15)/12})}
 else{log(`${c.who} ยังไม่ซื้อ MA`);modal('',{k:'maLost'})}}

