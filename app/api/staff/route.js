import {limitMutation} from '@/lib/rate-limit';
import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {PERMISSIONS,ROLE_PRESETS} from '@/lib/permissions';
import {cleanEmail,inviteKey} from '@/lib/staff-invites';
export const runtime='nodejs';
export async function GET(req){try{await authorize(req,'staff.manage');const [staff,invites]=await Promise.all([db().collection('staff').get(),db().collection('staff_invites').get()]);return json({items:[...staff.docs.map(x=>({uid:x.id,...x.data()})),...invites.docs.map(x=>({uid:'invite:'+x.id,...x.data(),pending:true}))]})}catch(e){return handle(e)}}
export async function POST(req){try{
 sameOrigin(req);const user=await authorize(req,'staff.manage');await limitMutation(user,'staff-create',8,3600000);
 const x=await body(req);const email=cleanEmail(x.email);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw new HttpError(400,'Valid Google account email required');
 if(!ROLE_PRESETS[x.role]||x.role==='owner')throw new HttpError(400,'Invalid role');
 const allowed=(Array.isArray(x.permissions)?x.permissions:ROLE_PRESETS[x.role]).filter(p=>PERMISSIONS.includes(p)&&ROLE_PRESETS[x.role].includes(p));
 const existing=await db().collection('staff').where('email','==',email).limit(1).get();if(!existing.empty)throw new HttpError(409,'This staff account already exists');
 const ref=db().collection('staff_invites').doc(inviteKey(email));
 try{await ref.create({name:String(x.name||'').slice(0,80),email,role:x.role,permissions:allowed,active:true,status:'pending',createdAt:new Date().toISOString(),createdBy:user.uid})}catch(e){if(e.code===6||String(e.message).includes('ALREADY_EXISTS'))throw new HttpError(409,'Invitation already pending');throw e}
 await db().collection('audit').add({action:'staff-invited',email,by:user.uid,at:new Date().toISOString()});
 return json({ok:true,invitedEmail:email},201)
}catch(e){return handle(e)}}
