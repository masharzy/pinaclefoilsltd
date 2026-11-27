import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {binInTransaction} from '@/lib/recycle';
import {txt,safeDate,now} from '@/lib/helpers';
import {canDeleteBills} from '@/lib/permissions';
import {convertRow} from '@/lib/shadecard-convert';
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Cylinder & Shade Card register: one row per cylinder, per company (the Cylinder List workbooks).
// A list either uses the standard columns, or its own columns (a sheet of the workbook): then every row keeps `cells`, one text per column.
const must=(v,m)=>{if(!v)throw new HttpError(400,m)};
const clean=x=>({
 productName:txt(x.productName,160),code:txt(x.code,60),bco:txt(x.bco,60),remakeBco:txt(x.remakeBco,60),
 date:safeDate(x.date)?x.date:'',remakeDate:safeDate(x.remakeDate)?x.remakeDate:'',approvedDate:safeDate(x.approvedDate)?x.approvedDate:'',
 width:txt(x.width,20),color:txt(x.color,20),ups:txt(x.ups,20),dar:txt(x.dar,80),maker:txt(x.maker,60),country:txt(x.country,60),remarks:txt(x.remarks,300)
});
const sigOf=folder=>Array.isArray(folder?.columns)&&folder.columns.length?folder.columns.join('\u0001'):'std';
// The row as it must be stored in another list: same data when the columns are the same, otherwise matched by column name (rest goes to the note).
function carry(src,from,to,id){
 if(sigOf(from)===sigOf(to))return {};
 const {fields,note}=convertRow(src,from,to);
 const data=to?.columns?.length?{cells:fields.cells.map(c=>String(c).slice(0,2000)),productName:txt(fields.productName,160)}:clean(fields);
 const merged=[src.note,note].filter(Boolean).join('\n').slice(0,3000);
 return {...data,note:merged};
}
// Returns the folder (null for the default list) after checking it belongs to the company.
async function folderOf(firestore,companyId,folderId){
 if(!folderId)return null;
 const f=await firestore.collection('shadefolders').doc(folderId).get();
 if(!f.exists||f.data().companyId!==String(companyId)||f.data().isDefault)throw new HttpError(400,'Unknown list');
 return f.data();
}
const cleanCells=(x,folder)=>{
 const n=folder.columns.length;
 must(Array.isArray(x.cells)&&x.cells.length<=n,'Invalid row');
 const cells=Array.from({length:n},(_,i)=>String(x.cells[i]??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').slice(0,2000));
 must(cells.some(c=>c.trim()),'Fill at least one column');
 const p=Number.isInteger(folder.prod)&&folder.prod>=0?cells[folder.prod]:'';
 return {cells,productName:txt(p,160)};
};
export async function GET(req){
 try{
  {const u=await authorize(req,'products.read');if(u.role==='factory')throw new HttpError(403,'Insufficient permission')}
  const companyId=new URL(req.url).searchParams.get('companyId');
  const col=db().collection('shadecards');
  const snap=await (companyId?col.where('companyId','==',String(companyId)):col).limit(8000).get();
  return json({items:snap.docs.map(d=>({id:d.id,...d.data()}))});
 }catch(e){return handle(e)}
}
export async function POST(req){
 try{
  sameOrigin(req);const user=await authorize(req,'products.write');if(user.role==='factory')throw new HttpError(403,'Insufficient permission');await limitMutation(user,'shadecards-create',60);
  const x=await body(req);const firestore=db();
  if(x.copyOf){
   const src=await firestore.collection('shadecards').doc(String(x.copyOf)).get();if(!src.exists)throw new HttpError(404,'Cylinder not found');
   const s=src.data();const folderId=txt(x.folderId,128);
   const [from,to]=await Promise.all([folderOf(firestore,s.companyId,s.folderId||''),folderOf(firestore,s.companyId,folderId)]);
   const conv=carry(s,from,to);
   const ref=firestore.collection('shadecards').doc();
   await firestore.runTransaction(async tx=>{
    const existing=await tx.get(firestore.collection('shadecards').where('companyId','==',s.companyId));
    const serial=existing.docs.reduce((m,d)=>Math.max(m,Number(d.data().serial)||0),0)+1;
    const {updatedAt:_a,updatedBy:_b,imported:_i,srcRow:_r,...rest}=s;
    const base=sigOf(from)===sigOf(to)?rest:Object.fromEntries(Object.entries(rest).filter(([k])=>!['cells','productName',...Object.keys(clean({}))].includes(k)));
    tx.create(ref,{...base,...conv,folderId,serial,filesFrom:s.filesFrom||src.id,createdAt:now(),createdBy:user.uid});
    tx.create(firestore.collection('audit').doc(),{action:'copy',type:'shadecards',recordId:ref.id,from:src.id,by:user.uid,at:now()});
   });
   return json({id:ref.id},201);
  }
  must(x.companyId,'Company required');
  if(!(await firestore.collection('companies').doc(String(x.companyId)).get()).exists)throw new HttpError(400,'Unknown company');
  const folderId=txt(x.folderId,128);const folder=await folderOf(firestore,x.companyId,folderId);
  const data=folder&&folder.columns?cleanCells(x,folder):clean(x);
  if(!folder||!folder.columns)must(data.productName,'Product name required');
  const ref=firestore.collection('shadecards').doc();
  await firestore.runTransaction(async tx=>{
   const existing=await tx.get(firestore.collection('shadecards').where('companyId','==',String(x.companyId)));
   const serial=existing.docs.reduce((m,d)=>Math.max(m,Number(d.data().serial)||0),0)+1;
   tx.create(ref,{...data,folderId,companyId:String(x.companyId),serial,note:'',createdAt:now(),createdBy:user.uid});
   tx.create(firestore.collection('audit').doc(),{action:'create',type:'shadecards',recordId:ref.id,by:user.uid,at:now()});
  });
  return json({id:ref.id},201);
 }catch(e){return handle(e)}
}
export async function PATCH(req){
 try{
  sameOrigin(req);const user=await authorize(req,'products.write');if(user.role==='factory')throw new HttpError(403,'Insufficient permission');await limitMutation(user,'shadecards-update',120);
  const x=await body(req);must(x.id,'ID required');
  const firestore=db();const ref=firestore.collection('shadecards').doc(String(x.id));
  const cur=await ref.get();if(!cur.exists)throw new HttpError(404,'Cylinder not found');const c=cur.data();
  let patch;
  if(x.action==='note'){
   const note=String(x.note??'').replace(/\r\n/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim();
   must(note.length<=3000,'A note can have at most 3000 characters');
   patch={note};
  }else if(x.action==='move'){
   const folderId=txt(x.folderId,128);
   const [from,to]=await Promise.all([folderOf(firestore,c.companyId,c.folderId||''),folderOf(firestore,c.companyId,folderId)]);
   const conv=carry(c,from,to);
   // A list with other columns gets the row rewritten (old fields dropped); the same shape only changes the list.
   if(Object.keys(conv).length){
    const {updatedAt:_a,updatedBy:_b,cells:_c,productName:_p,...rest}=c;
    const base=Object.fromEntries(Object.entries(rest).filter(([k])=>!Object.keys(clean({})).includes(k)));
    await firestore.runTransaction(async tx=>{const snap=await tx.get(ref);if(!snap.exists)throw new HttpError(404,'Cylinder not found');tx.set(ref,{...base,...conv,folderId,updatedAt:now(),updatedBy:user.uid});tx.create(firestore.collection('audit').doc(),{action:'move',type:'shadecards',recordId:String(x.id),by:user.uid,at:now()})});
    return json({ok:true});
   }
   patch={folderId};
  }else{
   const folder=await folderOf(firestore,c.companyId,c.folderId||'');
   if(folder&&folder.columns)patch=cleanCells(x,folder);
   else{patch=clean(x);must(patch.productName,'Product name required')}
  }
  await firestore.runTransaction(async tx=>{
   const snap=await tx.get(ref);if(!snap.exists)throw new HttpError(404,'Cylinder not found');
   tx.update(ref,{...patch,updatedAt:now(),updatedBy:user.uid});
   tx.create(firestore.collection('audit').doc(),{action:x.action==='note'?'shadecard-note':'update',type:'shadecards',recordId:String(x.id),by:user.uid,at:now()});
  });
  return json({ok:true});
 }catch(e){return handle(e)}
}
// Delete moves the row to the Recycle Bin (Settings); the shade card file stays on Drive.
export async function DELETE(req){
 try{
  sameOrigin(req);const user=await authorize(req,'products.write');if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can delete.');await limitMutation(user,'shadecards-delete',60);
  const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
  const firestore=db();const ref=firestore.collection('shadecards').doc(String(id));
  await firestore.runTransaction(async tx=>{
   const snap=await tx.get(ref);if(!snap.exists)throw new HttpError(404,'Cylinder not found');
   const d=snap.data();
   binInTransaction(tx,firestore,{type:'shadecards',id,data:d,label:'Cylinder: '+(d.productName||id)+(d.code?' ('+d.code+')':''),user,at:now()});
   tx.delete(ref);
   tx.create(firestore.collection('audit').doc(),{action:'delete',type:'shadecards',recordId:String(id),by:user.uid,at:now()});
  });
  return json({ok:true});
 }catch(e){return handle(e)}
}
