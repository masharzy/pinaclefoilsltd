import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {binInTransaction} from '@/lib/recycle';
import {txt,safeDate,now} from '@/lib/helpers';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Cylinder & Shade Card register: one row per cylinder, per company (the Cylinder List workbooks).
const must=(v,m)=>{if(!v)throw new HttpError(400,m)};
const clean=x=>({folderId:txt(x.folderId,128),
 productName:txt(x.productName,160),code:txt(x.code,60),bco:txt(x.bco,60),remakeBco:txt(x.remakeBco,60),
 date:safeDate(x.date)?x.date:'',remakeDate:safeDate(x.remakeDate)?x.remakeDate:'',approvedDate:safeDate(x.approvedDate)?x.approvedDate:'',
 width:txt(x.width,20),color:txt(x.color,20),ups:txt(x.ups,20),dar:txt(x.dar,80),maker:txt(x.maker,60),country:txt(x.country,60),remarks:txt(x.remarks,300)
});
async function checkFolder(firestore,companyId,folderId){
 if(!folderId)return;
 const f=await firestore.collection('shadefolders').doc(folderId).get();
 if(!f.exists||f.data().companyId!==String(companyId))throw new HttpError(400,'Unknown list');
}
export async function GET(req){
 try{
  await authorize(req,'products.read');
  const snap=await db().collection('shadecards').limit(5000).get();
  return json({items:snap.docs.map(d=>({id:d.id,...d.data()}))});
 }catch(e){return handle(e)}
}
export async function POST(req){
 try{
  sameOrigin(req);const user=await authorize(req,'products.write');await limitMutation(user,'shadecards-create',60);
  const x=await body(req);const firestore=db();
  if(x.copyOf){
   const src=await firestore.collection('shadecards').doc(String(x.copyOf)).get();if(!src.exists)throw new HttpError(404,'Cylinder not found');
   const s=src.data();const folderId=txt(x.folderId,128);await checkFolder(firestore,s.companyId,folderId);
   const ref=firestore.collection('shadecards').doc();
   await firestore.runTransaction(async tx=>{
    const existing=await tx.get(firestore.collection('shadecards').where('companyId','==',s.companyId));
    const serial=existing.docs.reduce((m,d)=>Math.max(m,Number(d.data().serial)||0),0)+1;
    const {updatedAt:_a,updatedBy:_b,...rest}=s;
    tx.create(ref,{...rest,folderId,serial,filesFrom:s.filesFrom||src.id,createdAt:now(),createdBy:user.uid});
    tx.create(firestore.collection('audit').doc(),{action:'copy',type:'shadecards',recordId:ref.id,from:src.id,by:user.uid,at:now()});
   });
   return json({id:ref.id},201);
  }
  const data=clean(x);
  must(data.productName,'Product name required');must(x.companyId,'Company required');
  await checkFolder(firestore,x.companyId,data.folderId);
  if(!(await firestore.collection('companies').doc(String(x.companyId)).get()).exists)throw new HttpError(400,'Unknown company');
  const ref=firestore.collection('shadecards').doc();
  await firestore.runTransaction(async tx=>{
   const existing=await tx.get(firestore.collection('shadecards').where('companyId','==',String(x.companyId)));
   const serial=existing.docs.reduce((m,d)=>Math.max(m,Number(d.data().serial)||0),0)+1;
   tx.create(ref,{...data,companyId:String(x.companyId),serial,note:'',createdAt:now(),createdBy:user.uid});
   tx.create(firestore.collection('audit').doc(),{action:'create',type:'shadecards',recordId:ref.id,by:user.uid,at:now()});
  });
  return json({id:ref.id},201);
 }catch(e){return handle(e)}
}
export async function PATCH(req){
 try{
  sameOrigin(req);const user=await authorize(req,'products.write');await limitMutation(user,'shadecards-update',120);
  const x=await body(req);must(x.id,'ID required');
  const firestore=db();const ref=firestore.collection('shadecards').doc(String(x.id));
  let patch;
  if(x.action==='note'){
   const note=String(x.note??'').replace(/\r\n/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim();
   must(note.length<=3000,'A note can have at most 3000 characters');
   patch={note};
  }else{
   if(x.action==='move'){
    const cur=await firestore.collection('shadecards').doc(String(x.id)).get();if(!cur.exists)throw new HttpError(404,'Cylinder not found');
    const folderId=txt(x.folderId,128);await checkFolder(firestore,cur.data().companyId,folderId);patch={folderId};
   }else{
    const data=clean(x);must(data.productName,'Product name required');
    const cur=await firestore.collection('shadecards').doc(String(x.id)).get();if(!cur.exists)throw new HttpError(404,'Cylinder not found');
    await checkFolder(firestore,cur.data().companyId,data.folderId);patch=data;
   }
  }
  await firestore.runTransaction(async tx=>{
   const snap=await tx.get(ref);if(!snap.exists)throw new HttpError(404,'Cylinder not found');
   tx.update(ref,{...patch,updatedAt:now(),updatedBy:user.uid});
   tx.create(firestore.collection('audit').doc(),{action:x.action==='note'?'shadecard-note':'update',type:'shadecards',recordId:String(x.id),by:user.uid,at:now()});
  });
  return json({ok:true});
 }catch(e){return handle(e)}
}
// Delete moves the row to the Recycle Bin (Settings); the shade card file stays on Drive.
export async function DELETE(req){
 try{
  sameOrigin(req);const user=await authorize(req,'products.write');await limitMutation(user,'shadecards-delete',60);
  const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
  const firestore=db();const ref=firestore.collection('shadecards').doc(String(id));
  await firestore.runTransaction(async tx=>{
   const snap=await tx.get(ref);if(!snap.exists)throw new HttpError(404,'Cylinder not found');
   const d=snap.data();
   binInTransaction(tx,firestore,{type:'shadecards',id,data:d,label:'Cylinder: '+(d.productName||id)+(d.code?' ('+d.code+')':''),user,at:now()});
   tx.delete(ref);
   tx.create(firestore.collection('audit').doc(),{action:'delete',type:'shadecards',recordId:String(id),by:user.uid,at:now()});
  });
  return json({ok:true});
 }catch(e){return handle(e)}
}
