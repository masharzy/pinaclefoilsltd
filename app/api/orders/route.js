import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {binInTransaction} from '@/lib/recycle';
import {txt,safeDate,now} from '@/lib/helpers';
import {canDeleteBills} from '@/lib/permissions';
import {qtyFields} from '@/lib/order-expr';
import {poKey} from '@/lib/poconfirm';
const AUTO_FROM=2027;
const dhakaYear=()=>Number(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Dhaka',year:'numeric'}).format(new Date()));
export const runtime='nodejs';
export const dynamic='force-dynamic';
// Order Status: purchase orders received from each company, month by month (the Order Status workbook).
// Reading needs bills.read and writing bills.write; factory accounts have no access. Deleting is for the Owner / Administrator and goes to the Recycle Bin.
const must=(v,m)=>{if(!v)throw new HttpError(400,m)};
const noFactory=u=>{if(u.role==='factory')throw new HttpError(403,'Insufficient permission')};
const num=v=>{if(v===null||v===undefined||String(v).trim()==='')return null;const n=Number(String(v).replace(/,/g,''));if(!Number.isFinite(n)||n<0||n>1e9)throw new HttpError(400,'Enter a valid quantity');return Math.round(n*1000)/1000};
async function clean(x,firestore){
 const year=Number(x.year),month=Number(x.month);
 must(Number.isInteger(year)&&year>=2000&&year<=2100,'Choose a valid year');
 must(Number.isInteger(month)&&month>=1&&month<=12,'Choose a month');
 must(x.companyId,'Choose the company');
 if(!(await firestore.collection('companies').doc(String(x.companyId)).get()).exists)throw new HttpError(400,'Company not found');
 const q=qtyFields(x.quantity);must(q,'Enter the order quantity (a number, or a sum like 50+150+400)');
 must(q.qty>=0,'Quantity cannot be negative');
 return {year,month,companyId:String(x.companyId),po:txt(x.po,60),date:safeDate(x.date)?x.date:'',product:txt(x.product,160),qty:q.qty,expr:q.expr};
}
export async function GET(req){
 try{
  const user=await authorize(req,'bills.read');noFactory(user);
  const year=Number(new URL(req.url).searchParams.get('year'))||dhakaYear();
  const firestore=db();
  const [snap,y]=await Promise.all([firestore.collection('orders').where('year','==',year).limit(8000).get(),firestore.collection('orderyears').doc(String(year)).get()]);
  const yd=y.exists?y.data():{year,prevOrder:null,prevSell:null,sell:Array(12).fill(null)};
  if(year>=AUTO_FROM){
   // From 2027 the "Status <previous year>" figures are the previous year's total orders and total sell, worked out here (not typed).
   const [ps,py]=await Promise.all([firestore.collection('orders').where('year','==',year-1).select('qty').limit(8000).get(),firestore.collection('orderyears').doc(String(year-1)).get()]);
   const r2=n=>Math.round(n*100)/100;
   yd.prevOrder=r2(ps.docs.reduce((s,d)=>s+(Number(d.data().qty)||0),0));
   yd.prevSell=r2((py.exists?py.data().sell||[]:[]).reduce((s,v)=>s+(Number(v)||0),0));
   yd.prevAuto=true;
  }
  return json({items:snap.docs.map(d=>({id:d.id,...d.data()})),year:yd});
 }catch(e){return handle(e)}
}
export async function POST(req){
 try{
  sameOrigin(req);const user=await authorize(req,'bills.write');noFactory(user);await limitMutation(user,'orders-create',200);
  const x=await body(req);const firestore=db();
  const data=await clean(x,firestore);
  const ref=firestore.collection('orders').doc();
  await ref.create({...data,createdAt:now(),createdBy:user.uid});
  // A posted PO goes to PO Confirmation (once per company + PO number).
  if(data.po){try{await firestore.collection('poconfirm').doc(poKey(data.companyId,data.po)).create({companyId:data.companyId,po:data.po,date:data.date||'',orderId:ref.id,createdAt:now(),createdBy:user.uid})}catch{}}
  return json({id:ref.id},201);
 }catch(e){return handle(e)}
}
export async function PATCH(req){
 try{
  sameOrigin(req);const user=await authorize(req,'bills.write');noFactory(user);await limitMutation(user,'orders-edit',200);
  const x=await body(req);const firestore=db();
  if(x.action==='year'){
   // Previous year's totals and the monthly Sell Qty of the Summary (typed in, as in the workbook).
   const year=Number(x.year);must(Number.isInteger(year)&&year>=2000&&year<=2100,'Choose a valid year');
   const sell=Array.isArray(x.sell)?x.sell.slice(0,12).map(num):Array(12).fill(null);while(sell.length<12)sell.push(null);
   const manual=year<AUTO_FROM?{prevOrder:num(x.prevOrder),prevSell:num(x.prevSell)}:{};
   await firestore.collection('orderyears').doc(String(year)).set({year,...manual,sell,updatedAt:now(),updatedBy:user.uid},{merge:true});
   return json({ok:true});
  }
  must(x.id,'ID required');
  const ref=firestore.collection('orders').doc(String(x.id));
  const data=await clean(x,firestore);
  await firestore.runTransaction(async tx=>{const s=await tx.get(ref);if(!s.exists)throw new HttpError(404,'Order not found');tx.update(ref,{...data,updatedAt:now(),updatedBy:user.uid})});
  // An unconfirmed PO Confirmation entry made from this order follows its company / PO number / date.
  const linked=await firestore.collection('poconfirm').where('orderId','==',String(x.id)).get();
  for(const d of linked.docs){if(!d.data().confirmedAt)await d.ref.update({companyId:data.companyId,po:data.po,date:data.date||''})}
  return json({ok:true});
 }catch(e){return handle(e)}
}
export async function DELETE(req){
 try{
  sameOrigin(req);const user=await authorize(req,'bills.write');noFactory(user);
  if(!canDeleteBills(user))throw new HttpError(403,'Only the Owner or an Administrator can delete orders.');
  await limitMutation(user,'orders-delete',200);
  const id=new URL(req.url).searchParams.get('id');must(id,'ID required');
  const firestore=db();const ref=firestore.collection('orders').doc(String(id));
  await firestore.runTransaction(async tx=>{
   const s=await tx.get(ref);if(!s.exists)throw new HttpError(404,'Order not found');
   binInTransaction(tx,firestore,{type:'orders',id,data:s.data(),label:'Order: '+(s.data().po||s.data().product||id)+' ('+s.data().qty+' kg)',user,at:now()});
   tx.delete(ref);
  });
  return json({ok:true});
 }catch(e){return handle(e)}
}
