import {limitMutation} from '@/lib/rate-limit';
import {authAdmin,db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {PERMISSIONS,ROLE_PRESETS} from '@/lib/permissions';
export const runtime='nodejs';
export async function GET(req){try{await authorize(req,'staff.manage');const snap=await db().collection('staff').get();return json({items:snap.docs.map(x=>({uid:x.id,...x.data()}))})}catch(e){return handle(e)}}
export async function POST(req){
 try{sameOrigin(req);const user=await authorize(req,'staff.manage');await limitMutation(user,'staff-create',8,3600000);const x=await body(req);
  if(typeof x.email!=='string'||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x.email))throw new HttpError(400,'Valid email required');
  if(typeof x.password!=='string'||x.password.length<12)throw new HttpError(400,'Password must be 12+ characters');
  if(!ROLE_PRESETS[x.role]||x.role==='owner')throw new HttpError(400,'Invalid role');
  const allowed=(Array.isArray(x.permissions)?x.permissions:ROLE_PRESETS[x.role]).filter(p=>PERMISSIONS.includes(p)&&ROLE_PRESETS[x.role].includes(p));
  const account=await authAdmin().createUser({email:x.email,password:x.password,displayName:String(x.name||'').slice(0,80),disabled:false});
  try{await db().collection('staff').doc(account.uid).set({name:String(x.name||'').slice(0,80),email:x.email,role:x.role,permissions:allowed,active:true,createdAt:new Date().toISOString(),createdBy:user.uid});}
  catch(e){await authAdmin().deleteUser(account.uid);throw e}
  await db().collection('audit').add({action:'staff-created',uid:account.uid,by:user.uid,at:new Date().toISOString()});
  return json({uid:account.uid},201);
 }catch(e){return handle(e)}
}
