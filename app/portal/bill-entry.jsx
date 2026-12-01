'use client';
import {useEffect,useMemo,useState} from 'react';
import {createPortal} from 'react-dom';
import ScrollArrows from './scroll-arrows';

const kg=v=>v==null||v===''?'—':Number(v).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:3});
const round=v=>Math.round(Number(v)*1000)/1000;

/**
 * Bill Entry for one month: the Excel "Bill Entry" columns, with the bill date editable per row
 * and the month's wastage posted for every bill in one save.
 */
export default function BillEntry({rows,canEdit,fmt,onSaveDate,onSaveWastage,slot=null}){
 const [editing,setEditing]=useState(false);
 const [draft,setDraft]=useState({});
 const [busy,setBusy]=useState(false);
 const [dateBusy,setDateBusy]=useState('');
 const list=rows||[];
 useEffect(()=>{if(!editing)setDraft({})},[editing]);
 const value=r=>draft[r.id]!==undefined?draft[r.id]:(r.wastageKg??0);
 const changed=useMemo(()=>list.filter(r=>draft[r.id]!==undefined&&draft[r.id]!==''&&round(draft[r.id])!==round(r.wastageKg||0)),[list,draft]);
 const invalid=Object.values(draft).some(v=>v!==''&&(!Number.isFinite(Number(v))||Number(v)<0));
 const totals=useMemo(()=>list.reduce((t,r)=>{
  const w=editing&&draft[r.id]!==undefined&&draft[r.id]!==''?Number(draft[r.id])||0:Number(r.wastageKg||0);
  t.qty+=Number(r.quantityKg||0);t.amount+=Number(r.amountPaisa||0);t.vat+=Number(r.vatPaisa||0);t.total+=Number(r.totalPaisa||0);t.w+=w;t.grand+=Number(r.quantityKg||0)+w;return t;
 },{qty:0,amount:0,vat:0,total:0,w:0,grand:0}),[list,draft,editing]);

 async function saveWastage(){
  if(!changed.length){setEditing(false);return}
  setBusy(true);
  try{await onSaveWastage(changed.map(r=>({id:r.id,wastageKg:Number(draft[r.id])})));setEditing(false)}
  finally{setBusy(false)}
 }
 async function changeDate(r,next){
  if(!next||next===r.billDate)return;
  setDateBusy(r.id);
  try{await onSaveDate(r,next)}finally{setDateBusy('')}
 }
 // Enter moves to the next wastage box, like going down a column in Excel.
 function nextBox(e,i){
  if(e.key!=='Enter')return;
  e.preventDefault();
  const boxes=[...document.querySelectorAll('.be-wastage-input')];
  boxes[i+1]?.focus();boxes[i+1]?.select();
 }

 return <>
  {canEdit&&(()=>{
   // The wastage buttons sit at the top right, beside the Year / Month selectors (when that slot exists).
   const buttons=!editing?<button type="button" className="primary-action" disabled={!list.length} onClick={()=>setEditing(true)}>Post monthly wastage</button>:<>
    <button type="button" className="primary-action" disabled={busy||invalid} onClick={saveWastage}>{busy?'Saving…':changed.length?'Save wastage for '+changed.length+' bill'+(changed.length>1?'s':''):'Done'}</button>
    <button type="button" className="secondary-action" disabled={busy} onClick={()=>setEditing(false)}>Cancel</button></>;
   return <div className="be-bar">{slot?createPortal(buttons,slot):buttons}
    <span className="be-hint">{!editing?"Type each bill's wastage in one go, then save once. Change a bill date in the Bill Date column; Outstanding and Company Ledger use the same date.":invalid?'Wastage must be a number of 0 or more.':'Press Enter to go to the next bill. Grand total updates as you type.'}</span></div>
  })()}
  <ScrollArrows/><div className="table-scroll sc-scroll freeze"><table className="data-table be-table"><thead><tr>
   {['BILL NO','BILL DATE','DATE OF CHALLAN','CHALLAN NO','PO NO','QUANTITY KG','RATE / KG','BILL AMOUNT','VAT','TOTAL AMOUNT','WASTAGE KG','GRAND TOTAL KG','PRODUCT NAME','COMPANY'].map((h,i)=><th key={h} className={i>=5&&i<=11?'num':''}>{h}</th>)}
  </tr></thead><tbody>
   {list.length?list.map((r,i)=>{
    const w=editing?value(r):r.wastageKg;
    const grand=editing&&draft[r.id]!==undefined&&draft[r.id]!==''?Number(r.quantityKg||0)+(Number(draft[r.id])||0):r.grandQuantityKg;
    return <tr key={r.id||r.billNo}>
     <td>{r.billNo}</td>
     <td>{canEdit&&r.id?<input type="date" className="be-date" aria-label={'Bill date of bill '+r.billNo} value={r.billDate||''} disabled={dateBusy===r.id} onChange={e=>changeDate(r,e.target.value)}/>:(r.billDate||'—')}</td>
     <td>{r.challanDate||'—'}</td><td>{r.challanNo||'—'}</td><td>{r.poNo||'—'}</td>
     <td className="num">{kg(r.quantityKg)}</td><td className="num">{r.rateTkPerKg??'—'}</td>
     <td className="num">{fmt(r.amountPaisa)}</td><td className="num">{fmt(r.vatPaisa)}</td><td className="num">{fmt(r.totalPaisa)}</td>
     <td className="num">{editing?<input className="be-wastage-input" type="number" step="any" min="0" inputMode="decimal" aria-label={'Wastage of bill '+r.billNo} value={w} onChange={e=>setDraft(d=>({...d,[r.id]:e.target.value}))} onKeyDown={e=>nextBox(e,i)} onFocus={e=>e.target.select()}/>:kg(r.wastageKg)}
      {editing&&r.itemCount>1&&<small className="be-note">{r.itemCount} products: saved on the first</small>}</td>
     <td className="num">{kg(grand)}</td><td>{r.productName}</td><td>{r.company}</td>
    </tr>;
   }):<tr><td colSpan={14} className="empty-state">No handed or posted bills in this month.</td></tr>}
  </tbody>{list.length>0&&<tfoot><tr className="be-total">
   <td colSpan={5}><strong>Total ({list.length} bills)</strong></td>
   <td className="num">{kg(totals.qty)}</td><td></td><td className="num">{fmt(totals.amount)}</td><td className="num">{fmt(totals.vat)}</td><td className="num">{fmt(totals.total)}</td>
   <td className="num">{kg(totals.w)}</td><td className="num">{kg(totals.grand)}</td><td colSpan={2}></td>
  </tr></tfoot>}</table></div>
 </>;
}
