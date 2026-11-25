// Turns a bill or challan record into the values and table rows a saved layout is filled with.
import {documentDateText} from './bill-date.mjs';
import {takaInWords} from './accounting.mjs';
import {challanDate,challanWeight} from './challan-format.mjs';
import {esc} from './layout-render.mjs';

const money=paisa=>paisa==null?'':(paisa/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const qty=v=>v==null||v===''?'':new Intl.NumberFormat('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2}).format(v);

export function layoutValues(type,r,company){
 const name=company?.name||'',address=company?.address||'';
 if(type==='challans'){
  return {clientName:name,address,challanNo:r.challanNo||'',date:challanDate(r.date),orderNo:r.orderNo||r.poNo||'',orderDate:challanDate(r.orderDate||r.poDate),vatChallanNo:r.vatChallanNo||''};
 }
 return {billTitle:r.duplicated===true?'Duplicate Bill':'Bill',clientName:name,address,billNo:r.billNo||'',billDate:documentDateText(r.billDate),challanNo:r.challanNo||'',challanDate:documentDateText(r.challanDate),orderNo:r.orderNo||'',orderDate:documentDateText(r.orderDate),
  grNo:r.grnNo||'',grDate:documentDateText(r.grnDate),vatChallanNo:r.vatChallanNo||'',vatChallanDate:documentDateText(r.vatChallanDate),vendorCode:r.vendorCode||'',
  takaInWords:takaInWords(r.totalPaisa),subtotal:money(r.subtotalPaisa),vatAmount:money(r.vatPaisa),totalAmount:money(r.totalPaisa),vatPercent:String(r.vatPercent??15)};
}
/** Rows for the tables that are filled from the document's items. Cells are already HTML-escaped. */
export function layoutRows(type,r){
 if(type==='challans'){
  return {challanItems:(r.items||[]).map((item,i)=>{
   // Same arrangement as the original challan: product, then Box on the left half and Gross Wt on the right half, then Batch No.
   const box=item.packingDetails?esc(/^(box|packing)\b/i.test(item.packingDetails)?item.packingDetails:'Box : '+item.packingDetails):'';
   const gross=item.grossWeightKg!=null?'Gross Wt : '+esc(challanWeight(item.grossWeightKg)):'';
   let html='<div>'+esc(item.product)+'</div>';
   if(box||gross)html+='<div style="display:grid;grid-template-columns:1fr 1fr;column-gap:3mm;margin-top:1mm"><span>'+box+'</span><span>'+gross+'</span></div>';
   if(item.batchNo)html+='<div style="margin-top:1mm">Batch No. '+esc(item.batchNo)+'</div>';
   return [String(i+1).padStart(2,'0')+'.',html,item.quantityKg==null||item.quantityKg===''?'':esc(qty(item.quantityKg))+' Kg.'];
  })};
 }
 const vatPercent=Number(r.vatPercent??15);
 let running=0;
 return {billItems:(r.items||[]).map((item,i)=>{
  const net=r.items?.[i]?.amountPaisa;
  const previousVat=Math.round(running*vatPercent/100);
  running+=net??0;
  const vat=net==null?null:Math.round(running*vatPercent/100)-previousVat;
  return [String(i+1),esc(item.product),esc(qty(item.quantityKg)),money(Number(item.rateTkPerKg)*100),money(net),money(vat),money(net==null?null:net+vat)];
 })};
}
