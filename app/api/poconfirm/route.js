import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {canDeleteBills,can} from '@/lib/permissions';
import {txt,safeDate,now} from '@/lib/helpers';
import {poKey} from '@/lib/poconfirm';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// PO Confirmation: SL no., PO number, PO date, company, and the factory's Confirm button (which stamps the date and time).
// Seen by anyone who can read orders and by factory accounts; Only factory accounts confirm.
const must=(v,m)=>{if(!v)throw new HttpError(400,m)};
async function allow(req,perms){const u=await authorize(req);if(!perms.some(p=>can(u,p)))throw new HttpError(403,'Insufficient permission');return u}
export async function GET(req){
 try{
  await allow(req,['bills.read','poconfirm.read']);
  const snap=await db().collection('poconfirm').orderBy('createdAt','desc').limit(3000).get();
  return json({items:snap.docs.map(d=>({id:d.id,...d.data()}))});
 }catch(e){return handle(e)}
}
export async function POST(req){
 try{
  sameOrigin(req);const user=await allow(req,['bills.write']);await limitMutation(user,'poconfirm-create',200);
  const x=await body(req);const firestore=db();
  must(x.companyId,'Choose the company');const po=txt(x.po,60);must(po,'Enter the PO number');must(safeDate(x.date),'Choose the PO date');
  if(!(await firestore.collection('companies').doc(String(x.companyId)).get()).exists)throw new HttpError(400,'Company not found');
  const ref=firestore.collection('poconfirm').doc(poKey(x.companyId,po));
  try{await ref.create({companyId:String(x.companyId),po,date:x.date,createdAt:now(),createdBy:user.uid})}
  catch(e){if(e?.code===6||/already exists/i.test(e?.message||''))throw new HttpError(409,'This PO is already in PO Confirmation.');throw e}
  return json({id:ref.id},201);
 }catch(e){return handle(e)}
}
export async function PATCH(req){
 try{
  sameOrigin(req);const user=await allow(req,['poconfirm.confirm']);if(user.role!=='factory')throw new HttpError(403,'Only the factory confirms a PO.');await limitMutation(user,'poconfirm-confirm',300);
  const x=await body(req);must(x.id,'ID required');const firestore=db();const ref=firestore.collection('poconfirm').doc(String(x.id));
  await firestore.runTransaction(async tx=>{
   const s=await tx.get(ref);if(!s.exists)throw new HttpError(404,'PO not found');
   if(s.data().confirmedAt)throw new HttpError(409,'Already confirmed on '+s.data().confirmedAt);
   // The server clock stamps the confirmation: it cannot be back-dated.
   tx.update(ref,{confirmedAt:now(),confirmedBy:user.uid,confirmedByName:txt(user.name||user.email||'',80)});
   tx.create(firestore.collection('audit').doc(),{action:'po-confirm',type:'poconfirm',recordId:ref.id,by:user.uid,at:now()});
  });
  return json({ok:true});
 }catch(e){return handle(e)}
}
export async function DELETE(req){
 try{
  sameOrigin(req);const user=await allow(req,['bills.write']);
  if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can delete.');
  await limitMutation(user,'poconfirm-delete',200);
  const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
  const firestore=db();const ref=firestore.collection('poconfirm').doc(String(id));
  await firestore.runTransaction(async tx=>{const s=await tx.get(ref);if(!s.exists)throw new HttpError(404,'PO not found');tx.delete(ref);tx.create(firestore.collection('audit').doc(),{action:'delete',type:'poconfirm',recordId:String(id),po:s.data().po||'',by:user.uid,at:now()})});
  return json({ok:true});
 }catch(e){return handle(e)}
}
