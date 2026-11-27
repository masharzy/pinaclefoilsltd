import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {txt,now} from '@/lib/helpers';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Named lists inside a company's Cylinder & Shade Card register (the workbook tabs: 2017, Earlier, any name the team likes).
const must=(v,m)=>{if(!v)throw new HttpError(400,m)};
export async function GET(req){
 try{await authorize(req,'products.read');
  const snap=await db().collection('shadefolders').limit(2000).get();
  return json({items:snap.docs.map(d=>({id:d.id,...d.data()}))});
 }catch(e){return handle(e)}
}
export async function POST(req){
 try{sameOrigin(req);const user=await authorize(req,'products.write');await limitMutation(user,'shadefolders-create',40);
  const x=await body(req);const name=txt(x.name,60);must(name,'Name required');must(x.companyId,'Company required');
  const firestore=db();
  if(!(await firestore.collection('companies').doc(String(x.companyId)).get()).exists)throw new HttpError(400,'Unknown company');
  const same=await firestore.collection('shadefolders').where('companyId','==',String(x.companyId)).get();
  if(same.docs.some(d=>String(d.data().name).toLowerCase()===name.toLowerCase()))throw new HttpError(409,'A list with this name already exists.');
  if(name.toLowerCase()==='all years')throw new HttpError(409,'All Years already exists.');
  const ref=await firestore.collection('shadefolders').add({companyId:String(x.companyId),name,createdAt:now(),createdBy:user.uid});
  return json({id:ref.id},201);
 }catch(e){return handle(e)}
}
export async function PATCH(req){
 try{sameOrigin(req);const user=await authorize(req,'products.write');await limitMutation(user,'shadefolders-rename',40);
  const x=await body(req);const name=txt(x.name,60);must(x.id&&name,'Name required');
  const ref=db().collection('shadefolders').doc(String(x.id));const snap=await ref.get();if(!snap.exists)throw new HttpError(404,'List not found');
  const same=await db().collection('shadefolders').where('companyId','==',snap.data().companyId).get();
  if(same.docs.some(d=>d.id!==ref.id&&String(d.data().name).toLowerCase()===name.toLowerCase()))throw new HttpError(409,'A list with this name already exists.');
  await ref.update({name,updatedAt:now(),updatedBy:user.uid});return json({ok:true});
 }catch(e){return handle(e)}
}
export async function DELETE(req){
 try{sameOrigin(req);const user=await authorize(req,'products.write');await limitMutation(user,'shadefolders-delete',40);
  const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
  const firestore=db();const ref=firestore.collection('shadefolders').doc(String(id));const snap=await ref.get();if(!snap.exists)throw new HttpError(404,'List not found');
  const used=await firestore.collection('shadecards').where('folderId','==',String(id)).limit(1).get();
  if(!used.empty)throw new HttpError(409,'This list still has cylinders. Move or delete them first.');
  await ref.delete();return json({ok:true});
 }catch(e){return handle(e)}
}
