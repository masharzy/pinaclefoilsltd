'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {api} from '@/lib/firebase-client';
import {compressForUpload,formatBytes} from '@/lib/compress-upload';
// Cylinder & Shade Card register: one table per company, like the Cylinder List workbooks.
const day=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const EMPTY={productName:'',code:'',bco:'',remakeBco:'',date:'',remakeDate:'',approvedDate:'',width:'',color:'',ups:'',dar:'',maker:'',country:'',remarks:''};
const MAKERS=['Digital','Master Plate','Printo Pack','Bangla Shanghai','Bangla-Plate'];
const COUNTRIES=['Local','Govt.','Export','Myanmar','Cambodia','Herbal','Agrovet'];
const NoteIcon=()=><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16v12H8l-4 4zM8 9h8M8 12h5"/></svg>;
const COLS=['Sl','Date','Code','Product Name','BCO No.','Remake BCO','Remake Date','Width','Color','Ups','DAR No.','Cylinder Maker','Country','Shade Card Approved','Remarks'];
const nick=c=>c?.shortName||c?.name||'';
const sigOf=f=>f?.columns?.length?f.columns.join('\u0001'):'std';
const baseName=p=>String(p||'').split(/[\\/]/).pop();

function NoteDialog({row,canEdit,onSave,onClose}){
 const [text,setText]=useState(row.note||''),[editing,setEditing]=useState(!row.note),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(v){setBusy(true);setError('');try{await onSave(row.id,v);onClose()}catch(e){setError(e.message||'Could not save the note.');setBusy(false)}}
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
  <div className="dialog note-dialog" role="dialog" aria-modal="true" aria-label={'Note for '+row.productName}>
   <div className="dialog-header"><h2>Note · {row.productName}</h2><button type="button" onClick={onClose} aria-label="Close" disabled={busy}>✕</button></div>
   <div className="dialog-body">
    <p className="note-meta">{row.cells?row.cells.filter(Boolean).slice(0,3).join(' · '):[row.code,row.width&&row.width+' mm',row.bco].filter(Boolean).join(' · ')}</p>
    {editing?<textarea className="note-text" autoFocus value={text} maxLength={3000} onChange={e=>setText(e.target.value)} placeholder="Write a note for this product…" aria-label="Note text"/>:<div className="note-read">{row.note}</div>}
    <div className="note-count">{editing?text.length+' / 3000':''}</div>
    {error&&<p className="error-message" role="alert">{error}</p>}
   </div>
   <div className="dialog-footer">
    {editing
     ?<><button type="button" className="secondary-action" disabled={busy} onClick={()=>{if(row.note){setText(row.note);setEditing(false)}else onClose()}}>Cancel</button>
       <button type="button" className="primary-action" disabled={busy||!text.trim()||text.trim()===(row.note||'')} onClick={()=>save(text)}>{busy?'Saving…':'Save note'}</button></>
     :<>{canEdit&&<button type="button" className="danger-action" disabled={busy} onClick={()=>{if(confirm('Remove the note of '+row.productName+'?'))save('')}}>Remove note</button>}
       <span style={{flex:1}}/>
       {canEdit&&<button type="button" className="secondary-action" disabled={busy} onClick={()=>setEditing(true)}>Edit</button>}
       <button type="button" className="primary-action" onClick={onClose}>Close</button></>}
   </div>
  </div>
 </div>;
}

function NameDialog({title,initial='',onSave,onClose}){
 const [v,setV]=useState(initial),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{await onSave(v.trim());onClose()}catch(err){setError(err.message||'Could not save.');setBusy(false)}}
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}><div className="dialog" role="dialog" aria-modal="true" aria-label={title} style={{maxWidth:420}}>
  <div className="dialog-header"><h2>{title}</h2><button type="button" onClick={onClose} aria-label="Close" disabled={busy}>✕</button></div>
  <form onSubmit={submit}><div className="dialog-body"><div className="field"><label>NAME</label><input autoFocus required maxLength={60} value={v} onChange={e=>setV(e.target.value)} placeholder="e.g. Destroy File, 2027, Old cylinders"/></div>{error&&<p className="error-message" role="alert">{error}</p>}</div>
  <div className="dialog-footer"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy||!v.trim()}>{busy?'Saving…':'Save'}</button></div></form>
 </div></div>;
}
function MoveDialog({row,tabs,fromSig,onDone,onClose}){
 const options=tabs.filter(t=>t.id!==(row.folderId||''));
 const [dest,setDest]=useState(options[0]?.id??''),[mode,setMode]=useState('move'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{await onDone(mode,dest);onClose()}catch(err){setError(err.message||'Could not save.');setBusy(false)}}
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}><div className="dialog" role="dialog" aria-modal="true" aria-label="Move or copy" style={{maxWidth:440}}>
  <div className="dialog-header"><h2>Move or copy · {row.productName||'cylinder'}</h2><button type="button" onClick={onClose} aria-label="Close" disabled={busy}>✕</button></div>
  <form onSubmit={submit}><div className="dialog-body">
   {options.length?<><div className="field"><label>TO LIST</label><select value={dest} onChange={e=>setDest(e.target.value)}>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
   {options.find(o=>o.id===dest)?.sig!==fromSig&&<p className="small-note">This list has different columns. Values go to the column with the same name; anything without a matching column is saved in the row's note, so nothing is lost.</p>}
   <div className="sc-mode"><label><input type="radio" name="mode" checked={mode==='move'} onChange={()=>setMode('move')}/> Move <small>(leaves this list)</small></label><label><input type="radio" name="mode" checked={mode==='copy'} onChange={()=>setMode('copy')}/> Copy <small>(stays here too)</small></label></div></>
   :<p className="small-note">There is no other list yet. Create one with the + button first.</p>}
   {error&&<p className="error-message" role="alert">{error}</p>}
  </div><div className="dialog-footer"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy||!options.length}>{busy?'Saving…':mode==='move'?'Move':'Copy'}</button></div></form>
 </div></div>;
}
// Form for a list with its own columns (a sheet of the workbook): one box per column.
function SheetRowForm({companyName,listName,columns,initial,nextSl,slIndex,onSave,onClose}){
 // A new row gets the next serial number (latest serial of this list + 1) in its Sl column; it can still be changed.
 const [cells,setCells]=useState(()=>columns.map((_,i)=>initial?.cells?.[i]??(!initial&&i===slIndex&&nextSl?String(nextSl):''))),[file,setFile]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{await onSave({cells},file);onClose()}catch(err){setError(err.message||'Could not save.');setBusy(false)}}
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
  <div className="dialog" role="dialog" aria-modal="true" aria-label="Cylinder" style={{maxWidth:720}}>
   <div className="dialog-header"><h2>{initial?.id?'Edit row':'New row'} · {companyName} · {listName}</h2><button type="button" onClick={onClose} aria-label="Close" disabled={busy}>✕</button></div>
   <form onSubmit={submit}><div className="dialog-body"><div className="form-grid">
    {columns.map((c,i)=><div className="field" key={i}><label>{c.toUpperCase()}</label><input value={cells[i]} maxLength={2000} onChange={e=>setCells(a=>a.map((x,j)=>j===i?e.target.value:x))}/></div>)}
    <div className="field wide"><label>SHADE CARD FILE (PDF OR IMAGE · COMPRESSED AUTOMATICALLY)</label><input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={e=>setFile(e.target.files?.[0]||null)}/></div>
   </div>{error&&<p className="error-message" role="alert">{error}</p>}</div>
   <div className="dialog-footer"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy}>{busy?'Saving…':'Save'}</button></div></form>
  </div>
 </div>;
}
function CylinderForm({companyName,initial,nextSl,onSave,onClose}){
 const [f,setF]=useState({...EMPTY,...initial}),[file,setFile]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const set=k=>e=>setF(v=>({...v,[k]:e.target.value}));
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{await onSave(f,file);onClose()}catch(err){setError(err.message||'Could not save.');setBusy(false)}}
 const input=(k,label,props={})=><div className="field"><label>{label}</label><input value={f[k]} onChange={set(k)} {...props}/></div>;
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
  <div className="dialog" role="dialog" aria-modal="true" aria-label="Cylinder" style={{maxWidth:640}}>
   <div className="dialog-header"><h2>{initial?.id?'Edit cylinder':'New cylinder / shade card'} · {companyName}</h2><button type="button" onClick={onClose} aria-label="Close" disabled={busy}>✕</button></div>
   <form onSubmit={submit}>
    <div className="dialog-body"><div className="form-grid">
     <div className="field"><label>SL NO. (AUTO)</label><input readOnly value={initial?.id?(initial.serial??''):(nextSl||'')} aria-label="Serial number"/></div>
     {input('productName','PRODUCT NAME',{required:true,maxLength:160,autoFocus:true})}{input('date','DATE',{type:'date'})}
     {input('code','CODE',{maxLength:60})}{input('bco','BCO NO.',{maxLength:60})}
     {input('remakeBco','REMAKE BCO',{maxLength:60})}{input('remakeDate','REMAKE DATE',{type:'date'})}
     {input('width','WIDTH (MM)',{inputMode:'decimal',maxLength:20})}
     <div className="field"><label>COLOR / UPS</label><div style={{display:'flex',gap:8}}><input aria-label="Color" placeholder="Color" value={f.color} onChange={set('color')} maxLength={20}/><input aria-label="Ups" placeholder="Ups" value={f.ups} onChange={set('ups')} maxLength={20}/></div></div>
     {input('dar','DAR NO.',{maxLength:80})}{input('approvedDate','SHADE CARD APPROVED DATE',{type:'date'})}
     <div className="field"><label>CYLINDER MAKER</label><input list="sc-makers" value={f.maker} onChange={set('maker')} maxLength={60}/><datalist id="sc-makers">{MAKERS.map(m=><option key={m} value={m}/>)}</datalist></div>
     <div className="field"><label>COUNTRY / TYPE</label><input list="sc-countries" value={f.country} onChange={set('country')} maxLength={60}/><datalist id="sc-countries">{COUNTRIES.map(m=><option key={m} value={m}/>)}</datalist></div>
     <div className="field wide"><label>REMARKS</label><input value={f.remarks} onChange={set('remarks')} maxLength={300}/></div>
     <div className="field wide"><label>SHADE CARD FILE (PDF OR IMAGE · COMPRESSED AUTOMATICALLY)</label><input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={e=>setFile(e.target.files?.[0]||null)}/></div>
    </div>{error&&<p className="error-message" role="alert">{error}</p>}</div>
    <div className="dialog-footer"><button type="button" className="secondary-action" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="primary-action" disabled={busy}>{busy?'Saving…':'Save cylinder'}</button></div>
   </form>
  </div>
 </div>;
}

const NAME_RX=/\b(pharma\w*|limited|ltd\.?|plc|lab|nuvista|acme|ibn|sk\+?f|renata|reneta|orion|opso\w*|navana|incepta|beximco|jmi|general|pacific|popular|radiant|bio)\b/i;
const INFO_RX=/date|update|price|return|pending|approved|inspection|product|register|shade|yet|site|referance|reference|dear|this is|earlier|export|govt|local/i;
const isTitleLine=l=>{const t=String(l||'').trim();if(!t)return true;if(/cyl+inder\s*list/i.test(t))return true;return t.split(/\s+/).length<=7&&NAME_RX.test(t)&&!INFO_RX.test(t)};
const TrashIcon=()=><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>;
export default function ShadeCards({companies=[],canWrite,canDelete,onPreview,IconAction,success,fail}){
 const sorted=useMemo(()=>[...companies].filter(c=>c.active!==false).sort((a,b)=>nick(a).localeCompare(nick(b),undefined,{sensitivity:'base'})),[companies]);
 const [companyId,setCompanyId]=useState(''),[rows,setRows]=useState(null),[docs,setDocs]=useState([]),[sel,setSel]=useState(''),[folderList,setFolderList]=useState([]),[query,setQuery]=useState(''),[picked,setPicked]=useState(false);
 const [form,setForm]=useState(null),[note,setNote]=useState(null),[busyId,setBusyId]=useState(''),[nameDlg,setNameDlg]=useState(null),[moveRow,setMoveRow]=useState(null);
 useEffect(()=>{if(!companyId&&sorted.length)setCompanyId(sorted[0].id)},[sorted,companyId]);
 const load=(id=companyId)=>{if(!id)return Promise.resolve();const q='?companyId='+encodeURIComponent(id);
  return Promise.all([api('/shadecards'+q),api('/documents?refType=shadecards&companyId='+encodeURIComponent(id)),api('/shadecards/folders'+q)]).then(([a,b,c])=>{setRows(a.items||[]);setDocs(b.items||[]);setFolderList(c.items||[])}).catch(e=>{setRows(r=>r||[]);fail(e.message||'Could not load cylinders.')})};
 useEffect(()=>{setRows(null);setSel('');setPicked(false);load(companyId)},[companyId]);
 const company=sorted.find(c=>c.id===companyId);
 const def=folderList.find(f=>f.isDefault);
 const folders=useMemo(()=>folderList.filter(f=>!f.isDefault).sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))),[folderList]);
 // No built-in "All Years" list any more: only the lists the user made. Old rows that belong to no list (if any) get an "Unlisted" tab so none is lost.
 const orphans=(rows||[]).some(r=>!r.folderId);
 const tabs=useMemo(()=>[...folders.map(f=>({id:f.id,name:f.name,sig:sigOf(f),folder:f})),...(orphans?[{id:'',name:def?.name||'Unlisted',sig:'std',isDefault:true}]:[])],[def,folders,orphans]);
 const scrollRef=useRef(null);
 const scrollTo=end=>{const el=scrollRef.current;if(el)el.scrollTo({left:end?el.scrollWidth:0,behavior:'smooth'})};
 const folderIds=new Set(folders.map(f=>f.id));
 const countIn=id=>(rows||[]).filter(r=>(r.folderId||'')===id).length;
 useEffect(()=>{
  if(!rows||!tabs.length)return;
  // First time a company opens: land on the first list that has cylinders.
  if(!picked){setPicked(true);const first=tabs.find(t=>rows.some(r=>(r.folderId||'')===t.id))||tabs[0];if(first.id!==sel){setSel(first.id);return}}
  if(!tabs.some(t=>t.id===sel))setSel(tabs[0].id);
 },[tabs,sel,rows,picked]);
 const tab=tabs.find(t=>t.id===sel),cur=tab?.folder||null,custom=!!cur?.columns?.length;
 // The workbook's heading lines (company name, "Cylinder List") are not shown; lines that carry real information (dates, letters, remarks) stay.
 const noteLines=(cur?.intro||[]).filter(l=>!isTitleLine(l));
 // Latest posting first.
 const shown=useMemo(()=>(rows||[]).filter(r=>(r.folderId||'')===sel).filter(r=>!query.trim()||(r.cells?r.cells.join(' '):[r.productName,r.code,r.bco,r.remakeBco,r.dar,r.maker,r.country,r.remarks].join(' ')).toLowerCase().includes(query.trim().toLowerCase()))
  .sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))||(Number(b.serial)||0)-(Number(a.serial)||0)),[rows,sel,query]);
 // Next serial: the highest serial already in this list (its Sl column, or the card serial) plus one.
 const slIndex=custom?cur.columns.findIndex(c=>/^\s*(sl|s\.?\s*l\.?|sl\.?\s*no\.?|serial)\s*\.?\s*$/i.test(String(c))):-1;
 const nextSl=useMemo(()=>{const list=(rows||[]).filter(r=>(r.folderId||'')===sel);const nums=custom?(slIndex>=0?list.map(r=>parseInt(String(r.cells?.[slIndex]??'').replace(/[^0-9]/g,''),10)):[]):(rows||[]).map(r=>Number(r.serial));return (nums.filter(Number.isFinite).reduce((m,v)=>Math.max(m,v),0))+1},[rows,sel,custom,slIndex]);
 const filesOf=r=>docs.filter(d=>d.refId===(r.filesFrom||r.id));
 async function uploadFile(refId,file){
  const packed=await compressForUpload(file);
  if(packed.file.size>4_000_000)throw new Error('File is still too large after compression ('+formatBytes(packed.after)+'). Max 4 MB.');
  const fd=new FormData();fd.append('file',packed.file);fd.append('companyId',companyId);fd.append('category','shade card');fd.append('refType','shadecards');fd.append('refId',refId);
  await api('/documents',{method:'POST',body:fd});
  return packed;
 }
 async function save(data,file){
  let id=form.id,packed=null;
  if(id)await api('/shadecards',{method:'PATCH',body:JSON.stringify({...data,id,action:'update'})});
  else id=(await api('/shadecards',{method:'POST',body:JSON.stringify({...data,companyId,folderId:sel})})).id;
  if(file){try{packed=await uploadFile(form.filesFrom||id,file)}catch(e){await load();success('Saved.');fail('Shade card file was not uploaded: '+e.message);return}}
  await load();success(packed?.compressed?'Saved. Shade card compressed '+formatBytes(packed.before)+' → '+formatBytes(packed.after)+'.':'Saved.');
 }
 async function saveNote(id,value){await api('/shadecards',{method:'PATCH',body:JSON.stringify({id,action:'note',note:value})});setRows(r=>r.map(x=>x.id===id?{...x,note:value.trim()}:x));success(value.trim()?'Note saved.':'Note removed.')}
 async function remove(r){
  if(!confirm('Delete this cylinder'+(r.productName?' "'+r.productName+'"':'')+'?\n\nIt moves to Settings → Recycle Bin, where you can restore it.'))return;
  try{await api('/shadecards?id='+encodeURIComponent(r.id),{method:'DELETE'});await load();success('Moved to the Recycle Bin.')}catch(e){fail(e.message||'Could not delete.')}
 }
 function pickFile(r){const i=document.createElement('input');i.type='file';i.accept='.pdf,.png,.jpg,.jpeg,.webp';i.onchange=async()=>{const f=i.files?.[0];if(!f)return;setBusyId(r.id);try{const p=await uploadFile(r.filesFrom||r.id,f);await load();success(p.compressed?'Shade card uploaded. Compressed '+formatBytes(p.before)+' → '+formatBytes(p.after)+'.':'Shade card uploaded.')}catch(e){fail(e.message)}finally{setBusyId('')}};i.click()}
 async function saveFolder(name){
  if(nameDlg.mode==='rename'){await api('/shadecards/folders',{method:'PATCH',body:JSON.stringify({id:nameDlg.id,name})});await load();success('List renamed.')}
  else{const r=await api('/shadecards/folders',{method:'POST',body:JSON.stringify({companyId,name})});await load();setSel(r.id);success('List created.')}
 }
 async function removeFolder(t){
  const n=countIn(t.id);
  if(!confirm('Delete the list "'+t.name+'"?'+(n?'\n\nIts '+n+' cylinders go with it to Settings → Recycle Bin as one item, and can be restored together.':'')))return;
  try{await api('/shadecards/folders?id='+encodeURIComponent(t.isDefault?'default_'+companyId:t.id),{method:'DELETE'});setSel('');await load();success('List deleted.')}catch(e){fail(e.message||'Could not delete the list.')}
 }
 async function moveOrCopy(mode,dest){
  if(mode==='move')await api('/shadecards',{method:'PATCH',body:JSON.stringify({id:moveRow.id,action:'move',folderId:dest})});
  else await api('/shadecards',{method:'POST',body:JSON.stringify({copyOf:moveRow.id,folderId:dest})});
  await load();success(mode==='move'?'Moved.':'Copied.');
 }
 function exportCsv(){
  const head=custom?[...cur.columns,'Note']:[...COLS,'Note'];
  const val=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  const lines=[head,...shown.map(r=>custom?[...(r.cells||[]),r.note]:[r.serial,day(r.date),r.code,r.productName,r.bco,r.remakeBco,day(r.remakeDate),r.width,r.color,r.ups,r.dar,r.maker,r.country,day(r.approvedDate),r.remarks,r.note])];
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+lines.map(l=>l.map(val).join(',')).join('\n')],{type:'text/csv'}));a.download=nick(company)+' - '+(tab?.name||'cylinders')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 }
 const noteBtn=r=><button type="button" className={'ly-note'+(r.note?' has':'')} title={r.note?'Open note':'Add note'} aria-label={'Note for '+(r.productName||'row')} onClick={()=>setNote(r)}><NoteIcon/></button>;
 // Delete sits next to the note icon in the Product Name cell and is for the Owner / Administrator only.
 const delBtn=r=>canDelete?<button type="button" className="ly-note sc-del" title="Delete (Owner / Admin)" aria-label={'Delete '+(r.productName||'row')} onClick={()=>remove(r)}><TrashIcon/></button>:null;
 const rowActions=r=>{const files=filesOf(r),latest=files[0];return <>
  <td><div className="icon-actions">{latest&&<IconAction kind="eye" label={'Preview shade card'+(files.length>1?' (latest of '+files.length+')':'')} onClick={()=>onPreview(latest)}/>}{canWrite&&<IconAction kind="upload" label={(latest?'Upload another shade card':'Upload shade card')+(r.shadePath?' · file: '+baseName(r.shadePath):'')} disabled={busyId===r.id} onClick={()=>pickFile(r)}/>}</div></td>
  <td><div className="icon-actions">{canWrite&&<IconAction kind="copy" label="Move or copy to another list" onClick={()=>setMoveRow(r)}/>}{canWrite&&<IconAction kind="edit" label="Edit" onClick={()=>setForm(r)}/>}</div></td></>};
 const colCount=(custom?cur.columns.length:COLS.length)+2;
 return <div className="data-card">
  <div className="toolbar search-row">
   <input placeholder="Search in this list…" value={query} onChange={e=>setQuery(e.target.value)}/>
   <div className="search-row-actions">
    <select aria-label="Company" value={companyId} onChange={e=>setCompanyId(e.target.value)}>{sorted.map(c=><option key={c.id} value={c.id}>{nick(c)}</option>)}</select>
    <button type="button" className="secondary-action" onClick={exportCsv} disabled={!shown.length}>Export CSV</button>
    {canWrite&&<button type="button" className="primary-action" disabled={!company||!tab} onClick={()=>setForm({})}>+ New Cylinder</button>}
   </div>
  </div>
  <div className="sc-years">
   {tabs.map(t=><button key={t.id||'default'} type="button" className={'sc-chip'+(sel===t.id?' on':'')} onClick={()=>setSel(t.id)}>{t.name} <small>{countIn(t.id)}</small></button>)}
   {canWrite&&<button type="button" className="sc-chip sc-plus" title="Create a new list" aria-label="Create a new list" onClick={()=>setNameDlg({mode:'new'})}>+</button>}
   {canWrite&&tab&&!tab.isDefault&&<><button type="button" className="sc-link" onClick={()=>setNameDlg({mode:'rename',id:tab.isDefault?'default_'+companyId:tab.id,name:tab.name})}>Rename</button><button type="button" className="sc-link danger" onClick={()=>removeFolder(tab)}>Delete list</button></>}
   <span className="sc-count">{tab?tab.name+': '+shown.length+(query.trim()?' shown':''):'No list'}</span>
  </div>
  {noteLines.length>0&&<div className="sc-intro">{noteLines.map((l,i)=><div key={i}>{l}</div>)}</div>}
  {rows===null?<p className="small-note">Loading…</p>:!tab?<p className="small-note">No list yet. Create one with the + button.</p>:<><div className="sc-arrows"><button type="button" aria-label="Scroll to the first column" title="Scroll left" onClick={()=>scrollTo(false)}>◀</button><button type="button" aria-label="Scroll to the Actions column" title="Scroll right, to Actions" onClick={()=>scrollTo(true)}>▶</button></div><div className="table-scroll sc-scroll" ref={scrollRef}><table className="data-table sc-table"><thead><tr>{(custom?cur.columns:COLS).map((c,i)=><th key={i}>{c}</th>)}<th>Shade Card</th><th>Actions</th></tr></thead><tbody>
   {shown.length===0&&<tr><td colSpan={colCount} className="empty-cell">{(rows||[]).some(r=>(r.folderId||'')===sel)?'No cylinders match this search.':'No cylinders in this list yet.'}</td></tr>}
   {shown.map(r=>custom?<tr key={r.id}>
    {cur.columns.map((c,i)=><td key={i} className={'sc-cell'+(i===cur.prod?' sc-prod':'')}>{i===(cur.prod>=0?cur.prod:0)?<><strong>{r.cells?.[i]}</strong> {noteBtn(r)}{delBtn(r)}</>:r.cells?.[i]}</td>)}
    {rowActions(r)}</tr>
   :<tr key={r.id}>
    <td>{r.serial}</td><td>{day(r.date)}</td><td>{r.code}</td>
    <td><strong>{r.productName}</strong> {noteBtn(r)}{delBtn(r)}</td>
    <td>{r.bco}</td><td>{r.remakeBco}</td><td>{day(r.remakeDate)}</td><td>{r.width&&r.width+' mm'}</td><td>{r.color}</td><td>{r.ups}</td><td>{r.dar}</td><td>{r.maker}</td><td>{r.country}</td><td>{day(r.approvedDate)}</td><td>{r.remarks}</td>
    {rowActions(r)}</tr>)}
  </tbody></table></div></>}
  {form&&(custom?<SheetRowForm companyName={nick(company)} listName={tab.name} columns={cur.columns} slIndex={slIndex} nextSl={nextSl} initial={form.id?form:null} onSave={save} onClose={()=>setForm(null)}/>:<CylinderForm companyName={nick(company)} nextSl={nextSl} initial={form} onSave={save} onClose={()=>setForm(null)}/>)}
  {nameDlg&&<NameDialog title={nameDlg.mode==='rename'?'Rename list':'New list'} initial={nameDlg.name||''} onSave={saveFolder} onClose={()=>setNameDlg(null)}/>}
  {moveRow&&<MoveDialog row={moveRow} tabs={tabs} fromSig={sigOf(tabs.find(t=>t.id===(moveRow.folderId||''))?.folder)} onDone={moveOrCopy} onClose={()=>setMoveRow(null)}/>}
  {note&&<NoteDialog row={note} canEdit={canWrite} onSave={saveNote} onClose={()=>setNote(null)}/>}
 </div>;
}
