// Turns a bill or challan record into the values and table rows a saved layout is filled with.
import {documentDateText} from './bill-date.mjs';
import {takaInWords} from './accounting.mjs';
import {challanDate,challanWeight} from './challan-format.mjs';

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
/** One set of field values per item; the item row of the layout decides how they are laid out. */
export function layoutRows(type,r){
 if(type==='challans'){
  return {challanItems:(r.items||[]).map((item,i)=>({
   sl:String(i+1).padStart(2,'0')+'.',
   product:item.product||'',
   packing:item.packingDetails?(/^(box|packing)\b/i.test(item.packingDetails)?item.packingDetails:'Box : '+item.packingDetails):'',
   grossWt:item.grossWeightKg!=null?challanWeight(item.grossWeightKg):'',
   batchNo:item.batchNo||'',
   qty:item.quantityKg==null||item.quantityKg===''?'':qty(item.quantityKg)+' Kg.'
  }))};
 }
 const vatPercent=Number(r.vatPercent??15);
 let running=0;
 return {billItems:(r.items||[]).map((item,i)=>{
  const net=item.amountPaisa;
  const previousVat=Math.round(running*vatPercent/100);
  running+=net??0;
  const vat=net==null?null:Math.round(running*vatPercent/100)-previousVat;
  return {sl:String(i+1),product:item.product||'',qty:qty(item.quantityKg),rate:money(Number(item.rateTkPerKg)*100),net:money(net),vat:money(vat),gross:money(net==null?null:net+vat)};
 })};
}
