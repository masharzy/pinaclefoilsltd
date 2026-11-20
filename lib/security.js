import { authAdmin, db, appCheckAdmin } from './firebase-admin.js';
import { can } from './permissions.js';
export class HttpError extends Error {constructor(status,message){super(message);this.status=status}}
const bad=(s,m)=>{throw new HttpError(s,m)};
export async function authorize(req, permission){
 const header = req.headers.get('authorization') || '';
 if (!header.startsWith('Bearer ')) bad(401,'Sign in required');
 if(process.env.APP_CHECK_ENFORCE==='1') {
   const token = req.headers.get('x-firebase-appcheck');
   if(!token) bad(403,'App Check token required');
   try { await appCheckAdmin().verifyToken(token); } catch {bad(403,'Invalid App Check token')}
 }
 let decoded;
 try {decoded=await authAdmin().verifyIdToken(header.slice(7), true)} catch {bad(401,'Session expired')}
 const snap=await db().collection('staff').doc(decoded.uid).get();
 if(!snap.exists) bad(403,'Staff access not granted');
 const user={uid:decoded.uid,...snap.data()};
 if(user.active!==true) bad(403,'Account inactive');
 if(permission && !can(user,permission)) bad(403,'Insufficient permission');
 return user;
}
export function handle(error){
 if(error instanceof HttpError)return Response.json({error:error.message},{status:error.status});
 if(error?.name==='ZodError')return Response.json({error:'Invalid fields',details:error.issues?.map(e=>({field:e.path?.join('.'),message:e.message}))},{status:400});
 console.error('API error',error?.message || error);
 return Response.json({error:'Request failed'},{status:500});
}
export function json(data,status=200){return Response.json(data,{status,headers:{'Cache-Control':'no-store'}})}
export async function body(req){
 const len=Number(req.headers.get('content-length')||0);
 if(len>128000)throw new HttpError(413,'Body too large');
 return await req.json().catch(()=>{throw new HttpError(400,'Invalid JSON')});
}
export function sameOrigin(req){
 const origin=req.headers.get('origin');
 if(origin && origin!==new URL(req.url).origin) throw new HttpError(403,'Invalid request origin');
}
