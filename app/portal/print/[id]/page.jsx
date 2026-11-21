'use client';
import {useEffect,useState} from 'react';
import {useParams} from 'next/navigation';
import {onAuthStateChanged} from 'firebase/auth';
import {firebaseClient,api} from '@/lib/firebase-client';
import {challanDate as dateText} from '@/lib/challan-format.mjs';
import {takaInWords} from '@/lib/accounting.mjs';
import {BillTable,ChallanDocument} from '../../document-layout';


function BillPrint({record:r,company:c}){
 const rows=r.items||[];
 const field=(label,value)=><div className="bill-layout-field"><span>{label}</span><div className="bill-address">{value||''}</div></div>;
 return <article className="invoice-paper bill-layout">
  <div className="bill-title-row"><h3 className="bill-document-title">Bill</h3></div>
  <div className="bill-layout-meta"><div>
   {field('Delivery Challan No.',r.challanNo)}
   {field('Challan Date',dateText(r.challanDate))}
   {field('Order No.',r.orderNo)}
   {field('Order Date',dateText(r.orderDate))}
   {String(r.vendorCode??'').trim()&&field('Vendor Code',r.vendorCode)}
  </div><div>
   {field('Bill No.',r.billNo)}
   {field('Bill Date',dateText(r.billDate))}
   {String(r.grnNo??'').trim()&&field('GR No.',r.grnNo)}
   {String(r.grnDate??'').trim()&&field('GR Date',dateText(r.grnDate))}
  </div></div>
  {field('MR / MRS / MESSRS',<strong>{c?.name}</strong>)}
  {field('Address',c?.address)}
  <BillTable items={rows} vatPercent={r.vatPercent??15} calculation={r}/>
  {field('Taka in words',takaInWords(r.totalPaisa))}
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
