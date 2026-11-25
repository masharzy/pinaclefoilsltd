import {db} from '@/lib/firebase-admin';
import {authorize,handle,HttpError,sameOrigin} from '@/lib/security';import {limitMutation} from '@/lib/rate-limit';
import {downloadDriveFile,deleteDriveFile} from '@/lib/drive';import {decryptBytes} from '@/lib/crypto';
export const runtime='nodejs';
export async function GET(req,{params}){
 try{await authorize(req,'documents.read');const snap=await db().collection('documents').doc((await params).id).get();
  if(!snap.exists)throw new HttpError(404,'File not found');
  const m=snap.data();const archive=await downloadDriveFile(m.driveId);const buffer=m.encrypted===true?decryptBytes(archive):archive;
  return new Response(buffer,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(m.name)}`,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
 }catch(e){return handle(e)}
}

// Removes the file from the app and from Google Drive. A record of who removed what stays in the audit log.
export async function DELETE(req,{params}){
 try{sameOrigin(req);const user=await authorize(req,'documents.write');await limitMutation(user,'documents-delete',30,3600000);
  const id=(await params).id;const ref=db().collection('documents').doc(id);const snap=await ref.get();
  if(!snap.exists)throw new HttpError(404,'File not found');
  const m=snap.data();
  if(m.driveId){try{await deleteDriveFile(m.driveId)}catch(e){const code=e?.code||e?.status||e?.response?.status;if(code!==404)throw new HttpError(502,'Could not remove the file from Google Drive. Nothing was deleted.')}}
  await ref.delete();
  await db().collection('audit').add({action:'document-delete',documentId:id,name:m.name,category:m.category||'',refType:m.refType||'',refId:m.refId||'',companyId:m.companyId||'',by:user.uid,at:new Date().toISOString()});
  return Response.json({ok:true});
 }catch(e){return handle(e)}
}
