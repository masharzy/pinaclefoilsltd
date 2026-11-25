import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,HttpError} from '@/lib/security';
import {canReport,REPORT_ACCESS} from '@/lib/permissions';
import {ledgerForCompany,closingBalance,isAccountedBill} from '@/lib/accounting.mjs';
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
  const [companies,bills,payments]=await Promise.all(['companies','bills','payments'].map(list));
  const companyName=id=>companies.find(x=>x.id===id)?.name||'Unknown company';
  if(type==='bill-entry'){
   const items=bills.filter(b=>isAccountedBill(b)&&b.postingDate?.startsWith(prefix)).sort((a,b)=>String(a.billNo).localeCompare(String(b.billNo),undefined,{numeric:true})).map(b=>({
    id:b.id,billNo:b.billNo,billDate:b.billDate,challanDate:b.challanDate,challanNo:b.challanNo,poNo:b.poNo||b.orderNo||'',itemCount:(b.items||[]).length,
    quantityKg:b.netQuantityKg,rateTkPerKg:b.items?.[0]?.rateTkPerKg,amountPaisa:b.subtotalPaisa,vatPaisa:b.vatPaisa,totalPaisa:b.totalPaisa,wastageKg:b.wastageKg,grandQuantityKg:b.grandQuantityKg,productName:(b.items||[]).map(i=>i.product).join(', '),company:companyName(b.companyId),id:b.id
   }));
   return json({type,year,month,items});
  }
  if(type==='outstanding-detail'){
   const companyId=params.get('companyId');if(!companyId)throw new HttpError(400,'Select a company');
   const company=companies.find(c=>c.id===companyId);if(!company)throw new HttpError(404,'Company not found');
   const first=`${prefix}-01`,last=`${prefix}-31`;
   const ledger=ledgerForCompany(company,bills,payments,last);
   const before=ledger.lines.filter(l=>l.date<first);
   const openingPaisa=before.length?before.at(-1).balancePaisa:ledger.openingPaisa;
   const rows=ledger.lines.filter(l=>l.date.startsWith(prefix));
   return json({type,year,month,companyId,company:company.name,openingPaisa,closingPaisa:rows.length?rows.at(-1).balancePaisa:openingPaisa,items:rows});
  }
  if(type==='outstanding'){
   const end=`${prefix}-31`,prev=`${prefix}-01`;
   const items=companies.map(c=>{
    const old=ledgerForCompany(c,bills,payments,'9999-12-31');
    const pre=ledgerForCompany(c,bills,payments,prev).lines.filter(x=>x.date<prev);
    const opening=pre.length?pre.at(-1).balancePaisa:old.openingPaisa;
    const bs=bills.filter(b=>b.companyId===c.id&&isAccountedBill(b)&&b.postingDate?.startsWith(prefix)).reduce((s,b)=>s+b.totalPaisa,0);
    const ps=payments.filter(p=>p.companyId===c.id&&p.date?.startsWith(prefix));
    const sum=k=>ps.reduce((s,p)=>s+Number(p[k]||0),0);
    const cheque=sum('chequePaisa'),ait=sum('aitPaisa'),reject=sum('rejectPaisa'),cylinder=sum('cylinderPaisa');
    return {companyId:c.id,company:c.name,previousPaisa:opening,billsPaisa:bs,chequePaisa:cheque,aitPaisa:ait,rejectPaisa:reject,cylinderPaisa:cylinder,closingPaisa:closingBalance(opening,bs,cheque,ait,reject,cylinder)};
   });
   return json({type,year,month,items});
  }
  if(type==='companywise'){
   const companyId=params.get('companyId');if(!companyId)throw new HttpError(400,'Select company');
   const company=companies.find(c=>c.id===companyId);if(!company)throw new HttpError(404,'Company not found');
   const through=`${year}-12-31`;
   const ledger=ledgerForCompany(company,bills,payments,through);
   const yearly=ledger.lines.filter(l=>l.date.startsWith(`${year}-`));
   const pre=ledger.lines.filter(l=>l.date<`${year}-01-01`);
   const opening=pre.length?pre.at(-1).balancePaisa:ledger.openingPaisa;
   return json({type,year,company:company.name,openingPaisa:opening,closingPaisa:yearly.length?yearly.at(-1).balancePaisa:opening,items:yearly});
  }
  throw new HttpError(404,'Unknown report');
 }catch(e){return handle(e)}
}
