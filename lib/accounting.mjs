const round = n=>Math.round((n+Number.EPSILON)*100)/100;
export function calculateBill(items,vatPercent=15){
 const sanitized=items.map(i=>({product:String(i.product||'').trim(),quantityKg:Number(i.quantityKg||0),wastageKg:Number(i.wastageKg||0),rateTkPerKg:Number(i.rateTkPerKg||0)}));
 if(!sanitized.length||sanitized.some(i=>!i.product || !Number.isFinite(i.quantityKg) || i.quantityKg<=0||!Number.isFinite(i.rateTkPerKg)||i.rateTkPerKg<0||!Number.isFinite(i.wastageKg)||i.wastageKg<0))throw Error('Invalid line item');
 if(!Number.isFinite(vatPercent)||vatPercent<0||vatPercent>100)throw Error('Invalid VAT');
 const enriched=sanitized.map(i=>({...i,amountPaisa:Math.round(i.quantityKg*i.rateTkPerKg*100)}));
 const sub=enriched.reduce((s,i)=>s+i.amountPaisa,0);
 const vat=Math.round(sub*vatPercent/100);
 return {items:enriched,subtotalPaisa:sub,vatPaisa:vat,totalPaisa:sub+vat,netQuantityKg:round(enriched.reduce((s,i)=>s+i.quantityKg,0)),wastageKg:round(enriched.reduce((s,i)=>s+i.wastageKg,0)),grandQuantityKg:round(enriched.reduce((s,i)=>s+i.quantityKg+i.wastageKg,0))};
}
export function closingBalance(openingPaisa,billsPaisa,chequePaisa,aitPaisa,rejectPaisa=0,cylinderPaisa=0){
 return openingPaisa+billsPaisa-chequePaisa-aitPaisa-rejectPaisa+cylinderPaisa;
}
export function parseTaka(v){const n=Number(v); if(!Number.isFinite(n)||n<0||n>1e11)throw Error('Invalid amount');return Math.round(n*100)}
export function money(paisa){return Number(paisa||0)/100}
export function inPeriod(date,year,month){return String(date||'').slice(0,7)===(month?`${year}-${String(month).padStart(2,'0')}`:String(year)) || (!month&&String(date||'').startsWith(`${year}-`))}
export function ledgerForCompany(company,bills,payments,through,cylinders=[]){
 const starting=Number(company.openingPaisa||0);
 const start=company.openingDate||'2026-01-01';
 const lines=[];
 for(const b of bills)if(b.companyId===company.id&&isAccountedBill(b)&&b.postingDate>=start&&b.postingDate<=through)lines.push({date:b.postingDate,type:'bill',number:b.billNo,description:'Sales bill',deltaPaisa:b.totalPaisa});
 for(const p of payments)if(p.companyId===company.id&&p.date>=start&&p.date<=through)lines.push({date:p.date,type:'payment',number:p.reference||p.id,description:'Cheque / AIT / adjustment',deltaPaisa:-Number(p.chequePaisa||0)-Number(p.aitPaisa||0)-Number(p.rejectPaisa||0)+Number(p.cylinderPaisa||0),...p});
 // Cylinder bills add what is still unpaid (amount − payment) on the cylinder bill date, as in the Outstanding workbook.
 for(const c of cylinders)if(c.companyId===company.id&&c.date>=start&&c.date<=through)lines.push({date:c.date,type:'cylinder',number:c.billNo||'',description:'Cylinder bill',deltaPaisa:cylinderDue(c),cylinderPaisa:cylinderDue(c)});
 lines.sort((a,b)=>a.date.localeCompare(b.date)||a.type.localeCompare(b.type));
 let balance=starting;
 return {openingPaisa:starting,lines:lines.map(l=>{balance+=l.deltaPaisa;return {...l,balancePaisa:balance}}),closingPaisa:balance};
}

const units=['Zero','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const tens=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];

function numberWords(value){
 for(const [size,label] of [[10000000,'Crore'],[100000,'Lakh'],[1000,'Thousand'],[100,'Hundred']]){
  if(value>=size)return numberWords(Math.floor(value/size))+' '+label+(value%size?' '+numberWords(value%size):'');
 }
 if(value<20)return units[value];
 return tens[Math.floor(value/10)]+(value%10?' '+units[value%10]:'');
}

export function takaInWords(totalPaisa){
 if(!Number.isSafeInteger(totalPaisa)||totalPaisa<0)return '';
 const taka=Math.floor(totalPaisa/100);
 const paisa=totalPaisa%100;
 const takaPart=taka>0||!paisa?numberWords(taka)+' Taka':'';
 const paisaPart=paisa?(takaPart?' and ':'')+numberWords(paisa)+' Paisa':'';
 return takaPart+paisaPart+' Only.';
}

export function isAccountedBill(bill){return bill.duplicated!==true&&['posted','handed','paid'].includes(bill.status)}

export function cylinderDue(c){return Number(c.amountPaisa||0)-Number(c.paymentPaisa||0)}
