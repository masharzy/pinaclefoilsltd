'use client';
import {useState} from 'react';
import ScrollArrows from './scroll-arrows';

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
  <ScrollArrows/><div className="table-scroll sc-scroll freeze"><table className="data-table os-table">
   <thead><tr><th className="os-center">Sl. No</th><th>Company Name</th><th className="num">Bill Amount</th><th className="num">Cheque Amount</th><th className="num">AIT</th><th className="num">Reject</th><th className="num">Cylr. Amount</th><th className="num">{bf}</th><th className="num">Total Outstanding</th></tr></thead>
   <tbody>{list.length?list.map((r,i)=><tr key={r.companyId} className={selected===r.companyId?'os-selected':''}>
    <td className="os-center">{i+1}</td>
    <td><button type="button" className="os-link" onClick={()=>onSelect(r.companyId)} title="Open this company's sheet">{r.company}</button></td>
    <Num v={r.billsPaisa}/><Num v={r.chequePaisa}/><Num v={r.aitPaisa}/><Num v={r.rejectPaisa}/><Num v={r.cylinderPaisa}/><Num v={r.previousPaisa}/><Num v={r.closingPaisa} strong/>
   </tr>):<tr><td colSpan={9} className="empty-state">No companies yet.</td></tr>}</tbody>
   {list.length>0&&<tfoot><tr className="os-total"><td></td><td>Total</td><Num v={t('billsPaisa')}/><Num v={t('chequePaisa')}/><Num v={t('aitPaisa')}/><Num v={t('rejectPaisa')}/><Num v={t('cylinderPaisa')}/><Num v={t('previousPaisa')}/><Num v={t('closingPaisa')} strong/></tr></tfoot>}
  </table></div>
  <p className="dashboard-footnote">Total Outstanding = Bill Amount − Cheque − AIT + Cylr. Amount + {bf} − Reject. Click a company to open its sheet.</p>
 </section>;
}

const emptyCylinder=date=>({billNo:'',date,product:'',nos:'',amount:'',paymentDate:'',payment:'',remarks:''});
// Columns that are hidden until ticked under "Extra columns".
const EXTRA=[['challanDate','Challan Date'],['poNo','PO No.'],['netVat','Net Value & VAT'],['paid','Paid Amount, Date & Due'],['cylinderPayment','Cylinder Payment & Due'],['reject','Reject']];

export function CompanySheet({sheet,year,month,canPay,canEditCompany,onSavePaid,onSaveCylinder,onDeleteCylinder,onSaveColumns}){
 const [paidEdit,setPaidEdit]=useState(null);
 const [cyl,setCyl]=useState(null);
 const [busy,setBusy]=useState(false);
 if(!sheet)return null;
 const cols=sheet.sheetColumns||{};
 const bills=sheet.bills||[],cheques=sheet.cheques||[],cylinders=sheet.cylinders||[],rejects=sheet.rejects||[];
 const rows=Math.max(bills.length,cheques.length,cylinders.length,cols.reject?rejects.length:0,1);
 const tot=sheet.totals||{};
 const bf='BF '+prevLabel(year,month);
 const reportDate=String(lastDay(year,month)).padStart(2,'0')+'/'+String(month).padStart(2,'0')+'/'+year;
 const run=async fn=>{setBusy(true);try{await fn()}finally{setBusy(false)}};
 function startPaid(b){setPaidEdit({id:b.id,paid:b.paidPaisa==null?'':String(b.paidPaisa/100),paidDate:b.paidDate||'',total:b.totalPaisa})}
 async function savePaid(clear){const e=paidEdit;await run(async()=>{await onSavePaid(e.id,clear?'':e.paid,clear?'':e.paidDate);setPaidEdit(null)})}
 async function saveCyl(){await run(async()=>{await onSaveCylinder(cyl,cyl.id);setCyl(null)})}
 function editCyl(c){setCyl({id:c.id,billNo:c.billNo,date:c.date,product:c.product,nos:c.nos===''?'':String(c.nos),amount:String(c.amountPaisa/100),paymentDate:c.paymentDate,payment:c.paymentPaisa?String(c.paymentPaisa/100):'',remarks:c.remarks})}
 const cylTools=y=>canPay&&y.kind==='bill'&&<span className="os-row-tools"><button type="button" onClick={()=>editCyl(y)}>Edit</button><button type="button" onClick={()=>{if(confirm('Delete cylinder bill '+(y.billNo||'')+'?'))run(()=>onDeleteCylinder(y.id))}}>Delete</button></span>;

 // Every column once: band, header, cell for row i, total, CSV text. Hidden extras are left out.
 const C=(band,head,cell,total,text,o={})=>({band,head,cell,total,text,...o});
 const columns=[
  C('Bills','Sl. No.',i=>bills[i]?i+1:'',()=> 'Total',i=>bills[i]?i+1:'',{center:true}),
  C('Bills','Bill No.',i=>bills[i]?.billNo??'',null,i=>bills[i]?.billNo??''),
  C('Bills','Date of Bill',i=>day(bills[i]?.billDate),null,i=>day(bills[i]?.billDate)),
  cols.challanDate&&C('Bills','Challan Date',i=>day(bills[i]?.challanDate),null,i=>day(bills[i]?.challanDate)),
  cols.poNo&&C('Bills','PO.No.',i=>bills[i]?.poNo??'',null,i=>bills[i]?.poNo??''),
  C('Bills','Product Name',i=>bills[i]?.product??'',null,i=>bills[i]?.product??'',{cls:'os-product'}),
  C('Bills','Bill Amount',i=>amount(bills[i]?.totalPaisa),()=>amount(tot.totalPaisa),i=>amount(bills[i]?.totalPaisa),{num:true}),
  cols.netVat&&C('Bills','Net Value',i=>amount(bills[i]?.netPaisa),()=>amount(tot.netPaisa),i=>amount(bills[i]?.netPaisa),{num:true}),
  cols.netVat&&C('Bills','15% VAT',i=>amount(bills[i]?.vatPaisa),()=>amount(tot.vatPaisa),i=>amount(bills[i]?.vatPaisa),{num:true}),
  cols.paid&&C('Bills','Paid Amount',i=>{const b=bills[i];if(!b)return '';return b.paidPaisa==null?(canPay?<span className="os-add">+ Paid</span>:''):amount(b.paidPaisa)},()=>amount(tot.paidPaisa),i=>bills[i]?amount(bills[i].paidPaisa):'',{num:true,paid:true}),
  cols.paid&&C('Bills','Date',i=>day(bills[i]?.paidDate),null,i=>day(bills[i]?.paidDate),{paid:true}),
  cols.paid&&C('Bills','Due Amount',i=>{const b=bills[i];return b?amount(b.totalPaisa-Number(b.paidPaisa||0)):''},()=>amount(tot.duePaisa),i=>{const b=bills[i];return b?amount(b.totalPaisa-Number(b.paidPaisa||0)):''},{num:true}),
  C('Cheque','Cheque Amount',i=>cheques[i]?amount(cheques[i].chequePaisa||null):'',()=>amount(tot.chequePaisa),i=>cheques[i]?amount(cheques[i].chequePaisa||null):'',{num:true}),
  C('Cheque','Date',i=>day(cheques[i]?.date),null,i=>day(cheques[i]?.date)),
  C('Cheque','AIT',i=>cheques[i]?.aitPaisa?amount(cheques[i].aitPaisa):'',()=>amount(tot.aitPaisa),i=>cheques[i]?.aitPaisa?amount(cheques[i].aitPaisa):'',{num:true}),
  C('Balance',bf,()=>'',()=><span className="bf-mark">{amount(sheet.closingPaisa)}</span>,()=>'',{num:true,bf:true,cls:'',totalCls:''}),
  C('Cylinder','Cylinder Bill No',i=>cylinders[i]?.billNo??'',null,i=>cylinders[i]?.billNo??''),
  C('Cylinder','Date',i=>day(cylinders[i]?.date),null,i=>day(cylinders[i]?.date)),
  C('Cylinder','Product',i=>cylinders[i]?.product??'',null,i=>cylinders[i]?.product??''),
  C('Cylinder','Nos.',i=>cylinders[i]?.nos??'',null,i=>cylinders[i]?.nos??'',{num:true}),
  C('Cylinder','Cylinder Amount',i=>{const y=cylinders[i];if(!y)return '';return <span className="os-cyl-due">{amount(y.amountPaisa)}{!cols.cylinderPayment&&cylTools(y)}</span>},()=>amount(tot.cylinderAmountPaisa),i=>amount(cylinders[i]?.amountPaisa),{num:true}),
  cols.cylinderPayment&&C('Cylinder','Payment Date',i=>day(cylinders[i]?.paymentDate),null,i=>day(cylinders[i]?.paymentDate)),
  cols.cylinderPayment&&C('Cylinder','Payment',i=>cylinders[i]?.paymentPaisa?amount(cylinders[i].paymentPaisa):'',()=>amount(tot.cylinderPaymentPaisa),i=>cylinders[i]?.paymentPaisa?amount(cylinders[i].paymentPaisa):'',{num:true}),
  cols.cylinderPayment&&C('Cylinder','Payment Due',i=>{const y=cylinders[i];if(!y)return '';return <span className="os-cyl-due">{amount(y.duePaisa)}{cylTools(y)}</span>},()=>amount(tot.cylinderDuePaisa),i=>cylinders[i]?amount(cylinders[i].duePaisa):'',{num:true}),
  cols.reject&&C('Reject','Reject',i=>rejects[i]?amount(rejects[i].rejectPaisa):'',()=>amount(tot.rejectPaisa),i=>rejects[i]?amount(rejects[i].rejectPaisa):'',{num:true}),
 ].filter(Boolean);
 const bands=[];columns.forEach(c=>{const last=bands[bands.length-1];if(last&&last.name===c.band)last.span++;else bands.push({name:c.band,span:1})});
 const bfIndex=columns.findIndex(c=>c.bf);
 const paidStart=columns.findIndex(c=>c.paid);

 function exportCsv(){
  const out=[[sheet.shortName||sheet.company],[reportDate],columns.map(c=>c.head),columns.map((c,j)=>j===bfIndex?amount(sheet.openingPaisa):'')];
  for(let i=0;i<rows;i++)out.push(columns.map(c=>c.text(i)));
  out.push(columns.map((c,j)=>{if(j===0)return 'Total';if(c.bf)return amount(sheet.closingPaisa);const v=c.total?c.total():'';return typeof v==='string'?v:''}));
  csv(out,(sheet.shortName||sheet.company)+'-'+SHORT[month-1]+'-'+year);
 }

 return <section className="os-sheet">
  <header className="os-sheet-head">
   <div><h3>{sheet.shortName||sheet.company}</h3><span>{MONTHS[month-1]} {year} · {reportDate}</span></div>
   <div className="os-sheet-tools">
    {canEditCompany&&<span className="os-cols">Extra columns:
     {EXTRA.map(([k,l])=><label key={k}><input type="checkbox" checked={!!cols[k]} disabled={busy} onChange={e=>run(()=>onSaveColumns({...cols,[k]:e.target.checked}))}/>{l}</label>)}
    </span>}
    {canPay&&<button type="button" className="secondary-action" disabled={busy||!!cyl} onClick={()=>setCyl(emptyCylinder(`${year}-${String(month).padStart(2,'0')}-01`))}>+ Cylinder bill</button>}
    <button type="button" className="secondary-action" onClick={exportCsv}>Export CSV</button>
   </div>
  </header>

  {cyl&&<div className="os-cyl-form">
   <strong>{cyl.id?'Edit cylinder bill':'New cylinder bill'}</strong>
   {[['billNo','Cylinder Bill No','text'],['date','Date','date'],['product','Product','text'],['nos','Nos.','number'],['amount','Cylinder Amount','number'],...(cols.cylinderPayment?[['paymentDate','Payment Date','date'],['payment','Payment','number']]:[]),['remarks','Remarks','text']].map(([k,l,t])=>
    <label key={k}><span>{l}</span><input type={t} step={t==='number'?'any':undefined} value={cyl[k]} onChange={e=>setCyl(c=>({...c,[k]:e.target.value}))}/></label>)}
   <div className="os-cyl-actions"><button type="button" className="primary-action" disabled={busy||!cyl.date||!(Number(cyl.amount)>0)} onClick={saveCyl}>{busy?'Saving…':'Save'}</button><button type="button" className="secondary-action" disabled={busy} onClick={()=>setCyl(null)}>Cancel</button></div>
  </div>}

  <ScrollArrows/><div className="table-scroll sc-scroll freeze"><table className="data-table os-sheet-table">
   <thead>
    <tr className="os-band">{bands.map((b,i)=><th key={i} colSpan={b.span}>{b.name}</th>)}</tr>
    <tr>{columns.map((c,j)=><th key={j} className={c.center?'os-center':c.num?'num':''}>{c.head}</th>)}</tr>
   </thead>
   <tbody>
    <tr className="os-bf-row">{bfIndex>0&&<td colSpan={bfIndex}><em>Previous balance brought forward</em></td>}<td className="num"><span className="bf-mark">{amount(sheet.openingPaisa)}</span></td>{columns.length-bfIndex-1>0&&<td colSpan={columns.length-bfIndex-1}></td>}</tr>
    {Array.from({length:rows},(_,i)=>{
     const b=bills[i];const editing=b&&paidEdit?.id===b.id;
     const cells=[];
     for(let j=0;j<columns.length;j++){
      const c=columns[j];
      if(editing&&j===paidStart){
       cells.push(<td key={j} colSpan={3} className="os-paid-edit">
        <input type="number" step="any" min="0" aria-label="Paid amount" value={paidEdit.paid} onChange={e=>setPaidEdit(p=>({...p,paid:e.target.value}))}/>
        <input type="date" aria-label="Paid date" value={paidEdit.paidDate} onChange={e=>setPaidEdit(p=>({...p,paidDate:e.target.value}))}/>
        <button type="button" className="secondary-action" onClick={()=>setPaidEdit(p=>({...p,paid:String(p.total/100)}))}>Full</button>
        <button type="button" className="primary-action" disabled={busy||paidEdit.paid===''} onClick={()=>savePaid(false)}>Save</button>
        {b.paidPaisa!=null&&<button type="button" className="secondary-action" disabled={busy} onClick={()=>savePaid(true)}>Clear</button>}
        <button type="button" className="secondary-action" disabled={busy} onClick={()=>setPaidEdit(null)}>Cancel</button>
       </td>);j+=2;continue;
      }
      const click=c.paid&&b&&canPay;
      cells.push(<td key={j} className={[c.center?'os-center':c.num?'num':'',c.cls||'',click?'os-click':''].join(' ').trim()} onClick={click?()=>startPaid(b):undefined} title={click?'Click to enter the paid amount and date':undefined}>{c.cell(i)}</td>);
     }
     return <tr key={i}>{cells}</tr>;
    })}
   </tbody>
   <tfoot><tr className="os-total">{columns.map((c,j)=><td key={j} className={[c.center?'os-center':c.num?'num':'',c.totalCls||''].join(' ').trim()}>{c.total?c.total():''}</td>)}</tr></tfoot>
  </table></div>
  <p className="dashboard-footnote">Closing ({amount(sheet.closingPaisa)}) = Bill Amount − Cheque − AIT + {bf} + Cylinder Payment Due − Reject. Hidden columns are still counted. Cheques, AIT and Reject come from Payments &amp; AIT.{canPay&&cols.paid?' Click a bill\'s Paid Amount to record when and how much it was paid.':''}</p>
 </section>;
}
