import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {canDeleteBills} from '@/lib/permissions';
import {IMPORTS} from '@/data/cylinder-import/index.js';
import {now} from '@/lib/helpers';
export const runtime='nodejs';
export const maxDuration=60;
// One-time load of the Cylinder List workbooks: every sheet becomes a list of the company, keeping the sheet's own columns.
// POST {key}            loads one company (refused if it was loaded before)
// POST {key,remove:true} removes what that load created
export async function GET(req){
 try{const user=await authorize(req);if(!canDeleteBills(user))throw new HttpError(403,'Owner or Administrator only.');
  return json({keys:Object.keys(IMPORTS)});
 }catch(e){return handle(e)}
}
export async function POST(req){
 try{
  sameOrigin(req);const user=await authorize(req);
  if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can import.');
  await limitMutation(user,'shadecards-import',60,3600000);
  const x=await body(req);
  if(x.fixHeaders){
   // One-off: "Shade Card Apprv. Date" → "Shade Card Approved Date" in every list of every company.
   const rx=/^shade\s*card\s*apprv\.?\s*date$/i;const fb=db();let n=0;
   const snap=await fb.collection('shadefolders').limit(3000).get();
   for(const d of snap.docs){const c=d.data().columns;if(!Array.isArray(c)||!c.some(h=>rx.test(String(h).trim())))continue;await d.ref.update({columns:c.map(h=>rx.test(String(h).trim())?'Shade Card Approved Date':h)});n++}
   return json({renamedLists:n});
  }
  const key=String(x.key||'');
  const load=IMPORTS[key];if(!load)throw new HttpError(400,'Unknown import');
  const data=(await load()).default;
  const firestore=db();
  if((await firestore.collection('companies').doc(data.companyId).get()).exists===false)throw new HttpError(409,'The company no longer exists.');
  const prefix='imp-'+key+'-';
  if(x.remove){
   const writer=firestore.bulkWriter();let n=0;
   const rows=await firestore.collection('shadecards').where('companyId','==',data.companyId).where('imported','==',true).get();
   rows.docs.forEach(d=>{writer.delete(d.ref);n++});
   const folders=await firestore.collection('shadefolders').where('companyId','==',data.companyId).where('imported','==',true).get();
   folders.docs.forEach(d=>writer.delete(d.ref));
   await writer.close();
   return json({ok:true,removedRows:n,removedLists:folders.size});
  }
  if((await firestore.collection('shadefolders').doc(prefix+'0').get()).exists)throw new HttpError(409,'This company was already imported.');
  const t0=Date.now(),at=now();
  const writer=firestore.bulkWriter();const counts=[];
  data.sheets.forEach((sheet,s)=>{
   const folderId=prefix+s;
   writer.set(firestore.collection('shadefolders').doc(folderId),{companyId:data.companyId,name:sheet.name,columns:sheet.columns,intro:sheet.intro||[],prod:sheet.prod,source:data.file,imported:true,createdAt:new Date(t0+s*1000).toISOString(),createdBy:user.uid});
   sheet.rows.forEach((r,i)=>{
    const p=sheet.prod>=0?r.cells[sheet.prod]||'':'';
    // Newest posting shows first. Rows that only hold a serial number, a footer or a blank line sit below the real rows.
    const filled=r.cells.filter(Boolean).length,thin=filled<=2&&!r.note&&!r.path&&(sheet.prod>=0?!p:filled<=1);
    writer.set(firestore.collection('shadecards').doc(folderId+'-'+i),{companyId:data.companyId,folderId,serial:i+1,cells:r.cells,productName:p.slice(0,160),shadePath:r.path||'',note:r.note||'',srcRow:r.src,imported:true,createdAt:new Date(t0+s*100000+(thin?0:20000)+i).toISOString(),createdBy:user.uid});
   });
   counts.push({sheet:sheet.name,rows:sheet.rows.length});
  });
  await writer.close();
  await firestore.collection('audit').add({action:'import',type:'shadecards',key,at,by:user.uid,rows:counts.reduce((n,c)=>n+c.rows,0)});
  return json({ok:true,company:data.nickname,sheets:counts});
 }catch(e){return handle(e)}
}
