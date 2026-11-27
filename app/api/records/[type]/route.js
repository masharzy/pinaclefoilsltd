import {MAX_DOCUMENT_PRODUCTS} from '@/lib/document-print.mjs';
import {firstFreeSerial,normalizeBillNumber,originalSerialExists,serialQuery} from '@/lib/document-serial.mjs';
import {createHash} from 'node:crypto';
import {limitMutation} from '@/lib/rate-limit';
import { db } from '@/lib/firebase-admin';
import { authorize,handle,json,body,sameOrigin,HttpError } from '@/lib/security';
import {calculateBill,parseTaka,takaInWords} from '@/lib/accounting.mjs';
import {validChallanItems} from '@/lib/challan-format.mjs';
import {encryptField,decryptField} from '@/lib/crypto';
import {txt,safeDate,now} from '@/lib/helpers';
import {COMPANY} from '@/lib/company';
import {can,canDeleteBills} from '@/lib/permissions';
import {binInTransaction} from '@/lib/recycle';
export const runtime='nodejs';
const spec={bills:['bills.read','bills.write'],challans:['challans.read','challans.write'],companies:['companies.read','companies.write'],products:['products.read','products.write'],payments:['payments.read','payments.write'],cylinders:['payments.read','payments.write'],settings:['settings.manage','settings.manage']};
const must=(v,m)=>{if(!v)throw new HttpError(400,m)};
// Factory accounts hold only `<type>.create`; every edit, status change and duplicate still needs `<type>.write`.
const createAccess=type=>['bills','challans','companies','products'].includes(type)?[type+'.create',spec[type][1]]:[spec[type][1]];
async function authorizeAny(req,permissions){
 const user=await authorize(req);
 if(!permissions.some(permission=>can(user,permission)))throw new HttpError(403,'Insufficient permission');
 return user;
}
const todayInDhaka=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Dhaka',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const sanitize=(type,x)=>{
 if(type==='companies'){
  must(txt(x.name,120),'Company name required');
   // Phone and balance start date are no longer on the form: keep what is stored unless a value is sent.
  const out={name:txt(x.name,120),shortName:txt(x.shortName,60),openingPaisa:parseTaka(x.openingTaka||0),addressEncrypted:encryptField(x.address||'')};
  if(safeDate(x.openingDate))out.openingDate=x.openingDate;
  if(x.phone!==undefined)out.phoneEncrypted=encryptField(x.phone||'');
  return out;
 }
 if(type==='products'){must(txt(x.name,200),'Product name required');return {name:txt(x.name,200),nickname:txt(x.nickname,80),active:x.active!==false}}
 if(type==='challans'){
  must(txt(x.companyId,128),'Company required');must(safeDate(x.date),'Challan date required');
  const items=(x.items||[]).map(i=>({
   product:txt(i.product,200),quantityKg:Number(i.quantityKg),
   packingDetails:txt(i.packingDetails,120),batchNo:txt(i.batchNo,120),
   grossWeightKg:i.grossWeightKg==='' || i.grossWeightKg==null?null:Number(i.grossWeightKg),
   wastageKg:0
  }));
  must(validChallanItems(items), 'Invalid challan items');
  return {companyId:txt(x.companyId,128),date:x.date,orderNo:txt(x.orderNo,80),orderDate:safeDate(x.orderDate)?x.orderDate:'',poNo:txt(x.poNo,80),poDate:safeDate(x.poDate)?x.poDate:'',vatChallanNo:txt(x.vatChallanNo,80),items,status:'issued',notes:txt(x.notes,500)};
 }
 if(type==='bills'){
  must(txt(x.companyId,128),'Company required');
  const billDate=safeDate(x.billDate)?x.billDate:'';
  let calc;
  try{calc=calculateBill(x.items||[],Number(x.vatPercent??15))}
  catch(error){throw new HttpError(400,error.message)}
  return {...calc,companyId:txt(x.companyId,128),billDate,postingDate:safeDate(x.postingDate)?x.postingDate:(billDate||todayInDhaka()),challanId:txt(x.challanId,128),challanNo:txt(x.challanNo,80),challanDate:safeDate(x.challanDate)?x.challanDate:'',poNo:txt(x.poNo,80),poDate:safeDate(x.poDate)?x.poDate:'',orderNo:txt(x.orderNo,80),orderDate:safeDate(x.orderDate)?x.orderDate:'',grnNo:txt(x.grnNo,80),grnDate:safeDate(x.grnDate)?x.grnDate:'',vatChallanNo:txt(x.vatChallanNo,80),vatChallanDate:safeDate(x.vatChallanDate)?x.vatChallanDate:'',vendorCode:txt(x.vendorCode,120),amountWords:takaInWords(calc.totalPaisa),vatPercent:Number(x.vatPercent??15),notes:txt(x.notes,400),status:'draft'};
 }
 if(type==='payments'){
  must(txt(x.companyId,128),'Company required');must(safeDate(x.date),'Date required');
  const fields=['cheque','ait','reject','cylinder'];const values={};
  for(const f of fields)values[f+'Paisa']=parseTaka(x[f]||0);
  must(Object.values(values).some(n=>n>0),'At least one amount required');
  // Which bills this cheque settled (for the payment statement). Only ids/numbers/amounts are kept.
  const allocations=(Array.isArray(x.allocations)?x.allocations:[]).slice(0,300).map(l=>({billId:txt(l.billId,128),billNo:txt(l.billNo,40),paidPaisa:parseTaka(l.paid||0)})).filter(l=>l.billId&&l.paidPaisa>0);
  return {...values,companyId:txt(x.companyId,128),date:x.date,reference:txt(x.reference,120),note:txt(x.note,500),...(allocations.length?{allocations}:{})};
 }
 if(type==='cylinders'){
  must(txt(x.companyId,128),'Company required');must(safeDate(x.date),'Cylinder bill date required');
  const amountPaisa=parseTaka(x.amount||0),paymentPaisa=parseTaka(x.payment||0);
  must(amountPaisa>0,'Cylinder amount required');
  must(paymentPaisa<=amountPaisa,'Payment cannot be more than the cylinder amount');
  const nos=x.nos===''||x.nos==null?'':Number(x.nos);
  must(nos===''||(Number.isFinite(nos)&&nos>=0&&nos<100000),'Cylinder nos must be a number');
  return {companyId:txt(x.companyId,128),billNo:txt(x.billNo,40),date:x.date,product:txt(x.product,200),nos,amountPaisa,paymentDate:safeDate(x.paymentDate)?x.paymentDate:'',paymentPaisa,remarks:txt(x.remarks,300)};
 }
 if(type==='settings')return {companyName:txt(x.companyName,120),companyNameBn:txt(x.companyNameBn,120),tagline:txt(x.tagline,120),industry:txt(x.industry,120),officeAddress:txt(x.officeAddress,500),phone:txt(x.phone,100),email:txt(x.email,120),registrationNo:txt(x.registrationNo,80),licenseNo:txt(x.licenseNo,80),factoryClass:txt(x.factoryClass,80),vatPercent:Number(x.vatPercent??15)};
 throw new HttpError(404,'Unsupported record type');
};
function expose(type,id,d){
 if(type==='companies')return {id,...d,address:decryptField(d.addressEncrypted),phone:decryptField(d.phoneEncrypted),addressEncrypted:undefined,phoneEncrypted:undefined};
 return {id,...d};
}
async function companyExists(id){const d=await db().collection('companies').doc(id).get();if(!d.exists)throw new HttpError(400,'Unknown company')}
export async function GET(req,{params}){
 try{const type=(await params).type;must(spec[type],'Invalid entity');
  const query=new URL(req.url).searchParams;
  const check=query.get('checkSerial'),reference=query.get('referenceBill');
  if(check!==null||reference!==null){
   must(check!==null?['bills','challans'].includes(type):type==='bills','Invalid document type');
   await authorizeAny(req,check!==null?createAccess(type):['bills.read']);
   const number=type==='bills'?normalizeBillNumber(check??reference):Number(check);
   must(type==='bills'?number!==null:Number.isSafeInteger(number)&&number>0,'Invalid serial number');
   const snap=await serialQuery(db().collection(type),type,number).get();
   if(check!==null)return json({exists:originalSerialExists(snap)});
   const entry=snap.docs.find(doc=>doc.data().duplicated!==true);
   if(!entry)throw new HttpError(404,'Bill not found.');
   return json({item:expose(type,entry.id,entry.data())});
  }
  await authorize(req,spec[type][0]);
  if(type==='settings'){const doc=await db().collection('settings').doc('main').get();return json({items:[{id:'main',...COMPANY,...(doc.data()||{})}]})}
  const snap=await db().collection(type).limit(1200).get();
  const items=snap.docs.map(d=>expose(type,d.id,d.data()));
  items.sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  return json({items,truncated:snap.size===1200});
 }catch(e){return handle(e)}
}
export async function POST(req,{params}){
 try{sameOrigin(req);const type=(await params).type;must(spec[type],'Invalid entity');const user=await authorizeAny(req,createAccess(type));await limitMutation(user,'records-create-'+type);const input=await body(req);if(input.duplicated===true&&!can(user,spec[type][1])&&!can(user,'bills.duplicate'))throw new HttpError(403,'Insufficient permission');if(['bills','challans'].includes(type))must(Array.isArray(input.items)&&input.items.length<=MAX_DOCUMENT_PRODUCTS,'Use at most '+MAX_DOCUMENT_PRODUCTS+' products per document.');const data=sanitize(type,input);
  if(data.companyId)await companyExists(data.companyId);
  if(type==='settings'){await db().collection(type).doc('main').set({...data,updatedAt:now(),updatedBy:user.uid},{merge:true});return json({ok:true})}
  const col=db().collection(type);const audit=db().collection('audit');let output;
  if(type==='bills'&&input.duplicated===true){
   const serial=normalizeBillNumber(input.requestedSerial);
   must(serial,'Enter a valid bill number.');
   const id=col.doc('duplicate-'+createHash('sha256').update(serial).digest('hex'));
   await db().runTransaction(async tx=>{
    if((await tx.get(id)).exists)throw new HttpError(409,'A duplicate bill with this number already exists.');
    tx.create(id,{...data,billNo:serial,duplicated:true,createdAt:now(),createdBy:user.uid});
    tx.create(audit.doc(),{action:'create-duplicate',type,recordId:id.id,at:now(),by:user.uid});
   });
   return json({id:id.id,serial},201);
  }
  if(type==='bills'||type==='challans'){
   output=await db().runTransaction(async(tx)=>{
    const counter=db().collection('_counters').doc(type);const cs=await tx.get(counter);
    const storedNext=cs.data()?.next;
    const current=storedNext==null?null:Number(storedNext);
    const custom=input.requestedSerial==null?null:type==='bills'?normalizeBillNumber(input.requestedSerial):input.requestedSerial;
    if(current!==null&&(!Number.isSafeInteger(current)||current<1))throw new HttpError(409,'Invalid next number. Check Settings → Serial numbering.');
    if(input.requestedSerial!=null&&(type==='bills'?custom===null:!Number.isSafeInteger(custom)||custom<1||custom>1e12))throw new HttpError(400,'Enter a valid serial number.');
    const available=await firstFreeSerial(col,type,current,query=>tx.get(query));
    if(input.expectedSerial!=null&&input.expectedSerial!==available)throw new HttpError(409,'The next serial number changed. Review the new number and save again.');
    const assigned=custom??available;
    if(assigned==null)throw new HttpError(409,'Enter a serial number to start the sequence.');
    const serial=String(assigned);
    const numberField=type==='bills'?'billNo':'challanNo';
    if(custom!=null&&String(custom)!==String(available)&&originalSerialExists(await tx.get(serialQuery(col,type,assigned))))throw new HttpError(409,'Number '+serial+' already exists. Please change the serial number.');
    const numeric=/^\d+$/.test(serial)?Number(serial):null;
    const next=numeric!=null&&(available==null||numeric===available)
     ?await firstFreeSerial(col,type,numeric+1,query=>tx.get(query))
     :available;
    const id=col.doc();
    tx.set(counter,{next},{merge:true});
    tx.create(id,{...data,[numberField]:serial,...(type==='bills'?{duplicated:false}:{}),createdAt:now(),createdBy:user.uid});
    tx.create(audit.doc(),{action:'create',type,recordId:id.id,at:now(),by:user.uid});
    return {id:id.id,serial};
   });
   return json(output,201);
  }else if(type==='payments'){
    const key=req.headers.get('x-idempotency-key');
    if(!key || !/^[a-zA-Z0-9_-]{16,80}$/.test(key))throw new HttpError(400,'Idempotency key required');
    const id=createHash('sha256').update(user.uid+':'+key).digest('hex');
    const ref=col.doc(id);
    const fingerprint=createHash('sha256').update(JSON.stringify(data)).digest('hex');
    const record={...data,createdAt:now(),createdBy:user.uid,fingerprint};
    try{await ref.create(record)}catch(e){
      if(e.code===6||e.code==='already-exists'){
        const old=await ref.get();if(old.data()?.fingerprint!==fingerprint)throw new HttpError(409,'Key reused for different payment');
        return json({id,duplicate:true});
      }
      throw e;
    }
    output={id};
  }else{const r=await col.add({...(type==='companies'&&!data.openingDate?{openingDate:'2026-01-01'}:{}),...data,createdAt:now(),createdBy:user.uid});output={id:r.id}}
  await audit.add({action:'create',type,recordId:output.id,at:now(),by:user.uid});
  return json(output,201);
 }catch(e){return handle(e)}
}
export async function PATCH(req,{params}){
 try{sameOrigin(req);const type=(await params).type;must(spec[type],'Invalid entity');const input=await body(req);const isNote=type==='bills'&&input?.action==='note';const user=await authorize(req,isNote?undefined:type==='bills'&&input?.action==='paid'?'payments.write':spec[type][1]);if(isNote&&!(can(user,'payments.write')||can(user,'bills.write')))throw new HttpError(403,'You cannot edit notes.');await limitMutation(user,'records-update-'+type);if(type==='bills'&&input.action==='paid')return json(await setBillPaid(user,input));if(type==='companies'&&input.action==='sheetColumns')return json(await setSheetColumns(user,input));if(type==='bills'&&input.action==='wastage')return json(await postWastage(user,input));must(input.id,'Record ID required');
  if(type==='payments')throw new HttpError(403,'Payments are append-only; use an adjustment entry');
  if(type==='bills'&&input.action==='billDate')return json(await setBillDate(user,input));
  if(isNote)return json(await setBillNote(user,input));
  const action=type==='bills'&&['post','cancel','status'].includes(input.action)?input.action:'update';
  if(action!=='update')await authorize(req,'bills.post');
  const firestore=db();
  const ref=firestore.collection(type).doc(String(input.id));
  const audit=firestore.collection('audit').doc();
  await firestore.runTransaction(async tx=>{
   const snapshot=await tx.get(ref);
   if(!snapshot.exists)throw new HttpError(404,'Record not found');
   const previous=snapshot.data();
   const at=now();
   if(action==='status'){
    must(['draft','handed','paid','cancelled'].includes(input.status),'Invalid bill status');
    tx.update(ref,{status:input.status,updatedAt:at,updatedBy:user.uid});
   }else if(action==='post'){
    if(previous.status!=='draft')throw new HttpError(409,'Only drafts can be posted');
    tx.update(ref,{status:'posted',postedAt:at,postedBy:user.uid});
   }else if(action==='cancel'){
    if(previous.status==='cancelled')throw new HttpError(409,'Already cancelled');
    tx.update(ref,{status:'cancelled',cancelledAt:at,cancelledBy:user.uid});
   }else{
    if(['bills','challans'].includes(type)){
     const limit=Math.max(MAX_DOCUMENT_PRODUCTS,previous.items?.length??0);
     must(Array.isArray(input.items)&&input.items.length<=limit,'Use at most '+limit+' products per document.');
    }
    const billDateChanged=type==='bills'&&safeDate(input.billDate)&&input.billDate!==previous.billDate;
    const updated=sanitize(type,type==='bills'&&!input.postingDate?{...input,postingDate:billDateChanged?input.billDate:previous.postingDate}:input);
    if(updated.companyId&&updated.companyId!==previous.companyId){
     const company=await tx.get(firestore.collection('companies').doc(updated.companyId));
     if(!company.exists)throw new HttpError(400,'Unknown company');
    }
    if(type==='bills'||type==='challans')delete updated.status;
    tx.update(ref,{...updated,updatedAt:at,updatedBy:user.uid});
   }
   tx.create(audit,{action,type,recordId:input.id,at,by:user.uid,...(action==='status'?{fromStatus:previous.status??'draft',toStatus:input.status}:{})});
  });
  return json({ok:true});
 }catch(e){return handle(e)}
}
export async function DELETE(req,{params}){
 try{
  if((await params).type==='bills')return await deleteBill(req);
  if((await params).type==='challans')return await deleteChallan(req);
  if((await params).type==='cylinders')return await deleteCylinder(req);
  if((await params).type==='companies')return await deleteCompany(req);
  if((await params).type==='products')return await deleteProduct(req);
  sameOrigin(req);const type=(await params).type;must(['companies','products'].includes(type),'Delete restricted');const user=await authorize(req,spec[type][1]);await limitMutation(user,'records-deactivate-'+type);const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
  // Soft deactivation: financial history remains intact.
  await db().collection(type).doc(id).update({active:false,updatedAt:now()});
  await db().collection('audit').add({action:'deactivate',type,id,by:user.uid,at:now()});return json({ok:true});
 }catch(e){return handle(e)}
}

// Moves a bill to the Recycle Bin (Settings) and removes it from the app (Bills, Bill Entry, Outstanding and Company Ledger).
// A copy is kept only in the audit log, which the app never shows, so a mistake can still be traced.
async function deleteBill(req){
 sameOrigin(req);
 const user=await authorize(req);
 if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can delete bills.');
 await limitMutation(user,'records-delete-bills');
 const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
 const confirmNo=String(new URL(req.url).searchParams.get('confirm')||'');
 const firestore=db();
 const ref=firestore.collection('bills').doc(String(id));
 const audit=firestore.collection('audit').doc();
 await firestore.runTransaction(async tx=>{
  const snapshot=await tx.get(ref);
  if(!snapshot.exists)throw new HttpError(404,'Bill not found');
  const bill=snapshot.data();
  if(String(bill.billNo??'')!==confirmNo)throw new HttpError(400,'Bill number does not match. Nothing was deleted.');
  binInTransaction(tx,firestore,{type:'bills',id,data:bill,label:'Bill #'+(bill.billNo??'')+(bill.duplicated?' (Duplicated)':''),user,at:now()});
  tx.delete(ref);
  tx.create(audit,{action:'delete',type:'bills',recordId:id,billNo:bill.billNo??'',at:now(),by:user.uid,snapshot:JSON.stringify(bill)});
 });
 return json({ok:true});
}

// Permanently removes a challan. Bills made from it keep their own copy of the challan number and date.
// A copy is kept only in the audit log, which the app never shows.
async function deleteChallan(req){
 sameOrigin(req);
 const user=await authorize(req);
 if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can delete challans.');
 await limitMutation(user,'records-delete-challans');
 const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
 const confirmNo=String(new URL(req.url).searchParams.get('confirm')||'');
 const firestore=db();
 const ref=firestore.collection('challans').doc(String(id));
 await firestore.runTransaction(async tx=>{
  const snapshot=await tx.get(ref);
  if(!snapshot.exists)throw new HttpError(404,'Challan not found');
  const challan=snapshot.data();
  if(String(challan.challanNo??'')!==confirmNo)throw new HttpError(400,'Challan number does not match. Nothing was deleted.');
  binInTransaction(tx,firestore,{type:'challans',id,data:challan,label:'Challan #'+(challan.challanNo??''),user,at:now()});
  tx.delete(ref);
  tx.create(firestore.collection('audit').doc(),{action:'delete',type:'challans',recordId:id,challanNo:challan.challanNo??'',at:now(),by:user.uid,snapshot:JSON.stringify(challan)});
 });
 return json({ok:true});
}

// Company Ledger: a free-text note on a bill (plain text only). An empty note removes it.
async function setBillNote(user,input){
 must(input.id,'Record ID required');
 const note=String(input.note??'').replace(/\r\n/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim();
 must(note.length<=3000,'A note can have at most 3000 characters');
 const firestore=db();const ref=firestore.collection('bills').doc(String(input.id));
 await firestore.runTransaction(async tx=>{
  const snap=await tx.get(ref);if(!snap.exists)throw new HttpError(404,'Bill not found');
  const at=now();
  tx.update(ref,{ledgerNote:note,ledgerNoteAt:at,ledgerNoteBy:user.uid});
  tx.create(firestore.collection('audit').doc(),{action:note?'bill-note':'bill-note-removed',type:'bills',recordId:String(input.id),at,by:user.uid});
 });
 return {ok:true};
}

// Bill Entry: change the bill date. The posting date follows it, so Outstanding and Company Ledger use the same date.
async function setBillDate(user,input){
 must(input.id,'Record ID required');
 must(safeDate(input.billDate),'Choose a valid bill date');
 const firestore=db();const ref=firestore.collection('bills').doc(String(input.id));
 await firestore.runTransaction(async tx=>{
  const snap=await tx.get(ref);if(!snap.exists)throw new HttpError(404,'Bill not found');
  const at=now();
  // The bill date is the accounting date: Bill Entry, Outstanding and Company Ledger all follow it.
  tx.update(ref,{billDate:input.billDate,postingDate:input.billDate,updatedAt:at,updatedBy:user.uid});
  tx.create(firestore.collection('audit').doc(),{action:'bill-date',type:'bills',recordId:String(input.id),from:snap.data().billDate||'',to:input.billDate,at,by:user.uid});
 });
 return {ok:true};
}
// Bill Entry: post the month's wastage for many bills at once. Wastage is weight only; bill amounts do not change.
// A bill with several products keeps the whole wastage on its first product, as the Excel sheet has one wastage per bill.
async function postWastage(user,input){
 const rows=Array.isArray(input.items)?input.items:[];
 must(rows.length>0&&rows.length<=400,'Nothing to save');
 const clean=rows.map(r=>({id:String(r.id||''),kg:Number(r.wastageKg)}));
 must(clean.every(r=>r.id&&Number.isFinite(r.kg)&&r.kg>=0&&r.kg<100000),'Wastage must be a number of 0 or more');
 const firestore=db();
 for(let i=0;i<clean.length;i+=200){
  const part=clean.slice(i,i+200);
  await firestore.runTransaction(async tx=>{
   const refs=part.map(r=>firestore.collection('bills').doc(r.id));
   const snaps=await Promise.all(refs.map(ref=>tx.get(ref)));
   const at=now();
   snaps.forEach((snap,k)=>{
    if(!snap.exists)throw new HttpError(404,'A bill was not found. Refresh and try again.');
    const bill=snap.data();
    const items=(bill.items||[]).map((it,j)=>({...it,wastageKg:j===0?part[k].kg:0}));
    let calc;try{calc=calculateBill(items,Number(bill.vatPercent??15))}catch(e){throw new HttpError(400,'Bill #'+(bill.billNo||'')+': '+e.message)}
    tx.update(refs[k],{items:items.map((it,j)=>({...it,wastageKg:calc.items[j].wastageKg})),wastageKg:calc.wastageKg,grandQuantityKg:calc.grandQuantityKg,updatedAt:at,updatedBy:user.uid});
   });
   tx.create(firestore.collection('audit').doc(),{action:'wastage-post',type:'bills',count:part.length,at,by:user.uid});
  });
 }
 return {ok:true,count:clean.length};
}

// Outstanding sheet: the amount and date a bill was paid (the Paid Amount / Date columns of the workbook).
async function setBillPaid(user,input){
 must(input.id,'Record ID required');
 const clear=input.paid===''||input.paid==null;
 const paidPaisa=clear?null:parseTaka(input.paid);
 must(clear||safeDate(input.paidDate)||input.paidDate==='','Choose a valid paid date');
 const firestore=db();const ref=firestore.collection('bills').doc(String(input.id));
 await firestore.runTransaction(async tx=>{
  const snap=await tx.get(ref);if(!snap.exists)throw new HttpError(404,'Bill not found');
  const bill=snap.data();
  must(clear||paidPaisa<=Number(bill.totalPaisa||0),'Paid amount cannot be more than the bill amount');
  const at=now();
  tx.update(ref,{paidPaisa,paidDate:clear?'':(input.paidDate||''),updatedAt:at,updatedBy:user.uid});
  tx.create(firestore.collection('audit').doc(),{action:'bill-paid',type:'bills',recordId:String(input.id),paidPaisa,paidDate:input.paidDate||'',at,by:user.uid});
 });
 return {ok:true};
}
// Outstanding sheet: which extra columns a company's sheet shows (some workbook tabs have them).
async function setSheetColumns(user,input){
 must(input.id,'Record ID required');
 const c=input.sheetColumns||{};
 const sheetColumns={challanDate:!!c.challanDate,poNo:!!c.poNo,netVat:!!c.netVat,paid:!!c.paid,cylinderPayment:!!c.cylinderPayment,reject:!!c.reject};
 const ref=db().collection('companies').doc(String(input.id));
 const snap=await ref.get();if(!snap.exists)throw new HttpError(404,'Company not found');
 await ref.update({sheetColumns,updatedAt:now(),updatedBy:user.uid});
 return {ok:true,sheetColumns};
}
// Removes a company that was never used. A company with bills, challans, payments or cylinder bills cannot be deleted,
// because its accounts would lose their owner; the message says what is linked.
async function deleteCompany(req){
 sameOrigin(req);
 const user=await authorize(req);
 if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can delete companies.');
 await limitMutation(user,'records-delete-companies');
 const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
 const firestore=db();const ref=firestore.collection('companies').doc(String(id));
 const snap=await ref.get();if(!snap.exists)throw new HttpError(404,'Company not found');
 const used=[];
 for(const [name,label] of [['bills','bill'],['challans','challan'],['payments','payment'],['cylinders','cylinder bill']]){
  const found=await firestore.collection(name).where('companyId','==',String(id)).limit(500).get();
  if(found.size)used.push(found.size+(found.size===500?'+':'')+' '+label+(found.size===1?'':'s'));
 }
 if(used.length)throw new HttpError(409,'This company cannot be deleted because it has '+used.join(', ')+'. Delete or move those first.');
 await firestore.runTransaction(async tx=>{binInTransaction(tx,firestore,{type:'companies',id,data:snap.data(),label:'Company: '+(snap.data().name||id),user,at:now()});tx.delete(ref)});
 await firestore.collection('audit').add({action:'delete',type:'companies',recordId:id,name:snap.data().name||'',at:now(),by:user.uid,snapshot:JSON.stringify(snap.data())});
 return json({ok:true});
}

// A product is only a saved name for quick picking; bills keep their own copy of the product text, so removing it changes no bill or ledger.
// It goes to the Recycle Bin and can be restored.
async function deleteProduct(req){
 sameOrigin(req);
 const user=await authorize(req);
 if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can delete products.');
 await limitMutation(user,'records-delete-products');
 const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
 const firestore=db();const ref=firestore.collection('products').doc(String(id));
 await firestore.runTransaction(async tx=>{
  const snap=await tx.get(ref);if(!snap.exists)throw new HttpError(404,'Product not found');
  binInTransaction(tx,firestore,{type:'products',id,data:snap.data(),label:'Product: '+(snap.data().name||id),user,at:now()});
  tx.delete(ref);
  tx.create(firestore.collection('audit').doc(),{action:'delete',type:'products',recordId:String(id),name:snap.data().name||'',at:now(),by:user.uid});
 });
 return json({ok:true});
}

async function deleteCylinder(req){
 sameOrigin(req);
 const user=await authorize(req,'payments.write');
 await limitMutation(user,'records-delete-cylinders');
 const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
 const firestore=db();const ref=firestore.collection('cylinders').doc(String(id));
 const snap=await ref.get();if(!snap.exists)throw new HttpError(404,'Cylinder bill not found');
 await firestore.runTransaction(async tx=>{binInTransaction(tx,firestore,{type:'cylinders',id,data:snap.data(),label:'Cylinder bill '+(snap.data().billNo||snap.data().cylinderBillNo||id),user,at:now()});tx.delete(ref)});
 await firestore.collection('audit').add({action:'delete',type:'cylinders',recordId:id,at:now(),by:user.uid,snapshot:JSON.stringify(snap.data())});
 return json({ok:true});
}
