import {limitMutation} from '@/lib/rate-limit';
import {authAdmin,db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {PERMISSIONS,ROLE_PRESETS} from '@/lib/permissions';
export const runtime='nodejs';
export async function PATCH(req,{params}){try{
 sameOrigin(req);const user=await authorize(req,'staff.manage');await limitMutation(user,'staff-update',20,3600000);const uid=(await params).uid;
 if(user.uid===uid)throw new HttpError(403,'Cannot change your own permissions');
 const isInvite=uid.startsWith('invite:');const ref=isInvite?db().collection('staff_invites').doc(uid.slice(7)):db().collection('staff').doc(uid);
 const snap=await ref.get();if(!snap.exists)throw new HttpError(404,'Staff not found');if(snap.data().role==='owner')throw new HttpError(403,'Cannot change owner');
 const x=await body(req);if(!ROLE_PRESETS[x.role]||x.role==='owner')throw new HttpError(400,'Invalid role');
 const permissions=(Array.isArray(x.permissions)?x.permissions:ROLE_PRESETS[x.role]).filter(p=>PERMISSIONS.includes(p)&&ROLE_PRESETS[x.role].includes(p));
 if(isInvite){if(x.active!==true){await ref.delete()}else{await ref.update({role:x.role,permissions,active:true,updatedAt:new Date().toISOString(),updatedBy:user.uid})}}
 else{await ref.update({role:x.role,permissions,active:x.active===true,updatedAt:new Date().toISOString(),updatedBy:user.uid});await authAdmin().updateUser(uid,{disabled:x.active!==true});await authAdmin().revokeRefreshTokens(uid)}
 await db().collection('audit').add({action:isInvite?'staff-invitation-updated':'staff-updated',uid,by:user.uid,at:new Date().toISOString()});return json({ok:true})
}catch(e){return handle(e)}}
