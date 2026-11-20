import {limitMutation} from '@/lib/rate-limit';
import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {makeBackup,previewBackup,restoreBackup} from '@/lib/backup';
export const runtime='nodejs';
export const maxDuration=60;
export async function GET(req){try{await authorize(req,'backups.manage');const snap=await db().collection('backups').orderBy('createdAt','desc').limit(50).get();return json({items:snap.docs.map(x=>({id:x.id,...x.data(),driveId:undefined}))})}catch(e){return handle(e)}}
export async function POST(req){
 try{sameOrigin(req);const user=await authorize(req,'backups.manage');await limitMutation(user,'backup-action',15,3600000);const x=await body(req);
  if(x.action==='backup')return json({backup:await makeBackup('manual')});
  if(x.action==='preview'){const p=await previewBackup(x.id);return json({createdAt:p.createdAt,counts:Object.fromEntries(Object.entries(p.collections).map(([k,v])=>[k,v.length]))})}
  if(x.action==='restore'){
   if(user.role!=='owner')throw new HttpError(403,'Only owner may restore');
   if(x.confirm!=='RESTORE')throw new HttpError(400,'Type RESTORE to confirm');
   return json(await restoreBackup(x.id));
  }
  throw new HttpError(400,'Unknown backup action');
 }catch(e){return handle(e)}
}
