/** Date and weight conventions used on the physical Pinacle Foils challan pad. */
export function challanDate(v){
 return /^\d{4}-\d{2}-\d{2}$/.test(String(v||''))
  ?`${v.slice(8,10)}/${v.slice(5,7)}/${v.slice(0,4)}`
  :v||'';
}
export function challanWeight(v){
 if(v==null||v==='')return '';
 const n=Number(v);
 if(!Number.isFinite(n))return '';
 return `${n.toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:3})} Kg.`;
}
/** Validate stored sanitized delivery-only line items, not invoice monetary items. */
export function validChallanItems(items){
 return Array.isArray(items) && items.length>0 && items.length<=40 &&
  items.every(i=>typeof i.product==='string'&&i.product.trim().length>0&&
   Number.isFinite(i.quantityKg)&&i.quantityKg>0&&i.quantityKg<=1000000&&
   (i.grossWeightKg===null||(Number.isFinite(i.grossWeightKg)&&i.grossWeightKg>=0&&i.grossWeightKg<=1000000)));
}
