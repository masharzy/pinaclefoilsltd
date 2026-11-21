import {authAdmin} from '@/lib/firebase-admin';
import {authorize,handle,sameOrigin,HttpError,json} from '@/lib/security';
export const runtime='nodejs';
const DURATION=5*24*60*60*1000;
const cookieName=process.env.NODE_ENV==='production'?'__Host-pf_session':'pf_session';
function cookie(value,seconds){return cookieName+'='+encodeURIComponent(value)+'; Path=/; HttpOnly; SameSite=Lax; '+(process.env.NODE_ENV==='production'?'Secure; ':'')+'Max-Age='+seconds}
export async function GET(req){try{const user=await authorize(req);return json({user})}catch(e){return handle(e)}}
export async function POST(req){try{
 sameOrigin(req);
 const user=await authorize(req);
 const bearer=req.headers.get('authorization')||'';
 if(!bearer.startsWith('Bearer '))throw new HttpError(401,'Fresh Google sign-in required to establish a session');
 const token=bearer.slice(7);
 const decoded=await authAdmin().verifyIdToken(token,true);
 if(Date.now()-Number(decoded.auth_time||0)*1000>5*60*1000){return json({ok:false,reason:'Recent sign-in required for a new cookie'})}
 const session=await authAdmin().createSessionCookie(token,{expiresIn:DURATION});
 const response=Response.json({ok:true,role:user.role},{headers:{'Cache-Control':'no-store'}});
 response.headers.append('Set-Cookie',cookie(session,Math.floor(DURATION/1000)));
 return response;
 }catch(e){return handle(e)}}
export async function DELETE(req){try{sameOrigin(req);const response=Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
 response.headers.append('Set-Cookie',cookie('',0));return response;
 }catch(e){return handle(e)}}
