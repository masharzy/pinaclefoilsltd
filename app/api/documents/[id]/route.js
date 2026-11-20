import {db} from '@/lib/firebase-admin';
import {authorize,handle,HttpError} from '@/lib/security';
import {downloadDriveFile} from '@/lib/drive';import {decryptBytes} from '@/lib/crypto';
export const runtime='nodejs';
export async function GET(req,{params}){
 try{await authorize(req,'documents.read');const snap=await db().collection('documents').doc((await params).id).get();
  if(!snap.exists)throw new HttpError(404,'File not found');
  const m=snap.data();const archive=await downloadDriveFile(m.driveId);const buffer=m.encrypted===true?decryptBytes(archive):archive;
  return new Response(buffer,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(m.name)}`,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store'}});
 }catch(e){return handle(e)}
}
