'use client';
import {useEffect,useMemo,useState} from 'react';
import {api} from '@/lib/firebase-client';
import {printStatement} from './payment-statement';
// Company Ledger → Payment: cheque details on top, then tick (and search) the due bills this payment settles, post, and print the statement.
const money=p=>(Number(p||0)/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const taka=p=>String(Math.round(Number(p||0))/100);
const toPaisa=v=>{const n=Number(String(v).replace(/,/g,''));return Number.isFinite(n)&&n>=0?Math.round(n*100):NaN};
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Dhaka'}).format(new Date());
const ACCOUNTED=['posted','handed','paid'];
export default function PaymentDialog({companyId,companyName,companyFull,onClose,onDone,fail}){
 const [bills,setBills]=useState(null),[pick,setPick]=useState({}),[date,setDate]=useState(today()),[cheque,setCheque]=useState(''),[chequeTouched,setTouched]=useState(false),[ait,setAit]=useState(''),[ref,setRef]=useState(''),[q,setQ]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(null),[key]=useState(()=>crypto.randomUUID());
 useEffect(()=>{api('/records/bills').then(r=>setBills(r.items||r||[])).catch(e=>{setBills([]);setError(e.message||'Could not load bills.')})},[]);
 const open=useMemo(()=>(bills||[]).filter(b=>b.companyId===companyId&&b.duplicated!==true&&ACCOUNTED.includes(b.status)&&Number(b.totalPaisa||0)-Number(b.paidPaisa||0)>0)
  .sort((a,b)=>String(a.billDate||'').localeCompare(String(b.billDate||''))||String(a.billNo).localeCompare(String(b.billNo),undefined,{numeric:true})),[bills,companyId]);
 const due=b=>Number(b.totalPaisa||0)-Number(b.paidPaisa||0);
 // Search by bill no., PO no. or amount (bill amount / due, with or without commas).
 const shown=useMemo(()=>{const t=q.trim().toLowerCase().replace(/,/g,'');if(!t)return open;return open.filter(b=>pick[b.id]||[b.billNo,b.poNo,b.challanNo,taka(b.totalPaisa),taka(due(b)),money(b.totalPaisa).replace(/,/g,''),money(due(b)).replace(/,/g,'')].some(v=>String(v??'').toLowerCase().includes(t)))},[open,q,pick]);
 const chosen=open.filter(b=>pick[b.id]);
 const paidNow=chosen.reduce((s,b)=>s+(toPaisa(pick[b.id].amount)||0),0);
 const aitP=toPaisa(ait||0)||0;
 // Until the cheque amount is typed by hand it follows the ticked bills: bills paid − AIT.
 useEffect(()=>{if(!chequeTouched)setCheque(paidNow?taka(Math.max(0,paidNow-aitP)):'')},[paidNow,aitP,chequeTouched]);
 const chequeP=toPaisa(cheque||0)||0;
 // When the cheque amount is already typed, a newly ticked bill takes only what is left of it (a part payment stays in the due list).
 function toggle(b,on){setPick(p=>{const n={...p};if(on){const left=chequeTouched?chequeP+aitP-paidNow:0;n[b.id]={amount:taka(left>0&&left<due(b)?left:due(b))}}else delete n[b.id];return n})}
 function edit(b,v){setPick(p=>({...p,[b.id]:{amount:v}}))}
 async function submit(e){
  e.preventDefault();setError('');
  if(!date)return setError('Choose the cheque date.');
  if(!chosen.length)return setError('Tick at least one bill.');
  for(const b of chosen){const a=toPaisa(pick[b.id].amount);if(!(a>0)||a>due(b))return setError('Bill #'+b.billNo+': the paid amount must be more than 0 and not more than its due ('+money(due(b))+').')}
  if(!(chequeP>0||aitP>0))return setError('Enter the cheque amount or AIT.');
  setBusy(true);
  try{
   await api('/records/payments',{method:'POST',headers:{'X-Idempotency-Key':key},body:JSON.stringify({companyId,date,reference:ref,cheque:taka(chequeP),ait:taka(aitP),reject:'0',cylinder:'0',note:'',allocations:chosen.map(b=>({billId:b.id,billNo:b.billNo,paid:taka(toPaisa(pick[b.id].amount))}))})})
  }catch(err){setBusy(false);return setError(err.message||'Could not post the payment.')}
  const failed=[];
  for(const b of chosen){
   try{await api('/records/bills',{method:'PATCH',body:JSON.stringify({id:b.id,action:'paid',paid:taka(Number(b.paidPaisa||0)+toPaisa(pick[b.id].amount)),paidDate:date})})}catch{failed.push('#'+b.billNo)}
  }
  setBusy(false);
  if(failed.length){fail('Cheque and AIT were posted, but the paid amount of '+failed.join(', ')+' could not be saved. Enter it from the Outstanding sheet.')}
  // Statement data: bills with this payment already counted in "paid".
  setDone({company:companyFull||companyName,payment:{date,reference:ref,chequePaisa:chequeP,aitPaisa:aitP},lines:chosen.map(b=>{const a=toPaisa(pick[b.id].amount);return {bill:{...b,paidPaisa:Number(b.paidPaisa||0)+a},paidPaisa:a,paidDate:date}})});
  await onDone(chosen.length,chequeP,aitP);
 }
 if(done)return <div className="dialog-backdrop"><div className="dialog pay-dialog pay-done" role="dialog" aria-modal="true" aria-label="Payment posted">
  <div className="dialog-header"><h2>Payment posted · {companyName}</h2><button type="button" onClick={onClose} aria-label="Close">✕</button></div>
  <div className="dialog-body">
   <p className="pay-ok">✓ {done.lines.length} bill{done.lines.length===1?'':'s'} · Cheque {money(done.payment.chequePaisa)} · AIT {money(done.payment.aitPaisa)}</p>
   <p className="small-note">The statement lists the bills in full and the cheque details (A4 landscape). In the print window choose “Save as PDF” to download it.</p>
  </div>
  <div className="dialog-footer"><button type="button" className="secondary-action" onClick={onClose}>Close</button><button type="button" className="primary-action" onClick={()=>printStatement(done)}>Print / Download statement</button></div>
 </div></div>;
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
  <div className="dialog pay-dialog" role="dialog" aria-modal="true" aria-label="Payment">
   <div className="dialog-header"><h2>Payment · {companyName}</h2><button type="button" onClick={onClose} aria-label="Close" disabled={busy}>✕</button></div>
   <form onSubmit={submit}>
    <div className="dialog-body">
     <h3 className="pay-step"><span>1</span> Cheque details</h3>
     <div className="form-grid">
      <div className="field"><label>CHEQUE NO. / REFERENCE</label><input maxLength={120} value={ref} onChange={e=>setRef(e.target.value)}/></div>
      <div className="field"><label>CHEQUE DATE</label><input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></div>
      <div className="field"><label>CHEQUE AMOUNT (TK)</label><input inputMode="decimal" value={cheque} onChange={e=>{setTouched(true);setCheque(e.target.value)}}/></div>
      <div className="field"><label>AIT (TK)</label><input inputMode="decimal" value={ait} onChange={e=>setAit(e.target.value)}/></div>
     </div>
     <div className="pay-step-row">
      <h3 className="pay-step"><span>2</span> Tick the bills this payment is for</h3>
      <input className="pay-search" type="search" placeholder="Search bill no. / PO no. / amount" aria-label="Search bills" value={q} onChange={e=>setQ(e.target.value)}/>
     </div>
     {bills===null?<p className="small-note">Loading bills…</p>:open.length===0?<p className="small-note">This company has no unpaid bills.</p>:shown.length===0?<p className="small-note">No due bill matches “{q}”.</p>:
     <div className="table-scroll pay-bills"><table className="data-table"><thead><tr><th></th><th>Bill No</th><th>Date</th><th>PO No.</th><th className="num">Bill Amount</th><th className="num">Paid so far</th><th className="num">Due</th><th className="num">Paid Amount</th></tr></thead><tbody>
      {shown.map(b=>{const p=pick[b.id];return <tr key={b.id} className={p?'pay-on':''}>
       <td><input type="checkbox" aria-label={'Select bill '+b.billNo} checked={!!p} onChange={e=>toggle(b,e.target.checked)}/></td>
       <td><strong>#{b.billNo}</strong></td><td>{day(b.billDate)}</td><td>{b.poNo||''}</td><td className="num">{money(b.totalPaisa)}</td><td className="num">{b.paidPaisa?money(b.paidPaisa):''}</td><td className="num">{money(due(b))}</td>
       <td className="num">{p?<input className="pay-in" inputMode="decimal" value={p.amount} onChange={e=>edit(b,e.target.value)} aria-label={'Paid amount of bill '+b.billNo}/>:''}</td>
      </tr>})}
     </tbody></table></div>}
     <p className="pay-sum">Bills ticked: <b>{chosen.length}</b> · Bill Amount: <b>{money(paidNow)}</b> · Cheque + AIT: <b>{money(chequeP+aitP)}</b>{chosen.length>0&&paidNow!==chequeP+aitP&&<span className="pay-warn"> · differs by {money(Math.abs(paidNow-chequeP-aitP))}</span>}</p>
     {error&&<p className="error-message" role="alert">{error}</p>}
    </div>
    <div className="dialog-footer"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy||!chosen.length}>{busy?'Posting…':'Post payment'}</button></div>
   </form>
  </div>
 </div>;
}
