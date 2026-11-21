import {billDateText} from '@/lib/bill-date.mjs';
import {takaInWords} from '@/lib/accounting.mjs';
import {COMPANY} from '@/lib/company';
import {challanDate as dateText,challanWeight as weight} from '@/lib/challan-format.mjs';

export function BillTable({items,vatPercent,calculation,renderItem}){
 let running=0;
 const format=value=>value==null?'':(value/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
 return <table className="bill-layout-table">
  <colgroup>{[8,30,10,12,13,12,15].map((width,i)=><col key={i} style={{width:width+'%'}}/>)}</colgroup>
  <thead><tr>{['SL No.','Particulars','Quantity (KG)','Unit Price','Net Amount','VAT Amount ('+vatPercent+'%)','Gross Amount'].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
  <tbody>{items.map((item,i)=>{
   const net=calculation?.items?.[i]?.amountPaisa;
   const previousVat=Math.round(running*vatPercent/100);
   running+=net??0;
   const vat=net==null?null:Math.round(running*vatPercent/100)-previousVat;
   return <tr key={i}><td>{i+1}</td>
    {renderItem?renderItem(item,i):<><td>{item.product}</td><td>{item.quantityKg}</td><td>{format(Number(item.rateTkPerKg)*100)}</td></>}
    <td>{format(net)}</td><td>{format(vat)}</td><td>{format(net==null?null:net+vat)}</td>
   </tr>;
  })}</tbody>
  <tfoot>{[['Total',calculation?.subtotalPaisa],['Total VAT ('+vatPercent+'%)',calculation?.vatPaisa],['Grand Total',calculation?.totalPaisa]].map(([label,value])=><tr key={label}><td colSpan={4} aria-hidden="true"/><th scope="row" colSpan={2}>{label}</th><td>{format(value)}</td></tr>)}</tfoot>
 </table>;
}

export function ChallanDocument({record:r,company:c,settings:s={},fields}){
 // The sample's letterhead is a fallback only until actual company identity is saved in Settings.
 const companyName=s.companyName||COMPANY.companyName;
 const tagline=s.tagline||COMPANY.tagline;
 const address=s.officeAddress||COMPANY.officeAddress;
 const phone=s.phone||COMPANY.phone;
 return <article className={fields?"challan-paper challan-edit":"challan-paper document-print"}>
  <header className="challan-letterhead">
   <img src="/pinacle-logo.png" className="challan-logo" alt="Pinnacle Foils mark"/>
   <div className="challan-company">
    <h1>{companyName}</h1>
    <p>{tagline}</p><p>{address}</p><p>Mobile: {phone}</p>
   </div>
  </header>
  <div className="challan-heading">
   <div className="challan-left-meta"><div className="challan-inline"><span>ORDER NO.</span>{fields?.orderNo??<b>{r.orderNo||r.poNo||''}</b>}</div><div className="challan-inline"><span>DATE:</span>{fields?.orderDate??dateText(r.orderDate||r.poDate)}</div></div>
   <div className="challan-title">CHALLAN</div>
   <div className="challan-right-meta"><div className="challan-inline"><span>CHALLAN NO:</span>{fields?.challanNo??<b>{r.challanNo}</b>}</div>{fields?.serialMessage&&<p className="serial-field-error" role="alert">{fields.serialMessage}</p>}<div className="challan-inline"><span>DATE:</span>{fields?.date??dateText(r.date)}</div></div>
  </div>
  <div className="challan-customer"><div><span>MR/MRS/MESSERS:</span> {fields?.company??<strong>{c?.name||''}</strong>}</div><div><span>ADDRESS:</span> {c?.address||''}</div></div>
  <div className="challan-vat-reference"><div className="challan-inline"><span>Vat Challan No:</span>{fields?.vatChallanNo??(r.vatChallanNo||'')}</div></div>
  <table className="challan-table">
   <colgroup><col style={{width:'10%'}}/><col style={{width:'71%'}}/><col style={{width:'19%'}}/></colgroup>
   <thead><tr><th>SL NO.</th><th>PARTICULARS</th><th>QUANTITY</th></tr></thead>
   <tbody>{(r.items||[]).map((item,i)=>{
    const controls=fields?.item(item,i);
    return <tr className="challan-product-row" key={i}>
     <td>{String(i+1).padStart(2,'0')}.{controls?.remove}</td>
     <td className="challan-particulars">
      <div>{controls?.particulars??item.product}</div>
      {(controls||item.packingDetails||item.grossWeightKg!=null)&&<div className="challan-product-extra">
       {controls?.packing??<span>{item.packingDetails&&(/^(box|packing)\b/i.test(item.packingDetails)?item.packingDetails:'Box : '+item.packingDetails)}</span>}
       {controls?.gross??(item.grossWeightKg!=null&&<span>Gross Wt : {weight(item.grossWeightKg)}</span>)}
      </div>}
      {(controls||item.batchNo)&&<div className="challan-batch">{controls?.batch??('Batch No. '+item.batchNo)}</div>}
     </td>
     <td>{controls?.quantity??weight(item.quantityKg)}</td>
    </tr>;
   })}
   <tr className="challan-stamp-space" aria-label="Space reserved for customer's received stamp"><td></td><td></td><td></td></tr></tbody>
  </table>
  <div className="challan-acceptance">Received the above materials in good condition.</div>
  <div className="challan-signatures"><div><span>Received by</span></div><div><span>Authorized Signature</span></div></div>
 </article>
}

export function BillPrint({record:r,company:c,duplicate=false,referenceBill=''}){
 const rows=r.items||[];
 const field=(label,value)=><div className="bill-layout-field"><span>{label}:</span><div className="bill-address">{value||''}</div></div>;
 return <article className="invoice-paper bill-layout document-print">
  <div className="bill-title-row"><h3 className="bill-document-title">{duplicate?'Duplicate Bill':'Bill'}</h3></div>
  {duplicate&&referenceBill&&<p>Reference Bill: {referenceBill}</p>}
  <div className="bill-layout-meta"><div>
   {field('D. Challan No.',r.challanNo)}
   {field('Challan Date',billDateText(r.challanDate))}
   {field('Order No.',r.orderNo)}
   {field('Order Date',billDateText(r.orderDate))}
   {String(r.vendorCode??'').trim()&&field('Vendor Code',r.vendorCode)}
  </div><div>
   {field('Bill No.',r.billNo)}
   {field('Bill Date',billDateText(r.billDate))}
   {String(r.grnNo??'').trim()&&field('GR No.',r.grnNo)}
   {String(r.grnDate??'').trim()&&field('GR Date',billDateText(r.grnDate))}
  </div></div>
  {field('MR / MRS / MESSRS',<strong>{c?.name}</strong>)}
  {field('Address',c?.address)}
  <BillTable items={rows} vatPercent={r.vatPercent??15} calculation={r}/>
  {field('Taka in words',takaInWords(r.totalPaisa))}
  <div className="bill-layout-signatures"><span>Received by</span><span>Authorised Signature</span></div>
 </article>;
}
