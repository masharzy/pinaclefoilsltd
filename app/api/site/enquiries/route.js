import {createHash} from 'node:crypto';
import {db} from '@/lib/firebase-admin';
import {FieldValue} from 'firebase-admin/firestore';
export const runtime='nodejs';
const trim=(value,max)=>String(value||'').trim().slice(0,max);
function error(status,message){return Response.json({error:message},{status})}
export async function POST(req){
  const origin=req.headers.get('origin');
  const host=req.headers.get('x-forwarded-host')||req.headers.get('host');
  if(origin){
    try{if(new URL(origin).host!==host)return error(403,'Invalid origin')}catch{return error(403,'Invalid origin')}
  }
  if(!req.headers.get('content-type')?.includes('application/json'))return error(415,'JSON required');
  if(Number(req.headers.get('content-length')||0)>16000)return error(413,'Too large');
  try{
    const p=await req.json();
    if(trim(p.web,100))return Response.json({ok:true},{status:201});
    const name=trim(p.name,100),company=trim(p.company,140),contact=trim(p.contact,180),productType=trim(p.productType,140),message=trim(p.message,4000);
    if(!name||!message||!contact || !(contact.includes('@')||/[0-9]{7,}/.test(contact.replace(/\D/g,''))))return error(400,'Please complete the required fields');
    const ip=trim(req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')||'unknown',150).split(',')[0];
    const hour=Math.floor(Date.now()/3600000);
    const ipHash=createHash('sha256').update(ip+':'+String(process.env.ENQUIRY_IP_SALT||'public')+':'+hour).digest('hex');
    const store=db(); const limitRef=store.collection('_rateLimits').doc('enquiry_'+ipHash);
    await store.runTransaction(async t=>{
      const snap=await t.get(limitRef);const used=Number(snap.data()?.count||0);
      if(used>=5)throw Object.assign(new Error('rate limit'),{status:429});
      t.set(limitRef,{count:used+1,expiresAt:new Date((hour+2)*3600000)});
    });
    await store.collection('enquiries').add({name,company,contact,productType,message,status:'new',source:'website',ipHash,createdAt:FieldValue.serverTimestamp()});
    return Response.json({ok:true},{status:201});
  }catch(err){
    if(err?.status===429)return error(429,'Too many enquiries. Please try again later');
    return error(503,'Unable to submit enquiry right now');
  }
}
