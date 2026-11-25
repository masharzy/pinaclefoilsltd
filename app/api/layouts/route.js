import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {can} from '@/lib/permissions';
import {sanitizeLayout} from '@/lib/layout-render.mjs';
import {now} from '@/lib/helpers';
export const runtime='nodejs';

const TYPES=['bill','challan'];
const READERS=['bills.read','challans.read','bills.create','challans.create','settings.manage'];
const MAX_FONTS=12,MAX_FONT_CHARS=900000;

export async function GET(req){
 try{
  const user=await authorize(req);
  if(!READERS.some(p=>can(user,p)))throw new HttpError(403,'Insufficient permission');
  const [layouts,fonts]=await Promise.all([db().collection('layouts').get(),db().collection('layout_fonts').get()]);
  const out={bill:null,challan:null,updatedAt:{},fonts:fonts.docs.map(d=>({name:d.data().name,mime:d.data().mime,data:d.data().data}))};
  layouts.docs.forEach(d=>{
   if(!TYPES.includes(d.id))return;
   const data=d.data();
   try{out[d.id]=data.layoutJson?JSON.parse(data.layoutJson):(data.layout||null)}catch{out[d.id]=null}
   out.updatedAt[d.id]=data.updatedAt||'';
  });
  return json(out);
 }catch(e){return handle(e)}
}

export async function PUT(req){
 try{sameOrigin(req);const user=await authorize(req,'settings.manage');await limitMutation(user,'layout-save',60,3600000);
  const input=await body(req,950000);
  if(!TYPES.includes(input.type))throw new HttpError(400,'Choose bill or challan.');
  const ref=db().collection('layouts').doc(input.type);
  if(input.layout===null){
   await ref.delete();
   await db().collection('audit').add({action:'layout-reset',type:input.type,by:user.uid,at:now()});
   return json({ok:true,layout:null});
  }
  let layout;
  try{layout=sanitizeLayout(input.layout)}catch(e){throw new HttpError(400,e.message||'Layout is not valid.')}
  await ref.set({layoutJson:JSON.stringify(layout),updatedAt:now(),by:user.uid});
  await db().collection('audit').add({action:'layout-save',type:input.type,by:user.uid,at:now()});
  return json({ok:true,layout});
 }catch(e){return handle(e)}
}

export async function POST(req){
 try{sameOrigin(req);const user=await authorize(req,'settings.manage');await limitMutation(user,'layout-font',40,3600000);
  const input=await body(req,1300000);
  const name=String(input.name||'').replace(/[^\w .\-()]/g,'').trim().slice(0,60);
  if(!name)throw new HttpError(400,'Font needs a name.');
  const id=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'font';
  const ref=db().collection('layout_fonts').doc(id);
  if(input.action==='deleteFont'){await ref.delete();return json({ok:true})}
  if(input.action!=='font')throw new HttpError(400,'Invalid action');
  const data=String(input.data||'');
  if(!/^[A-Za-z0-9+/=]+$/.test(data)||data.length>MAX_FONT_CHARS)throw new HttpError(400,'Font file is too large (max about 650 KB) or not valid.');
  const mime=['font/ttf','font/otf','font/woff','font/woff2'].includes(input.mime)?input.mime:'font/ttf';
  const existing=await db().collection('layout_fonts').get();
  if(!existing.docs.some(d=>d.id===id)&&existing.size>=MAX_FONTS)throw new HttpError(400,'Font limit reached. Remove one first.');
  await ref.set({name,mime,data,by:user.uid,at:now()});
  return json({ok:true,name});
 }catch(e){return handle(e)}
}
