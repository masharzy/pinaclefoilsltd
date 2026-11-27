import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {binInTransaction} from '@/lib/recycle';
import {txt,now} from '@/lib/helpers';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Named lists inside a company's Cylinder & Shade Card register (the workbook sheets, or any name the team likes).
// The built-in "All Years" list has no document of its own; a `default_<companyId>` document only stores its new name or that it was deleted.
const must=(v,m)=>{if(!v)throw new HttpError(400,m)};
const isDefault=id=>String(id).startsWith('default_');
const FOLDER_BIN_LIMIT=900_000;
export async function GET(req){
 try{{const u=await authorize(req,'products.read');if(u.role==='factory')throw new HttpError(403,'Insufficient permission')}
  const companyId=new URL(req.url).searchParams.get('companyId');
  const col=db().collection('shadefolders');
  const snap=await (companyId?col.where('companyId','==',String(companyId)):col).limit(3000).get();
  return json({items:snap.docs.map(d=>({id:d.id,...d.data()}))});
 }catch(e){return handle(e)}
}
export async function POST(req){
 try{sameOrigin(req);const user=await authorize(req,'products.write');if(user.role==='factory')throw new HttpError(403,'Insufficient permission');await limitMutation(user,'shadefolders-create',40);
  const x=await body(req);const name=txt(x.name,60);must(name,'Name required');must(x.companyId,'Company required');
  const firestore=db();
  if(!(await firestore.collection('companies').doc(String(x.companyId)).get()).exists)throw new HttpError(400,'Unknown company');
  const same=await firestore.collection('shadefolders').where('companyId','==',String(x.companyId)).get();
  if(same.docs.some(d=>String(d.data().name||'All Years').toLowerCase()===name.toLowerCase()&&!d.data().hidden))throw new HttpError(409,'A list with this name already exists.');
  const ref=await firestore.collection('shadefolders').add({companyId:String(x.companyId),name,createdAt:now(),createdBy:user.uid});
  return json({id:ref.id},201);
 }catch(e){return handle(e)}
}
export async function PATCH(req){
 try{sameOrigin(req);const user=await authorize(req,'products.write');if(user.role==='factory')throw new HttpError(403,'Insufficient permission');await limitMutation(user,'shadefolders-rename',40);
  const x=await body(req);const name=txt(x.name,60);must(x.id&&name,'Name required');
  const firestore=db();const ref=firestore.collection('shadefolders').doc(String(x.id));
  let companyId;
  if(isDefault(x.id))companyId=String(x.id).slice(8);
  else{const snap=await ref.get();if(!snap.exists)throw new HttpError(404,'List not found');companyId=snap.data().companyId}
  const same=await firestore.collection('shadefolders').where('companyId','==',companyId).get();
  if(same.docs.some(d=>d.id!==ref.id&&!d.data().hidden&&String(d.data().name||'All Years').toLowerCase()===name.toLowerCase()))throw new HttpError(409,'A list with this name already exists.');
  if(isDefault(x.id)){
   if(!(await firestore.collection('companies').doc(companyId).get()).exists)throw new HttpError(400,'Unknown company');
   await ref.set({companyId,isDefault:true,name,hidden:false,updatedAt:now(),updatedBy:user.uid},{merge:true});
  }else await ref.update({name,updatedAt:now(),updatedBy:user.uid});
  return json({ok:true});
 }catch(e){return handle(e)}
}
// Deleting a list moves it, with every cylinder in it, to the Recycle Bin as one item. The built-in list can be deleted too (hidden).
export async function DELETE(req){
 try{sameOrigin(req);const user=await authorize(req,'products.write');if(user.role==='factory')throw new HttpError(403,'Insufficient permission');await limitMutation(user,'shadefolders-delete',40);
  const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
  const firestore=db();const ref=firestore.collection('shadefolders').doc(String(id));
  if(isDefault(id)){
   const companyId=String(id).slice(8);
   const used=await firestore.collection('shadecards').where('companyId','==',companyId).where('folderId','==','').get();
   if(!used.empty)throw new HttpError(409,'All Years still has '+used.size+' cylinders. Move them to another list or delete them first.');
   await ref.set({companyId,isDefault:true,hidden:true,updatedAt:now(),updatedBy:user.uid},{merge:true});
   return json({ok:true});
  }
  const snap=await ref.get();if(!snap.exists)throw new HttpError(404,'List not found');
  const rows=await firestore.collection('shadecards').where('folderId','==',String(id)).get();
  const payload={folder:snap.data(),rows:rows.docs.map(d=>({id:d.id,...d.data()}))};
  const text=JSON.stringify(payload);
  if(text.length>FOLDER_BIN_LIMIT)throw new HttpError(409,'This list is too big to move to the Recycle Bin in one go ('+rows.size+' cylinders). Delete some of its cylinders first.');
  const at=now();
  await firestore.runTransaction(async tx=>{
   binInTransaction(tx,firestore,{type:'shadelists',id,data:payload,label:'List: '+(snap.data().name||id)+' ('+rows.size+' cylinders)',user,at});
   rows.docs.forEach(d=>tx.delete(d.ref));
   tx.delete(ref);
   tx.create(firestore.collection('audit').doc(),{action:'delete',type:'shadefolders',recordId:String(id),count:rows.size,by:user.uid,at});
  });
  return json({ok:true,count:rows.size});
 }catch(e){return handle(e)}
}
