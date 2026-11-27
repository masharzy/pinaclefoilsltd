import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {canDeleteBills} from '@/lib/permissions';
import {txt,safeDate,now} from '@/lib/helpers';
import {parseTaka} from '@/lib/accounting.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Settings → Payment: correct a posted payment (cheque, AIT, date, cheque no., and how much of it each bill took).
// Owner / Administrator only. The bills' "paid so far" moves with the change, so Outstanding and the Company Ledger stay right.
const must=(v,m)=>{if(!v)throw new HttpError(400,m)};
export async function PATCH(req){
 try{
  sameOrigin(req);const user=await authorize(req,'payments.write');
  if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can change a posted payment.');
  await limitMutation(user,'payments-edit',60);
  const x=await body(req);must(x.id,'Payment ID required');must(safeDate(x.date),'Choose a valid date');
  const chequePaisa=parseTaka(x.cheque||0),aitPaisa=parseTaka(x.ait||0);
  const firestore=db();const ref=firestore.collection('payments').doc(String(x.id));
  const asked=new Map((Array.isArray(x.allocations)?x.allocations:[]).slice(0,300).map(a=>[String(a.billId),parseTaka(a.paid||0)]));
  await firestore.runTransaction(async tx=>{
   const snap=await tx.get(ref);if(!snap.exists)throw new HttpError(404,'Payment not found');
   const p=snap.data();const old=Array.isArray(p.allocations)?p.allocations:[];
   if(!(chequePaisa+aitPaisa+Number(p.rejectPaisa||0)+Number(p.cylinderPaisa||0)>0))throw new HttpError(400,'At least one amount is required');
   const bills=await Promise.all(old.map(a=>tx.get(firestore.collection('bills').doc(a.billId))));
   const next=[],writes=[];
   old.forEach((a,i)=>{
    const b=bills[i];const paid=asked.has(a.billId)?asked.get(a.billId):a.paidPaisa;
    if(b.exists){
     const total=Number(b.data().totalPaisa||0);const was=Number(b.data().paidPaisa||0);
     const now_=was-Number(a.paidPaisa||0)+paid;
     if(now_<0||now_>total)throw new HttpError(400,'Bill #'+a.billNo+': the amount would make its paid total '+(now_<0?'negative':'more than the bill amount')+'.');
     writes.push([b.ref,{paidPaisa:now_>0?now_:null,...(x.date!==p.date&&paid>0?{paidDate:x.date}:{}),updatedAt:now(),updatedBy:user.uid}]);
    }
    if(paid>0)next.push({billId:a.billId,billNo:a.billNo,paidPaisa:paid});
   });
   for(const [r,d] of writes)tx.update(r,d);
   tx.update(ref,{chequePaisa,aitPaisa,date:x.date,reference:txt(x.reference,120),...(old.length?{allocations:next}:{}),updatedAt:now(),updatedBy:user.uid});
   tx.create(firestore.collection('audit').doc(),{action:'payment-edit',type:'payments',recordId:ref.id,before:{chequePaisa:p.chequePaisa||0,aitPaisa:p.aitPaisa||0,date:p.date},after:{chequePaisa,aitPaisa,date:x.date},by:user.uid,at:now()});
  });
  return json({ok:true});
 }catch(e){return handle(e)}
}
