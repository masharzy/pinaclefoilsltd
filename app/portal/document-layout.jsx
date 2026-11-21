import {COMPANY} from '@/lib/company';
import {challanDate as dateText,challanWeight as weight} from '@/lib/challan-format.mjs';

export function BillTable({items,vatPercent,calculation,renderItem}){
 let running=0;
 const format=value=>value==null?'':(value/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
 return <table className="bill-layout-table">
  <colgroup>{[8,24,9,12,10,11,11,15].map((width,i)=><col key={i} style={{width:width+'%'}}/>)}</colgroup>
  <thead><tr>{['SL No.','Particulars','Qty (kg)','Unit Price','Net Amount','Total','VAT '+vatPercent+'%','Gross Amount'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
  <tbody>{items.map((item,i)=>{
   const net=calculation?.items?.[i]?.amountPaisa;
   const previousVat=Math.round(running*vatPercent/100);
   running+=net??0;
   const vat=net==null?null:Math.round(running*vatPercent/100)-previousVat;
   return <tr key={i}><td>{i+1}</td>
    {renderItem?renderItem(item,i):<><td>{item.product}</td><td>{item.quantityKg}</td><td>{format(Number(item.rateTkPerKg)*100)}</td></>}
    <td>{format(net)}</td><td>{format(net)}</td><td>{format(vat)}</td><td>{format(net==null?null:net+vat)}</td>
   </tr>;
  })}</tbody>
  <tfoot>{[['Total (Net Amount)',calculation?.subtotalPaisa],['Total VAT ('+vatPercent+'%)',calculation?.vatPaisa],['Grand Total',calculation?.totalPaisa]].map(([label,value])=><tr key={label}><th scope="row" colSpan={7}>{label}</th><td>{format(value)}</td></tr>)}</tfoot>
 </table>;
}

export function ChallanPrint({record:r,company:c,settings:s={},preview=false}){
 // The sample's letterhead is a fallback only until actual company identity is saved in Settings.
 const companyName=s.companyName||COMPANY.companyName;
 const tagline=s.tagline||COMPANY.tagline;
 const address=s.officeAddress||COMPANY.officeAddress;
 const phone=s.phone||COMPANY.phone;
 return <article className={preview?"challan-paper challan-preview":"challan-paper"}>
  <header className="challan-letterhead">
   <img src="/pinacle-logo.png" className="challan-logo" alt="Pinnacle Foils mark"/>
   <div className="challan-company">
    <h1>{companyName}</h1>
    <p>{tagline}</p><p>{address}</p><p>Mobile: {phone}</p>
   </div>
  </header>
  <div className="challan-heading">
   <div className="challan-left-meta"><div>ORDER NO. <b>{r.orderNo||r.poNo||''}</b></div><div>DATE: {dateText(r.orderDate||r.poDate)}</div></div>
   <div className="challan-title">CHALLAN</div>
   <div className="challan-right-meta"><div>CHALLAN NO: <b>{r.challanNo||(preview?"Assigned on save":"")}</b></div><div>DATE: {dateText(r.date)}</div></div>
  </div>
  <div className="challan-customer"><div><span>MR/MRS/MESSERS:</span> <strong>{c?.name||''}</strong></div><div><span>ADDRESS:</span> {c?.address||''}</div></div>
  <div className="challan-vat-reference">Vat Challan No: {r.vatChallanNo||''}</div>
  <table className="challan-table">
   <colgroup><col style={{width:'10%'}}/><col style={{width:'71%'}}/><col style={{width:'19%'}}/></colgroup>
   <thead><tr><th>SL NO.</th><th>PARTICULARS</th><th>QUANTITY</th></tr></thead>
   <tbody>{(r.items||[]).map((item,i)=><tr className="challan-product-row" key={i}>
    <td>{String(i+1).padStart(2,'0')}.</td>
    <td className="challan-particulars"><div>{item.product}</div>
     {(item.packingDetails||item.grossWeightKg!=null)&&<div className="challan-product-extra"><span>{item.packingDetails||''}</span>{item.grossWeightKg!=null&&<span>Gross Wt : {weight(item.grossWeightKg)}</span>}</div>}
     {item.batchNo&&<div className="challan-batch">Batch No. {item.batchNo}</div>}
    </td><td>{Number(item.quantityKg)>0?weight(item.quantityKg):""}</td>
   </tr>)}
   <tr className="challan-stamp-space" aria-label="Space reserved for customer's received stamp"><td></td><td></td><td></td></tr></tbody>
  </table>
  <div className="challan-acceptance">Received the above materials in good condition.</div>
  <div className="challan-signatures"><div><span>Received by</span></div><div><span>Authorized Signature</span></div></div>
 </article>
}
