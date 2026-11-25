import {documentDateText as billDateText} from '@/lib/bill-date.mjs';
import {takaInWords} from '@/lib/accounting.mjs';
import {challanDate as dateText,challanWeight as weight} from '@/lib/challan-format.mjs';
import {MAX_DOCUMENT_PRODUCTS} from '@/lib/document-print.mjs';
import {layoutPageHtml} from '@/lib/layout-render.mjs';
import {layoutValues,layoutRows} from '@/lib/layout-data.mjs';

const quantityFormat=new Intl.NumberFormat('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const formatQuantity=value=>value==null||value===''?'':quantityFormat.format(value);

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
    {renderItem?renderItem(item,i):<><td>{item.product}</td><td>{formatQuantity(item.quantityKg)}</td><td>{format(Number(item.rateTkPerKg)*100)}</td></>}
    <td>{format(net)}</td><td>{format(vat)}</td><td>{format(net==null?null:net+vat)}</td>
   </tr>;
  })}
  {!renderItem&&items.length<MAX_DOCUMENT_PRODUCTS&&<tr className="bill-fill-row" aria-hidden="true" style={{height:`calc(var(--bill-row-height,8mm) * ${MAX_DOCUMENT_PRODUCTS-items.length})`}}>{[0,1,2,3,4,5,6].map(i=><td key={i}/>)}</tr>}</tbody>
  <tfoot>{[['Total (Net Amount)',calculation?.subtotalPaisa],['Total VAT ('+vatPercent+'%)',calculation?.vatPaisa],['Total Amount Including VAT ('+vatPercent+'%)',calculation?.totalPaisa]].map(([label,value])=><tr key={label}><td colSpan={3} aria-hidden="true"/><th scope="row" colSpan={3}>{label}</th><td>{format(value)}</td></tr>)}</tfoot>
 </table>;
}

export function LayoutDocument({layout,type,record,company}){
 return <article className="layout-paper document-print" data-layout-doc="1" style={{position:'relative',width:'210mm',height:'296.6mm',overflow:'hidden',background:'#fff',color:'#171717',fontFamily:'Arial,Helvetica,sans-serif'}} dangerouslySetInnerHTML={{__html:layoutPageHtml(layout,{values:layoutValues(type,record,company),rows:layoutRows(type,record)})}}/>;
}

export function ChallanDocument({record:r,company:c,fields,layout}){
 if(layout&&!fields)return <LayoutDocument layout={layout} type="challans" record={r} company={c}/>;
 return <article className={fields?"challan-paper challan-edit":"challan-paper document-print"} >
  <div className="challan-heading">
   <div className="challan-left-meta"><div className="challan-inline"><span>ORDER NO.:</span>{' '}{fields?.orderNo??(r.orderNo||r.poNo||'')}</div><div className="challan-inline"><span>DATE:</span>{' '}{fields?.orderDate??dateText(r.orderDate||r.poDate)}</div></div>
   <div className="challan-title">CHALLAN</div>
   <div className="challan-right-meta"><div className="challan-inline"><span>CHALLAN NO:</span>{' '}{fields?.challanNo??r.challanNo}</div>{fields?.serialMessage&&<p className="serial-field-error" role="alert">{fields.serialMessage}</p>}<div className="challan-inline"><span>DATE:</span>{' '}{fields?.date??dateText(r.date)}</div></div>
  </div>
  <div className="challan-customer"><div><span>Name of Client:</span>{' '}{fields?.company??<strong className="document-client-name">{c?.name}</strong>}</div><div><span>Address:</span> {c?.address||''}</div></div>
  {(fields||String(r.vatChallanNo??'').trim())&&<div className="challan-vat-reference"><div className="challan-inline"><span>Vat Challan No:</span>{' '}{fields?.vatChallanNo??(r.vatChallanNo||'')}</div></div>}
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
     <td>{controls?.quantity??(item.quantityKg==null||item.quantityKg===''?'':`${formatQuantity(item.quantityKg)} Kg.`)}</td>
    </tr>;
   })}
   {!fields&&(r.items||[]).length<MAX_DOCUMENT_PRODUCTS&&<tr className="challan-fill-row" aria-hidden="true" style={{height:`calc(var(--challan-row-height,17mm) * ${MAX_DOCUMENT_PRODUCTS-(r.items||[]).length})`}}><td/><td/><td/></tr>}
   <tr className="challan-stamp-space" aria-label="Space reserved for customer's received stamp"><td></td><td></td><td></td></tr></tbody>
  </table>
  <div className="challan-acceptance">Received the above materials in good condition.</div>
  <div className="challan-signatures"><div><span>Received by</span></div><div><span>Authorized Signature</span></div></div>
 </article>
}

export function BillPrint({record:r,company:c,duplicate=r.duplicated===true,layout}){
 if(layout)return <LayoutDocument layout={layout} type="bills" record={r} company={c}/>;
 const rows=r.items||[];
 const field=(label,value)=><div className="bill-print-field"><strong>{label}:</strong>{' '}{value}</div>;
 return <article className="invoice-paper bill-layout document-print" >
  <div className="bill-title-row"><h3 className="bill-document-title">{duplicate?'Duplicate Bill':'Bill'}</h3></div>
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
   {String(r.vatChallanNo??'').trim()&&field('VAT Challan No.',r.vatChallanNo)}
   {String(r.vatChallanDate??'').trim()&&field('VAT Challan Date',billDateText(r.vatChallanDate))}
  </div></div>
  {field('Name of Client',<strong>{c?.name}</strong>)}
  {field('Address',c?.address)}
  <BillTable items={rows} vatPercent={r.vatPercent??15} calculation={r}/>
  <div className="bill-amount-in-words"><strong>Taka in words: {takaInWords(r.totalPaisa)}</strong></div>
  <div className="bill-layout-signatures"><span>Received by</span><span>Authorised Signature</span></div>
 </article>;
}
