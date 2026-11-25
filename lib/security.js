import { authAdmin, db, appCheckAdmin } from './firebase-admin.js';
import { can } from './permissions.js';
import {cleanEmail,inviteKey,isVerifiedGoogleIdentity,canBootstrapOwner} from './staff-invites.js';
export class HttpError extends Error {constructor(status,message){super(message);this.status=status}}
const bad=(s,m)=>{throw new HttpError(s,m)};
export async function authorize(req, permission){
 const header=req.headers.get('authorization')||'';
 const bearer=header.startsWith('Bearer ');
 const cookiePair=(req.headers.get('cookie')||'').split(';').map(v=>v.trim()).find(v=>v.startsWith('__Host-pf_session=')||v.startsWith('pf_session='));
 const sessionCookie=cookiePair?decodeURIComponent(cookiePair.slice(cookiePair.indexOf('=')+1)):'';
 if(!bearer&&!sessionCookie)bad(401,'Sign in required');
 // A cookie cannot be used to mutate records from a cross-origin form.
 if(!bearer&&!['GET','HEAD','OPTIONS'].includes(req.method)){
   const origin=req.headers.get('origin');
   if(origin!==new URL(req.url).origin||req.headers.get('x-pf-request')!=='1')bad(403,'Cross-site request denied');
 }
 if(process.env.APP_CHECK_ENFORCE==='1'){
   const token=req.headers.get('x-firebase-appcheck');
   if(!token)bad(403,'App Check token required');
   try{await appCheckAdmin().verifyToken(token)}catch{bad(403,'Invalid App Check token')}
 }
 let decoded;
 try{decoded=bearer?await authAdmin().verifyIdToken(header.slice(7),true):await authAdmin().verifySessionCookie(sessionCookie,true)}catch(error){
  const code=String(error?.code||'unknown');
  // Never log identity tokens, raw credentials, or request Authorization headers.
  console.error('firebase-id-token-verification', {
    code,
    name:String(error?.name||'unknown'),
    reason:String(error?.message||'').replace(/eyJ[A-Za-z0-9._-]{30,}/g,'[redacted-token]').replace(/-----BEGIN[\s\S]*?-----END [^-]+-----/g,'[redacted-key]').slice(0,260)
  });
  if(['auth/id-token-expired','auth/id-token-revoked','auth/session-cookie-expired','auth/session-cookie-revoked'].includes(code))bad(401,'Session expired. Sign in again.');
  if(code==='auth/invalid-id-token'||code==='auth/project-id-mismatch'||code==='auth/argument-error')bad(401,'Invalid authentication token or Firebase project mismatch');
  bad(503,'Server authentication could not be verified. Please contact an administrator.');
 }
 if(!isVerifiedGoogleIdentity(decoded))bad(403,'Verified Google sign-in required');
 const firestore=db();const staffRef=firestore.collection('staff').doc(decoded.uid);
 let snap=await staffRef.get();
 // A server-configured, verified Google email may claim the initial owner account ONCE.
 // This does not authorize any other email; all later users still need invitations.
 if(!snap.exists){
  const email=cleanEmail(decoded.email);
  const inviteRef=firestore.collection('staff_invites').doc(inviteKey(email));
  const initialOwner=canBootstrapOwner(decoded,process.env.BOOTSTRAP_ADMIN_EMAIL);
  const ownerMarker=firestore.collection('_system').doc('first_owner_bootstrap');
  try{await firestore.runTransaction(async tx=>{
    const current=await tx.get(staffRef);
    if(current.exists)return;
    const invitation=await tx.get(inviteRef);
    const now=new Date().toISOString();
    if(invitation.exists && invitation.data().status==='pending' && cleanEmail(invitation.data().email)===email && invitation.data().active===true){
      const i=invitation.data();
      tx.create(staffRef,{name:i.name||decoded.name||email,email,role:i.role,permissions:i.permissions||[],active:true,createdAt:now,createdBy:i.createdBy,claimedAt:now,loginProvider:'google.com'});
      tx.delete(inviteRef);
      tx.create(firestore.collection('audit').doc(),{action:'staff-invitation-claimed',uid:decoded.uid,email,at:now});
      return;
    }
    if(!initialOwner)throw new HttpError(403,'Staff access not granted');
    const marker=await tx.get(ownerMarker);
    if(marker.exists)throw new HttpError(403,'Staff access not granted');
    tx.create(staffRef,{name:decoded.name||'Owner',email,role:'owner',permissions:[],active:true,createdAt:now,createdBy:'verified-email-bootstrap',claimedAt:now,loginProvider:'google.com'});
    tx.create(ownerMarker,{uid:decoded.uid,email,createdAt:now});
    tx.create(firestore.collection('audit').doc(),{action:'initial-owner-bootstrap',uid:decoded.uid,email,at:now});
  })}catch(e){if(e instanceof HttpError)throw e;throw new HttpError(403,'Staff access not granted')}
  snap=await staffRef.get();
 }
 if(!snap.exists)bad(403,'Staff access not granted');
 const user={uid:decoded.uid,...snap.data()};
 if(cleanEmail(user.email)!==cleanEmail(decoded.email))bad(403,'Account email mismatch');
 if(user.active!==true)bad(403,'Account inactive');
 if(permission&&!can(user,permission))bad(403,'Insufficient permission');
 return user;
}
export function handle(error){
 if(error instanceof HttpError)return Response.json({error:error.message},{status:error.status});
 if(error?.name==='ZodError')return Response.json({error:'Invalid fields',details:error.issues?.map(e=>({field:e.path?.join('.'),message:e.message}))},{status:400});
 console.error('API error',error?.message||error);
 return Response.json({error:'Request failed'},{status:500});
}
export function json(data,status=200){return Response.json(data,{status,headers:{'Cache-Control':'no-store'}})}
export async function body(req,max=128000){const len=Number(req.headers.get("content-length")||0);if(len>max)throw new HttpError(413,'Body too large');return await req.json().catch(()=>{throw new HttpError(400,'Invalid JSON')})}
export function sameOrigin(req){const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)throw new HttpError(403,'Invalid request origin')}
