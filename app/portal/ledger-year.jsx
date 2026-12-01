'use client';
import {useState} from 'react';
import ScrollArrows from './scroll-arrows';
// Company Ledger: the whole year of one company, month by month, laid out like the yearly tabs of the company workbook.
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const money=p=>p==null||p===''?'':(Number(p)/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const kg=v=>v===''||v==null||Number(v)===0?'':Number(v).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
// [heading, band, kind] kind: n = number, c = centred, p = product text
const COLS=[
 ['Sl. No.','Bills','c'],['Bill No','Bills','b'],['Date of Bill','Bills'],['Challan Date','Bills'],['PO No.','Bills'],['Product Name','Bills','p'],['Quantity','Bills','n'],['Unit Price','Bills','n'],
 ['Net Value','Bills','n'],['15% Vat','Bills','n'],['Bill Amount','Bills','n'],['Paid Amount','Paid','n'],['Date','Paid'],['Due Amount','Paid','n'],
 ['Cheque Amount','Cheque','n'],['Date','Cheque'],['AIT','Cheque','n'],['BF','Balance','n'],
 ['Cylinder Bill No','Cylinder'],['Date','Cylinder'],['Product','Cylinder'],['Nos','Cylinder','n'],['Cylinder Amount','Cylinder','n']
];
const BF=COLS.findIndex(c=>c[0]==='BF');
function csv(rows,name){const val=v=>'"'+String(v??'').replaceAll('"','""')+'"';const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(val).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));link.download=name+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}

const NoteIcon=()=><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16v12H8l-4 4zM8 9h8M8 12h5"/></svg>;

// Pop-up for one bill's note: read it in full, then edit, shorten or remove it.
function NoteDialog({bill,canNote,onSave,onClose}){
 const [text,setText]=useState(bill.note||'');
 const [editing,setEditing]=useState(!bill.note);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 async function save(value){setBusy(true);setError('');try{await onSave(bill.id,value);onClose()}catch(e){setError(e.message||'Could not save the note.');setBusy(false)}}
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
  <div className="dialog note-dialog" role="dialog" aria-modal="true" aria-label={'Note for bill '+bill.billNo}>
   <div className="dialog-header"><h2>Note · Bill #{bill.billNo}</h2><button type="button" onClick={onClose} aria-label="Close" disabled={busy}>✕</button></div>
   <div className="dialog-body">
    <p className="note-meta">{day(bill.billDate)}{bill.product?' · '+bill.product:''}</p>
    {editing
     ?<textarea className="note-text" autoFocus value={text} maxLength={3000} onChange={e=>setText(e.target.value)} placeholder="Write a note for this bill…" aria-label="Note text"/>
     :<div className="note-read">{bill.note}</div>}
    <div className="note-count">{editing?text.length+' / 3000':''}</div>
    {error&&<p className="error-message" role="alert">{error}</p>}
   </div>
   <div className="dialog-footer">
    {editing
     ?<><button type="button" className="secondary-action" disabled={busy} onClick={()=>{if(bill.note){setText(bill.note);setEditing(false)}else onClose()}}>Cancel</button>
       <button type="button" className="primary-action" disabled={busy||!text.trim()||text.trim()===(bill.note||'')} onClick={()=>save(text)}>{busy?'Saving…':'Save note'}</button></>
     :<>{canNote&&<button type="button" className="danger-action" disabled={busy} onClick={()=>{if(confirm('Remove the note of bill #'+bill.billNo+'?'))save('')}}>Remove note</button>}
       <span style={{flex:1}}/>
       {canNote&&<button type="button" className="secondary-action" disabled={busy} onClick={()=>setEditing(true)}>Edit</button>}
       <button type="button" className="primary-action" onClick={onClose}>Close</button></>}
   </div>
  </div>
 </div>;
}

export default function LedgerYear({report,canNote=false,onSaveNote,onPayment=null}){
 const [noteOf,setNoteOf]=useState(null);
 if(!report)return null;
 const year=report.year,months=report.months||[],t=report.totals||{};
 const bfHead='BF:'+(year-1);
 const heads=COLS.map(c=>c[0]==='BF'?bfHead:c[0]);
 const bands=[];COLS.forEach(c=>{const l=bands[bands.length-1];if(l&&l.name===c[1])l.span++;else bands.push({name:c[1],span:1})});
 const lines=m=>Math.max(m.bills.length,m.cheques.length,m.cylinders.length);
 // One value per column for row i of month m; serial numbers restart each month, as in the workbook. The Bill No cell is filled in by the table.
 const row=(m,i)=>{const b=m.bills[i],c=m.cheques[i],y=m.cylinders[i];return [
  b?i+1:'',b||'',day(b?.billDate),day(b?.challanDate),b?.poNo??'',b?.product??'',b?kg(b.quantityKg):'',b?b.rate:'',
  b?money(b.netPaisa):'',b?money(b.vatPaisa):'',b?money(b.totalPaisa):'',b?.paidPaisa==null?'':money(b.paidPaisa),day(b?.paidDate),b?money(b.totalPaisa-Number(b.paidPaisa||0)):'',
  c?money(c.chequePaisa||null):'',day(c?.date),c?.aitPaisa?money(c.aitPaisa):'',
  '',y?.billNo??'',day(y?.date),y?.product??'',y?.nos??'',y?money(y.amountPaisa):''
 ]};
 const totalRow=['Total','','','','','',kg(t.quantityKg),'',money(t.netPaisa),money(t.vatPaisa),money(t.totalPaisa),money(t.paidPaisa),'',money(t.duePaisa),money(t.chequePaisa),'',money(t.aitPaisa),money(report.closingPaisa),'','','','',money(t.cylinderAmountPaisa)];
 function exportCsv(){
  const out=[[report.company],[String(year)],[...heads,'Note']];
  months.forEach((m,mi)=>{out.push([MONTHS[mi]+' '+year]);if(mi===0)out.push([...COLS.map((c,j)=>c[0]==='BF'?money(m.openingPaisa):''),'']);for(let i=0;i<lines(m);i++)out.push([...row(m,i).map((v,j)=>j===1?(v?v.billNo:''):v),m.bills[i]?.note||''])});
  out.push([...totalRow,'']);csv(out,'company-ledger-'+report.company+'-'+year);
 }
 const cell=(v,j,extra='')=>{
  const k=COLS[j][2];
  let content=v;
  if(k==='b'&&v&&typeof v==='object'){
   const b=v;const has=!!b.note;
   content=<span className="ly-billno">{b.billNo}{(has||canNote)&&<button type="button" className={'ly-note'+(has?' has':'')} title={has?b.note.slice(0,160):'Add a note'} aria-label={(has?'Open note of bill ':'Add note to bill ')+b.billNo} onClick={()=>setNoteOf(b)}><NoteIcon/></button>}</span>;
  }
  return <td key={j} className={[k==='n'?'num':k==='c'?'os-center':k==='p'?'os-product':'',extra].join(' ').trim()}>{content}</td>;
 };
 return <section className="os-sheet ly-sheet">
  <header className="os-sheet-head">
   <div><h3>{report.company}</h3><span>Year {year} · Opening {year-1} balance {money(report.openingPaisa)}</span></div>
   <div className="os-sheet-tools">{onPayment&&<button type="button" className="primary-action pay-btn" onClick={onPayment}>Payment</button>}<button type="button" className="secondary-action" onClick={exportCsv}>Export CSV</button></div>
  </header>
  <ScrollArrows/><div className="table-scroll sc-scroll freeze"><table className="data-table os-sheet-table ly-table">
   <thead>
    <tr className="os-band">{bands.map((b,i)=><th key={i} colSpan={b.span}>{b.name}</th>)}</tr>
    <tr>{heads.map((h,j)=>{const k=COLS[j][2];return <th key={j} className={k==='n'?'num':k==='c'?'os-center':''}>{h}</th>})}</tr>
   </thead>
   <tbody>
    {months.map((m,mi)=><MonthRows key={mi} m={m} mi={mi} year={year} lines={lines(m)} row={row} cell={cell}/>)}
   </tbody>
   <tfoot><tr className="os-total">{totalRow.map((v,j)=>cell(j===BF?<span className="bf-mark">{v}</span>:v,j))}</tr></tfoot>
  </table></div>
  <p className="dashboard-footnote">Closing balance ({money(report.closingPaisa)}) = Bill Amount − Cheque − AIT + {bfHead} + Cylinder due − Reject, and becomes the opening balance (BF:{year}) of {year+1}. Click the note icon next to a bill number to read or write a note. To enter payments, paid dates or cylinder bills, use Outstanding or Payments &amp; AIT.</p>
  {noteOf&&<NoteDialog bill={noteOf} canNote={canNote} onSave={onSaveNote} onClose={()=>setNoteOf(null)}/>}
 </section>;
}
function MonthRows({m,mi,year,lines,row,cell}){
 const n=COLS.length;
 return <>
  <tr className="ly-month"><td colSpan={n}><strong>{MONTHS[mi]}</strong> {year}{lines===0&&<span className="ly-none"> · no entries</span>}</td></tr>
  {mi===0&&<tr className="os-bf-row">{COLS.map((c,j)=>j===0?<td key={j} colSpan={BF}><em>Previous balance brought forward</em></td>:j===BF?<td key={j} className="num"><span className="bf-mark">{money(m.openingPaisa)}</span></td>:j>BF?<td key={j}/>:null)}</tr>}
  {lines===0?null:Array.from({length:lines},(_,i)=><tr key={i}>{row(m,i).map((v,j)=>cell(v,j))}</tr>)}
 </>;
}
