import {authorize,handle,body,json,sameOrigin} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
export const runtime='nodejs';
const clean=v=>String(v||'').replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,'[email]').replace(/eyJ[A-Za-z0-9._-]{30,}/g,'[token]').slice(0,300);
export async function POST(req){
 try{
  sameOrigin(req);
  const user=await authorize(req);
  await limitMutation(user,'portal-client-errors',20,3600000);
  const x=await body(req);
  const screen=clean(x.screen).replace(/[^a-z0-9 &/-]/gi,'').slice(0,70);
  console.error('portal-client-error',{uid:user.uid,screen,kind:clean(x.kind).slice(0,20),message:clean(x.message)});
  return json({ok:true});
 }catch(e){return handle(e)}
}
