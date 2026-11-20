import {db} from '@/lib/firebase-admin';import {authorize,handle,json,HttpError} from '@/lib/security';import {decryptField} from '@/lib/crypto';
export const runtime='nodejs';
export async function GET(req,{params}){
 try{
  const type=new URL(req.url).searchParams.get('type')==='challans'?'challans':'bills';
  await authorize(req,type==='bills'?'bills.read':'challans.read');
  const ref=await db().collection(type).doc((await params).id).get();if(!ref.exists)throw new HttpError(404,'Document not found');
  const record={id:ref.id,...ref.data()};
  const company=await db().collection('companies').doc(record.companyId).get();
  const settings=await db().collection('settings').doc('main').get();
  const c=company.exists?company.data():{};
  return json({record,type,company:{name:c.name||'',address:decryptField(c.addressEncrypted)},settings:settings.data()||{}});
 }catch(e){return handle(e)}
}
