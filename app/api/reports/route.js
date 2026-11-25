import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,HttpError} from '@/lib/security';
import {canReport,REPORT_ACCESS} from '@/lib/permissions';
import {ledgerForCompany,closingBalance,isAccountedBill,cylinderDue} from '@/lib/accounting.mjs';
export const runtime='nodejs';
const list=async(name)=>{const snap=await db().collection(name).limit(2500).get(); if(snap.size===2500)throw new HttpError(409,`Report exceeds demo limit (${name}); add pagination/aggregations before production`);return snap.docs.map(x=>({id:x.id,...x.data()}))};
export async function GET(req){
 try{
  const params=new URL(req.url).searchParams;
  const type=params.get('type')||'bill-entry';
  if(!REPORT_ACCESS[type])throw new HttpError(404,'Unknown report');
  const user=await authorize(req);
  if(!canReport(user,type))throw new HttpError(403,'Insufficient permission for this report');
  const year=Number(params.get('year')||new Date().getFullYear());const month=Number(params.get('month')||new Date().getMonth()+1);
  if(!Number.isInteger(year)||year<2000||year>2100||!Number.isInteger(month)||month<1||month>12)throw new HttpError(400,'Invalid period');
  const prefix=`${year}-${String(month).padStart(2,'0')}`;
  const [companies,bills,payments,cylinders,products]=await Promise.all(['companies','bills','payments','cylinders','products'].map(list));
  // Bills keep the full product name; reports show the product's short nickname when it has one.
  const nick=new Map(products.filter(p=>String(p.nickname||'').trim()).map(p=>[String(p.name||'').trim().toLowerCase(),String(p.nickname).trim()]));
  const shortName=name=>nick.get(String(name||'').trim().toLowerCase())||name;
  const productNames=b=>(b.items||[]).map(i=>shortName(i.product)).join(', ');
  // Reports show the company's nickname; bills keep the full name.
  const companyName=id=>{const c=companies.find(x=>x.id===id);return c?(String(c.shortName||'').trim()||c.name):'Unknown company'};
  if(type==='bill-entry'){
   const items=bills.filter(b=>isAccountedBill(b)&&b.postingDate?.startsWith(prefix)).sort((a,b)=>String(a.billNo).localeCompare(String(b.billNo),undefined,{numeric:true})).map(b=>({
    id:b.id,billNo:b.billNo,billDate:b.billDate,challanDate:b.challanDate,challanNo:b.challanNo,poNo:b.poNo||b.orderNo||'',itemCount:(b.items||[]).length,
    quantityKg:b.netQuantityKg,rateTkPerKg:b.items?.[0]?.rateTkPerKg,amountPaisa:b.subtotalPaisa,vatPaisa:b.vatPaisa,totalPaisa:b.totalPaisa,wastageKg:b.wastageKg,grandQuantityKg:b.grandQuantityKg,productName:productNames(b),company:companyName(b.companyId),id:b.id
   }));
   return json({type,year,month,items});
  }
  if(type==='outstanding-detail'){
   // One company's monthly sheet, laid out like the company tabs of the Outstanding workbook.
   const companyId=params.get('companyId');if(!companyId)throw new HttpError(400,'Select a company');
   const company=companies.find(c=>c.id===companyId);if(!company)throw new HttpError(404,'Company not found');
   const first=`${prefix}-01`,last=`${prefix}-31`;
   const ledger=ledgerForCompany(company,bills,payments,last,cylinders);
   const before=ledger.lines.filter(l=>l.date<first);
   const openingPaisa=before.length?before.at(-1).balancePaisa:ledger.openingPaisa;
   const inMonth=d=>String(d||'').startsWith(prefix);
   const billRows=bills.filter(b=>b.companyId===companyId&&isAccountedBill(b)&&inMonth(b.postingDate))
    .sort((a,b)=>String(a.postingDate).localeCompare(String(b.postingDate))||String(a.billNo).localeCompare(String(b.billNo),undefined,{numeric:true}))
    .map(b=>({id:b.id,billNo:b.billNo,billDate:b.billDate||b.postingDate,challanDate:b.challanDate||'',poNo:b.poNo||b.orderNo||'',product:productNames(b),
     netPaisa:Number(b.subtotalPaisa||0),vatPaisa:Number(b.vatPaisa||0),totalPaisa:Number(b.totalPaisa||0),paidPaisa:b.paidPaisa??null,paidDate:b.paidDate||''}));
   const monthPayments=payments.filter(p=>p.companyId===companyId&&inMonth(p.date)).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
   const cheques=monthPayments.filter(p=>Number(p.chequePaisa||0)||Number(p.aitPaisa||0)).map(p=>({id:p.id,date:p.date,chequePaisa:Number(p.chequePaisa||0),aitPaisa:Number(p.aitPaisa||0),reference:p.reference||''}));
   const rejects=monthPayments.filter(p=>Number(p.rejectPaisa||0)).map(p=>({id:p.id,date:p.date,rejectPaisa:Number(p.rejectPaisa||0),reference:p.reference||''}));
   const cylinderRows=[
    ...cylinders.filter(x=>x.companyId===companyId&&inMonth(x.date)).map(x=>({id:x.id,kind:'bill',billNo:x.billNo||'',date:x.date,product:x.product||'',nos:x.nos??'',amountPaisa:Number(x.amountPaisa||0),paymentDate:x.paymentDate||'',paymentPaisa:Number(x.paymentPaisa||0),duePaisa:cylinderDue(x),remarks:x.remarks||''})),
    // Older entries made in Payments & AIT as a plain cylinder amount.
    ...monthPayments.filter(p=>Number(p.cylinderPaisa||0)).map(p=>({id:p.id,kind:'payment',billNo:p.reference||'',date:p.date,product:'',nos:'',amountPaisa:Number(p.cylinderPaisa||0),paymentDate:'',paymentPaisa:0,duePaisa:Number(p.cylinderPaisa||0),remarks:p.note||''}))
   ].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
   const total=(rows,k)=>rows.reduce((t,r)=>t+Number(r[k]||0),0);
   const totals={totalPaisa:total(billRows,'totalPaisa'),netPaisa:total(billRows,'netPaisa'),vatPaisa:total(billRows,'vatPaisa'),paidPaisa:total(billRows,'paidPaisa'),
    duePaisa:billRows.reduce((t,r)=>t+r.totalPaisa-Number(r.paidPaisa||0),0),chequePaisa:total(cheques,'chequePaisa'),aitPaisa:total(cheques,'aitPaisa'),
    cylinderAmountPaisa:total(cylinderRows,'amountPaisa'),cylinderPaymentPaisa:total(cylinderRows,'paymentPaisa'),cylinderDuePaisa:total(cylinderRows,'duePaisa'),rejectPaisa:total(rejects,'rejectPaisa')};
   const closingPaisa=totals.totalPaisa-totals.chequePaisa-totals.aitPaisa+openingPaisa+totals.cylinderDuePaisa-totals.rejectPaisa;
   return json({type,year,month,companyId,company:company.name,shortName:company.shortName||'',sheetColumns:company.sheetColumns||{},openingPaisa,closingPaisa,bills:billRows,cheques,cylinders:cylinderRows,rejects,totals,items:ledger.lines.filter(l=>inMonth(l.date))});
  }
  if(type==='outstanding'){
   const end=`${prefix}-31`,prev=`${prefix}-01`;
   const shown=c=>String(c.shortName||'').trim()||String(c.name||'');
   // A to Z by the name shown (the nickname), ignoring capital letters.
   const items=[...companies].sort((a,b)=>shown(a).localeCompare(shown(b),'en',{sensitivity:'base',numeric:true})).map(c=>{
    const old=ledgerForCompany(c,bills,payments,'9999-12-31',cylinders);
    const pre=ledgerForCompany(c,bills,payments,prev,cylinders).lines.filter(x=>x.date<prev);
    const opening=pre.length?pre.at(-1).balancePaisa:old.openingPaisa;
    const bs=bills.filter(b=>b.companyId===c.id&&isAccountedBill(b)&&b.postingDate?.startsWith(prefix)).reduce((s,b)=>s+b.totalPaisa,0);
    const ps=payments.filter(p=>p.companyId===c.id&&p.date?.startsWith(prefix));
    const sum=k=>ps.reduce((s,p)=>s+Number(p[k]||0),0);
    const cyl=cylinders.filter(x=>x.companyId===c.id&&x.date?.startsWith(prefix)).reduce((t,x)=>t+cylinderDue(x),0);
    const cheque=sum('chequePaisa'),ait=sum('aitPaisa'),reject=sum('rejectPaisa'),cylinder=sum('cylinderPaisa')+cyl;
    return {companyId:c.id,company:String(c.shortName||'').trim()||c.name,fullName:c.name,shortName:c.shortName||'',previousPaisa:opening,billsPaisa:bs,chequePaisa:cheque,aitPaisa:ait,rejectPaisa:reject,cylinderPaisa:cylinder,closingPaisa:closingBalance(opening,bs,cheque,ait,reject,cylinder)};
   });
   return json({type,year,month,items});
  }
  if(type==='companywise'){
   const companyId=params.get('companyId');if(!companyId)throw new HttpError(400,'Select company');
   const company=companies.find(c=>c.id===companyId);if(!company)throw new HttpError(404,'Company not found');
   const through=`${year}-12-31`;
   const ledger=ledgerForCompany(company,bills,payments,through,cylinders);
   const yearly=ledger.lines.filter(l=>l.date.startsWith(`${year}-`));
   const pre=ledger.lines.filter(l=>l.date<`${year}-01-01`);
   const opening=pre.length?pre.at(-1).balancePaisa:ledger.openingPaisa;
   const billById=new Map(bills.filter(b=>b.companyId===companyId&&isAccountedBill(b)).map(b=>[String(b.billNo),b]));
   return json({type,year,company:String(company.shortName||'').trim()||company.name,fullName:company.name,openingPaisa:opening,closingPaisa:yearly.length?yearly.at(-1).balancePaisa:opening,items:yearly.map(l=>l.type==='bill'?{...l,product:productNames(billById.get(String(l.number))||{})}:l)});
  }
  throw new HttpError(404,'Unknown report');
 }catch(e){return handle(e)}
}
