import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {canDeleteBills} from '@/lib/permissions';
import {BIN_TYPES} from '@/lib/recycle';
import {normalizeBillNumber,originalSerialExists,serialQuery} from '@/lib/document-serial.mjs';
import {deleteDriveFile} from '@/lib/drive';
import {now} from '@/lib/helpers';
export const runtime='nodejs';
export const dynamic='force-dynamic';
async function admin(req){
 const user=await authorize(req);
 if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can use the Recycle Bin.');
 return user;
}
export async function GET(req){
 try{
  await admin(req);
  const snap=await db().collection('trash').orderBy('deletedAt','desc').limit(500).get();
  return json({items:snap.docs.map(d=>{const x=d.data();return {id:d.id,type:x.type,typeLabel:BIN_TYPES[x.type]||x.type,label:x.label,deletedAt:x.deletedAt,deletedBy:x.deletedByName||''}})});
 }catch(e){return handle(e)}
}
// POST {id} restores; DELETE ?id= removes forever.
export async function POST(req){
 try{
  sameOrigin(req);const user=await admin(req);await limitMutation(user,'recycle-restore',60,3600000);
  const input=await body(req);const id=String(input.id||'');if(!id)throw new HttpError(400,'ID required');
  const firestore=db();const binRef=firestore.collection('trash').doc(id);
  const snap=await binRef.get();if(!snap.exists)throw new HttpError(404,'Item is not in the Recycle Bin');
  const item=snap.data();if(!BIN_TYPES[item.type])throw new HttpError(400,'Unknown item type');
  const data=JSON.parse(item.data);const target=firestore.collection(item.type).doc(item.recordId);
  if(item.type==='shadelists'){
   const c=await firestore.collection('companies').doc(String(data.folder.companyId||'')).get();
   if(!c.exists)throw new HttpError(409,'The company of this list was deleted. Restore the company first.');
   if((await firestore.collection('shadefolders').doc(item.recordId).get()).exists)throw new HttpError(409,'This list already exists.');
   const writer=firestore.bulkWriter();
   writer.set(firestore.collection('shadefolders').doc(item.recordId),data.folder);
   data.rows.forEach(({id,...r})=>writer.set(firestore.collection('shadecards').doc(id),r));
   writer.delete(binRef);
   await writer.close();
   await firestore.collection('audit').add({action:'restore',type:'shadelists',recordId:item.recordId,count:data.rows.length,at:now(),by:user.uid});
   return json({ok:true});
  }
  if(item.type==='bills'||item.type==='challans'){
   const field=item.type==='bills'?'billNo':'challanNo';
   if(data.duplicated!==true&&originalSerialExists(await serialQuery(firestore.collection(item.type),item.type,data[field]).get()))
    throw new HttpError(409,(item.type==='bills'?'Bill':'Challan')+' number '+data[field]+' is already used by another record. Nothing was restored.');
  }
  if(item.type==='shadecards'&&data.folderId&&!(await firestore.collection('shadefolders').doc(data.folderId).get()).exists)
   throw new HttpError(409,'The list of this cylinder was deleted. Restore the list first.');
  if(item.type==='bills'||item.type==='challans'||item.type==='cylinders'||item.type==='shadecards'){
   const c=await firestore.collection('companies').doc(String(data.companyId||'')).get();
   if(data.companyId&&!c.exists)throw new HttpError(409,'The company of this record was deleted. Restore the company first.');
  }
  await firestore.runTransaction(async tx=>{
   const [t,b]=await Promise.all([tx.get(target),tx.get(binRef)]);
   if(!b.exists)throw new HttpError(404,'Item is not in the Recycle Bin');
   if(t.exists)throw new HttpError(409,'This record already exists.');
   tx.set(target,data);tx.delete(binRef);
   tx.create(firestore.collection('audit').doc(),{action:'restore',type:item.type,recordId:item.recordId,at:now(),by:user.uid});
  });
  return json({ok:true});
 }catch(e){return handle(e)}
}
export async function DELETE(req){
 try{
  sameOrigin(req);const user=await admin(req);await limitMutation(user,'recycle-purge',60,3600000);
  const id=String(new URL(req.url).searchParams.get('id')||'');if(!id)throw new HttpError(400,'ID required');
  const firestore=db();const ref=firestore.collection('trash').doc(id);const snap=await ref.get();
  if(!snap.exists)throw new HttpError(404,'Item is not in the Recycle Bin');
  const item=snap.data();
  if(item.type==='documents'){
   const m=JSON.parse(item.data);
   if(m.driveId){try{await deleteDriveFile(m.driveId)}catch(e){const code=e?.code||e?.status||e?.response?.status;if(code!==404)throw new HttpError(502,'Could not remove the file from Google Drive. Nothing was deleted.')}}
  }
  await ref.delete();
  await firestore.collection('audit').add({action:'purge',type:item.type,recordId:item.recordId,label:item.label||'',at:now(),by:user.uid});
  return json({ok:true});
 }catch(e){return handle(e)}
}
