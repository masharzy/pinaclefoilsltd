'use client';
import {COMPANY} from '@/lib/company';
import {useEffect,useState} from 'react';
import {useParams} from 'next/navigation';
import {onAuthStateChanged} from 'firebase/auth';
import {firebaseClient,api} from '@/lib/firebase-client';
import {challanDate,challanWeight} from '@/lib/challan-format.mjs';

const fmt=v=>(Number(v||0)/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const small=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const tens=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
function words(x){x=Math.floor(Math.abs(Number(x)||0));if(x<20)return small[x];if(x<100)return tens[Math.floor(x/10)]+(x%10?' '+words(x%10):'');if(x<1000)return words(Math.floor(x/100))+' Hundred'+(x%100?' '+words(x%100):'');if(x<1e6)return words(Math.floor(x/1000))+' Thousand'+(x%1000?' '+words(x%1000):'');if(x<1e7)return words(Math.floor(x/1e6))+' Million'+(x%1e6?' '+words(x%1e6):'');return words(Math.floor(x/1e7))+' Crore'+(x%1e7?' '+words(x%1e7):'')}
const dateText=challanDate;
const weight=challanWeight;

function ChallanPrint({record:r,company:c,settings:s}){
 // The sample's letterhead is a fallback only until actual company identity is saved in Settings.
 const companyName=s.companyName||COMPANY.companyName;
 const tagline=s.tagline||COMPANY.tagline;
 const address=s.officeAddress||COMPANY.officeAddress;
 const phone=s.phone||COMPANY.phone;
 return <article className="challan-paper">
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
   <div className="challan-right-meta"><div>CHALLAN NO: <b>{r.challanNo}</b></div><div>DATE: {dateText(r.date)}</div></div>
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
    </td><td>{weight(item.quantityKg)}</td>
   </tr>)}
   <tr className="challan-stamp-space" aria-label="Space reserved for customer's received stamp"><td></td><td></td><td></td></tr></tbody>
  </table>
  <div className="challan-acceptance">Received the above materials in good condition.</div>
  <div className="challan-signatures"><div><span>Received by</span></div><div><span>Authorized Signature</span></div></div>
 </article>
}
function BillPrint({record:r,company:c,settings:s}){
 const rows=r.items||[];
 return <article className="invoice-paper">
  <div className="invoice-head"><div><h1>{s.companyName||COMPANY.companyName}</h1><div style={{fontSize:12}}>{s.officeAddress||COMPANY.officeAddress}</div><div style={{fontSize:12}}>{s.phone||COMPANY.phone}</div></div><div className="bill-title">BILL</div></div>
  <div className="invoice-meta"><div><label>CHALLAN NO: </label>{r.challanNo||''}</div><div><label>BILL NO: </label>{r.billNo}</div><div><label>CHALLAN DATE: </label>{dateText(r.challanDate)}</div><div><label>DATE: </label>{dateText(r.billDate)}</div><div><label>ORDER NO: </label>{r.orderNo||''}</div><div><label>ORDER DATE: </label>{dateText(r.orderDate)}</div><div><label>PO NO: </label>{r.poNo||''}</div><div><label>PO DATE: </label>{dateText(r.poDate)}</div><div><label>GRN NO: </label>{r.grnNo||''}</div><div/><div style={{gridColumn:'1/-1',paddingTop:15}}><label>M/S: </label>{c?.name||''}</div><div style={{gridColumn:'1/-1'}}><label>ADDRESS: </label>{c?.address||''}</div></div>
  <table className="invoice-table"><thead><tr><th>SL NO.</th><th>PARTICULARS</th><th>QUANTITY (KG)</th><th>RATE / KG</th><th>AMOUNT (TK)</th></tr></thead><tbody>{rows.map((item,i)=><tr key={i}><td>{i+1}</td><td>{item.product}</td><td>{item.quantityKg}</td><td>{Number(item.rateTkPerKg||0).toFixed(2)}</td><td>{fmt(item.amountPaisa)}</td></tr>)}<tr><td colSpan="4" style={{textAlign:'right'}}>Subtotal</td><td>{fmt(r.subtotalPaisa)}</td></tr><tr><td colSpan="4" style={{textAlign:'right'}}>VAT ({r.vatPercent}%)</td><td>{fmt(r.vatPaisa)}</td></tr><tr><td colSpan="4" style={{textAlign:'right'}}><strong>GRAND TOTAL</strong></td><td><strong>{fmt(r.totalPaisa)}</strong></td></tr></tbody></table>
  <p style={{marginTop:20,fontSize:13,color:'#222'}}>TAKA: {words(Math.floor(r.totalPaisa/100))} Taka {r.totalPaisa%100?words(r.totalPaisa%100)+' Paisa ':''}Only.</p>
  <div className="invoice-sigs"><span>Received By</span><span>Authorised Signature</span></div>
 </article>
}
export default function PrintPage(){
 const params=useParams(); const [model,setModel]=useState(null),[error,setError]=useState('');
 useEffect(()=>{const type=new URLSearchParams(window.location.search).get('type')==='challans'?'challans':'bills';let active=true;try{const unsub=onAuthStateChanged(firebaseClient().auth,async user=>{if(!user){setError('Please sign in first.');return}try{const data=await api('/print/'+params.id+'?type='+type);if(active)setModel(data)}catch(e){if(active)setError(e.message)}});return()=>{active=false;unsub()}}catch(e){setError(e.message)}},[params.id]);
 if(error)return <p style={{padding:30}}>{error}</p>;
 if(!model)return <p style={{padding:30}}>Preparing document…</p>;
 return <><div className="invoice-actions"><button className="primary-action" onClick={()=>window.print()}>Print</button><button className="secondary-action" onClick={()=>window.close()}>Close</button></div>{model.type==='challans'?<ChallanPrint {...model}/>:<BillPrint {...model}/>}</>
}
