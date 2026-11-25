'use client';
// Company Ledger: the whole year of one company, month by month, laid out like the yearly tabs of the company workbook.
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const money=p=>p==null||p===''?'':(Number(p)/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const kg=v=>v===''||v==null||Number(v)===0?'':Number(v).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const COLS=[
 ['Sl. No.','Bills','c'],['Bill No','Bills'],['Date of Bill','Bills'],['Product Name','Bills','p'],['Quantity','Bills','n'],['Unit Price','Bills','n'],['Wastage','Bills','n'],['T.Quantity','Bills','n'],
 ['Net Value','Bills','n'],['15% Vat','Bills','n'],['Bill Amount','Bills','n'],['Paid Amount','Paid','n'],['Date','Paid'],['Due Amount','Paid','n'],
 ['Cheque Amount','Cheque','n'],['Date','Cheque'],['AIT','Cheque','n'],['BF','Balance','n'],
 ['Cylinder Bill No','Cylinder'],['Date','Cylinder'],['Product','Cylinder'],['Nos','Cylinder','n'],['Cylinder Amount','Cylinder','n'],['Payment Date','Cylinder'],['Payment','Cylinder','n'],['Payment Due','Cylinder','n'],['Reject','Reject','n']
];
function csv(rows,name){const val=v=>'"'+String(v??'').replaceAll('"','""')+'"';const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(val).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));link.download=name+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}

export default function LedgerYear({report}){
 if(!report)return null;
 const year=report.year,months=report.months||[],t=report.totals||{};
 const bfHead='BF:'+(year-1);
 const heads=COLS.map(c=>c[0]==='BF'?bfHead:c[0]);
 const bands=[];COLS.forEach(c=>{const l=bands[bands.length-1];if(l&&l.name===c[1])l.span++;else bands.push({name:c[1],span:1})});
 const lines=m=>Math.max(m.bills.length,m.cheques.length,m.cylinders.length,m.rejects.length);
 const bill=(m,i)=>m.bills[i],chq=(m,i)=>m.cheques[i],cyl=(m,i)=>m.cylinders[i],rej=(m,i)=>m.rejects[i];
 // [text, numeric?] per column for row i of month m; serial numbers restart each month, as in the workbook.
 const row=(m,i)=>{const b=bill(m,i),c=chq(m,i),y=cyl(m,i),r=rej(m,i);return [
  b?i+1:'',b?.billNo??'',day(b?.billDate),b?.product??'',b?kg(b.quantityKg):'',b?b.rate:'',b?kg(b.wastageKg):'',b?kg(b.grandQuantityKg):'',
  b?money(b.netPaisa):'',b?money(b.vatPaisa):'',b?money(b.totalPaisa):'',b?.paidPaisa==null?'':money(b.paidPaisa),day(b?.paidDate),b?money(b.totalPaisa-Number(b.paidPaisa||0)):'',
  c?money(c.chequePaisa||null):'',day(c?.date),c?.aitPaisa?money(c.aitPaisa):'',
  '',y?.billNo??'',day(y?.date),y?.product??'',y?.nos??'',y?money(y.amountPaisa):'',day(y?.paymentDate),y?.paymentPaisa?money(y.paymentPaisa):'',y?money(y.duePaisa):'',r?money(r.rejectPaisa):''
 ]};
 const totalRow=['Total','','','',kg(t.quantityKg),'',kg(t.wastageKg),kg(t.grandQuantityKg),money(t.netPaisa),money(t.vatPaisa),money(t.totalPaisa),money(t.paidPaisa),'',money(t.duePaisa),money(t.chequePaisa),'',money(t.aitPaisa),money(report.closingPaisa),'','','','',money(t.cylinderAmountPaisa),'',money(t.cylinderPaymentPaisa),money(t.cylinderDuePaisa),money(t.rejectPaisa)];
 function exportCsv(){
  const out=[[report.company],[String(year)],heads];
  months.forEach((m,mi)=>{out.push([MONTHS[mi]+' '+year]);if(mi===0)out.push(COLS.map((c,j)=>c[0]==='BF'?money(m.openingPaisa):''));for(let i=0;i<lines(m);i++)out.push(row(m,i))});
  out.push(totalRow);csv(out,'company-ledger-'+report.company+'-'+year);
 }
 const BF=COLS.findIndex(c=>c[0]==='BF');
 const cell=(v,j,extra='')=>{const k=COLS[j][2];return <td key={j} className={[k==='n'?'num':k==='c'?'os-center':k==='p'?'os-product':'',extra].join(' ').trim()}>{v}</td>};
 return <section className="os-sheet ly-sheet">
  <header className="os-sheet-head">
   <div><h3>{report.company}</h3><span>{report.fullName!==report.company?report.fullName+' · ':''}Year {year} · Opening {bfHead.replace('BF:','')} balance {money(report.openingPaisa)}</span></div>
   <div className="os-sheet-tools"><button type="button" className="secondary-action" onClick={exportCsv}>Export CSV</button></div>
  </header>
  <div className="table-scroll"><table className="data-table os-sheet-table ly-table">
   <thead>
    <tr className="os-band">{bands.map((b,i)=><th key={i} colSpan={b.span}>{b.name}</th>)}</tr>
    <tr>{heads.map((h,j)=>{const k=COLS[j][2];return <th key={j} className={k==='n'?'num':k==='c'?'os-center':''}>{h}</th>})}</tr>
   </thead>
   <tbody>
    {months.map((m,mi)=><MonthRows key={mi} m={m} mi={mi} year={year} lines={lines(m)} row={row} cell={cell} BF={BF}/>)}
   </tbody>
   <tfoot><tr className="os-total">{totalRow.map((v,j)=>cell(j===BF?<span className="bf-mark">{v}</span>:v,j))}</tr></tfoot>
  </table></div>
  <p className="dashboard-footnote">Closing balance ({money(report.closingPaisa)}) = Bill Amount − Cheque − AIT + {bfHead} + Cylinder Payment Due − Reject, and becomes the opening balance (BF:{year}) of {year+1}. To enter payments, paid dates or cylinder bills, use Outstanding or Payments &amp; AIT.</p>
 </section>;
}
function MonthRows({m,mi,year,lines,row,cell,BF}){
 const n=COLS.length;
 return <>
  <tr className="ly-month"><td colSpan={n}><strong>{MONTHS[mi]}</strong> {year}</td></tr>
  {mi===0&&<tr className="os-bf-row">{COLS.map((c,j)=>j===0?<td key={j} colSpan={BF}><em>Previous balance brought forward</em></td>:j===BF?<td key={j} className="num"><span className="bf-mark">{money(m.openingPaisa)}</span></td>:j>BF?<td key={j}/>:null)}</tr>}
  {lines===0?<tr className="ly-empty"><td colSpan={n}>No entries in {MONTHS[mi]}</td></tr>:Array.from({length:lines},(_,i)=><tr key={i}>{row(m,i).map((v,j)=>cell(v,j))}</tr>)}
 </>;
}
