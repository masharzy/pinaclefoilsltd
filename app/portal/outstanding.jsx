'use client';
import {useState} from 'react';

// Laid out like the "Companywise Sales & Outstanding" workbook: one summary sheet, and one sheet per company.
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const SHORT=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const amount=p=>p==null||p===''?'':(Number(p)/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const lastDay=(y,m)=>new Date(Date.UTC(y,m,0)).getUTCDate();
const prevLabel=(y,m)=>{const pm=m===1?12:m-1,py=m===1?y-1:y;return SHORT[pm-1]+'-'+py};
const Num=({v,strong})=><td className="num">{strong?<strong>{amount(v)}</strong>:amount(v)}</td>;

function csv(rows,name){
 const val=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 const text='﻿'+rows.map(r=>r.map(val).join(',')).join('\r\n');
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));link.download=name+'.csv';link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

export function OutstandingSummary({items,year,month,selected,onSelect}){
 const list=items||[];
 const t=k=>list.reduce((s,r)=>s+Number(r[k]||0),0);
 const bf='BF '+prevLabel(year,month);
 const title='Total Outstanding Amount - '+String(lastDay(year,month)).padStart(2,'0')+'/'+String(month).padStart(2,'0')+'/'+year;
 function exportCsv(){
  csv([['PINACLE FOILS LTD'],[title],['Sl. No','Company Name','Bill Amount','Cheque Amount','AIT','Reject','Cylr. Amount',bf,'Total Outstanding'],
   ...list.map((r,i)=>[i+1,r.company,amount(r.billsPaisa),amount(r.chequePaisa),amount(r.aitPaisa),amount(r.rejectPaisa),amount(r.cylinderPaisa),amount(r.previousPaisa),amount(r.closingPaisa)]),
   ['','Total',amount(t('billsPaisa')),amount(t('chequePaisa')),amount(t('aitPaisa')),amount(t('rejectPaisa')),amount(t('cylinderPaisa')),amount(t('previousPaisa')),amount(t('closingPaisa'))]],
   'Outstanding-'+SHORT[month-1]+'-'+year);
 }
 return <section className="os-book">
  <header className="os-title"><strong>PINACLE FOILS LTD</strong><span>{title}</span><button type="button" className="secondary-action" onClick={exportCsv} disabled={!list.length}>Export CSV</button></header>
  <div className="table-scroll"><table className="data-table os-table">
   <thead><tr><th>Sl. No</th><th>Company Name</th><th className="num">Bill Amount</th><th className="num">Cheque Amount</th><th className="num">AIT</th><th className="num">Reject</th><th className="num">Cylr. Amount</th><th className="num">{bf}</th><th className="num">Total Outstanding</th></tr></thead>
   <tbody>{list.length?list.map((r,i)=><tr key={r.companyId} className={selected===r.companyId?'os-selected':''}>
    <td>{i+1}</td>
    <td><button type="button" className="os-link" onClick={()=>onSelect(r.companyId)} title="Open this company's sheet">{r.company}</button></td>
    <Num v={r.billsPaisa}/><Num v={r.chequePaisa}/><Num v={r.aitPaisa}/><Num v={r.rejectPaisa}/><Num v={r.cylinderPaisa}/><Num v={r.previousPaisa}/><Num v={r.closingPaisa} strong/>
   </tr>):<tr><td colSpan={9} className="empty-state">No companies yet.</td></tr>}</tbody>
   {list.length>0&&<tfoot><tr className="os-total"><td></td><td>Total</td><Num v={t('billsPaisa')}/><Num v={t('chequePaisa')}/><Num v={t('aitPaisa')}/><Num v={t('rejectPaisa')}/><Num v={t('cylinderPaisa')}/><Num v={t('previousPaisa')}/><Num v={t('closingPaisa')} strong/></tr></tfoot>}
  </table></div>
  <p className="dashboard-footnote">Total Outstanding = Bill Amount − Cheque − AIT + Cylr. Amount + {bf} − Reject. Click a company to open its sheet.</p>
 </section>;
}

const emptyCylinder=date=>({billNo:'',date,product:'',nos:'',amount:'',paymentDate:'',payment:'',remarks:''});

export function CompanySheet({sheet,year,month,canPay,canEditCompany,onSavePaid,onSaveCylinder,onDeleteCylinder,onSaveColumns}){
 const [paidEdit,setPaidEdit]=useState(null);
 const [cyl,setCyl]=useState(null);
 const [busy,setBusy]=useState(false);
 if(!sheet)return null;
 const cols=sheet.sheetColumns||{};
 const bills=sheet.bills||[],cheques=sheet.cheques||[],cylinders=sheet.cylinders||[],rejects=sheet.rejects||[];
 const rows=Math.max(bills.length,cheques.length,cylinders.length,rejects.length,1);
 const tot=sheet.totals||{};
 const bf='BF '+prevLabel(year,month);
 const reportDate=String(lastDay(year,month)).padStart(2,'0')+'/'+String(month).padStart(2,'0')+'/'+year;
 const billCols=4+(cols.challanDate?1:0)+(cols.poNo?1:0)+(cols.netVat?2:0)+4;
 const run=async fn=>{setBusy(true);try{await fn()}finally{setBusy(false)}};

 function startPaid(b){setPaidEdit({id:b.id,paid:b.paidPaisa==null?'':String(b.paidPaisa/100),paidDate:b.paidDate||'',total:b.totalPaisa})}
 async function savePaid(clear){
  const e=paidEdit;
  await run(async()=>{await onSavePaid(e.id,clear?'':e.paid,clear?'':e.paidDate);setPaidEdit(null)});
 }
 async function saveCyl(){await run(async()=>{await onSaveCylinder(cyl,cyl.id);setCyl(null)})}
 function editCyl(c){setCyl({id:c.id,billNo:c.billNo,date:c.date,product:c.product,nos:c.nos===''?'':String(c.nos),amount:String(c.amountPaisa/100),paymentDate:c.paymentDate,payment:c.paymentPaisa?String(c.paymentPaisa/100):'',remarks:c.remarks})}

 function exportCsv(){
  const head=['Sl. No.','Bill No.','Date of Bill',...(cols.challanDate?['Challan Date']:[]),...(cols.poNo?['PO.No.']:[]),'Product Name','Bill Amount',...(cols.netVat?['Net Value','15% VAT']:[]),'Paid Amount','Date','Due Amount','Cheque Amount','Date','AIT',bf,'Cylinder Bill No','Date','Product','Nos.','Cylinder Amount','Payment Date','Payment','Payment Due','Remarks','Reject'];
  const out=[[sheet.company],[reportDate],head,['','','','','','','','','','','','','','',amount(sheet.openingPaisa)]];
  for(let i=0;i<rows;i++){
   const b=bills[i],c=cheques[i],y=cylinders[i],r=rejects[i];
   out.push([b?i+1:'',b?.billNo??'',day(b?.billDate),...(cols.challanDate?[day(b?.challanDate)]:[]),...(cols.poNo?[b?.poNo??'']:[]),b?.product??'',amount(b?.totalPaisa),...(cols.netVat?[amount(b?.netPaisa),amount(b?.vatPaisa)]:[]),
    b?amount(b.paidPaisa):'',day(b?.paidDate),b?amount(b.totalPaisa-Number(b.paidPaisa||0)):'',amount(c?.chequePaisa||null),day(c?.date),c?.aitPaisa?amount(c.aitPaisa):'','',
    y?.billNo??'',day(y?.date),y?.product??'',y?.nos??'',amount(y?.amountPaisa),day(y?.paymentDate),y?.paymentPaisa?amount(y.paymentPaisa):'',y?amount(y.duePaisa):'',y?.remarks??'',r?amount(r.rejectPaisa):'']);
  }
  out.push(['','','Total',...(cols.challanDate?['']:[]),...(cols.poNo?['']:[]),'',amount(tot.totalPaisa),...(cols.netVat?[amount(tot.netPaisa),amount(tot.vatPaisa)]:[]),amount(tot.paidPaisa),'',amount(tot.duePaisa),amount(tot.chequePaisa),'',amount(tot.aitPaisa),amount(sheet.closingPaisa),'','','','',amount(tot.cylinderAmountPaisa),'',amount(tot.cylinderPaymentPaisa),amount(tot.cylinderDuePaisa),'',amount(tot.rejectPaisa)]);
  csv(out,(sheet.shortName||sheet.company)+'-'+SHORT[month-1]+'-'+year);
 }

 return <section className="os-sheet">
  <header className="os-sheet-head">
   <div><h3>{sheet.company}</h3><span>{MONTHS[month-1]} {year} · {reportDate}</span></div>
   <div className="os-sheet-tools">
    {canEditCompany&&<span className="os-cols">Extra columns:
     {[['challanDate','Challan Date'],['poNo','PO No.'],['netVat','Net Value & VAT']].map(([k,l])=><label key={k}><input type="checkbox" checked={!!cols[k]} disabled={busy} onChange={e=>run(()=>onSaveColumns({...cols,[k]:e.target.checked}))}/>{l}</label>)}
    </span>}
    {canPay&&<button type="button" className="secondary-action" disabled={busy||!!cyl} onClick={()=>setCyl(emptyCylinder(`${year}-${String(month).padStart(2,'0')}-01`))}>+ Cylinder bill</button>}
    <button type="button" className="secondary-action" onClick={exportCsv}>Export CSV</button>
   </div>
  </header>

  {cyl&&<div className="os-cyl-form">
   <strong>{cyl.id?'Edit cylinder bill':'New cylinder bill'}</strong>
   {[['billNo','Cylinder Bill No','text'],['date','Date','date'],['product','Product','text'],['nos','Nos.','number'],['amount','Cylinder Amount','number'],['paymentDate','Payment Date','date'],['payment','Payment','number'],['remarks','Remarks','text']].map(([k,l,t])=>
    <label key={k}><span>{l}</span><input type={t} step={t==='number'?'any':undefined} value={cyl[k]} onChange={e=>setCyl(c=>({...c,[k]:e.target.value}))}/></label>)}
   <div className="os-cyl-actions"><button type="button" className="primary-action" disabled={busy||!cyl.date||!(Number(cyl.amount)>0)} onClick={saveCyl}>{busy?'Saving…':'Save'}</button><button type="button" className="secondary-action" disabled={busy} onClick={()=>setCyl(null)}>Cancel</button></div>
  </div>}

  <div className="table-scroll"><table className="data-table os-sheet-table">
   <thead>
    <tr className="os-band"><th colSpan={billCols}>Bills</th><th colSpan={3}>Cheque</th><th>Balance</th><th colSpan={8}>Cylinder</th><th>Reject</th></tr>
    <tr>
     <th>Sl. No.</th><th>Bill No.</th><th>Date of Bill</th>{cols.challanDate&&<th>Challan Date</th>}{cols.poNo&&<th>PO.No.</th>}<th>Product Name</th><th className="num">Bill Amount</th>
     {cols.netVat&&<><th className="num">Net Value</th><th className="num">15% VAT</th></>}
     <th className="num">Paid Amount</th><th>Date</th><th className="num">Due Amount</th>
     <th className="num">Cheque Amount</th><th>Date</th><th className="num">AIT</th>
     <th className="num">{bf}</th>
     <th>Cylinder Bill No</th><th>Date</th><th>Product</th><th className="num">Nos.</th><th className="num">Cylinder Amount</th><th>Payment Date</th><th className="num">Payment</th><th className="num">Payment Due</th>
     <th className="num">Reject</th>
    </tr>
   </thead>
   <tbody>
    <tr className="os-bf-row"><td colSpan={billCols+3}><em>Previous balance brought forward</em></td><td className="num"><strong>{amount(sheet.openingPaisa)}</strong></td><td colSpan={9}></td></tr>
    {Array.from({length:rows},(_,i)=>{
     const b=bills[i],c=cheques[i],y=cylinders[i],r=rejects[i];
     const editing=b&&paidEdit?.id===b.id;
     return <tr key={i}>
      <td>{b?i+1:''}</td><td>{b?.billNo??''}</td><td>{day(b?.billDate)}</td>{cols.challanDate&&<td>{day(b?.challanDate)}</td>}{cols.poNo&&<td>{b?.poNo??''}</td>}<td className="os-product">{b?.product??''}</td><Num v={b?.totalPaisa}/>
      {cols.netVat&&<><Num v={b?.netPaisa}/><Num v={b?.vatPaisa}/></>}
      {editing?<td colSpan={3} className="os-paid-edit">
        <input type="number" step="any" min="0" aria-label="Paid amount" value={paidEdit.paid} onChange={e=>setPaidEdit(p=>({...p,paid:e.target.value}))}/>
        <input type="date" aria-label="Paid date" value={paidEdit.paidDate} onChange={e=>setPaidEdit(p=>({...p,paidDate:e.target.value}))}/>
        <button type="button" className="secondary-action" onClick={()=>setPaidEdit(p=>({...p,paid:String(p.total/100)}))}>Full</button>
        <button type="button" className="primary-action" disabled={busy||paidEdit.paid===''} onClick={()=>savePaid(false)}>Save</button>
        {b.paidPaisa!=null&&<button type="button" className="secondary-action" disabled={busy} onClick={()=>savePaid(true)}>Clear</button>}
        <button type="button" className="secondary-action" disabled={busy} onClick={()=>setPaidEdit(null)}>Cancel</button>
       </td>:<>
       <td className={'num'+(b&&canPay?' os-click':'')} onClick={()=>b&&canPay&&startPaid(b)} title={b&&canPay?'Click to enter the paid amount and date':undefined}>{b?(b.paidPaisa==null?(canPay?<span className="os-add">+ Paid</span>:''):amount(b.paidPaisa)):''}</td>
       <td className={b&&canPay?'os-click':''} onClick={()=>b&&canPay&&startPaid(b)}>{day(b?.paidDate)}</td>
       <td className="num">{b?amount(b.totalPaisa-Number(b.paidPaisa||0)):''}</td></>}
      <td className="num">{c?amount(c.chequePaisa||null):''}</td><td>{day(c?.date)}</td><td className="num">{c?.aitPaisa?amount(c.aitPaisa):''}</td>
      <td></td>
      <td>{y?.billNo??''}</td><td>{day(y?.date)}</td><td>{y?.product??''}</td><td className="num">{y?.nos??''}</td><Num v={y?.amountPaisa}/><td>{day(y?.paymentDate)}</td><td className="num">{y?.paymentPaisa?amount(y.paymentPaisa):''}</td>
      <td className="num">{y?<span className="os-cyl-due">{amount(y.duePaisa)}{canPay&&y.kind==='bill'&&<span className="os-row-tools"><button type="button" onClick={()=>editCyl(y)}>Edit</button><button type="button" onClick={()=>{if(confirm('Delete cylinder bill '+(y.billNo||'')+'?'))run(()=>onDeleteCylinder(y.id))}}>Delete</button></span>}</span>:''}</td>
      <td className="num">{r?amount(r.rejectPaisa):''}</td>
     </tr>;
    })}
   </tbody>
   <tfoot><tr className="os-total">
    <td colSpan={billCols-5-(cols.netVat?2:0)}>Total</td><td></td><Num v={tot.totalPaisa}/>{cols.netVat&&<><Num v={tot.netPaisa}/><Num v={tot.vatPaisa}/></>}
    <Num v={tot.paidPaisa}/><td></td><Num v={tot.duePaisa}/>
    <Num v={tot.chequePaisa}/><td></td><Num v={tot.aitPaisa}/>
    <td className="num os-closing" title="Outstanding at the end of this month"><strong>{amount(sheet.closingPaisa)}</strong></td>
    <td colSpan={4}></td><Num v={tot.cylinderAmountPaisa}/><td></td><Num v={tot.cylinderPaymentPaisa}/><Num v={tot.cylinderDuePaisa}/>
    <Num v={tot.rejectPaisa}/>
   </tr></tfoot>
  </table></div>
  <p className="dashboard-footnote">Closing ({amount(sheet.closingPaisa)}) = Bill Amount − Cheque − AIT + {bf} + Cylinder Payment Due − Reject. Cheques, AIT and Reject come from Payments &amp; AIT.{canPay?' Click a bill\'s Paid Amount to record when and how much it was paid.':''}</p>
 </section>;
}
