import {limitMutation} from '@/lib/rate-limit';
import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,HttpError,sameOrigin} from '@/lib/security';
import {uploadToDrive,folderFor} from '@/lib/drive';import {encryptBytes} from '@/lib/crypto';
import {txt,now} from '@/lib/helpers';
export const runtime='nodejs';
const ACCEPT=new Map([['pdf','application/pdf'],['png','image/png'],['jpg','image/jpeg'],['jpeg','image/jpeg'],['webp','image/webp'],['xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],['docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],['csv','text/csv']]);
function magic(buf,extension){
 if(extension==='pdf')return buf.subarray(0,5).toString()==='%PDF-';
 if(extension==='png')return buf.subarray(0,8).toString('hex')==='89504e470d0a1a0a';
 if(['jpeg','jpg'].includes(extension))return buf.subarray(0,3).toString('hex')==='ffd8ff';
 if(extension==='webp')return buf.subarray(0,4).toString()==='RIFF'&&buf.subarray(8,12).toString()==='WEBP';
 if(['xlsx','docx'].includes(extension))return buf.subarray(0,4).toString('hex')==='504b0304';
 if(extension==='csv')return !buf.includes(0);
 return false;
}
export async function GET(req){try{await authorize(req,'documents.read');const refType=new URL(req.url).searchParams.get('refType');if(refType==='shadecards'){const cid=new URL(req.url).searchParams.get('companyId');const base=db().collection('documents').where('refType','==','shadecards');const found=await (cid?base.where('companyId','==',String(cid)):base).limit(5000).get();return json({items:found.docs.map(d=>({id:d.id,...d.data(),driveId:undefined})).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))})}const snaps=await db().collection('documents').orderBy('createdAt','desc').limit(200).get();return json({items:snaps.docs.map(d=>({id:d.id,...d.data(),driveId:undefined}))})}catch(e){return handle(e)}}
export async function POST(req){
 try{sameOrigin(req);const u=await authorize(req,'documents.write');await limitMutation(u,'documents-upload',12,3600000);
  const size=Number(req.headers.get('content-length')||0);if(size>4_200_000)throw new HttpError(413,'Max 4MB per file on serverless upload');
  const form=await req.formData();const file=form.get('file');if(!file||typeof file.arrayBuffer!=='function')throw new HttpError(400,'File required');
  if(file.size<1||file.size>4_000_000)throw new HttpError(413,'File too large (4 MB max)');
  const safeName=String(file.name||'document').replace(/[^a-zA-Z0-9._ -]/g,'_').slice(0,120);
  const extension=safeName.split('.').pop().toLowerCase();const mime=ACCEPT.get(extension);
  if(!mime)throw new HttpError(400,'Unsupported file type');
  const buffer=Buffer.from(await file.arrayBuffer());if(!magic(buffer,extension))throw new HttpError(400,'File signature invalid');
  const companyId=txt(form.get('companyId'),128);if(companyId && !(await db().collection('companies').doc(companyId).get()).exists)throw new HttpError(400,'Unknown company');
  const refType=txt(form.get('refType'),20),refId=txt(form.get('refId'),128);
  if(refType||refId){
   if(!['bills','challans','shadecards'].includes(refType)||!refId)throw new HttpError(400,'Invalid document reference');
   await authorize(req,refType==='shadecards'?'products.read':refType+'.read');
   if(!(await db().collection(refType).doc(refId).get()).exists)throw new HttpError(400,'Unknown bill or challan');
  }
  const archive=encryptBytes(buffer);const upload=await uploadToDrive(`${Date.now()}-${safeName}.ferpfile`,'application/octet-stream',archive,await folderFor(refType==='bills'?'bills':refType==='challans'?'challans':'documents'));
  const metadata={name:safeName,driveId:upload.id,mimeType:mime,encrypted:true,size:file.size,companyId,category:txt(form.get('category'),60)||'other',...(refType?{refType,refId}:{}),createdAt:now(),createdBy:u.uid};
  const doc=await db().collection('documents').add(metadata);
  await db().collection('audit').add({action:'upload',documentId:doc.id,by:u.uid,at:now()});
  return json({id:doc.id,name:safeName},201);
 }catch(e){return handle(e)}
}
