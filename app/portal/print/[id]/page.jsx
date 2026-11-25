'use client';
import {useEffect,useRef,useState} from 'react';
import {useParams} from 'next/navigation';
import {onAuthStateChanged} from 'firebase/auth';
import {firebaseClient,api} from '@/lib/firebase-client';
import {printA4Document} from '@/lib/document-print.mjs';
import {BillPrint,ChallanDocument} from '../../document-layout';
import {printLayout} from '@/lib/layout-print.js';
import {layoutValues,layoutRows} from '@/lib/layout-data.mjs';

async function printWithLayout(model){
 const layouts=await api('/layouts');
 const layout=model.type==='challans'?layouts.challan:layouts.bill;
 if(!layout)return false;
 const css=(layouts.fonts||[]).map(f=>'@font-face{font-family:"'+String(f.name).replace(/["\\]/g,'')+'";src:url(data:'+f.mime+';base64,'+f.data+')}').join('');
 await printLayout(layout,{values:layoutValues(model.type,model.record,model.company),rows:layoutRows(model.type,model.record)},css);
 return true;
}


export default function PrintPage(){
 const printRef=useRef(null);
 const params=useParams(); const [model,setModel]=useState(null),[error,setError]=useState('');
 useEffect(()=>{const type=new URLSearchParams(window.location.search).get('type')==='challans'?'challans':'bills';let active=true;try{const unsub=onAuthStateChanged(firebaseClient().auth,async user=>{if(!user){setError('Please sign in first.');return}try{const data=await api('/print/'+params.id+'?type='+type);if(active)setModel(data)}catch(e){if(active)setError(e.message)}});return()=>{active=false;unsub()}}catch(e){setError(e.message)}},[params.id]);
 if(error)return <p style={{padding:30}}>{error}</p>;
 if(!model)return <p style={{padding:30}}>Preparing document…</p>;
 return <><div className="invoice-actions"><button className="primary-action" onClick={()=>printWithLayout(model).then(done=>done||printA4Document(printRef.current?.querySelector('.document-print'))).catch(e=>setError(e.message))}>Print</button><button className="secondary-action" onClick={()=>window.close()}>Close</button></div><div className="document-print-container" ref={printRef}>{model.type==='challans'?<ChallanDocument {...model}/>:<BillPrint {...model}/>}</div></>
}
