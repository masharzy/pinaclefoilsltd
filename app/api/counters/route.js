import {firstFreeSerial} from '@/lib/document-serial.mjs';
import {limitMutation} from '@/lib/rate-limit';
import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {can} from '@/lib/permissions';
export const runtime='nodejs';
export async function GET(req){try{
 const type=new URL(req.url).searchParams.get('type');
 if(type!==null&&!['bills','challans'].includes(type))throw new HttpError(400,'Invalid counter');
 // Factory accounts (`<type>.create`) may read the next serial; changing it stays `settings.manage`/write.
 const caller=await authorize(req);
 if(!(type?can(caller,type+'.write')||can(caller,type+'.create'):can(caller,'settings.manage')))throw new HttpError(403,'Insufficient permission');
 const ids=type?[type]:['bills','challans'];
 const firestore=db();
 const entries=await Promise.all(ids.map(async key=>{
  const snapshot=await firestore.collection('_counters').doc(key).get();
  const storedNext=snapshot.data()?.next;
  const current=storedNext==null?null:Number(storedNext);
  return [key,await firstFreeSerial(firestore.collection(key),key,current)];
 }));
 return json({items:Object.fromEntries(entries)})}catch(e){return handle(e)}}
export async function PATCH(req){
 try{sameOrigin(req);const u=await authorize(req,'settings.manage');await limitMutation(u,'counters-change',10,3600000);const x=await body(req);if(!['bills','challans'].includes(x.type))throw new HttpError(400,'Invalid counter');
  const next=Number(x.next);if(!Number.isSafeInteger(next)||next<1||next>1e12)throw new HttpError(400,'Invalid next serial');
  await db().runTransaction(async tx=>{
   const ref=db().collection('_counters').doc(x.type);const snap=await tx.get(ref);
   if(snap.exists){const current=Number(snap.data()?.next);if(next<current)throw new HttpError(409,'Next number cannot decrease; reconcile historical numbering first');}
   tx.set(ref,{next,configuredBy:u.uid,configuredAt:new Date().toISOString()},{merge:true});
  });
  await db().collection('audit').add({action:'counter-change',type:x.type,next,by:u.uid,at:new Date().toISOString()});return json({ok:true});
 }catch(e){return handle(e)}
}
