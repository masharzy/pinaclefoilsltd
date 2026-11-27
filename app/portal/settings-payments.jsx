'use client';
import {useMemo,useState} from 'react';
import {api} from '@/lib/firebase-client';
import {printStatement} from './payment-statement';
// Settings → Payment: every posted payment with its statement. Owner / Administrator can correct the amounts.
const money=p=>(Number(p||0)/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const taka=p=>String(Math.round(Number(p||0))/100);
const day=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const nick=c=>c?(c.shortName||c.name):'';
function EditDialog({payment,bills,company,onSaved,onClose}){
 const [f,setF]=useState({date:payment.date||'',reference:payment.reference||'',cheque:taka(payment.chequePaisa),ait:taka(payment.aitPaisa)});
 const [alloc,setAlloc]=useState(()=>Object.fromEntries((payment.allocations||[]).map(a=>[a.billId,taka(a.paidPaisa)])));
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const byId=useMemo(()=>new Map(bills.map(b=>[b.id,b])),[bills]);
 async function save(e){
  e.preventDefault();setBusy(true);setError('');
  try{await api('/payments',{method:'PATCH',body:JSON.stringify({id:payment.id,date:f.date,reference:f.reference,cheque:f.cheque,ait:f.ait,allocations:(payment.allocations||[]).map(a=>({billId:a.billId,paid:alloc[a.billId]??'0'}))})});await onSaved();onClose()}
  catch(err){setError(err.message||'Could not save.');setBusy(false)}
 }
 const sum=Object.values(alloc).reduce((s,v)=>s+(Number(String(v).replace(/,/g,''))||0),0);
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}><div className="dialog pay-dialog" role="dialog" aria-modal="true" aria-label="Edit payment">
  <div className="dialog-header"><h2>Edit payment · {nick(company)}</h2><button type="button" onClick={onClose} aria-label="Close" disabled={busy}>✕</button></div>
  <form onSubmit={save}><div className="dialog-body">
   <div className="form-grid">
    <div className="field"><label>CHEQUE NO. / REFERENCE</label><input maxLength={120} value={f.reference} onChange={e=>setF({...f,reference:e.target.value})}/></div>
    <div className="field"><label>CHEQUE DATE</label><input type="date" required value={f.date} onChange={e=>setF({...f,date:e.target.value})}/></div>
    <div className="field"><label>CHEQUE AMOUNT (TK)</label><input inputMode="decimal" value={f.cheque} onChange={e=>setF({...f,cheque:e.target.value})}/></div>
    <div className="field"><label>AIT (TK)</label><input inputMode="decimal" value={f.ait} onChange={e=>setF({...f,ait:e.target.value})}/></div>
   </div>
   {(payment.allocations||[]).length>0?<><h3 className="pay-step">Bills paid by this payment</h3>
    <div className="table-scroll pay-bills"><table className="data-table"><thead><tr><th>Bill No</th><th>Date</th><th>PO No.</th><th className="num">Bill Amount</th><th className="num">Paid by this payment</th></tr></thead><tbody>
     {payment.allocations.map(a=>{const b=byId.get(a.billId);return <tr key={a.billId}><td><strong>#{a.billNo}</strong></td><td>{day(b?.billDate)}</td><td>{b?.poNo||''}</td><td className="num">{b?money(b.totalPaisa):'(bill removed)'}</td><td className="num"><input className="pay-in" inputMode="decimal" value={alloc[a.billId]??''} onChange={e=>setAlloc(m=>({...m,[a.billId]:e.target.value}))} aria-label={'Amount of bill '+a.billNo}/></td></tr>})}
    </tbody></table></div>
    <p className="pay-sum">Bill Amount (total): <b>{money(Math.round(sum*100))}</b> · Cheque + AIT: <b>{money(Math.round(((Number(f.cheque)||0)+(Number(f.ait)||0))*100))}</b>. Set a bill's amount to 0 to take it off this payment.</p></>
   :<p className="small-note">This payment was posted before bills were attached to it, so only the amounts and date can be changed.</p>}
   {error&&<p className="error-message" role="alert">{error}</p>}
  </div><div className="dialog-footer"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy}>{busy?'Saving…':'Save changes'}</button></div></form>
 </div></div>;
}
export default function SettingsPayments({payments=[],bills=[],companies=[],reload,success,fail}){
 const [q,setQ]=useState(''),[edit,setEdit]=useState(null);
 const co=useMemo(()=>new Map(companies.map(c=>[c.id,c])),[companies]);
 const rows=useMemo(()=>[...payments].filter(p=>Number(p.chequePaisa||0)+Number(p.aitPaisa||0)>0||p.allocations?.length)
  .filter(p=>{const t=q.trim().toLowerCase().replace(/,/g,'');return !t||[nick(co.get(p.companyId)),p.reference,p.date,day(p.date),taka(p.chequePaisa),taka(p.aitPaisa),(p.allocations||[]).map(a=>a.billNo).join(' ')].some(v=>String(v||'').toLowerCase().includes(t))})
  .sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.createdAt||'').localeCompare(String(a.createdAt||''))),[payments,q,co]);
 function statement(p){
  const lines=(p.allocations||[]).map(a=>({bill:bills.find(b=>b.id===a.billId),paidPaisa:a.paidPaisa,paidDate:p.date})).filter(l=>l.bill);
  if(!lines.length)return fail('The bills of this payment are no longer available.');
  printStatement({company:co.get(p.companyId)?.name||'',payment:{date:p.date,reference:p.reference,chequePaisa:p.chequePaisa,aitPaisa:p.aitPaisa},lines});
 }
 return <div className="data-card">
  <div className="toolbar search-row"><input type="search" placeholder="Search by company, cheque no., date, amount or bill no…" aria-label="Search payments" value={q} onChange={e=>setQ(e.target.value)}/></div>
  <div className="table-scroll"><table className="data-table"><thead><tr><th>DATE</th><th>COMPANY</th><th>CHEQUE NO.</th><th className="num">CHEQUE</th><th className="num">AIT</th><th>BILLS</th><th>ACTIONS</th></tr></thead><tbody>
   {rows.length===0&&<tr><td colSpan={7} className="empty-cell">No payments yet. Post one from Company Ledger → Payment.</td></tr>}
   {rows.map(p=><tr key={p.id}><td>{day(p.date)}</td><td><strong>{nick(co.get(p.companyId))}</strong></td><td>{p.reference||''}</td><td className="num">{money(p.chequePaisa)}</td><td className="num">{money(p.aitPaisa)}</td>
    <td>{(p.allocations||[]).map(a=>'#'+a.billNo).join(', ')||<span className="small-note">—</span>}</td>
    <td><div className="icon-actions">{p.allocations?.length>0&&<button type="button" className="sc-link" onClick={()=>statement(p)}>Statement</button>}<button type="button" className="sc-link" onClick={()=>setEdit(p)}>Edit</button></div></td></tr>)}
  </tbody></table></div>
  {edit&&<EditDialog payment={edit} bills={bills} company={co.get(edit.companyId)} onSaved={async()=>{await reload();success('Payment updated.')}} onClose={()=>setEdit(null)}/>}
 </div>;
}
