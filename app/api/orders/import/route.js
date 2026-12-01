import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {canDeleteBills} from '@/lib/permissions';
import {now} from '@/lib/helpers';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
// One-off: puts the orders of Order_Status_2026.xlsx (899 purchase orders, Jan–Nov 2026) into Order Status.
// Safe to repeat: ids are fixed, and a second import is refused. {remove:true} takes the imported orders out again.
export async function POST(req){
 try{
  sameOrigin(req);const user=await authorize(req);
  if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can import.');
  await limitMutation(user,'orders-import',20,3600000);
  const x=await body(req);const firestore=db();
  if(x.poconfirm){
   // The PO list of PO_Confirmation.docx (29.11.26): added to PO Confirmation as not yet confirmed. Repeating it adds nothing twice.
   const {poKey}=await import('@/lib/poconfirm');
   const list=(await import('@/data/order-import/poconfirm.json')).default.entries;let added=0;
   for(const e of list){try{await firestore.collection('poconfirm').doc(poKey(e.companyId,e.po)).create({companyId:e.companyId,po:e.po,date:e.date,imported:true,createdAt:now(),createdBy:user.uid});added++}catch{}}
   return json({added,already:list.length-added});
  }
  const yref=firestore.collection('orderyears').doc('2026');
  if(x.remove){
   const w=firestore.bulkWriter();let n=0;
   const snap=await firestore.collection('orders').where('year','==',2026).where('imported','==',true).get();
   snap.docs.forEach(d=>{w.delete(d.ref);n++});await w.close();
   return json({removed:n});
  }
  if(!x.replace&&(await firestore.collection('orders').doc('imp-2026-0').get()).exists)throw new HttpError(409,'The 2026 orders were already imported.');
  if(x.replace){
   // Re-import from a newer workbook: the earlier imported rows go, orders typed in by hand stay.
   const old=await firestore.collection('orders').where('year','==',2026).where('imported','==',true).get();
   const dw=firestore.bulkWriter();old.docs.forEach(d=>dw.delete(d.ref));await dw.close();
  }
  const data=(await import('@/data/order-import/orders2026.json')).default;
  const w=firestore.bulkWriter();let errors=0;w.onWriteError(e=>{errors++;return false});
  const t0=Date.now();
  data.orders.forEach((o,i)=>{const {srcRow,dateText,...rest}=o;w.create(firestore.collection('orders').doc('imp-2026-'+i),{...rest,...(dateText?{dateText}:{}),srcRow,imported:true,createdAt:new Date(t0+i).toISOString(),createdBy:user.uid})});
  const y=await yref.get();
  if(y.exists&&x.replace){const cur=Array.isArray(y.data().sell)?y.data().sell:[];w.set(yref,{sell:data.sell.map((v,i)=>cur[i]??v),updatedAt:now(),updatedBy:user.uid},{merge:true})}
  if(!y.exists)w.create(yref,{year:2026,prevOrder:data.prev.order,prevSell:data.prev.sell,sell:data.sell,imported:true,updatedAt:now(),updatedBy:user.uid});
  await w.close();
  if(errors)throw new HttpError(500,errors+' orders could not be written. Run the import again.');
  return json({imported:data.orders.length});
 }catch(e){return handle(e)}
}
