import {db} from '@/lib/firebase-admin';
import {authorize,handle,HttpError,sameOrigin} from '@/lib/security';import {limitMutation} from '@/lib/rate-limit';
import {downloadDriveFile} from '@/lib/drive';import {binInTransaction} from '@/lib/recycle';import {decryptBytes} from '@/lib/crypto';
export const runtime='nodejs';
export async function GET(req,{params}){
 try{await authorize(req,'documents.read');const snap=await db().collection('documents').doc((await params).id).get();
  if(!snap.exists)throw new HttpError(404,'File not found');
  const m=snap.data();const archive=await downloadDriveFile(m.driveId);const buffer=m.encrypted===true?decryptBytes(archive):archive;
  return new Response(buffer,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(m.name)}`,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
 }catch(e){return handle(e)}
}

// Moves the file record to the Recycle Bin. The Drive file stays until it is deleted forever from the bin.
export async function DELETE(req,{params}){
 try{sameOrigin(req);const user=await authorize(req,'documents.write');await limitMutation(user,'documents-delete',30,3600000);
  const id=(await params).id;const firestore=db();const ref=firestore.collection('documents').doc(id);const snap=await ref.get();
  if(!snap.exists)throw new HttpError(404,'File not found');
  const m=snap.data();
  await firestore.runTransaction(async tx=>{binInTransaction(tx,firestore,{type:'documents',id,data:m,label:'File: '+(m.name||id),user,at:new Date().toISOString()});tx.delete(ref)});
  await firestore.collection('audit').add({action:'document-delete',documentId:id,name:m.name,category:m.category||'',refType:m.refType||'',refId:m.refId||'',companyId:m.companyId||'',by:user.uid,at:new Date().toISOString()});
  return Response.json({ok:true});
 }catch(e){return handle(e)}
}
