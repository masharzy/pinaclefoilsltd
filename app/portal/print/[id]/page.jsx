'use client';
import {useEffect,useState} from 'react';
import {useParams} from 'next/navigation';
import {onAuthStateChanged} from 'firebase/auth';
import {firebaseClient,api} from '@/lib/firebase-client';
import {challanDate as dateText} from '@/lib/challan-format.mjs';
import {BillTable,ChallanDocument} from '../../document-layout';

const small=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const tens=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
function words(x){x=Math.floor(Math.abs(Number(x)||0));if(x<20)return small[x];if(x<100)return tens[Math.floor(x/10)]+(x%10?' '+words(x%10):'');if(x<1000)return words(Math.floor(x/100))+' Hundred'+(x%100?' '+words(x%100):'');if(x<1e6)return words(Math.floor(x/1000))+' Thousand'+(x%1000?' '+words(x%1000):'');if(x<1e7)return words(Math.floor(x/1e6))+' Million'+(x%1e6?' '+words(x%1e6):'');return words(Math.floor(x/1e7))+' Crore'+(x%1e7?' '+words(x%1e7):'')}

function BillPrint({record:r,company:c}){
 const rows=r.items||[];
 const field=(label,value)=><div className="bill-layout-field"><span>{label}</span><div className="bill-address">{value||''}</div></div>;
 return <article className="invoice-paper bill-layout">
  <h3>Bills Format</h3>
  <div className="bill-layout-meta"><div>
   {field('Delivery Challan No.',r.challanNo)}
   {field('Challan Date',dateText(r.challanDate))}
   {field('Order Date',dateText(r.orderDate||r.poDate))}
   {field('Order No.',r.orderNo||r.poNo)}
   {r.vendorCode&&field('Vendor Code',r.vendorCode)}
  </div><div>
   {field('Bill No.',r.billNo)}
   {field('Date',dateText(r.billDate))}
   {r.grnNo&&field('GR No.',r.grnNo)}
   {r.grnDate&&field('GR Date',dateText(r.grnDate))}
  </div></div>
  {field('Company Name',c?.name)}
  {field('Address',c?.address)}
  <BillTable items={rows} vatPercent={r.vatPercent??15} calculation={r}/>
  {field('Taka in words',r.amountWords||words(Math.floor(r.totalPaisa/100))+' Taka '+(r.totalPaisa%100?words(r.totalPaisa%100)+' Paisa ':'')+'Only.')}
  <div className="bill-layout-signatures"><span>Received by</span><span>Authorised Signature</span></div>
 </article>;
}
export default function PrintPage(){
 const params=useParams(); const [model,setModel]=useState(null),[error,setError]=useState('');
 useEffect(()=>{const type=new URLSearchParams(window.location.search).get('type')==='challans'?'challans':'bills';let active=true;try{const unsub=onAuthStateChanged(firebaseClient().auth,async user=>{if(!user){setError('Please sign in first.');return}try{const data=await api('/print/'+params.id+'?type='+type);if(active)setModel(data)}catch(e){if(active)setError(e.message)}});return()=>{active=false;unsub()}}catch(e){setError(e.message)}},[params.id]);
 if(error)return <p style={{padding:30}}>{error}</p>;
 if(!model)return <p style={{padding:30}}>Preparing document…</p>;
 return <><div className="invoice-actions"><button className="primary-action" onClick={()=>window.print()}>Print</button><button className="secondary-action" onClick={()=>window.close()}>Close</button></div>{model.type==='challans'?<ChallanDocument {...model}/>:<BillPrint {...model}/>}</>
}
