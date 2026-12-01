'use client';
import {COMPANY} from '@/lib/company';
import {ROLE_PRESETS,FACTORY_ALWAYS} from '@/lib/permissions';
import {compressForUpload,formatBytes} from '@/lib/compress-upload';
import {useEffect,useMemo,useState,useRef} from 'react';
import {readAccountSnapshot,writeAccountSnapshot,clearAccountSnapshot,preferredScreen,SCREEN_CACHE_KEY,SCREEN_RESOURCES,SCREEN_PERMISSIONS,ACCOUNT_REFRESH_TTL,RESOURCE_TTL,REPORT_TTL,PORTAL_REFRESH_INTERVAL} from '@/lib/portal-performance.mjs';
import {onAuthStateChanged,signOut} from 'firebase/auth';
import {firebaseClient,api} from '@/lib/firebase-client';
import {Icon} from '../components';
import {billDateText,parseBillDate,formatBillDateDraft,isPossibleBillDateDraft} from '@/lib/bill-date.mjs';
import {normalizeBillNumber} from '@/lib/document-serial.mjs';
import {calculateBill,closingBalance,takaInWords,isAccountedBill} from '@/lib/accounting.mjs';
import {MAX_DOCUMENT_PRODUCTS,printA4Document} from '@/lib/document-print.mjs';
import {BillPrint,BillTable,ChallanDocument} from './document-layout';
import {frameToPdf,documentFileName} from '@/lib/document-pdf.mjs';
import PageFrame from './page-frame';
import LayoutEditor from './layout-editor';
import BillEntry from './bill-entry';
import {OutstandingSummary,CompanySheet} from './outstanding';
import LedgerYear from './ledger-year';
import {dhakaYear,yearList} from './year-utils';
import ShadeCards from './shade-cards';
import PaymentDialog from './ledger-payment';
import SettingsPayments from './settings-payments';
import OrderStatus from './order-status';
import {printStatement} from './payment-statement';
import {printLayout,layoutPdf,layoutDocumentHtml} from '@/lib/layout-print.js';
import {layoutValues,layoutRows} from '@/lib/layout-data.mjs';
import StaffManagement from './staff-management';
import './portal-theme.css';
// Staff & Access, Backups, Layout Editor and the Recycle Bin live inside Settings.
const SETTINGS_TABS=[['Settings','General','settings.manage'],['Staff & Access','Staff & Access','staff.manage'],['Backups','Backups','backups.manage'],['Layout Editor','Layout Editor','settings.manage'],['Payment','Payment','settings.manage'],['Recycle Bin','Recycle Bin','settings.manage']];
const SETTINGS_SCREENS=SETTINGS_TABS.map(t=>t[0]);
const NAV=[
 ['Overview','dashboard.read','chart'],['Bills','bills.read','file'],['Challans','challans.read','file'],['Cylinder & Shade Card','products.read','layers'],['Order Status','bills.read','chart'],
 ['Bill Entry','billentry.read','file'],['Outstanding','outstanding.read','chart'],['Company Ledger','ledger.read','chart'],
['Companies','companies.read','box'],['Products','products.read','layers'],
 ['Documents','documents.read','file'],['Settings','settings.manage','lock']
];
const NI={Overview:'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',Bills:'M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h6',Challans:'M1 4h14v12H1zM15 8h4l4 4v4h-8M5 19a2 2 0 1 0 0-.01M18 19a2 2 0 1 0 0-.01','Layout Editor':'M3 3h18v18H3zM3 9h18M9 21V9','Bill Entry':'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5zM8 7h8M8 11h6',Outstanding:'M3 3v18h18M7 15l4-4 3 3 5-6','Company Ledger':'M4 4h16v16H4zM4 9h16M9 4v16','Payments & AIT':'M2 6h20v12H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',Companies:'M4 21V3h11v18M15 9h5v12M8 7h3M8 11h3M8 15h3M2 21h20',Products:'M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8',Documents:'M14 2H6v20h12V6zM14 2v4h4','Staff & Access':'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',Backups:'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8',Settings:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
 plus:'M12 5v14M5 12h14',copy:'M8 8h12v12H8zM4 16V4h12',edit:'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',print:'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',eye:'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',pdf:'M14 2H6v20h12V6zM14 2v4h4M12 11v6M9 14l3 3 3-3',upload:'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',down:'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',signed:'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',trash:'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6',refresh:'M21 12a9 9 0 1 1-2.6-6.4M21 3v6h-6',logout:'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',cal:'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18'};
NI['Cylinder & Shade Card']=NI.Products;NI['Order Status']=NI.Outstanding||NI.Products;
const Svg=({d,size=16,sw=2})=><svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={NI[d]||d}/></svg>;
const IconAction=({kind,label,onClick,disabled=false,count})=><button type="button" className={'icon-action ia-'+kind} title={label} aria-label={label} disabled={disabled} onClick={onClick}><Svg d={kind} size={15} sw={2.2}/>{count>0&&<span className="ia-count">{count}</span>}</button>;
const SEP={Overview:'WORKSPACE',Bills:'OPERATIONS',Challans:'OPERATIONS','Layout Editor':'OPERATIONS','Bill Entry':'ACCOUNTING',Outstanding:'ACCOUNTING','Company Ledger':'ACCOUNTING','Payments & AIT':'ACCOUNTING',Companies:'DIRECTORY',Products:'DIRECTORY','Cylinder & Shade Card':'OPERATIONS',Documents:'FILE MANAGEMENT','Staff & Access':'SYSTEM',Backups:'SYSTEM',Settings:'SYSTEM'};
const byName=list=>[...(list||[])].sort((a,b)=>String(a.name||'').trim().localeCompare(String(b.name||'').trim(),'en',{sensitivity:'base',numeric:true}));
const byNickname=list=>[...(list||[])].sort((a,b)=>String(a.shortName||a.name||'').trim().localeCompare(String(b.shortName||b.name||'').trim(),'en',{sensitivity:'base',numeric:true}));
const today=()=>new Date().toISOString().slice(0,10);const fmt=p=>'৳'+(Number(p||0)/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const num=n=>Number(n||0).toLocaleString('en-BD',{minimumFractionDigits:0,maximumFractionDigits:2});
const asTk=p=>String(Number(p||0)/100);
const moneyCell=(p)=><span style={{fontVariantNumeric:'tabular-nums'}}>{fmt(p)}</span>;
const Pill=({value})=><span className={'pill pill-'+String(value||'draft').toLowerCase()}>{value||'draft'}</span>;
const Field=({label,children,wide=false})=><div className={'field'+(wide?' wide':'')}><label>{label}</label>{children}</div>;
const Input=({label,type='text',value,onChange,placeholder='',required=false,wide=false,step})=><Field label={label} wide={wide}><input aria-label={label} type={type} onClick={type==='date'?openNativeDatePicker:undefined} step={step} value={value??''} placeholder={placeholder} required={required} onChange={e=>onChange(e.target.value)}/></Field>;
const Select=({label,value,onChange,items,wide=false,blank='Select'})=><Field label={label} wide={wide}><select aria-label={label} value={value||''} onChange={e=>onChange(e.target.value)}><option value="">{blank}</option>{items.map(x=><option key={x.id||x.value} value={x.id||x.value}>{x.shortName||x.name||x.label}</option>)}</select></Field>;
function RecycleBin({onRestored,success,fail}){
 const [items,setItems]=useState(null),[busy,setBusy]=useState('');
 const load=()=>api('/recycle').then(r=>setItems(r.items||[])).catch(e=>{setItems([]);fail(e.message||'Could not load the Recycle Bin.')});
 useEffect(()=>{load()},[]);
 async function restore(i){setBusy(i.id);try{await api('/recycle',{method:'POST',body:JSON.stringify({id:i.id})});success(i.label+' restored.');await load();onRestored&&onRestored()}catch(e){fail(e.message||'Could not restore.')}finally{setBusy('')}}
 async function purge(i){
  if(!confirm('Delete "'+i.label+'" forever?\n\nThis cannot be undone.'))return;
  setBusy(i.id);try{await api('/recycle?id='+encodeURIComponent(i.id),{method:'DELETE'});success(i.label+' deleted forever.');await load()}catch(e){fail(e.message||'Could not delete.')}finally{setBusy('')}
 }
 return <div className="data-card"><p className="small-note">Everything deleted in the app waits here. Restore brings it back exactly as it was. Delete forever cannot be undone.</p>
  {items===null?<p className="small-note">Loading…</p>:<Table empty="The Recycle Bin is empty." columns={[{name:'TYPE',key:'typeLabel'},{name:'ITEM',key:'label'},{name:'DELETED',render:r=>String(r.deletedAt||'').slice(0,16).replace('T',' ')},{name:'DELETED BY',key:'deletedBy'},{name:'ACTIONS',render:r=><div className="icon-actions"><button type="button" className="bin-btn" disabled={busy===r.id} onClick={()=>restore(r)}>Restore</button><button type="button" className="bin-btn danger" disabled={busy===r.id} onClick={()=>purge(r)}>Delete forever</button></div>}]} rows={items}/>}
 </div>
}
const Table=({columns,rows,empty='No records for this selection.'})=><div className="table-scroll freeze"><table className="data-table"><thead><tr>{columns.map((c,i)=><th key={i} className={c.num?'num':c.name==='ACTIONS'?'act':''}>{typeof c==='string'?c:c.name}</th>)}</tr></thead><tbody>{rows?.length?rows.map((r,i)=><tr key={r.id||i}>{columns.map((c,j)=><td key={j} className={c.num?'num':''}>{typeof c==='string'?r[c]:typeof c.render==='function'?c.render(r):r[c.key]??'—'}</td>)}</tr>):<tr><td colSpan={columns.length} className="empty-state">{empty}</td></tr>}</tbody></table></div>;
const Dialog=({title,onClose,children,onSave,busy=false,saveLabel='Save',documentForm=false,error=''})=><div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className={documentForm?"dialog document-dialog":"dialog"} role="dialog" aria-modal="true" aria-label={title||"Delivery challan"}>{title&&<div className="dialog-header"><h2>{title}</h2><button onClick={onClose} aria-label="Close"><Icon name="close"/></button></div>}<form onSubmit={onSave}><div className="dialog-body">{children}</div>{error&&<p className="error-message" role="alert" style={{margin:"0 20px 12px"}}>{error}</p>}<div className="dialog-footer"><button type="button" className="secondary-action" onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy}>{busy?'Saving…':saveLabel}</button></div></form></div></div>;
const Action=({children,onClick,primary=false,danger=false,disabled=false,icon})=><button type="button" className={(primary?'primary-action':'secondary-action')+(danger?' danger-action':'')+(icon?' has-icon':'')} disabled={disabled} onClick={onClick}>{icon&&<Svg d={icon} size={16} sw={2.3}/>}{children}</button>;
const ReportNav=({year,setYear,month,setMonth,slotRef,children})=><div className="toolbar report-nav"><select value={year} onChange={e=>setYear(Number(e.target.value))}>{yearList(2024,year).map(y=><option key={y}>{y}</option>)}</select><select value={month} onChange={e=>setMonth(Number(e.target.value))}>{['January','February','March','April','May','June','July','August','September','October','November','December'].map((m,i)=><option key={m} value={i+1}>{m}</option>)}</select>{children}<span className="report-nav-right" ref={slotRef}/></div>;
function csvDownload(rows,columns,name){const val=v=>'"'+String(v??'').replaceAll('"','""')+'"';const csv='\ufeff'+[columns.map(x=>val(x.name)).join(','),...rows.map(r=>columns.map(c=>val(r[c.key])).join(','))].join('\r\n');const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));link.download=name+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}
function SerialNumberForm({label,current,onSave}){
 const [draft,setDraft]=useState(null);
 const [status,setStatus]=useState('');
 const [error,setError]=useState('');
 const [saving,setSaving]=useState(false);
 const value=draft??String(current??'');
 async function submit(event){
  event.preventDefault();
  const next=Number(value);
  if(!/^\d+$/.test(value)||!Number.isSafeInteger(next)||next<1||next>1e12){
   setError('Enter a whole number from 1 to 1,000,000,000,000.');
   return;
  }
  setSaving(true);
  setStatus('');
  setError('');
  try{
   await onSave(next);
   setDraft(null);
   setStatus('Saved.');
  }catch(err){setError(err.message)}
  finally{setSaving(false)}
 }
 return <form onSubmit={submit} style={{marginBottom:16}}>
  <div style={{display:'grid',gridTemplateColumns:'minmax(0,1fr) auto',alignItems:'end',gap:8}}>
   <label className="field">
    <span>{label}</span>
    <input type="text" inputMode="numeric" required maxLength={13} value={value} disabled={saving} onChange={event=>{setDraft(event.target.value);setStatus('');setError('')}}/>
   </label>
   <button type="submit" className="primary-action" style={{minHeight:43}} disabled={saving||!value||Number(value)===current}>{saving?'Saving…':'Save'}</button>
  </div>
  {status&&<small role="status">{status}</small>}
  {error&&<p className="error-message" role="alert">{error}</p>}
 </form>;
}
function openNativeDatePicker(event){
 try{event.currentTarget.showPicker?.()}
 catch{/* The browser's default date control remains available. */}
}
function BillDateInput({label,value,onChange,readOnly,required,noCalendar=false}){
 const monthOf=iso=>Number(iso.slice(0,4))*12+Number(iso.slice(5,7))-1;
 const [draft,setDraft]=useState(()=>billDateText(value));
 const [open,setOpen]=useState(false);
 const [month,setMonth]=useState(()=>monthOf(parseBillDate(billDateText(value))||today()));
 const input=useRef(null);
 const year=Math.floor(month/12),index=month%12;
 const typedDay=Number(draft.split('-')[0]);
 const years=Array.from({length:201},(_,i)=>1900+i);
 if(!years.includes(year))years.push(year);
 const first=new Date(0);
 first.setUTCFullYear(year,index,1);
 const end=new Date(first);
 end.setUTCMonth(index+1,0);
 function update(text){
  const iso=parseBillDate(text);
  input.current.setCustomValidity(text&&!iso?'Enter a valid date in DD - MM - YYYY format.':'');
  setDraft(text);
  if(iso)setMonth(monthOf(iso));
  else{
   const part=text.split('-')[1]?.trim();
   if(part?.length===2&&Number(part)>=1&&Number(part)<=12)setMonth(year*12+Number(part)-1);
  }
  onChange(iso);
 }
 return <div className="bill-date-control" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setOpen(false)}}
  onKeyDown={event=>{if(event.key==='Escape'&&open){event.stopPropagation();input.current.focus();setOpen(false)}}}>
  <input ref={input} aria-label={label} type="text" inputMode="numeric" placeholder="DD - MM - YYYY" readOnly={readOnly} required={required}
   value={readOnly?billDateText(value):draft} onFocus={()=>setOpen(!readOnly&&!noCalendar)} onClick={()=>setOpen(!readOnly&&!noCalendar)}
   onChange={event=>{
    const deleting=event.nativeEvent.inputType?.startsWith('delete');
    const next=formatBillDateDraft(event.target.value,deleting);
    if(!deleting&&!isPossibleBillDateDraft(next))return;
    update(next);
    setOpen(!noCalendar);
   }}/>
  {open&&!readOnly&&<div className="bill-calendar-popup" role="group" aria-label={label+' calendar'}>
   <div className="bill-calendar-heading">
    <button type="button" aria-label="Previous month" disabled={month<=12} onClick={()=>setMonth(month-1)}>‹</button>
    <select aria-label="Calendar month" value={index} onChange={e=>setMonth(year*12+Number(e.target.value))}>
     {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'].map((name,i)=><option key={name} value={i}>{name}</option>)}
    </select>
    <select aria-label="Calendar year" value={year} onChange={e=>setMonth(Number(e.target.value)*12+index)}>
     {years.map(y=><option key={y} value={y}>{y}</option>)}
    </select>
    <button type="button" aria-label="Next month" disabled={month>=119999} onClick={()=>setMonth(month+1)}>›</button>
   </div>
   <div className="bill-calendar-grid">
    {['Su','Mo','Tu','We','Th','Fr','Sa'].map(day=><span key={day}>{day}</span>)}
    {Array.from({length:first.getUTCDay()},(_,i)=><span key={'blank'+i}/>)}
    {Array.from({length:end.getUTCDate()},(_,i)=>{
     const iso=[String(year).padStart(4,'0'),String(index+1).padStart(2,'0'),String(i+1).padStart(2,'0')].join('-');
     return <button type="button" key={iso} aria-label={billDateText(iso)} aria-pressed={typedDay===i+1}
      onClick={()=>{update(billDateText(iso));input.current.focus();setOpen(false)}}>{i+1}</button>;
    })}
   </div>
  </div>}
 </div>;
}

function BillField({label,type='text',value='',onChange,readOnly=false,note,placeholder,invalid,noCalendar=false}){
 return <div className="bill-field-group"><div className="bill-layout-field"><span>{label}:</span>{type==='date'?<BillDateInput label={label} value={value} onChange={onChange} readOnly={readOnly} noCalendar={noCalendar}/>:<input aria-label={label} type={type} aria-invalid={invalid||undefined} placeholder={placeholder} value={value??''} readOnly={readOnly} onChange={onChange&&((event)=>onChange(event.target.value))}/>}</div>
 {note&&<small style={{visibility:String(value??'').trim()?'visible':'hidden'}}>{note}</small>}</div>;
}
const lineDefault=()=>({product:'',quantityKg:'',wastageKg:'0',rateTkPerKg:'0',packingDetails:'',grossWeightKg:'',batchNo:''});
function documentFormData(editing){return editing?{
  ...editing,items:(editing.items||[]).map(i=>({product:i.product,quantityKg:String(i.quantityKg),wastageKg:String(i.wastageKg||0),rateTkPerKg:String(i.rateTkPerKg||0),packingDetails:i.packingDetails||'',grossWeightKg:i.grossWeightKg??'',batchNo:i.batchNo||''}))
 }:{companyId:'',billDate:'',date:today(),vatPercent:15,items:[lineDefault()],challanId:'',challanNo:'',challanDate:'',poNo:'',poDate:'',orderNo:'',orderDate:'',grnNo:'',grnDate:'',vendorCode:'',vatChallanNo:'',vatChallanDate:'',notes:''}}
function BillForm({kind,companies,challans,products,editing,onClose,onDone,duplicate=false,onDuplicatePrint}){
 const isBill=kind==='bills';
 const [form,setForm]=useState(()=>documentFormData(editing));
 const [referenceInput,setReferenceInput]=useState('');
 const [referenceLoading,setReferenceLoading]=useState(false);
 const [referenceError,setReferenceError]=useState('');
 const [formVersion,setFormVersion]=useState(0);
 async function loadReference(){
  if(!normalizeBillNumber(referenceInput)){
   setReferenceError('Enter a valid reference bill number.');return;
  }
  setReferenceLoading(true);setReferenceError('');
  try{
   const {item}=await api('/records/bills?referenceBill='+encodeURIComponent(referenceInput));
   setForm(documentFormData(item));
   setSerialDraft(String(item.billNo));
   setFormVersion(version=>version+1);
  }catch(error){setReferenceError(error.message)}
  finally{setReferenceLoading(false)}
 }
 const [busy,setBusy]=useState(false);
 const [saveError,setSaveError]=useState('');
 const [referencesOpen,setReferencesOpen]=useState(false);
 const [nextSerial,setNextSerial]=useState(undefined);
 const [serialDraft,setSerialDraft]=useState(null);
 const serialValue=serialDraft??String(nextSerial??'');
 const [serialCheck,setSerialCheck]=useState(null);
 const checkedSerial=serialCheck?.value===serialDraft?serialCheck:null;
 const existingSerial=!duplicate&&checkedSerial?.exists;
 const serialMessage=existingSerial?(kind==='bills'?'Bill':'Challan')+' number already exists. Please change the serial number.':'';
 useEffect(()=>{
  if(duplicate||editing||serialDraft==null||(kind==='bills'?!normalizeBillNumber(serialDraft):!/^\d+$/.test(serialDraft)||Number(serialDraft)<1))return;
  let active=true;
  const timeout=window.setTimeout(async()=>{
   try{
    const result=await api('/records/'+kind+'?checkSerial='+encodeURIComponent(serialDraft));
    if(active)setSerialCheck({value:serialDraft,exists:result.exists});
   }catch{}
  },220);
  return()=>{active=false;window.clearTimeout(timeout)};
 },[kind,serialDraft,duplicate,editing]);
 const serialLabel=isBill?'Bill No.':'Challan No.';
  const [serialAttempt,setSerialAttempt]=useState(0);
 const [serialError,setSerialError]=useState('');
 const serialPlaceholder=duplicate?'Enter number':serialError?'Enter number':nextSerial===undefined?'Loading…':'Enter number';
 useEffect(()=>{
  if(editing||duplicate)return;
  let active=true;
  setNextSerial(undefined);
  setSerialError('');
  api('/counters?type='+kind).then(data=>{
   if(active)setNextSerial(data.items[kind]);
  }).catch(error=>{if(active)setSerialError(error.message)});
  return()=>{active=false};
 },[kind,editing,duplicate,serialAttempt]);
 const change=(name,v)=>setForm(f=>({...f,[name]:v}));
 const rowChange=(i,k,v)=>setForm(f=>({...f,items:f.items.map((r,j)=>i===j?{...r,[k]:v}:r)}));
 const selectedChallan=challans.find(c=>c.id===form.challanId&&c.companyId===form.companyId);
 const company=companies.find(c=>c.id===form.companyId);
 const billCalc=useMemo(()=>{try{return isBill?calculateBill(form.items.map(i=>({...i,quantityKg:Number(i.quantityKg),wastageKg:Number(i.wastageKg),rateTkPerKg:Number(i.rateTkPerKg)})),Number(form.vatPercent||0)):null}catch{return null}},[form.items,form.vatPercent,isBill]);
 async function save(e){e.preventDefault();setSaveError('');setBusy(true);try{
  const payload={...form};
  if(isBill&&selectedChallan){payload.challanNo=selectedChallan.challanNo;payload.challanDate=selectedChallan.date}
  if(existingSerial){setSaveError(serialMessage);return}
  if(duplicate){
   if(form.items.length>MAX_DOCUMENT_PRODUCTS){setSaveError('Use at most '+MAX_DOCUMENT_PRODUCTS+' products per document.');return}
   const number=normalizeBillNumber(serialValue);
   if(!number){setSaveError('Enter a valid bill number.');return}
   if(!company||!billCalc){setSaveError('Select a company and enter valid products before saving.');return}
   const saved=await api('/records/bills',{method:'POST',body:JSON.stringify({...payload,requestedSerial:number,duplicated:true})});
   onDuplicatePrint(saved.id);
   onClose();return;
  }
  if(!editing){
   const next=Number(serialValue);
   const billNumber=isBill?normalizeBillNumber(serialValue):null;
   if(isBill?!billNumber:!/^\d+$/.test(serialValue)||!Number.isSafeInteger(next)||next<1||(serialDraft!==null&&next>1e12)){
    setSaveError('Enter a valid '+(isBill?'bill':'challan')+' number.');return;
   }
   if(serialDraft===null)payload.expectedSerial=next;
   else payload.requestedSerial=isBill?billNumber:next;
  }
  if(editing)await api('/records/'+kind,{method:'PATCH',body:JSON.stringify({...payload,id:editing.id})});
  else await api('/records/'+kind,{method:'POST',body:JSON.stringify(payload)});
  onDone();onClose();
 }catch(err){
  setSaveError(err.message);
  if(!editing&&err.message.startsWith('The next serial number changed'))setSerialAttempt(attempt=>attempt+1);
 }finally{setBusy(false)}}
 return <Dialog title={isBill?(duplicate?'Duplicate Bill Print':editing?'Edit bill':'New bill'):null} onClose={onClose} onSave={save} busy={busy||referenceLoading} saveLabel={duplicate?'Save & Print':'Save'} error={saveError} documentForm>
 <div className={isBill?'document-entry-toolbar bill-entry-toolbar':'document-entry-toolbar'}>
  <div className="bill-row-actions">
   {serialError&&!editing&&<button type="button" className="secondary-action" onClick={()=>setSerialAttempt(attempt=>attempt+1)}>Retry next number</button>}
   <button type="button" className="secondary-action" disabled={form.items.length>=MAX_DOCUMENT_PRODUCTS} onClick={()=>setForm(f=>({...f,items:[...f.items,lineDefault()]}))}>Add product</button>
   <button type="button" className="secondary-action" aria-expanded={referencesOpen} aria-controls="document-references" onClick={()=>setReferencesOpen(open=>!open)}>{isBill?'Bill references':'PO reference'}</button>
   {isBill&&<button type="button" className="secondary-action" disabled={form.items.length<=1} onClick={()=>setForm(f=>({...f,items:f.items.slice(0,-1)}))}>Remove last product</button>}
  </div>
  <div id="document-references" className="bill-options" hidden={!referencesOpen}>
   {isBill?(<div className="form-grid">
    <Select label="LINKED CHALLAN" items={challans.filter(c=>c.companyId===form.companyId)} value={form.challanId} onChange={v=>change('challanId',v)} blank="No linked challan"/>
    {form.items.map((item,i)=><Input key={i} label={'WASTAGE KG · ITEM '+(i+1)} type="number" step="any" value={item.wastageKg} onChange={v=>rowChange(i,'wastageKg',v)}/>)}
   </div>):(<div className="form-grid">
   <Input label="PO NUMBER" value={form.poNo} onChange={v=>change('poNo',v)}/>
   <BillField label="PO Date" type="date" value={form.poDate} onChange={v=>change('poDate',v)}/>
  </div>)}
  </div>
 </div>
 {duplicate&&<div className="toolbar">
  <input aria-label="Reference bill number" autoCapitalize="characters" placeholder="Reference bill number (optional)" value={referenceInput} disabled={referenceLoading} onChange={event=>setReferenceInput(event.target.value)}/>
  <Action disabled={referenceLoading||!referenceInput} onClick={loadReference}>{referenceLoading?'Loading…':'Load reference bill'}</Action>
  {referenceError&&<span className="error-message" role="alert">{referenceError}</span>}
 </div>}
 {isBill?<div className="bill-layout" key={formVersion}>
  <div className="bill-title-row"><h3 className="bill-document-title">{duplicate?'Duplicate Bill':'Bill'}</h3></div>
  <div className="bill-layout-meta">
   <div>
    <BillField label="D. Challan No." value={selectedChallan?.challanNo??form.challanNo} readOnly={!!selectedChallan} onChange={v=>change('challanNo',v)}/>
    <BillField label="Challan Date" type="date" noCalendar value={selectedChallan?.date??form.challanDate} readOnly={!!selectedChallan} onChange={v=>change('challanDate',v)}/>
    <BillField label="Order No." value={form.orderNo} onChange={v=>change('orderNo',v)}/>
    <BillField label="Order Date" type="date" value={form.orderDate} onChange={v=>change('orderDate',v)}/>
    <BillField label="Vendor Code" value={form.vendorCode} onChange={v=>change('vendorCode',v)} note="Incepta only · Optional"/>
   </div>
   <div>
    <BillField label="Bill No." value={editing?.billNo??serialValue} placeholder={serialPlaceholder} invalid={existingSerial} readOnly={!!editing} onChange={value=>setSerialDraft(value.toUpperCase().replace(/[^A-Z0-9/-]/g,'').slice(0,40))}/>
    {serialMessage&&<p className="serial-field-error" role="alert">{serialMessage}</p>}
    <BillField label="Bill Date" type="date" value={form.billDate} onChange={v=>change('billDate',v)}/>
    <BillField label="GR No." value={form.grnNo} onChange={v=>change('grnNo',v)} note="Incepta only"/>
    <BillField label="GR Date" type="date" value={form.grnDate} onChange={v=>change('grnDate',v)} note="Incepta only"/>
    <BillField label="VAT Challan No." value={form.vatChallanNo} onChange={v=>change('vatChallanNo',v)} note="Optional"/>
    <BillField label="VAT Challan Date" type="date" value={form.vatChallanDate} onChange={v=>change('vatChallanDate',v)} note="Optional"/>
   </div>
  </div>
  <label className="bill-layout-field bill-company"><span>Name of Client:</span><select aria-label="Name of Client" required value={form.companyId} onChange={e=>setForm(f=>({...f,companyId:e.target.value,challanId:''}))}><option value="">Select company</option>{byNickname(companies).map(c=><option key={c.id} value={c.id}>{c.shortName||c.name}</option>)}</select></label>
  <div className="bill-layout-field"><span>Address:</span><div className="bill-address">{company?.address||''}</div></div>
  <datalist id="bill-products">{products.map(product=><option key={product.id} value={product.name}/>)}</datalist>
  <div className="bill-table-scroll"><BillTable items={form.items} vatPercent={Number(form.vatPercent||0)} calculation={billCalc} renderItem={(item,i)=><>
   <td><input aria-label={'Particulars '+(i+1)} list="bill-products" required value={item.product} onChange={e=>rowChange(i,'product',e.target.value)}/></td>
   <td><input aria-label={'Quantity '+(i+1)} type="number" step="any" min="0" required value={item.quantityKg} onChange={e=>rowChange(i,'quantityKg',e.target.value)}/></td>
   <td><input aria-label={'Unit price '+(i+1)} type="number" step="any" min="0" required value={item.rateTkPerKg} onChange={e=>rowChange(i,'rateTkPerKg',e.target.value)}/></td>
  </>}/></div>
  <div className="bill-layout-field"><span>Taka in words:</span><output className="bill-address" aria-label="Taka in words">{takaInWords(billCalc?.totalPaisa)}</output></div>
  <div className="bill-layout-signatures"><span>Received by</span><span>Authorised Signature</span></div>
 </div>:<>
  <datalist id="challan-products">{products.map(product=><option key={product.id} value={product.name}/>)}</datalist>
  <ChallanDocument record={form} company={company} fields={{
   challanNo:<input aria-label={serialLabel} inputMode="numeric" value={editing?.challanNo??serialValue} placeholder={serialPlaceholder} aria-invalid={existingSerial||undefined} readOnly={!!editing} onChange={event=>setSerialDraft(event.target.value.replace(/\D/g,'').slice(0,13))}/>,
   serialMessage,
   orderNo:<input aria-label="Order number" value={form.orderNo} onChange={e=>change('orderNo',e.target.value)}/>,
   orderDate:<BillDateInput label="Order date" value={form.orderDate} onChange={v=>change('orderDate',v)}/>,
   date:<BillDateInput label="Delivery date" required value={form.date} onChange={v=>change('date',v)}/>,
   company:<select aria-label="Company" required value={form.companyId} onChange={e=>change('companyId',e.target.value)}>
    <option value="">Select company</option>{byNickname(companies).map(c=><option key={c.id} value={c.id}>{c.shortName||c.name}</option>)}
   </select>,
   vatChallanNo:<input aria-label="VAT challan number" value={form.vatChallanNo} onChange={e=>change('vatChallanNo',e.target.value)}/>,
   item:(item,i)=>({
    particulars:<input aria-label={'Particulars '+(i+1)} list="challan-products" required value={item.product} onChange={e=>rowChange(i,'product',e.target.value)}/>,
    packing:<label className="challan-inline"><span>Box</span><input aria-label={'Packing / reels '+(i+1)} value={item.packingDetails} onChange={e=>rowChange(i,'packingDetails',e.target.value)}/></label>,
    gross:<label className="challan-inline"><span>Gross Wt</span><input aria-label={'Gross weight '+(i+1)} type="number" min="0" step="0.001" value={item.grossWeightKg} onChange={e=>rowChange(i,'grossWeightKg',e.target.value)}/><span>kg</span></label>,
    batch:<label className="challan-inline"><span>Batch No.</span><input aria-label={'Batch number '+(i+1)} value={item.batchNo} onChange={e=>rowChange(i,'batchNo',e.target.value)}/></label>,
    quantity:<label className="challan-inline"><input aria-label={'Quantity '+(i+1)} type="number" min="0.001" step="0.001" required value={item.quantityKg} onChange={e=>rowChange(i,'quantityKg',e.target.value)}/><span>kg</span></label>,
    remove:form.items.length>1&&<button type="button" className="challan-remove-item" onClick={()=>setForm(f=>({...f,items:f.items.filter((_,j)=>i!==j)}))} aria-label={'Remove product '+(i+1)}>×</button>
   })
  }}/>
 </>}
 </Dialog>
}
function CompanyForm({editing,onDone,onClose,fail}){const[f,set]=useState(editing?{...editing,openingTaka:asTk(editing.openingPaisa)}:{name:'',shortName:'',openingTaka:'0',address:''});const[busy,setBusy]=useState(false);const c=(k,v)=>set(x=>({...x,[k]:v}));async function save(e){e.preventDefault();setBusy(true);try{await api('/records/companies',{method:editing?'PATCH':'POST',body:JSON.stringify({...f,id:editing?.id})});onDone();onClose()}catch(err){fail(err.message)}finally{setBusy(false)}}return <Dialog title={editing?'Edit company':'New company'} onClose={onClose} onSave={save} busy={busy}><div className="form-grid"><Input label="COMPANY NAME" value={f.name} onChange={v=>c('name',v)} required wide/><Input label="COMPANY NICKNAME (FOR BILL ENTRY, OUTSTANDING, COMPANY LEDGER)" value={f.shortName||''} onChange={v=>c('shortName',v)} wide/><Input label="OPENING BALANCE (BDT)" type="number" step="any" value={f.openingTaka} onChange={v=>c('openingTaka',v)}/><Input label="ADDRESS (ENCRYPTED)" value={f.address} onChange={v=>c('address',v)} wide/></div><p className="dashboard-footnote">The full company name prints on bills as Name of Client. The nickname is shown in Bill Entry, Outstanding and Company Ledger. Without a nickname, the full name is used.</p></Dialog>}
function ProductForm({editing,onDone,onClose,fail}){const[f,set]=useState(editing||{name:'',nickname:'',active:true});const[busy,setBusy]=useState(false);const c=(k,v)=>set(x=>({...x,[k]:v}));async function save(e){e.preventDefault();setBusy(true);try{await api('/records/products',{method:editing?'PATCH':'POST',body:JSON.stringify({...f,id:editing?.id})});onDone();onClose()}catch(err){fail(err.message)}finally{setBusy(false)}}return <Dialog title={editing?'Edit product':'New product'} onClose={onClose} onSave={save} busy={busy}><div className="form-grid"><Input label="PRODUCT / MATERIAL NAME" value={f.name} onChange={v=>c('name',v)} required wide/><Input label="PRODUCT NICKNAME (FOR BILL ENTRY, OUTSTANDING, COMPANY LEDGER)" value={f.nickname||''} onChange={v=>c('nickname',v)} wide/></div><p className="dashboard-footnote">The full name above prints on bills. The short nickname is shown in Bill Entry, Outstanding and Company Ledger. Without a nickname, the full name is used.</p></Dialog>}
function PaymentForm({companies,onDone,onClose,fail}){const[idempotencyKey]=useState(()=>crypto.randomUUID());const[f,set]=useState({companyId:'',date:today(),reference:'',cheque:'0',ait:'0',reject:'0',cylinder:'0',note:''});const[busy,setBusy]=useState(false);const c=(k,v)=>set(x=>({...x,[k]:v}));async function save(e){e.preventDefault();setBusy(true);try{await api('/records/payments',{method:'POST',headers:{'X-Idempotency-Key':idempotencyKey},body:JSON.stringify(f)});onDone();onClose()}catch(err){fail(err.message)}finally{setBusy(false)}}return <Dialog title="Post payment / AIT" onClose={onClose} onSave={save} busy={busy} saveLabel="Post adjustment"><div className="form-grid"><Select label="COMPANY" items={companies} value={f.companyId} onChange={v=>c('companyId',v)} wide/><Input label="PAYMENT DATE" type="date" value={f.date} onChange={v=>c('date',v)} required/><Input label="CHEQUE / REFERENCE" value={f.reference} onChange={v=>c('reference',v)}/><Input label="CHEQUE AMOUNT (TK)" type="number" step="any" value={f.cheque} onChange={v=>c('cheque',v)}/><Input label="AIT DEDUCTED (TK)" type="number" step="any" value={f.ait} onChange={v=>c('ait',v)}/><Input label="REJECT ADJUSTMENT (TK)" type="number" step="any" value={f.reject} onChange={v=>c('reject',v)}/><Input label="CYLINDER ADJUSTMENT (TK)" type="number" step="any" value={f.cylinder} onChange={v=>c('cylinder',v)}/><Input label="NOTES" value={f.note} onChange={v=>c('note',v)} wide/></div><p className="dashboard-footnote">Company-based payment posting. Cheque, AIT and Reject reduce dues; Cylinder increases dues, matching the supplied Excel calculation. Entries are append-only for audit integrity.</p></Dialog>}
function StaffForm({editing,onDone,onClose,fail}){const[f,set]=useState(editing?{name:editing.name,email:editing.email,role:editing.role,active:editing.active,permissions:editing.permissions||[]}: {name:'',email:'',role:'viewer',active:true,permissions:['dashboard.read','bills.read','challans.read','companies.read','products.read','reports.read']});const[busy,setBusy]=useState(false);const perms=['dashboard.read','bills.read','bills.write','bills.post','challans.read','challans.write','companies.read','companies.write','products.read','products.write','payments.read','payments.write','reports.read','documents.read','documents.write','staff.manage','settings.manage','backups.manage'];const rolePerms={viewer:['dashboard.read','bills.read','challans.read','companies.read','products.read','reports.read'],billing:['dashboard.read','bills.read','bills.write','bills.post','challans.read','challans.write','companies.read','products.read','reports.read','documents.read','documents.write'],accounts:['dashboard.read','bills.read','challans.read','companies.read','payments.read','payments.write','reports.read','documents.read'],manager:perms.filter(x=>!['staff.manage','backups.manage'].includes(x)),admin:perms};const c=(k,v)=>set(x=>({...x,[k]:v}));async function save(e){e.preventDefault();setBusy(true);try{await api(editing?'/staff/'+editing.uid:'/staff',{method:editing?'PATCH':'POST',body:JSON.stringify(f)});onDone();onClose()}catch(err){fail(err.message)}finally{setBusy(false)}}return <Dialog title={editing?'Edit staff permissions':'Invite Google staff'} onClose={onClose} onSave={save} busy={busy}><div className="form-grid">{!editing&&<><Input label="NAME" value={f.name} onChange={v=>c('name',v)} required/><Input label="WORK EMAIL" type="email" value={f.email} onChange={v=>c('email',v)} required/></>}<Select label="ROLE" value={f.role} onChange={v=>set(x=>({...x,role:v,permissions:rolePerms[v]||[]}))} items={Object.keys(rolePerms).map(x=>({id:x,name:x}))}/>{editing&&<Field label="STATUS"><select value={f.active?'yes':'no'} onChange={e=>c('active',e.target.value==='yes')}><option value="yes">Active</option><option value="no">Disabled</option></select></Field>}</div><p style={{margin:'25px 0 10px',fontSize:12,fontWeight:800}}>MENU & OPERATION PERMISSIONS</p><div className="switch-grid">{rolePerms[f.role]?.map(p=><label key={p} className="permission-check"><input type="checkbox" checked={f.permissions.includes(p)} onChange={e=>set(x=>({...x,permissions:e.target.checked?[...x.permissions,p]:x.permissions.filter(q=>q!==p)}))}/>{p}</label>)}</div><p className="dashboard-footnote">Invite by the staff member's Google email. They will sign in with Google; every permission is enforced by the API.</p></Dialog>}
function DocumentForm({companies,onDone,onClose,fail}){const[file,setFile]=useState(null),[companyId,setCompany]=useState(''),[category,setCategory]=useState('challan'),[busy,setBusy]=useState(false);async function save(e){e.preventDefault();if(!file)return fail('Select file');setBusy(true);try{const packed=await compressForUpload(file);if(packed.file.size>4_000_000)throw new Error('File is still too large after compression ('+formatBytes(packed.after)+'). Max 4 MB.');const form=new FormData();form.append('file',packed.file);form.append('companyId',companyId);form.append('category',category);await api('/documents',{method:'POST',body:form});onDone();onClose()}catch(err){fail(err.message)}finally{setBusy(false)}}return <Dialog title="Upload document to Drive" onClose={onClose} onSave={save} busy={busy} saveLabel="Upload"><div className="form-grid"><Field label="DOCUMENT"><input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.xlsx,.docx,.csv" onChange={e=>setFile(e.target.files?.[0])} required/></Field><Select label="RELATED COMPANY" value={companyId} onChange={setCompany} items={companies} blank="Unassigned"/><Select label="CATEGORY" value={category} onChange={setCategory} items={['challan','bill','po','grn','payment','other'].map(x=>({id:x,name:x.toUpperCase()}))}/></div><p className="dashboard-footnote">Files are stored privately on Google Drive. Scans and photos are compressed automatically before upload (same page size, smaller file). Max 4 MB after compression.</p></Dialog>}
export default function Portal(){
 const [authReady,setReady]=useState(false),[user,setUser]=useState(null),[screen,setScreen]=useState('Overview'),[sidebar,setSidebar]=useState(false);
 const pendingRef=useRef(new Map()),dataRef=useRef({}),fetchedAtRef=useRef(new Map()),reportCacheRef=useRef(new Map()),refreshSequenceRef=useRef(0);
 const [cache,setCache]=useState({}),[reportData,setReportData]=useState({}),[year,setYear]=useState(dhakaYear()),[month,setMonth]=useState(new Date().getMonth()+1),[companyId,setCompanyId]=useState('');
 const [selectedOutstanding,setSelectedOutstanding]=useState('');
 const [billFilter,setBillFilter]=useState('all'),[beSlot,setBeSlot]=useState(null);
 const [modal,setModal]=useState(''),[editing,setEditing]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[query,setQuery]=useState(''),[counters,setCounters]=useState({bills:null,challans:null});
 const printRef=useRef(null);
 const [printModel,setPrintModel]=useState(null);
 const [printing,setPrinting]=useState(false);
 const [docView,setDocView]=useState(null),[signedList,setSignedList]=useState(null);
 const [previewModel,setPreviewModel]=useState(null),[pdfModel,setPdfModel]=useState(null),[pdfBusy,setPdfBusy]=useState(false),[uploading,setUploading]=useState(false);
 const [drive,setDrive]=useState(null);
 const [layoutData,setLayoutData]=useState(null);
 const layoutFor=type=>layoutData?(type==='challans'?layoutData.challan:layoutData.bill):null;
 const layoutFontCss=useMemo(()=>(layoutData?.fonts||[]).map(f=>'@font-face{font-family:"'+String(f.name).replace(/["\\]/g,'')+'";src:url(data:'+f.mime+';base64,'+f.data+')}').join('\n'),[layoutData?.fonts]);
 useEffect(()=>{if(user)api('/layouts').then(setLayoutData).catch(()=>setLayoutData({bill:null,challan:null,fonts:[]}))},[user]);
 useEffect(()=>{
  let style=document.getElementById('layout-doc-fonts');
  if(!style){style=document.createElement('style');style.id='layout-doc-fonts';document.head.appendChild(style)}
  style.textContent=layoutFontCss;
 },[layoutFontCss]);
 const reloadLayouts=async()=>setLayoutData(await api('/layouts'));
 const layoutActions=useMemo(()=>({
  onSave:async(type,layout)=>{const r=await api('/layouts',{method:'PUT',body:JSON.stringify({type,layout})});setLayoutData(d=>({...(d||{fonts:[]}),[type]:r.layout}));return r.layout},
  onReset:async type=>{await api('/layouts',{method:'PUT',body:JSON.stringify({type,layout:null})});setLayoutData(d=>({...(d||{fonts:[]}),[type]:null}))},
  onUploadFont:async(name,mime,data)=>{await api('/layouts',{method:'POST',body:JSON.stringify({action:'font',name,mime,data})});await reloadLayouts()},
  loadRecords:async type=>{const kind=type==='challan'?'challans':'bills';const r=await api('/records/'+kind);return (r.items||[]).filter(x=>!x.deletedAt).slice(0,60).map(x=>({id:x.id,label:(kind==='bills'?'Bill '+(x.billNo||''):'Challan '+(x.challanNo||''))+(x.companyName?' · '+x.companyName:'')}))},
  loadRecordData:async(type,id)=>{const kind=type==='challan'?'challans':'bills';const model=await api('/print/'+encodeURIComponent(id)+'?type='+kind);return {data:layoutDataFor(model),fileName:documentFileName(kind,model.record)}},
  onDeleteFont:async name=>{await api('/layouts',{method:'POST',body:JSON.stringify({action:'deleteFont',name})});await reloadLayouts()}
 }),[]);
 const previewFrameRef=useRef(null),signedInputRef=useRef(null),signedTargetRef=useRef(null);
 const [loadState,setLoadState]=useState({key:'',pending:false,settled:false,error:''});
 const allowed=p=>!!user&&(user.role==='owner'||(user.role==='factory'?ROLE_PRESETS.factory.includes(p)&&(FACTORY_ALWAYS.includes(p)||!!user.permissions?.includes(p)):!!user.permissions?.includes(p)));
 // Only the Owner or an Administrator sees Delete (the server checks the same).
 const canDelete=!!user&&['owner','admin'].includes(user.role);
 const items=n=>cache[n]?.items||[];
 const companies=items('companies'),bills=items('bills'),challans=items('challans'),products=items('products'),payments=items('payments'),docs=items('documents'),staff=items('staff');
 const cname=id=>{const c=companies.find(x=>x.id===id);return c?(c.shortName||c.name):'—'};
 const safe=err=>{setNotice('');setError(err)};
 const success=x=>{setError('');setNotice(x||'Saved successfully.')};
 async function fetchSet(key,{force=true}={}){
  const stamp=fetchedAtRef.current.get(key)||0;
  if(!force&&dataRef.current[key]&&Date.now()-stamp<RESOURCE_TTL)return dataRef.current[key];
  if(pendingRef.current.has(key))return pendingRef.current.get(key);
  const url=key==='staff'?'/staff':key==='documents'?'/documents':key==='backups'?'/backup':key==='counters'?'/counters':'/records/'+key;
  const promise=api(url).then(value=>{
    fetchedAtRef.current.set(key,Date.now());dataRef.current[key]=value;
    if(key==='counters')setCounters(value.items);
    else setCache(prev=>({...prev,[key]:value}));
    return value;
  }).finally(()=>pendingRef.current.delete(key));
  pendingRef.current.set(key,promise);
  return promise;
 }
 const accessForKey={companies:'companies.read',products:'products.read',bills:'bills.read',challans:'challans.read',payments:'payments.read',documents:'documents.read',staff:'staff.manage',backups:'backups.manage',settings:'settings.manage',counters:'settings.manage'};
 function activeKeys(target=screen){return (SCREEN_RESOURCES[target]||[]).filter(key=>allowed(accessForKey[key]));}
 const keys=activeKeys();
 const reportType={'Bill Entry':'bill-entry',Outstanding:'outstanding','Company Ledger':'companywise'}[screen];
 const reportKey=reportType&&(reportType!=='companywise'||companyId)
  ?new URLSearchParams({type:reportType,year:String(year),month:String(month),companyId}).toString():'';
 const detailKey=screen==='Outstanding'&&selectedOutstanding
  ?new URLSearchParams({type:'outstanding-detail',companyId:selectedOutstanding,year:String(year),month:String(month)}).toString():'';
 const report=reportData[reportKey];
 const outstandingDetail=reportData[detailKey];
 const viewKey=JSON.stringify([user?.uid,screen,keys,reportKey,detailKey]);
 const hasCachedView=keys.every(key=>dataRef.current[key])&&(!reportKey||report);
 const currentLoad=loadState.key===viewKey?loadState:null;
 const firstLoad=!hasCachedView&&!currentLoad?.settled;
 const refreshing=firstLoad||!!currentLoad?.pending;

 function fetchReport(key,force){
  const cached=reportCacheRef.current.get(key);
  if(!force&&cached&&Date.now()-cached.at<REPORT_TTL)return Promise.resolve(cached.value);
  const requestKey='report:'+key;
  if(pendingRef.current.has(requestKey))return pendingRef.current.get(requestKey);
  const promise=api('/reports?'+key).then(value=>{
   reportCacheRef.current.set(key,{value,at:Date.now()});
   setReportData(data=>({...data,[key]:value}));
   return value;
  }).finally(()=>pendingRef.current.delete(requestKey));
  pendingRef.current.set(requestKey,promise);
  return promise;
 }
 async function refresh(force=true){
  const sequence=++refreshSequenceRef.current;
  setLoadState(previous=>({key:viewKey,pending:true,settled:previous.key===viewKey&&previous.settled,error:previous.key===viewKey?previous.error:''}));
  const requests=[...keys.map(key=>fetchSet(key,{force})),...[reportKey,detailKey].filter(Boolean).map(key=>fetchReport(key,force))];
  const results=await Promise.allSettled(requests);
  if(sequence!==refreshSequenceRef.current)return;
  const failure=results.find(result=>result.status==='rejected');
  setLoadState({key:viewKey,pending:false,settled:true,error:failure?'Refresh failed. '+(failure.reason?.message||'Try again.'):''});
 }
 useEffect(()=>{
   let alive=true;let unsubscribe=()=>{};
   try{
     const {auth}=firebaseClient();
     unsubscribe=onAuthStateChanged(auth,async firebaseUser=>{
       if(!alive)return;
       if(!firebaseUser){
         try{
           const response=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});
           if(response.ok){
             const session=await response.json();
             if(!alive)return;
             writeAccountSnapshot(window.sessionStorage,session.user);
             setUser(session.user);
             setScreen(preferredScreen(window.sessionStorage,session.user,NAV.map(n=>n[0])));
             setReady(true);
             return;
           }
         }catch{}
         if(!alive)return;
         clearAccountSnapshot(window.sessionStorage);
         window.location.replace('/login');
         return;
       }
       const cached=readAccountSnapshot(window.sessionStorage);
       if(cached?.user?.uid===firebaseUser.uid){
         setUser(cached.user);
         setScreen(preferredScreen(window.sessionStorage,cached.user,NAV.map(n=>n[0])));
         setReady(true);
         if(Date.now()-cached.at<ACCOUNT_REFRESH_TTL)return;
       }
       try{
         const result=await api('/me');
         if(!alive)return;
         writeAccountSnapshot(window.sessionStorage,result.user);
         setScreen(prev=>cached?.user?.uid===firebaseUser.uid&&
           (result.user.role==='owner'||result.user.permissions?.includes(SCREEN_PERMISSIONS[prev])||
             (['Bill Entry','Outstanding','Company Ledger'].includes(prev)&&result.user.permissions?.includes('reports.read')))
           ?prev:preferredScreen(window.sessionStorage,result.user,NAV.map(n=>n[0])));
         setUser(result.user);
         setReady(true);
       }catch(e){
         if(!alive)return;
         if(!cached||cached.user.uid!==firebaseUser.uid||/inactive|denied|mismatch|expired|sign in|permission/i.test(e.message)){
           clearAccountSnapshot(window.sessionStorage);
           setUser(null);
         }
         safe(e.message);
         setReady(true);
       }
     },e=>{if(alive){safe(e.message);setReady(true)}});
   }catch(e){safe(e.message);setReady(true)}
   return()=>{alive=false;unsubscribe()};
 },[]);
 useEffect(()=>{
  if(!user)return;
  void refresh(false);
  return()=>{refreshSequenceRef.current++};
 },[viewKey]);
 useEffect(()=>{
  if(!user||modal||busy)return;
  function update(){
   if(document.visibilityState==='visible')void refresh();
  }
  const interval=window.setInterval(update,PORTAL_REFRESH_INTERVAL);
  document.addEventListener('visibilitychange',update);
  return()=>{window.clearInterval(interval);document.removeEventListener('visibilitychange',update)};
 },[viewKey,modal,busy]);
 async function printDocument(type,id){
  setPrinting(true);
  try{
   const model=await api('/print/'+encodeURIComponent(id)+'?type='+type);
   if(layoutFor(model.type)){await printLayout(layoutFor(model.type),layoutDataFor(model),layoutFontCss);setPrinting(false)}
   else setPrintModel(model);
  }
  catch(error){setPrinting(false);safe(error.message)}
 }
 function layoutDataFor(model){return {values:layoutValues(model.type,model.record,model.company),rows:layoutRows(model.type,model.record)}}
 const documentsLoaded=!!user&&['Bills','Challans'].includes(screen)&&allowed('documents.read');
 useEffect(()=>{if(documentsLoaded)fetchSet('documents',{force:false}).catch(()=>{})},[documentsLoaded,screen]);
 async function previewDocument(type,id){
  try{setPreviewModel(await api('/print/'+encodeURIComponent(id)+'?type='+type))}
  catch(error){safe(error.message)}
 }
 async function pdfDocument(type,id){
  setPdfBusy(true);
  try{
   const model=await api('/print/'+encodeURIComponent(id)+'?type='+type);
   if(layoutFor(model.type)){await layoutPdf(layoutFor(model.type),layoutDataFor(model),layoutFontCss,documentFileName(model.type,model.record));setPdfBusy(false)}
   else setPdfModel(model);
  }
  catch(error){setPdfBusy(false);safe(error.message||'PDF could not be created.')}
 }
 async function finishPdf(frame){
  const model=pdfModel;
  try{await frameToPdf(frame,documentFileName(model.type,model.record))}
  catch(error){safe(error.message||'PDF could not be created.')}
  finally{setPdfModel(null);setPdfBusy(false)}
 }
 async function downloadPreviewPdf(){
  setPdfBusy(true);
  try{await frameToPdf(previewFrameRef.current,documentFileName(previewModel.type,previewModel.record))}
  catch(error){safe(error.message||'PDF could not be created.')}
  finally{setPdfBusy(false)}
 }
 useEffect(()=>{
  const result=new URLSearchParams(window.location.search).get('drive');
  if(!result)return;
  try{window.sessionStorage.setItem(SCREEN_CACHE_KEY,'Settings')}catch{}
  window.history.replaceState(null,'',window.location.pathname);
  if(result==='connected')success('Google Drive connected. The Bills, Challans, Documents and Backups folders are ready.');
  else safe(result==='denied'?'Google Drive connection was cancelled.':'Google Drive connection failed. Please try again.');
 },[]);
 useEffect(()=>{if(user&&screen==='Settings'&&allowed('settings.manage'))api('/drive').then(setDrive).catch(e=>safe(e.message))},[user,screen]);
 async function connectDrive(){
  setBusy(true);
  try{const {url}=await api('/drive',{method:'POST',body:JSON.stringify({action:'connect'})});window.location.assign(url)}
  catch(e){safe(e.message);setBusy(false)}
 }
 async function disconnectDrive(){
  if(!confirm('Disconnect Google Drive? Files already in Drive stay there, but new uploads and backups stop until you connect again.'))return;
  setBusy(true);
  try{await api('/drive',{method:'POST',body:JSON.stringify({action:'disconnect'})});setDrive(await api('/drive'));success('Google Drive disconnected.')}
  catch(e){safe(e.message)}finally{setBusy(false)}
 }
 function chooseSignedCopy(type,record){signedTargetRef.current={type,record};if(signedInputRef.current){signedInputRef.current.value='';signedInputRef.current.click()}}
 async function uploadSignedCopy(event){
  const file=event.target.files?.[0],target=signedTargetRef.current;
  if(!file||!target)return;
  setUploading(true);
  try{
   const packed=await compressForUpload(file);
   if(packed.file.size>4_000_000){safe('File is still too large after compression ('+formatBytes(packed.after)+'). Max 4 MB.');return}
   const form=new FormData();form.append('file',packed.file);form.append('companyId',target.record.companyId||'');
   form.append('category',target.type==='bills'?'bill':'challan');form.append('refType',target.type);form.append('refId',target.record.id);
   await api('/documents',{method:'POST',body:form});
   await fetchSet('documents');success(packed.compressed?'Signed copy uploaded. Compressed '+formatBytes(packed.before)+' → '+formatBytes(packed.after)+'.':'Signed copy uploaded.');
  }catch(error){safe(error.message)}
  finally{setUploading(false);signedTargetRef.current=null}
 }
 function documentActions(type,r,canEdit){
  const signed=canEdit&&allowed('documents.read')&&user?.role!=='factory'?docs.filter(d=>d.refType===type&&d.refId===r.id):[];
  const what=type==='bills'?'bill':'challan';
  return <div className="icon-actions">
   {canEdit&&<IconAction kind="edit" label={'Edit '+what} onClick={()=>act(type,r)}/>}
   <IconAction kind="print" label={'Print '+what} disabled={printing} onClick={()=>printDocument(type,r.id)}/>
   <IconAction kind="eye" label={'Preview '+what} onClick={()=>previewDocument(type,r.id)}/>
   <IconAction kind="pdf" label="Download PDF" disabled={pdfBusy} onClick={()=>pdfDocument(type,r.id)}/>
   {canEdit&&allowed('documents.write')&&<IconAction kind="upload" label="Upload signed copy" disabled={uploading} onClick={()=>chooseSignedCopy(type,r)}/>}
   {signed.length>0&&<IconAction kind="signed" label={'Signed copy ('+signed.length+')'} count={signed.length} onClick={()=>setSignedList({type,record:r})}/>}
   {type==='bills'&&canDelete&&<IconAction kind="trash" label={'Delete bill '+r.billNo} onClick={()=>deleteBill(r)}/>}
   {type==='challans'&&canDelete&&<IconAction kind="trash" label={'Delete challan '+r.challanNo} onClick={()=>deleteChallan(r)}/>}
  </div>;
 }
 useEffect(()=>{
  if(!printModel)return;
  let active=true;
  const finish=()=>{setPrintModel(null);setPrinting(false)};
  window.addEventListener('afterprint',finish,{once:true});
  async function openPrintDialog(){
   try{await printA4Document(printRef.current?.querySelector('.document-print'),()=>active)}
   catch(error){if(active){finish();safe(error.message)}}
  }
  void openPrintDialog();
  return()=>{active=false;window.removeEventListener('afterprint',finish)};
 },[printModel]);
 function navTo(name){setScreen(name);try{window.sessionStorage.setItem(SCREEN_CACHE_KEY,name)}catch{}setSidebar(false);setError('');setNotice('');setQuery('');setEditing(null);setModal('')}
 async function logoutPortal(){
  try{await fetch('/api/session',{method:'DELETE',credentials:'same-origin',headers:{'X-PF-Request':'1'}})}catch{}
  clearAccountSnapshot(window.sessionStorage);
  try{await signOut(firebaseClient().auth)}catch{}
  window.location.replace('/login');
 }
 const settings={...COMPANY,...(items('settings')[0]||{})};
 const act=(label,edit=null)=>{setEditing(edit);setModal(label);setError('')};
 async function updateBillStatus(item,status){
  setBusy(true);
  try{await api('/records/bills',{method:'PATCH',body:JSON.stringify({id:item.id,action:'status',status})});await fetchSet('bills');success('Bill status updated.')}
  catch(error){safe(error.message)}
  finally{setBusy(false)}
 }
 async function deleteBill(bill){
  const no=String(bill.billNo??'');
  if(!confirm('Delete bill #'+no+'?\n\nIt will be removed from Bills, Bill Entry, Outstanding and Company Ledger and moved to Settings → Recycle Bin, where you can restore it.'))return;
  const typed=prompt('To confirm, type the bill number: '+no);
  if(typed===null)return;
  if(typed.trim()!==no){safe('Bill number did not match. Nothing was deleted.');return}
  try{
   await api('/records/bills?id='+encodeURIComponent(bill.id)+'&confirm='+encodeURIComponent(no),{method:'DELETE'});
   await fetchSet('bills');success('Bill #'+no+' moved to the Recycle Bin.');
  }catch(error){safe(error.message||'Could not delete the bill.')}
 }
 async function deleteCompany(c){
  if(!confirm('Delete company "'+c.name+'"?\n\nOnly a company with no bills, challans or payments can be deleted. It moves to Settings → Recycle Bin and can be restored.'))return;
  try{await api('/records/companies?id='+encodeURIComponent(c.id),{method:'DELETE'});await fetchSet('companies');success('Company "'+c.name+'" deleted.')}
  catch(error){safe(error.message||'Could not delete the company.')}
 }
 async function deleteProduct(p){
  if(!confirm('Delete product "'+p.name+'"?\n\nBills, Bill Entry, Outstanding and the Company Ledger are not changed (they keep their own product text). It moves to Settings → Recycle Bin and can be restored.'))return;
  try{await api('/records/products?id='+encodeURIComponent(p.id),{method:'DELETE'});await fetchSet('products');success('Product "'+p.name+'" deleted.')}
  catch(error){safe(error.message||'Could not delete the product.')}
 }
 async function deleteChallan(challan){
  const no=String(challan.challanNo??'');
  if(!confirm('Delete challan #'+no+'?\n\nIt moves to Settings → Recycle Bin, where you can restore it. Bills made from it keep their own copy of the challan number and date.'))return;
  const typed=prompt('To confirm, type the challan number: '+no);
  if(typed===null)return;
  if(typed.trim()!==no){safe('Challan number did not match. Nothing was deleted.');return}
  try{
   await api('/records/challans?id='+encodeURIComponent(challan.id)+'&confirm='+encodeURIComponent(no),{method:'DELETE'});
   await fetchSet('challans');success('Challan #'+no+' deleted.');
  }catch(error){safe(error.message||'Could not delete the challan.')}
 }
 async function saveBillEntryDate(row,billDate){
  try{
   await api('/records/bills',{method:'PATCH',body:JSON.stringify({id:row.id,action:'billDate',billDate})});
   // Outstanding and Company Ledger use the bill date too, so their saved copies are out of date now.
   reportCacheRef.current.clear();
   await fetchReport(reportKey,true);
   const moved=billDate.slice(0,7)!==String(row.billDate||'').slice(0,7);
   success('Bill #'+row.billNo+' date changed to '+billDate.split('-').reverse().join('/')+'. Outstanding and Company Ledger now use this date'+(moved?'; the bill has moved to that month.':'.'));
  }
  catch(error){safe(error.message||'Could not change the bill date.')}
 }
 async function saveBillEntryWastage(items){
  try{const r=await api('/records/bills',{method:'PATCH',body:JSON.stringify({action:'wastage',items})});reportCacheRef.current.clear();await fetchReport(reportKey,true);success('Wastage posted for '+(r.count||items.length)+' bill'+((r.count||items.length)>1?'s':'')+'.')}
  catch(error){safe(error.message||'Could not post wastage.');throw error}
 }
 async function refreshOutstanding(){reportCacheRef.current.clear();await Promise.all([reportKey&&fetchReport(reportKey,true),detailKey&&fetchReport(detailKey,true)].filter(Boolean))}
 async function saveBillNote(id,note){
  await api('/records/bills',{method:'PATCH',body:JSON.stringify({id,action:'note',note})});
  reportCacheRef.current.clear();await fetchReport(reportKey,true);success(note?'Note saved.':'Note removed.');
 }
 async function saveBillPaid(id,paid,paidDate){
  try{await api('/records/bills',{method:'PATCH',body:JSON.stringify({id,action:'paid',paid,paidDate})});await refreshOutstanding();success(paid===''?'Paid amount cleared.':'Paid amount saved.')}
  catch(error){safe(error.message||'Could not save the paid amount.');throw error}
 }
 async function saveCylinder(data,id){
  const payload={companyId:selectedOutstanding,billNo:data.billNo,date:data.date,product:data.product,nos:data.nos,amount:data.amount,paymentDate:data.paymentDate,payment:data.payment||0,remarks:data.remarks};
  try{
   if(id)await api('/records/cylinders',{method:'PATCH',body:JSON.stringify({id,...payload})});
   else await api('/records/cylinders',{method:'POST',body:JSON.stringify(payload)});
   await refreshOutstanding();success('Cylinder bill saved.');
  }catch(error){safe(error.message||'Could not save the cylinder bill.');throw error}
 }
 async function deleteCylinder(id){
  if(!confirm('Delete this cylinder bill? It moves to Settings → Recycle Bin and can be restored.'))return;
  try{await api('/records/cylinders?id='+encodeURIComponent(id),{method:'DELETE'});await refreshOutstanding();success('Cylinder bill deleted.')}
  catch(error){safe(error.message||'Could not delete the cylinder bill.')}
 }
 async function saveSheetColumns(sheetColumns){
  try{await api('/records/companies',{method:'PATCH',body:JSON.stringify({id:selectedOutstanding,action:'sheetColumns',sheetColumns})});await refreshOutstanding()}
  catch(error){safe(error.message||'Could not save the columns.')}
 }
 async function toggleStaff(s){if(!confirm(`${s.active?'Disable':'Enable'} ${s.name}?`))return;try{await api('/staff/'+s.uid,{method:'PATCH',body:JSON.stringify({role:s.role,permissions:s.permissions,active:!s.active})});await fetchSet('staff');success('Staff updated')}catch(e){safe(e.message)}}
 async function createBackup(){setBusy(true);try{await api('/backup',{method:'POST',body:JSON.stringify({action:'backup'})});await fetchSet('backups');success('Encrypted backup uploaded to Google Drive.')}catch(e){safe(e.message)}finally{setBusy(false)}}
 async function restoreBackup(b){if(!confirm('This will MERGE old backup records into current records. Existing matching IDs may be overwritten. Continue?'))return;const confirmation=prompt('Type RESTORE to proceed');if(confirmation!=='RESTORE')return;setBusy(true);try{const r=await api('/backup',{method:'POST',body:JSON.stringify({action:'restore',id:b.id,confirm:'RESTORE'})});await refresh();success(`${r.records} records restored.`)}catch(e){safe(e.message)}finally{setBusy(false)}}
 async function previewBackup(b){try{const p=await api('/backup',{method:'POST',body:JSON.stringify({action:'preview',id:b.id})});alert('Backup '+p.createdAt+'\n'+JSON.stringify(p.counts,null,2))}catch(e){safe(e.message)}}
 // Re-print the statement of an earlier payment from the bills it settled (A4 landscape).
 function paymentStatement(p){const co=companies.find(c=>c.id===p.companyId);const lines=(p.allocations||[]).map(a=>({bill:bills.find(b=>b.id===a.billId),paidPaisa:a.paidPaisa,paidDate:p.date})).filter(l=>l.bill);if(!lines.length)return safe('The bills of this payment are no longer available.');printStatement({company:co?.name||'',payment:{date:p.date,reference:p.reference,chequePaisa:p.chequePaisa,aitPaisa:p.aitPaisa},lines})}
 async function viewDocument(d){const ext=String(d.name||'').split('.').pop().toLowerCase();const type={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',txt:'text/plain'}[ext]||d.mimeType||'';if(!type){getDocument(d);return}setDocView({name:d.name,loading:true});try{const response=await api('/documents/'+d.id,{raw:true});const blob=new Blob([await response.blob()],{type});setDocView({name:d.name,url:URL.createObjectURL(blob),image:type.startsWith('image/'),doc:d})}catch(e){setDocView(null);safe(e.message)}}
 function closeDocView(){if(docView?.url)URL.revokeObjectURL(docView.url);setDocView(null)}
 async function deleteDocument(d){if(!confirm('Delete "'+d.name+'"?\n\nIt moves to Settings → Recycle Bin, where you can restore it.'))return;try{await api('/documents/'+d.id,{method:'DELETE'});await fetchSet('documents');success('"'+d.name+'" deleted.')}catch(e){safe(e.message)}}
 async function getDocument(d){try{const response=await api('/documents/'+d.id,{raw:true});const blob=await response.blob();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=d.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2500)}catch(e){safe(e.message)}}
 async function submitSettings(e){e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);try{await api('/records/settings',{method:'POST',body:JSON.stringify(Object.fromEntries(f.entries()))});await fetchSet('settings');success('Settings updated.')}catch(e){safe(e.message)}finally{setBusy(false)}}
 async function counterChange(type,next){
  await api('/counters',{method:'PATCH',body:JSON.stringify({type,next})});
  setCounters(current=>({...current,[type]:next}));
  await fetchSet('counters');
 }
 
 if(!authReady)return <div className="portal-shell"><aside className="portal-sidebar" aria-hidden="true"><div className="sidebar-top pf-brand"><img src="/pinacle-logo.png" alt=""/><strong>PINACLE FOILS LTD</strong><small>Printing &amp; Packaging ERP</small></div><div className="portal-skeleton-menu"/></aside><main className="portal-main"><header className="portal-top"><div className="portal-skeleton portal-skeleton-title"/></header><div className="portal-body"><div className="portal-skeleton portal-skeleton-heading"/><div className="portal-skeleton-grid">{[1,2,3,4].map(i=><div key={i} className="portal-skeleton portal-skeleton-card"/>)}</div><div className="portal-skeleton portal-skeleton-table"/></div></main></div>;
 if(!user)return <div style={{padding:45}}><p>{error||'Access denied.'}</p><a href="/login">Return to login</a></div>;
 const available=NAV.filter(n=>!(user?.role==='factory'&&['Cylinder & Shade Card'].includes(n[0]))&&(allowed(n[1])||(['Bill Entry','Outstanding','Company Ledger'].includes(n[0])&&allowed('reports.read'))||(n[0]==='Settings'&&(allowed('staff.manage')||allowed('backups.manage')))));
 const settingsTabs=SETTINGS_TABS.filter(t=>(['Recycle Bin','Payment'].includes(t[0])?canDelete:allowed(t[2])));
 const inSettings=SETTINGS_SCREENS.includes(screen);
 const headingAction={Bills:allowed('bills.write')||allowed('bills.create')?'New Bill':null,Challans:allowed('challans.write')||allowed('challans.create')?'New Challan':null,Companies:allowed('companies.write')||allowed('companies.create')?'New Company':null,Products:allowed('products.write')||allowed('products.create')?'New Product':null,'Payments & AIT':allowed('payments.write')?'Post Payment':null,Documents:allowed('documents.write')?'Upload Document':null,'Staff & Access':null,Backups:allowed('backups.manage')?'Backup Now':null}[screen];
 const headingDesc={Overview:'Your operations at a glance.','Order Status':'Purchase orders received from each company, month by month, with the yearly summary and rank.',Bills:'Create, review and post invoices.',Challans:'Delivery documentation and serial tracking.','Bill Entry':'Excel-style register organised by year and month.',Outstanding:'Company-by-company monthly receivables.','Company Ledger':'Annual ledger with rolling balances.','Payments & AIT':'Company-level receipts, AIT and adjustments.',Companies:'Customers, contacts and opening balances.',Products:'Your reusable product catalogue.',Documents:'Private files securely stored in Google Drive.','Staff & Access':'Manage accounts and exact permissions.',Backups:'Encrypted, restorable Google Drive archives.','Layout Editor':'Design the paper format of bills and challans.',Settings:'Company identity and sequential numbering.','Cylinder & Shade Card':'Cylinder list and shade cards of each company.',Payment:'Posted payments and their statements. Correct amounts here; bills, Outstanding and the Company Ledger follow.','Recycle Bin':'Deleted bills, challans, companies and files. Restore them if they were removed by mistake.'}[screen];
 const latestBills=bills.filter(isAccountedBill);
 const outstandingTotal=companies.reduce((sum,c)=>sum+Number(c.openingPaisa||0),0)+latestBills.reduce((sum,b)=>sum+b.totalPaisa,0)+payments.reduce((sum,p)=>sum+(p.cylinderPaisa||0)-(p.chequePaisa||0)-(p.aitPaisa||0)-(p.rejectPaisa||0),0);
 const nowMonth=today().slice(0,7),monthlyBills=latestBills.filter(b=>b.postingDate?.startsWith(nowMonth));
 const filterRows=rows=>rows.filter(x=>!query||JSON.stringify(x).toLowerCase().includes(query.toLowerCase()));
 const billStatusOf=r=>r.status==='posted'?'handed':r.status||'draft';
 function actionButton(){if(!headingAction)return null;if(screen==='Backups')return <Action primary disabled={busy} onClick={createBackup}>{busy?'Saving…':headingAction}</Action>;const type={'Bills':'bills','Challans':'challans','Companies':'companies','Products':'products','Payments & AIT':'payments',Documents:'documents','Staff & Access':'staff'}[screen];return <Action primary icon="plus" onClick={()=>act(type)}>{headingAction}</Action>}
 return <><div className="portal-shell">
 <aside className={'portal-sidebar'+(sidebar?' open':'')}><div className="sidebar-top pf-brand"><img src="/pinacle-logo.png" alt="Pinacle Foils Limited logo"/><strong>PINACLE FOILS LTD</strong><small>Printing &amp; Packaging ERP</small></div><div style={{paddingBottom:12}}>{available.map((n,i)=>{
 const label=SEP[n[0]];const show=i===0||label!==SEP[available[i-1][0]];
 return <div key={n[0]}>{show&&<div className="sidebar-label">{label}</div>}<div className="sidebar-menu"><button className={(n[0]==='Settings'?inSettings:screen===n[0])?'active':''} onClick={()=>navTo(n[0]==='Settings'?(settingsTabs[0]?.[0]||'Settings'):n[0])}><Svg d={n[0]} size={18}/>{n[0]}</button></div></div>})}</div><div className="sidebar-bottom"><button type="button" className="sidebar-signout" onClick={logoutPortal}><Svg d="logout" size={18}/>Sign out</button><p>Pinnacle Foils ERP · v2.0</p></div></aside>
 <main className="portal-main"><header className="portal-top"><div className="breadcrumb"><button className="mobile-trigger" onClick={()=>setSidebar(!sidebar)} aria-label="Menu"><Icon name="menu"/></button> {inSettings?'Settings':'Workspace'} / <strong style={{color:'#344f3c'}}>{inSettings&&screen==='Settings'?'General':screen}</strong></div><div className="user-menu"><span className="top-date"><Svg d="cal" size={14}/>{new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})}</span><span className="top-name">{user.name||user.email} · {user.role}</span><span className="top-avatar" title={(user.name||user.email)+' · '+user.role}>{String(user.name||user.email||'?').split(/[\s@.]+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase()}</span></div></header>
 <div className="portal-body">{inSettings&&<nav className="settings-tabs" aria-label="Settings sections">{settingsTabs.map(t=><button key={t[0]} type="button" className={screen===t[0]?'active':''} onClick={()=>navTo(t[0])}><Svg d={t[0]==='Settings'?'Settings':t[0]==='Recycle Bin'?'trash':t[0]==='Staff & Access'?t[0]:t[0]} size={16}/>{t[1]}</button>)}</nav>}<div className="page-heading">
  {screen!=='Staff & Access'&&<div><div className="heading-title"><Svg d={screen==='Recycle Bin'?'trash':screen} size={26}/><h1>{screen==='Settings'?'General settings':screen}</h1></div><p>{headingDesc}</p></div>}
  <div className="portal-refresh-actions">
   <Action icon="refresh" disabled={refreshing} onClick={()=>refresh()}>{refreshing?'Refreshing…':'Refresh'}</Action>
   {!firstLoad&&screen!=='Bills'&&screen!=='Challans'&&actionButton()}
  </div>
 </div>
 {currentLoad?.error&&<p className="error-message" role="alert">{currentLoad.error}</p>}
 {error&&<div className="error-message" role="alert">{error} <button onClick={()=>setError('')} style={{float:'right',border:0,background:'transparent'}}>×</button></div>}
 {notice&&<div className="notice-message">{notice} <button onClick={()=>setNotice('')} style={{float:'right',border:0,background:'transparent'}}>×</button></div>}
 {firstLoad?<div role="status" className="portal-data-loading"><span>Loading {screen}…</span><div className="portal-skeleton portal-skeleton-table" aria-hidden="true"/></div>:<div aria-busy={refreshing}>
 {screen==='Overview'&&<>
  <div className="overview-grid"><div className="stat-card kpi"><span className="kpi-icon" style={{background:'#0f5d5f'}}><Svg d="Outstanding" size={20}/></span><div><div className="label">THIS MONTH · BILLED</div><strong>{fmt(monthlyBills.reduce((s,b)=>s+b.totalPaisa,0))}</strong><span>Posted sales invoices</span></div></div><div className="stat-card kpi"><span className="kpi-icon" style={{background:'#b45309'}}><Svg d="Payments & AIT" size={20}/></span><div><div className="label">TOTAL OUTSTANDING</div><strong>{fmt(outstandingTotal)}</strong><span>Across all companies</span></div></div><div className="stat-card kpi"><span className="kpi-icon" style={{background:'#15803d'}}><Svg d="Bill Entry" size={20}/></span><div><div className="label">CHEQUE COLLECTIONS</div><strong>{fmt(payments.reduce((s,p)=>s+p.chequePaisa,0))}</strong><span>All recorded receipts</span></div></div><div className="stat-card kpi"><span className="kpi-icon" style={{background:'#2563eb'}}><Svg d="Companies" size={20}/></span><div><div className="label">ACTIVE COMPANIES</div><strong>{companies.filter(x=>x.active!==false).length}</strong><span>Customers in directory</span></div></div></div>
  <div className="panel-grid overview-panels"><div className="panel"><h3>Recent bills</h3><Table columns={[{name:'BILL NO',render:r=><strong>{'#'+r.billNo}</strong>},{name:'COMPANY',render:r=>cname(r.companyId)},{name:'POSTING DATE',key:'postingDate'},{name:'TOTAL',render:r=>fmt(r.totalPaisa),num:true},{name:'STATUS',render:r=><Pill value={r.status==='posted'?'handed':r.status}/>}]} rows={bills.slice(0,8)}/>{available.some(n=>n[0]==='Bills')&&<button type="button" className="link-action" onClick={()=>navTo('Bills')}>Open Bills</button>}</div><div className="panel"><h3>Highest outstanding</h3>{(()=>{const list=companies.map(c=>({c,v:Number(c.openingPaisa||0)+latestBills.filter(b=>b.companyId===c.id).reduce((s,b)=>s+b.totalPaisa,0)+payments.filter(p=>p.companyId===c.id).reduce((s,p)=>s+(p.cylinderPaisa||0)-(p.chequePaisa||0)-(p.aitPaisa||0)-(p.rejectPaisa||0),0)})).filter(x=>x.v>0).sort((x,y)=>y.v-x.v).slice(0,5);const top=list[0]?.v||1;return list.length?<div className="owed-list">{list.map(x=><div key={x.c.id}><div><span>{x.c.shortName||x.c.name}</span><strong>{fmt(x.v)}</strong></div><i><b style={{width:Math.max(3,Math.round(x.v/top*100))+'%'}}/></i></div>)}</div>:<p className="small-note">No outstanding balance.</p>})()}{available.some(n=>n[0]==='Outstanding')&&<button type="button" className="link-action" onClick={()=>navTo('Outstanding')}>Open Outstanding</button>}</div></div>
  <p className="dashboard-footnote">Values use the Excel accounting convention: outstanding = opening + posted bills + cylinder adjustment − cheque − AIT − reject.</p>
 </>}
 {screen==='Bills'&&<div className="data-card"><div className="toolbar search-row"><input placeholder="Search bills / company…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Filter bills by status" className="bill-status-filter" value={billFilter} onChange={e=>setBillFilter(e.target.value)}><option value="all">All Bills</option><option value="draft">Draft</option><option value="handed">Handed</option><option value="paid">Paid</option><option value="cancelled">Cancelled</option></select><div className="search-row-actions">{(allowed('bills.write')||allowed('bills.duplicate'))&&<Action icon="copy" disabled={printing} onClick={()=>act('duplicateBill')}>Duplicate Bill Print</Action>}{actionButton()}</div></div><Table columns={[{name:'BILL NO',render:r=>'#'+r.billNo+(r.duplicated?' (Duplicated)':'')},{name:'COMPANY',render:r=>cname(r.companyId)},{name:'BILL DATE',render:r=>r.billDate||'Not selected'},{name:'POSTED PERIOD',key:'postingDate'},{name:'AMOUNT',render:r=>fmt(r.totalPaisa),num:true},{name:'STATUS',render:r=>allowed('bills.post')&&allowed('bills.write')?<select aria-label={'Status for bill '+r.billNo+(r.duplicated?' (Duplicated)':'')} disabled={busy} value={r.status==='posted'?'handed':r.status||'draft'} onChange={event=>updateBillStatus(r,event.target.value)}><option value="draft">Draft</option><option value="handed">Handed</option><option value="paid">Paid</option><option value="cancelled">Cancelled</option></select>:<Pill value={r.status==='posted'?'handed':r.status}/>},{name:'ACTIONS',render:r=>documentActions('bills',r,allowed('bills.write'))}]} rows={filterRows(bills).filter(r=>billFilter==='all'||billStatusOf(r)===billFilter).sort((a,b)=>String(b.billNo??'').localeCompare(String(a.billNo??''),undefined,{numeric:true}))}/></div>}
 {screen==='Layout Editor'&&allowed('settings.manage')&&(layoutData?<LayoutEditor layouts={{bill:layoutData.bill,challan:layoutData.challan}} fonts={layoutData.fonts||[]} fontCss={layoutFontCss} {...layoutActions}/>:<div className="empty-state">Loading layouts…</div>)}
 {screen==='Challans'&&<div className="data-card"><div className="toolbar search-row"><input placeholder="Search challans" value={query} onChange={e=>setQuery(e.target.value)}/><div className="search-row-actions">{actionButton()}</div></div><Table columns={[{name:'CHALLAN',render:r=>'#'+r.challanNo},{name:'DATE',key:'date'},{name:'COMPANY',render:r=>cname(r.companyId)},{name:'PO',key:'poNo'},{name:'ITEMS',render:r=>r.items?.length||0},{name:'STATUS',render:r=><Pill value={r.status}/>},{name:'ACTIONS',render:r=>documentActions('challans',r,allowed('challans.write'))}]} rows={filterRows(challans).sort((a,b)=>String(b.challanNo??'').localeCompare(String(a.challanNo??''),undefined,{numeric:true}))}/></div>}
 {screen==='Companies'&&<div className="data-card"><div className="toolbar"><input placeholder="Search company" value={query} onChange={e=>setQuery(e.target.value)}/></div><Table columns={[{name:'COMPANY NAME (BILL)',key:'name'},{name:'NICKNAME (BILL ENTRY, OUTSTANDING, LEDGER)',render:r=>r.shortName||'—'},{name:'OPENING BALANCE',render:r=>fmt(r.openingPaisa),num:true},{name:'',render:r=>allowed('companies.write')?<div className="icon-actions"><IconAction kind="edit" label="Edit" onClick={()=>act('companies',r)}/>{canDelete&&<IconAction kind="trash" label={'Delete '+r.name} onClick={()=>deleteCompany(r)}/>}</div>:null}]} rows={byNickname(filterRows(companies))}/></div>}
 {screen==='Products'&&<div className="data-card"><div className="toolbar"><input placeholder="Search products" value={query} onChange={e=>setQuery(e.target.value)}/></div><Table columns={[{name:'PRODUCT / MATERIAL NAME (BILL)',key:'name'},{name:'NICKNAME (BILL ENTRY, OUTSTANDING, LEDGER)',render:r=>r.nickname||'—'},{name:'',render:r=>allowed('products.write')||canDelete?<div className="icon-actions">{allowed('products.write')&&<IconAction kind="edit" label="Edit" onClick={()=>act('products',r)}/>}{canDelete&&<IconAction kind="trash" label={'Delete '+r.name} onClick={()=>deleteProduct(r)}/>}</div>:null}]} rows={filterRows(products)}/></div>}
 {screen==='Payments & AIT'&&<div className="data-card"><div className="toolbar"><input placeholder="Search payment" value={query} onChange={e=>setQuery(e.target.value)}/></div><Table columns={[{name:'DATE',key:'date'},{name:'COMPANY',render:r=>cname(r.companyId)},{name:'REFERENCE',key:'reference'},{name:'CHEQUE',render:r=>fmt(r.chequePaisa),num:true},{name:'AIT',render:r=>fmt(r.aitPaisa),num:true},{name:'REJECT',render:r=>fmt(r.rejectPaisa),num:true},{name:'CYLINDER',render:r=>fmt(r.cylinderPaisa),num:true},{name:'STATEMENT',render:r=>r.allocations?.length?<button type="button" className="sc-link" onClick={()=>paymentStatement(r)}>Statement</button>:''}]} rows={filterRows(payments)}/></div>}
 {screen==='Bill Entry'&&<div className="data-card"><ReportNav year={year} setYear={setYear} month={month} setMonth={setMonth} slotRef={setBeSlot}/><BillEntry slot={beSlot} rows={report?.type==='bill-entry'?report.items:[]} canEdit={allowed('bills.write')} fmt={fmt} onSaveDate={saveBillEntryDate} onSaveWastage={saveBillEntryWastage}/><div className="toolbar" style={{marginTop:20}}><Action onClick={()=>csvDownload((report?.items||[]).map(r=>({...r,amount:(r.amountPaisa||0)/100,vat:(r.vatPaisa||0)/100,total:(r.totalPaisa||0)/100})),[{name:'Bill No',key:'billNo'},{name:'Bill Date',key:'billDate'},{name:'Date of Challan',key:'challanDate'},{name:'Challan No',key:'challanNo'},{name:'PO No',key:'poNo'},{name:'Quantity',key:'quantityKg'},{name:'Rate (P.Kg)',key:'rateTkPerKg'},{name:'Bill Amount',key:'amount'},{name:'15% Vat',key:'vat'},{name:'Total Amount',key:'total'},{name:'Wastage',key:'wastageKg'},{name:'Grd.Total',key:'grandQuantityKg'},{name:'Product Name',key:'productName'},{name:'Company Name',key:'company'}],`bill-entry-${year}-${month}`)}>Export CSV</Action></div><p className="dashboard-footnote">14-column report modelled on the uploaded Bill Entry 2026 workbook. VAT header is indicative; each bill retains its actual rate.</p></div>}
 {screen==='Outstanding'&&<div className="data-card"><ReportNav year={year} setYear={setYear} month={month} setMonth={setMonth}><strong className="report-nav-label">COMPANY SHEET</strong><select aria-label="Company sheet" value={selectedOutstanding} onChange={e=>{setSelectedOutstanding(e.target.value)}}><option value="">Select company</option>{byNickname(companies).map(c=><option key={c.id} value={c.id}>{c.shortName||c.name}</option>)}</select></ReportNav>
  <div className="outstanding-detail">
  {selectedOutstanding&&(!outstandingDetail?<p role="status">{currentLoad?.error?'Company sheet could not be loaded.':'Loading company sheet…'}</p>:<CompanySheet key={detailKey} sheet={outstandingDetail} year={year} month={month} canPay={allowed('payments.write')} canEditCompany={allowed('companies.write')} onSavePaid={saveBillPaid} onSaveCylinder={saveCylinder} onDeleteCylinder={deleteCylinder} onSaveColumns={saveSheetColumns}/>)}
  </div>
  <OutstandingSummary items={report?.type==='outstanding'?report.items:[]} year={year} month={month} selected={selectedOutstanding} onSelect={id=>{setSelectedOutstanding(id);setTimeout(()=>document.querySelector('.outstanding-detail')?.scrollIntoView({behavior:'smooth',block:'start'}),60)}}/>
  </div>}
 {screen==='Company Ledger'&&<div className="data-card"><div className="toolbar"><select value={year} onChange={e=>setYear(Number(e.target.value))}>{yearList(2024,year).map(y=><option key={y}>{y}</option>)}</select><select value={companyId} onChange={e=>setCompanyId(e.target.value)}><option value="">Select company</option>{byNickname(companies).map(c=><option key={c.id} value={c.id}>{c.shortName||c.name}</option>)}</select></div>{report?.type==='companywise'&&<LedgerYear report={report} canNote={allowed('payments.write')||allowed('bills.write')} onSaveNote={saveBillNote} onPayment={allowed('payments.write')?()=>setModal('ledgerPayment'):null}/>}</div>}
 {screen==='Documents'&&<div className="data-card"><div className="toolbar search-row"><input type="search" placeholder="Search documents by name, type, company, date…" aria-label="Search documents" value={query} onChange={e=>setQuery(e.target.value)}/></div><Table columns={[{name:'NAME',key:'name'},{name:'TYPE',key:'category'},{name:'COMPANY',render:r=>cname(r.companyId)},{name:'SIZE',render:r=>(r.size/1024).toFixed(0)+' KB'},{name:'UPLOADED',render:r=>String(r.createdAt||'').slice(0,10)},{name:'ACTIONS',render:r=><div className="icon-actions"><IconAction kind="eye" label={'Preview '+r.name} onClick={()=>viewDocument(r)}/><IconAction kind="down" label={'Download '+r.name} onClick={()=>getDocument(r)}/>{allowed('documents.write')&&<IconAction kind="trash" label={'Delete '+r.name} onClick={()=>deleteDocument(r)}/>}</div>}]} rows={docs.filter(d=>{const t=query.trim().toLowerCase();return !t||[d.name,d.category,d.refType,cname(d.companyId),String(d.createdAt||'').slice(0,10)].some(v=>String(v||'').toLowerCase().includes(t))})}/></div>}
 {screen==='Order Status'&&(allowed('bills.read')||allowed('poconfirm.read'))&&<OrderStatus companies={companies} canViewOrders={user?.role!=='factory'&&allowed('bills.read')} canConfirm={user?.role==='factory'&&allowed('poconfirm.confirm')} canWrite={user?.role!=='factory'&&allowed('bills.write')} canDelete={canDelete&&user?.role!=='factory'} IconAction={IconAction} success={success} fail={safe}/>}
 {screen==='Cylinder & Shade Card'&&user?.role!=='factory'&&allowed('products.read')&&<ShadeCards companies={companies} canWrite={allowed('products.write')} canDelete={canDelete} onPreview={viewDocument} IconAction={IconAction} success={success} fail={safe}/>}
 {screen==='Payment'&&canDelete&&<SettingsPayments payments={payments} bills={bills} companies={companies} reload={async()=>{await Promise.all([fetchSet('payments'),fetchSet('bills')]);refreshOutstanding&&refreshOutstanding()}} success={success} fail={safe}/>}
 {screen==='Recycle Bin'&&canDelete&&<RecycleBin onRestored={()=>{['bills','challans','companies','products','documents'].forEach(k=>fetchSet(k));refreshOutstanding&&refreshOutstanding()}} success={success} fail={safe}/>}
 {screen==='Staff & Access'&&<StaffManagement staff={staff} currentUser={user} onRefresh={()=>fetchSet('staff')}/>}
  {screen==='Backups'&&<div className="data-card"><p className="small-note">Scheduled daily at 01:00 Asia/Dhaka (19:00 UTC). Each archive is AES-256-GCM encrypted before upload. Drive integration requires private OAuth or Shared Drive credentials.</p><Table columns={[{name:'BACKUP',key:'name'},{name:'CREATED',key:'createdAt'},{name:'SOURCE',key:'source'},{name:'SIZE',render:r=>((r.bytes||0)/1024).toFixed(0)+' KB'},{name:'',render:r=><div className="action-pair"><Action onClick={()=>previewBackup(r)}>Preview</Action>{user.role==='owner'&&<button className="danger-action" onClick={()=>restoreBackup(r)}>Restore</button>}</div>}]} rows={items('backups')}/><p className="dashboard-footnote">Restore is owner-only and merges archived records; review current entries before restoring. Keep encryption key separately backed up.</p></div>}
 {screen==='Settings'&&<div className="panel-grid"><div className="data-card"><h3>Company details</h3><form key={JSON.stringify(settings)} onSubmit={submitSettings} className="form-grid"><Field label="REGISTERED COMPANY NAME"><input name="companyName" defaultValue={settings.companyName||''}/></Field><Field label="TAGLINE"><input name="tagline" defaultValue={settings.tagline||''}/></Field><Field label="BENGALI COMPANY NAME"><input name="companyNameBn" defaultValue={settings.companyNameBn||''}/></Field><Field label="INDUSTRY"><input name="industry" defaultValue={settings.industry||''}/></Field><Field label="REGISTRATION NUMBER"><input name="registrationNo" defaultValue={settings.registrationNo||''}/></Field><Field label="LICENSE NUMBER"><input name="licenseNo" defaultValue={settings.licenseNo||''}/></Field><Field label="FACTORY CLASS"><input name="factoryClass" defaultValue={settings.factoryClass||''}/></Field><Field label="BUSINESS PHONE"><input name="phone" defaultValue={settings.phone||''}/></Field><Field label="BUSINESS EMAIL"><input name="email" defaultValue={settings.email||''}/></Field><Field label="OFFICE ADDRESS" wide><textarea name="officeAddress" defaultValue={settings.officeAddress||''}/></Field><Field label="DEFAULT VAT %"><input name="vatPercent" type="number" step="any" defaultValue={settings.vatPercent??15}/></Field><div className="wide"><button type="submit" disabled={busy} className="primary-action">Save company details</button></div></form></div><div className="data-card"><h3>Google Drive</h3>
  {!drive?<p className="small-note">Loading…</p>:<>
   <p className="small-note">{drive.connected?<>Connected as <strong>{drive.email||'Google account'}</strong>.</>:drive.legacy?'Using the Drive credentials set on the server. Connect here to manage folders from the app.':'Not connected. Bill and challan signed copies and backups need a Google Drive.'}</p>
   {drive.connected&&<p className="small-note">Folders: Pinnacle Foils ERP / {drive.folders.join(', ')}</p>}
   {!drive.configured&&<p className="error-message">The server needs GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET. In Google Cloud add this Authorized redirect URI: {drive.redirectUri}</p>}
   <div className="toolbar"><Action primary disabled={busy||!drive.configured} onClick={connectDrive}>{drive.connected?'Reconnect Google Drive':'Connect Google Drive'}</Action>{drive.connected&&<Action disabled={busy} onClick={disconnectDrive}>Disconnect</Action>}</div>
   <p className="dashboard-footnote">The app can only see the folders and files it creates. Uploaded files are encrypted before they reach Drive, so open them from this app.</p>
  </>}
 </div><div className="data-card"><h3>Serial numbering</h3>
  <SerialNumberForm label="Next Bill No." current={counters.bills} onSave={next=>counterChange('bills',next)}/>
  <SerialNumberForm label="Next Challan No." current={counters.challans} onSave={next=>counterChange('challans',next)}/>
  <p className="dashboard-footnote">Use the next unused number from each paper register.</p></div></div>}
 </div>}
 </div></main>
 {modal==='duplicateBill'&&<BillForm kind="bills" duplicate companies={companies} products={products} challans={challans} onClose={()=>setModal('')} onDuplicatePrint={id=>{fetchSet('bills').catch(error=>safe(error.message));success('Duplicate bill saved.');void printDocument('bills',id)}}/>}
 {modal==='bills'||modal==='challans'?<BillForm kind={modal} companies={companies} products={products} challans={challans} editing={editing} onClose={()=>setModal('')} onDone={()=>{fetchSet(modal).catch(error=>safe(error.message));success(modal==='bills'?'Bill saved.':'Challan saved.')}}/>:null}
 {modal==='companies'?<CompanyForm editing={editing} onClose={()=>setModal('')} onDone={()=>fetchSet('companies')} fail={safe}/>:null}
 {modal==='products'?<ProductForm editing={editing} onClose={()=>setModal('')} onDone={()=>fetchSet('products')} fail={safe}/>:null}
 {modal==='ledgerPayment'&&companyId?<PaymentDialog companyId={companyId} companyName={(c=>c?.shortName||c?.name||'')(companies.find(c=>c.id===companyId))} companyFull={companies.find(c=>c.id===companyId)?.name||''} onClose={()=>setModal('')} fail={safe} onDone={async(n)=>{await refreshOutstanding();success('Payment posted for '+n+' bill'+(n===1?'':'s')+'.')}}/>:null}
 {modal==='payments'?<PaymentForm companies={companies} onClose={()=>setModal('')} onDone={()=>fetchSet('payments')} fail={safe}/>:null}
 
 {modal==='documents'?<DocumentForm companies={companies} onClose={()=>setModal('')} onDone={()=>fetchSet('documents')} fail={safe}/>:null}
 </div>
 <input ref={signedInputRef} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" hidden onChange={uploadSignedCopy} aria-label="Signed copy file"/>
 {signedList&&(()=>{const files=docs.filter(d=>d.refType===signedList.type&&d.refId===signedList.record.id);const no=signedList.type==='bills'?'Bill #'+signedList.record.billNo:'Challan #'+signedList.record.challanNo;return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSignedList(null)}}><div className="dialog signed-list" role="dialog" aria-modal="true" aria-label={'Signed copies of '+no}><div className="dialog-header"><h2>Signed copies · {no}</h2><button onClick={()=>setSignedList(null)} aria-label="Close"><Icon name="close"/></button></div><div className="dialog-body">{files.length?<table className="data-table"><thead><tr><th>FILE</th><th>UPLOADED</th><th className="act">ACTIONS</th></tr></thead><tbody>{files.map(d=><tr key={d.id}><td>{d.name}</td><td>{String(d.createdAt||'').slice(0,10)}</td><td><div className="icon-actions"><IconAction kind="eye" label={'Preview '+d.name} onClick={()=>{setSignedList(null);viewDocument(d)}}/><IconAction kind="down" label={'Download '+d.name} onClick={()=>getDocument(d)}/>{allowed('documents.write')&&<IconAction kind="trash" label={'Delete '+d.name} onClick={async()=>{await deleteDocument(d)}}/>}</div></td></tr>)}</tbody></table>:<p className="small-note">No signed copies left.</p>}</div><div className="dialog-footer">{allowed('documents.write')&&<button type="button" className="secondary-action" onClick={()=>{const t=signedList;setSignedList(null);chooseSignedCopy(t.type,t.record)}}>Upload another</button>}<button type="button" className="primary-action" onClick={()=>setSignedList(null)}>Close</button></div></div></div>})()}
 {docView&&<div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeDocView()}}><div className="dialog doc-view" role="dialog" aria-modal="true" aria-label={'Preview '+docView.name}><div className="dialog-header"><h2>{docView.name}</h2><button onClick={closeDocView} aria-label="Close"><Icon name="close"/></button></div><div className="doc-view-body">{docView.loading?<p className="small-note">Loading preview…</p>:docView.image?<img src={docView.url} alt={docView.name}/>:<iframe src={docView.url} title={docView.name}/>}</div><div className="dialog-footer"><button type="button" className="secondary-action" onClick={closeDocView}>Close</button>{docView.doc&&<button type="button" className="primary-action" onClick={()=>getDocument(docView.doc)}>Download</button>}</div></div></div>}
 {previewModel&&<div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setPreviewModel(null)}}><div className="dialog document-preview-dialog" role="dialog" aria-modal="true" aria-label="Document preview">
  <div className="dialog-header"><h2>{previewModel.type==='challans'?'Challan':'Bill'} #{previewModel.type==='challans'?previewModel.record.challanNo:previewModel.record.billNo} preview</h2><button onClick={()=>setPreviewModel(null)} aria-label="Close"><Icon name="close"/></button></div>
  <div className="document-preview-body">{layoutFor(previewModel.type)?<iframe className="pf-page-frame" title="Document preview" srcDoc={layoutDocumentHtml(layoutFor(previewModel.type),layoutDataFor(previewModel),layoutFontCss)} ref={frame=>{if(frame)previewFrameRef.current=frame}}/>:<PageFrame model={previewModel} onReady={frame=>{previewFrameRef.current=frame}}/>}</div>
  <div className="dialog-footer"><Action disabled={printing} onClick={()=>{const model=previewModel;setPreviewModel(null);if(layoutFor(model.type)){printLayout(layoutFor(model.type),layoutDataFor(model),layoutFontCss).catch(error=>safe(error.message))}else{setPrinting(true);setPrintModel(model)}}}>Print</Action><Action primary disabled={pdfBusy} onClick={downloadPreviewPdf}>{pdfBusy?'Preparing PDF…':'Download PDF'}</Action></div>
 </div></div>}
 {pdfModel&&<PageFrame hidden model={pdfModel} onReady={finishPdf}/>}
 {printModel&&<div className="portal-direct-print" ref={printRef} aria-hidden="true">
  {printModel.type==='challans'?<ChallanDocument {...printModel}/>:<BillPrint {...printModel}/>}
 </div>}
 </>
}
