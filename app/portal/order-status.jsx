'use client';
import {useEffect,useMemo,useState} from 'react';
import {api} from '@/lib/firebase-client';
import {evalQty} from '@/lib/order-expr';
import ScrollArrows from './scroll-arrows';
import {dhakaYear,yearList} from './year-utils';
// Order Status: purchase orders received from each company (kg), month by month, with the yearly Summary and company Rank (the Order Status workbook).
const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const nick=c=>c?.shortName||c?.name||'';
// Accounting format: thousands separators, two decimals, negatives in brackets, zero as a dash.
const fmt=n=>{if(n===null||n===undefined||n==='')return '';const v=Number(n);if(!Number.isFinite(v))return '';const r=Math.round(v*100)/100;if(r===0)return '-';const s=Math.abs(r).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});return r<0?'('+s+')':s};
const dash=n=>Number(n)?fmt(n):<span className="os-zero">–</span>;
const day=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const csvCell=v=>{const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const r2=v=>v===null||v===undefined||v===''?'':String(Math.round(Number(v)*100)/100);
const when=iso=>iso?new Date(iso).toLocaleString('en-GB',{timeZone:'Asia/Dhaka',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:true}):'';
function PoForm({companies,onSaved,onClose}){
 const [f,setF]=useState({companyId:'',po:'',date:new Date().toISOString().slice(0,10)}),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(e){e.preventDefault();setBusy(true);setError('');try{await api('/poconfirm',{method:'POST',body:JSON.stringify(f)});await onSaved();onClose()}catch(err){setError(err.message||'Could not save.');setBusy(false)}}
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}><div className="dialog" role="dialog" aria-modal="true" aria-label="Add PO" style={{maxWidth:480}}>
  <div className="dialog-header"><h2>Add PO to confirm</h2><button type="button" onClick={onClose} disabled={busy} aria-label="Close">✕</button></div>
  <form onSubmit={save}><div className="dialog-body"><div className="form-grid">
   <div className="field" style={{gridColumn:'1 / -1'}}><label>COMPANY</label><select required value={f.companyId} onChange={e=>setF({...f,companyId:e.target.value})}><option value="">Choose…</option>{companies.map(c=><option key={c.id} value={c.id}>{nick(c)}</option>)}</select></div>
   <div className="field"><label>PO NUMBER</label><input required maxLength={60} value={f.po} onChange={e=>setF({...f,po:e.target.value})}/></div>
   <div className="field"><label>PO DATE</label><input type="date" required value={f.date} onChange={e=>setF({...f,date:e.target.value})}/></div>
  </div>{error&&<p className="error-message" role="alert">{error}</p>}</div>
  <div className="dialog-footer"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy}>{busy?'Saving…':'Add PO'}</button></div></form>
 </div></div>;
}
// PO Confirmation: SL No, PO Number, PO Date, Company, Confirm. The factory confirms each work order; the date and time are stamped below the button.
function PoConfirm({companies,canAdd,canConfirm,canDelete,success,fail,onCount}){
 const [rows,setRows]=useState(null),[show,setShow]=useState('pending'),[q,setQ]=useState(''),[add,setAdd]=useState(false),[busyId,setBusyId]=useState('');
 const co=useMemo(()=>new Map(companies.map(c=>[c.id,c])),[companies]);
 async function load(){try{const r=await api('/poconfirm');setRows((r.items||[]).slice().sort((x,y)=>String(y.createdAt||'').localeCompare(String(x.createdAt||''))));onCount&&onCount((r.items||[]).filter(x=>!x.confirmedAt).length)}catch(e){setRows([]);fail(e.message||'Could not load.')}}
 useEffect(()=>{load()},[]);
 async function act(o,action){
  setBusyId(o.id);
  try{await api('/poconfirm',{method:'PATCH',body:JSON.stringify({id:o.id,action})});await load();success(action==='undo'?'Confirmation removed.':'PO '+o.po+' confirmed.')}
  catch(e){fail(e.message||'Could not save.');await load()}finally{setBusyId('')}
 }
 async function del(o){if(!confirm('Delete PO '+o.po+' from PO Confirmation?'))return;try{await api('/poconfirm?id='+encodeURIComponent(o.id),{method:'DELETE'});await load();success('Deleted.')}catch(e){fail(e.message||'Could not delete.')}}
 const pending=(rows||[]).filter(x=>!x.confirmedAt).length;
 const list=useMemo(()=>{const t=q.trim().toLowerCase();return (rows||[]).filter(x=>show==='all'||(show==='pending')===!x.confirmedAt).filter(x=>!t||[x.po,nick(co.get(x.companyId)),day(x.date)].some(v=>String(v||'').toLowerCase().includes(t)))},[rows,show,q,co]);
 return <>
  <div className="po-bar">
   <input placeholder="Search PO number or company…" aria-label="Search PO" value={q} onChange={e=>setQ(e.target.value)}/>
   <div className="po-filter">{[['pending','Pending ('+pending+')'],['confirmed','Confirmed ('+((rows||[]).length-pending)+')'],['all','All']].map(([k,l])=><button key={k} type="button" className={'sc-chip'+(show===k?' on':'')} onClick={()=>setShow(k)}>{l}</button>)}</div>
   {canAdd&&<button type="button" className="primary-action" onClick={()=>setAdd(true)}>+ Add PO</button>}
  </div>
  {rows===null?<p className="small-note">Loading…</p>:list.length===0?<p className="small-note">{q?'No PO matches “'+q+'”.':show==='pending'?'No PO is waiting for confirmation.':'Nothing here yet.'}</p>:
  <div className="table-scroll"><table className="data-table po-table"><thead><tr><th>SL No</th><th>PO Number</th><th>PO Date</th><th>Company Name</th><th>Confirm</th></tr></thead><tbody>
   {list.map((o,i)=><tr key={o.id}><td className="c">{i+1}</td><td className="c"><strong>{o.po}</strong></td><td className="c">{day(o.date)}</td><td>{nick(co.get(o.companyId))||'(removed company)'}</td>
    <td className="c">{o.confirmedAt?<div className="po-done"><span>✓ Confirmed</span><small>{when(o.confirmedAt)}</small>{o.confirmedByName&&<small>by {o.confirmedByName}</small>}</div>
     :canConfirm?<button type="button" className="primary-action po-btn" disabled={busyId===o.id} onClick={()=>act(o,'confirm')}>{busyId===o.id?'…':'Confirm'}</button>:null}
     {canDelete&&<button type="button" className="sc-link po-del" onClick={()=>del(o)}>Delete</button>}</td></tr>)}
  </tbody></table></div>}
  {add&&<PoForm companies={[...companies].filter(c=>c.active!==false).sort((a,b)=>nick(a).localeCompare(nick(b),undefined,{sensitivity:'base'}))} onSaved={async()=>{await load();success('PO added.')}} onClose={()=>setAdd(false)}/>}
 </>;
}
const EMPTY={companyId:'',po:'',date:'',product:'',quantity:'',month:1};
function OrderForm({initial,companies,month,onSaved,onClose,year}){
 const editing=!!initial.id;
 const [f,setF]=useState(()=>editing?{companyId:initial.companyId,po:initial.po||'',date:initial.date||'',product:initial.product||'',quantity:initial.expr||String(initial.qty??''),month:initial.month}:{...EMPTY,month,companyId:initial.companyId||''});
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const total=evalQty(f.quantity);
 async function save(e){
  e.preventDefault();setError('');
  if(!f.companyId)return setError('Choose the company.');
  if(total===null)return setError('Enter the order quantity: a number, or a sum like 50+150+400.');
  setBusy(true);
  try{await api('/orders',{method:editing?'PATCH':'POST',body:JSON.stringify({...f,year,...(editing?{id:initial.id}:{})})});await onSaved();onClose()}
  catch(err){setError(err.message||'Could not save.');setBusy(false)}
 }
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}><div className="dialog" role="dialog" aria-modal="true" aria-label={editing?'Edit order':'New order'} style={{maxWidth:560}}>
  <div className="dialog-header"><h2>{editing?'Edit order':'New order'} · {MONTHS[f.month-1]} {year}</h2><button type="button" onClick={onClose} disabled={busy} aria-label="Close">✕</button></div>
  <form onSubmit={save}><div className="dialog-body"><div className="form-grid">
   <div className="field"><label>COMPANY</label><select required value={f.companyId} onChange={e=>setF({...f,companyId:e.target.value})}><option value="">Choose…</option>{companies.map(c=><option key={c.id} value={c.id}>{nick(c)}</option>)}</select></div>
   <div className="field"><label>MONTH</label><select value={f.month} onChange={e=>setF({...f,month:Number(e.target.value)})}>{MONTHS.map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select></div>
   <div className="field"><label>PURCHASE ORDER NUMBER</label><input maxLength={60} value={f.po} onChange={e=>setF({...f,po:e.target.value})}/></div>
   <div className="field"><label>P. O. DATE</label><input type="date" value={f.date} onChange={e=>setF({...f,date:e.target.value})}/></div>
   <div className="field" style={{gridColumn:'1 / -1'}}><label>PRODUCT NAME</label><input maxLength={160} value={f.product} onChange={e=>setF({...f,product:e.target.value})}/></div>
   <div className="field" style={{gridColumn:'1 / -1'}}><label>ORDER QUANTITY (KG)</label><input inputMode="decimal" required value={f.quantity} onChange={e=>setF({...f,quantity:e.target.value})} placeholder="e.g. 600 or 50+150+400"/>{f.quantity&&<small className="small-note">{total===null?'Not a valid number':'= '+fmt(total)+' kg'}</small>}</div>
  </div>{error&&<p className="error-message" role="alert">{error}</p>}</div>
  <div className="dialog-footer"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy}>{busy?'Saving…':'Save order'}</button></div></form>
 </div></div>;
}
export default function OrderStatus({companies=[],canWrite,canDelete,canViewOrders=true,canConfirm=false,IconAction,success,fail}){
 const [year,setYear]=useState(dhakaYear()),[items,setItems]=useState(null),[yd,setYd]=useState(null),[tab,setTab]=useState(canViewOrders?0:-1),[poPending,setPoPending]=useState(null),[query,setQuery]=useState('');
 const [form,setForm]=useState(null),[editSell,setEditSell]=useState(null),[busy,setBusy]=useState(false);
 async function load(y=year){if(!canViewOrders){setItems([]);setYd({});return}try{const r=await api('/orders?year='+y);setItems(r.items||[]);setYd(r.year||{})}catch(e){setItems([]);fail(e.message||'Could not load orders.')}}
 useEffect(()=>{setItems(null);load(year)},[year]);
 useEffect(()=>{api('/poconfirm').then(r=>setPoPending((r.items||[]).filter(x=>!x.confirmedAt).length)).catch(()=>{})},[]);
 const co=useMemo(()=>new Map(companies.map(c=>[c.id,c])),[companies]);
 const byMonth=useMemo(()=>{const m=Array.from({length:12},()=>[]);(items||[]).forEach(o=>{if(o.month>=1&&o.month<=12)m[o.month-1].push(o)});return m},[items]);
 const monthTotal=useMemo(()=>byMonth.map(l=>l.reduce((s,o)=>s+Number(o.qty||0),0)),[byMonth]);
 // Company × month matrix, total, share and rank.
 const matrix=useMemo(()=>{
  // Every active company is listed (a new company appears here by itself), plus any company that has orders.
  const ids=[...new Set([...companies.filter(c=>c.active!==false).map(c=>c.id),...(items||[]).map(o=>o.companyId)])];
  const rows=ids.map(id=>{const m=Array(12).fill(0);(items||[]).forEach(o=>{if(o.companyId===id&&o.month>=1&&o.month<=12)m[o.month-1]+=Number(o.qty||0)});return {id,name:nick(co.get(id))||'(removed company)',m,total:m.reduce((a,b)=>a+b,0)}})
   .sort((a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base'}));
  const grand=rows.reduce((s,r)=>s+r.total,0);
  rows.forEach(r=>{r.pct=grand?r.total/grand*100:0;r.rank=1+rows.filter(x=>x.total>r.total).length});
  return {rows,grand};
 },[items,co,companies]);
 const sell=(yd?.sell||Array(12).fill(null));
 const prevBal=(Number(yd?.prevOrder)||0)-(Number(yd?.prevSell)||0);
 // Balance to supply: (previous balance + this month's orders) − sell; shown up to the last month that has any figure.
 const balances=useMemo(()=>{let last=-1;for(let i=0;i<12;i++)if(monthTotal[i]||Number(sell[i]))last=i;let b=prevBal;return Array.from({length:12},(_,i)=>{b=b+monthTotal[i]-(Number(sell[i])||0);return i<=last?b:null})},[monthTotal,sell,prevBal]);
 const sellTotal=sell.reduce((s,v)=>s+(Number(v)||0),0),orderTotal=monthTotal.reduce((a,b)=>a+b,0);
 const blocks=useMemo(()=>{
  if(tab<=0)return [];const t=query.trim().toLowerCase();
  const by=new Map();byMonth[tab-1].forEach(o=>{if(!by.has(o.companyId))by.set(o.companyId,[]);by.get(o.companyId).push(o)});
  // Every active company has its block (a new company shows up by itself); while searching, only matches are shown.
  if(!t)companies.filter(c=>c.active!==false).forEach(c=>{if(!by.has(c.id))by.set(c.id,[])});
  return [...by.entries()].map(([id,list])=>({id,name:nick(co.get(id))||'(removed company)',list:list.filter(o=>!t||[o.po,o.product,nick(co.get(o.companyId)),fmt(o.qty)].some(v=>String(v||'').toLowerCase().includes(t))).sort((a,b)=>String(a.date||'~').localeCompare(String(b.date||'~'))||String(a.po).localeCompare(String(b.po),undefined,{numeric:true}))}))
   .filter(b=>b.list.length||!t).sort((a,b)=>a.name.localeCompare(b.name,undefined,{sensitivity:'base'}));
 },[tab,byMonth,query,co,companies]);
 async function remove(o){
  if(!confirm('Delete this order?\n\n'+(o.po||'(no PO)')+' · '+(o.product||'')+' · '+fmt(o.qty)+' kg\n\nIt moves to Settings → Recycle Bin and can be restored.'))return;
  try{await api('/orders?id='+encodeURIComponent(o.id),{method:'DELETE'});await load();success('Moved to the Recycle Bin.')}catch(e){fail(e.message||'Could not delete.')}
 }
 async function saveSell(e){
  e.preventDefault();setBusy(true);
  try{await api('/orders',{method:'PATCH',body:JSON.stringify({action:'year',year,prevOrder:editSell.prevOrder,prevSell:editSell.prevSell,sell:editSell.sell})});await load();setEditSell(null);success('Summary saved.')}
  catch(err){fail(err.message||'Could not save.')}finally{setBusy(false)}
 }
 function exportCsv(){
  const rows=tab===0?[['Company',...MONTHS,'Total','%','Rank'],...matrix.rows.map(r=>[r.name,...r.m,r.total,r.pct.toFixed(2),r.rank]),['TOTAL',...monthTotal,matrix.grand,'','']]
   :[['Company','PO Number','PO Date','Product','Order Qty (kg)'],...blocks.flatMap(b=>b.list.map(o=>[b.name,o.po,day(o.date)||o.dateText||'',o.product,o.qty]))];
  const blob=new Blob(['﻿'+rows.map(r=>r.map(csvCell).join(',')).join('\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='order-status-'+year+'-'+(tab===0?'summary':MONTHS[tab-1].toLowerCase())+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 }
 const sortedCompanies=useMemo(()=>[...companies].filter(c=>c.active!==false).sort((a,b)=>nick(a).localeCompare(nick(b),undefined,{sensitivity:'base'})),[companies]);
 const years=yearList(2025,year);
 const autoPrev=!!yd?.prevAuto;
 return <div className="data-card">
  <div className="toolbar search-row">
   {tab===-1?<div className="os-title">PO Confirmation</div>:tab>0?<input placeholder="Search PO number, product or company…" value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search orders"/>:<div className="os-title">Order Status {year}</div>}
   {tab>=0&&<div className="search-row-actions">
    <select aria-label="Year" value={year} onChange={e=>{setYear(Number(e.target.value));setTab(0)}}>{years.map(y=><option key={y} value={y}>{y}</option>)}</select>
    <button type="button" className="secondary-action" onClick={exportCsv} disabled={!items}>Export CSV</button>
    {canWrite&&tab===0&&!editSell&&<button type="button" className="secondary-action" onClick={()=>setEditSell({prevOrder:r2(yd?.prevOrder),prevSell:r2(yd?.prevSell),sell:sell.map(r2)})}>Edit Sell Qty</button>}
    {canWrite&&tab>0&&<button type="button" className="primary-action" onClick={()=>setForm({})}>+ New Order</button>}
   </div>}
  </div>
  <div className="sc-years">
   <button type="button" className={'sc-chip'+(tab===-1?' on':'')} onClick={()=>setTab(-1)}>PO Confirmation{poPending>0&&<small className="po-badge">{poPending}</small>}</button>
   {canViewOrders&&<button type="button" className={'sc-chip'+(tab===0?' on':'')} onClick={()=>setTab(0)}>Summary</button>}
   {canViewOrders&&MONTHS.map((m,i)=><button key={m} type="button" className={'sc-chip'+(tab===i+1?' on':'')} onClick={()=>setTab(i+1)}>{m} <small>{byMonth[i].length}</small></button>)}
  </div>
  {tab===-1?<PoConfirm companies={companies} canAdd={canWrite} canConfirm={canConfirm} canDelete={canDelete} success={success} fail={fail} onCount={setPoPending}/>:items===null?<p className="small-note">Loading…</p>:tab===0?<>
   <form onSubmit={saveSell}>
   <h3 className="os-h">Month-wise summary (kg)</h3>
   <ScrollArrows/>
   <div className="table-scroll sc-scroll"><table className="data-table os-sum"><thead><tr><th>Month</th><th className="num">Status {year-1}</th><th className="num">B.F</th>{MONTHS.map((m,i)=><th key={m} className="num"><button type="button" className="sc-link" onClick={()=>setTab(i+1)}>{m}</button></th>)}<th className="num">Total</th></tr></thead><tbody>
    <tr><th>Order Qty</th><td className="num">{editSell&&!autoPrev?<input className="os-in" inputMode="decimal" value={editSell.prevOrder} onChange={e=>setEditSell({...editSell,prevOrder:e.target.value})} aria-label="Previous year order qty"/>:fmt(yd?.prevOrder)}</td><td className="num">{fmt(prevBal)}</td>{monthTotal.map((v,i)=><td key={i} className="num">{dash(v)}</td>)}<td className="num"><b>{fmt(orderTotal)}</b></td></tr>
    <tr><th>Sell Qty</th><td className="num">{editSell&&!autoPrev?<input className="os-in" inputMode="decimal" value={editSell.prevSell} onChange={e=>setEditSell({...editSell,prevSell:e.target.value})} aria-label="Previous year sell qty"/>:fmt(yd?.prevSell)}</td><td className="num">-</td>{sell.map((v,i)=><td key={i} className="num">{editSell?<input className="os-in" inputMode="decimal" value={editSell.sell[i]} onChange={e=>setEditSell({...editSell,sell:editSell.sell.map((x,j)=>j===i?e.target.value:x)})} aria-label={'Sell qty '+MONTHS[i]}/>:(v===null||v===undefined?<span className="os-zero">–</span>:fmt(v))}</td>)}<td className="num"><b>{fmt(sellTotal)}</b></td></tr>
    <tr><th>Balance to supply</th><td className="num">{fmt(prevBal)}</td><td className="num"></td>{balances.map((v,i)=><td key={i} className={'num'+(v!==null&&v<0?' os-neg':'')}>{v===null?'':fmt(v)}</td>)}<td className="num"></td></tr>
   </tbody></table></div>
   {editSell&&<div className="os-save"><button type="button" className="secondary-action" disabled={busy} onClick={()=>setEditSell(null)}>Cancel</button><button type="submit" className="primary-action" disabled={busy}>{busy?'Saving…':'Save'}</button></div>}
   </form>
   <h3 className="os-h">Company-wise order quantity (kg)</h3>
   {matrix.rows.length===0?<p className="small-note">No companies yet.</p>:<>
   <ScrollArrows/>
   <div className="table-scroll sc-scroll"><table className="data-table os-sum os-co"><thead><tr><th>Sl</th><th>Company</th>{MONTHS.map((m,i)=><th key={m} className="num"><button type="button" className="sc-link" onClick={()=>setTab(i+1)}>{m.slice(0,3)}</button></th>)}<th className="num">Total</th><th className="num">%</th><th className="num">Rank</th></tr></thead><tbody>
    {matrix.rows.map((r,i)=><tr key={r.id}><td>{i+1}</td><td><strong>{r.name}</strong></td>{r.m.map((v,j)=><td key={j} className="num">{dash(v)}</td>)}<td className="num"><b>{fmt(r.total)}</b></td><td className="num">{r.pct.toFixed(2)}%</td><td className="num">{r.total>0&&<span className={'os-rank'+(r.rank<=3?' top':'')}>{r.rank}</span>}</td></tr>)}
    <tr className="os-total"><td></td><td>TOTAL</td>{monthTotal.map((v,i)=><td key={i} className="num">{dash(v)}</td>)}<td className="num">{fmt(matrix.grand)}</td><td className="num">100%</td><td></td></tr>
   </tbody></table></div></>}
  </>:<>
   {blocks.length===0?<p className="small-note">{query?'No order matches “'+query+'”.':'No orders in '+MONTHS[tab-1]+' '+year+(canWrite?' yet. Add one with + New Order.':' yet.')}</p>:blocks.map((b,bi)=><div key={b.id} className="os-block">
    <div className="os-block-head"><span><b>{bi+1}. {b.name}</b></span><span>{b.list.length} order{b.list.length===1?'':'s'} · <b>{fmt(b.list.reduce((s,o)=>s+Number(o.qty||0),0)).replace(/^-$/,'0.00')} kg</b></span></div>
    <div className="table-scroll"><table className="data-table"><thead><tr><th>Purchase Order Number</th><th>P. O. Date</th><th>Product Name</th><th className="num">Order Quantity</th>{(canWrite||canDelete)&&<th></th>}</tr></thead><tbody>
     {b.list.map(o=><tr key={o.id}><td>{o.po}</td><td>{day(o.date)||o.dateText||''}</td><td>{o.product}</td><td className="num">{fmt(o.qty)}{o.expr&&<small className="os-expr" title="Breakdown"> {o.expr}</small>}</td>
      {(canWrite||canDelete)&&<td><div className="icon-actions">{canWrite&&<IconAction kind="edit" label="Edit" onClick={()=>setForm(o)}/>}{canDelete&&<IconAction kind="trash" label="Delete" onClick={()=>remove(o)}/>}</div></td>}</tr>)}
     {!query.trim()&&<tr className="os-blank" onClick={canWrite?()=>setForm({companyId:b.id}):undefined} title={canWrite?'Add an order for '+b.name:undefined}><td>&nbsp;</td><td></td><td></td><td></td>{(canWrite||canDelete)&&<td></td>}</tr>}
    </tbody></table></div></div>)}
   {blocks.length>0&&<div className="os-grand"><span>Grand Total {MONTHS[tab-1]} {year}{query?' (filtered)':''}</span><b>{fmt(blocks.reduce((s,b)=>s+b.list.reduce((a,o)=>a+Number(o.qty||0),0),0))} kg</b></div>}
  </>}
  {form&&<OrderForm initial={form} companies={sortedCompanies} month={tab||1} year={year} onSaved={async()=>{await load();success('Order saved.')}} onClose={()=>setForm(null)}/>}
 </div>;
}
