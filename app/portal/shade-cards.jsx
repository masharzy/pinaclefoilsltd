'use client';
import {useEffect,useMemo,useState} from 'react';
import {api} from '@/lib/firebase-client';
import {compressForUpload,formatBytes} from '@/lib/compress-upload';
// Cylinder & Shade Card register: one table per company, like the Cylinder List workbooks.
const day=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const yearOf=r=>String(r.date||r.approvedDate||'').slice(0,4)||'No date';
const EMPTY={productName:'',code:'',bco:'',remakeBco:'',date:'',remakeDate:'',approvedDate:'',width:'',color:'',ups:'',dar:'',maker:'',country:'',remarks:''};
const MAKERS=['Digital','Master Plate','Printo Pack','Bangla Shanghai','Bangla-Plate'];
const COUNTRIES=['Local','Govt.','Export','Myanmar','Cambodia','Herbal','Agrovet'];
const NoteIcon=()=><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16v12H8l-4 4zM8 9h8M8 12h5"/></svg>;
const COLS=['Sl','Date','Code','Product Name','BCO No.','Remake BCO','Remake Date','Width','Color','Ups','DAR No.','Cylinder Maker','Country','Shade Card Approved','Remarks','Shade Card','Actions'];

function NoteDialog({row,canEdit,onSave,onClose}){
 const [text,setText]=useState(row.note||''),[editing,setEditing]=useState(!row.note),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(v){setBusy(true);setError('');try{await onSave(row.id,v);onClose()}catch(e){setError(e.message||'Could not save the note.');setBusy(false)}}
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
  <div className="dialog note-dialog" role="dialog" aria-modal="true" aria-label={'Note for '+row.productName}>
   <div className="dialog-header"><h2>Note · {row.productName}</h2><button type="button" onClick={onClose} aria-label="Close" disabled={busy}>✕</button></div>
   <div className="dialog-body">
    <p className="note-meta">{[row.code,row.width&&row.width+' mm',row.bco].filter(Boolean).join(' · ')}</p>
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

function CylinderForm({companyName,initial,onSave,onClose}){
 const [f,setF]=useState({...EMPTY,...initial}),[file,setFile]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const set=k=>e=>setF(v=>({...v,[k]:e.target.value}));
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{await onSave(f,file);onClose()}catch(err){setError(err.message||'Could not save.');setBusy(false)}}
 const input=(k,label,props={})=><div className="field"><label>{label}</label><input value={f[k]} onChange={set(k)} {...props}/></div>;
 return <div className="dialog-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
  <div className="dialog" role="dialog" aria-modal="true" aria-label="Cylinder" style={{maxWidth:640}}>
   <div className="dialog-header"><h2>{initial?.id?'Edit cylinder':'New cylinder / shade card'} · {companyName}</h2><button type="button" onClick={onClose} aria-label="Close" disabled={busy}>✕</button></div>
   <form onSubmit={submit}>
    <div className="dialog-body"><div className="form-grid">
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

export default function ShadeCards({companies=[],canWrite,canDelete,onPreview,IconAction,success,fail}){
 const sorted=useMemo(()=>[...companies].filter(c=>c.active!==false).sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),undefined,{sensitivity:'base'})),[companies]);
 const [companyId,setCompanyId]=useState(''),[rows,setRows]=useState(null),[docs,setDocs]=useState([]),[year,setYear]=useState('All'),[query,setQuery]=useState('');
 const [form,setForm]=useState(null),[note,setNote]=useState(null),[busyId,setBusyId]=useState('');
 useEffect(()=>{if(!companyId&&sorted.length)setCompanyId(sorted[0].id)},[sorted,companyId]);
 const load=()=>Promise.all([api('/shadecards'),api('/documents?refType=shadecards')]).then(([a,b])=>{setRows(a.items||[]);setDocs(b.items||[])}).catch(e=>{setRows(r=>r||[]);fail(e.message||'Could not load cylinders.')});
 useEffect(()=>{load()},[]);
 const company=sorted.find(c=>c.id===companyId);
 const mine=useMemo(()=>(rows||[]).filter(r=>r.companyId===companyId).sort((a,b)=>(Number(a.serial)||0)-(Number(b.serial)||0)),[rows,companyId]);
 const years=useMemo(()=>['All',...[...new Set(mine.map(yearOf))].sort((a,b)=>b.localeCompare(a))],[mine]);
 const shown=mine.filter(r=>(year==='All'||yearOf(r)===year)&&(!query.trim()||[r.productName,r.code,r.bco,r.remakeBco,r.dar,r.maker,r.country,r.remarks].join(' ').toLowerCase().includes(query.trim().toLowerCase())));
 const filesOf=id=>docs.filter(d=>d.refId===id);
 async function uploadFile(id,file){
  const packed=await compressForUpload(file);
  if(packed.file.size>4_000_000)throw new Error('File is still too large after compression ('+formatBytes(packed.after)+'). Max 4 MB.');
  const fd=new FormData();fd.append('file',packed.file);fd.append('companyId',companyId);fd.append('category','shade card');fd.append('refType','shadecards');fd.append('refId',id);
  await api('/documents',{method:'POST',body:fd});
  return packed;
 }
 async function save(data,file){
  let id=form.id,packed=null;
  if(id)await api('/shadecards',{method:'PATCH',body:JSON.stringify({...data,id,action:'update'})});
  else id=(await api('/shadecards',{method:'POST',body:JSON.stringify({...data,companyId})})).id;
  if(file){try{packed=await uploadFile(id,file)}catch(e){await load();success('Cylinder saved.');fail('Shade card file was not uploaded: '+e.message);return}}
  await load();success(packed?.compressed?'Saved. Shade card compressed '+formatBytes(packed.before)+' → '+formatBytes(packed.after)+'.':'Cylinder saved.');
 }
 async function saveNote(id,value){await api('/shadecards',{method:'PATCH',body:JSON.stringify({id,action:'note',note:value})});setRows(r=>r.map(x=>x.id===id?{...x,note:value.trim()}:x));success(value.trim()?'Note saved.':'Note removed.')}
 async function remove(r){
  if(!confirm('Delete cylinder "'+r.productName+'"?\n\nIt moves to Settings → Recycle Bin, where you can restore it.'))return;
  try{await api('/shadecards?id='+encodeURIComponent(r.id),{method:'DELETE'});await load();success('Cylinder moved to the Recycle Bin.')}catch(e){fail(e.message||'Could not delete.')}
 }
 function pickFile(r){const i=document.createElement('input');i.type='file';i.accept='.pdf,.png,.jpg,.jpeg,.webp';i.onchange=async()=>{const f=i.files?.[0];if(!f)return;setBusyId(r.id);try{const p=await uploadFile(r.id,f);await load();success(p.compressed?'Shade card uploaded. Compressed '+formatBytes(p.before)+' → '+formatBytes(p.after)+'.':'Shade card uploaded.')}catch(e){fail(e.message)}finally{setBusyId('')}};i.click()}
 function exportCsv(){
  const head=['Sl','Date','Code','Product Name','BCO No.','Remake BCO','Remake Date','Width','Color','Ups','DAR No.','Cylinder Maker','Country','Shade Card Approved','Remarks','Note'];
  const val=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  const lines=[head,...shown.map(r=>[r.serial,day(r.date),r.code,r.productName,r.bco,r.remakeBco,day(r.remakeDate),r.width,r.color,r.ups,r.dar,r.maker,r.country,day(r.approvedDate),r.remarks,r.note])];
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+lines.map(l=>l.map(val).join(',')).join('\n')],{type:'text/csv'}));a.download=(company?.name||'cylinders')+' - cylinder list.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 }
 return <div className="data-card">
  <div className="toolbar search-row">
   <input placeholder="Search product, code, BCO, DAR…" value={query} onChange={e=>setQuery(e.target.value)}/>
   <div className="search-row-actions">
    <select aria-label="Company" value={companyId} onChange={e=>{setCompanyId(e.target.value);setYear('All')}}>{sorted.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
    <button type="button" className="secondary-action" onClick={exportCsv} disabled={!shown.length}>Export CSV</button>
    {canWrite&&<button type="button" className="primary-action" disabled={!company} onClick={()=>setForm({})}>+ New Cylinder</button>}
   </div>
  </div>
  <div className="sc-years">{years.map(y=><button key={y} type="button" className={'sc-chip'+(year===y?' on':'')} onClick={()=>setYear(y)}>{y==='All'?'All years':y}</button>)}<span className="sc-count">Total: {mine.length} · Showing: {shown.length}</span></div>
  {rows===null?<p className="small-note">Loading…</p>:<div className="table-scroll"><table className="data-table sc-table"><thead><tr>{COLS.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>
   {shown.length===0&&<tr><td colSpan={COLS.length} className="empty-cell">{mine.length?'No cylinders match this filter.':'No cylinders posted for this company yet.'}</td></tr>}
   {shown.map(r=>{const files=filesOf(r.id),latest=files[0];return <tr key={r.id}>
    <td>{r.serial}</td><td>{day(r.date)}</td><td>{r.code}</td>
    <td><strong>{r.productName}</strong> <button type="button" className={'ly-note'+(r.note?' has':'')} title={r.note?'Open note':'Add note'} aria-label={'Note for '+r.productName} onClick={()=>setNote(r)}><NoteIcon/></button></td>
    <td>{r.bco}</td><td>{r.remakeBco}</td><td>{day(r.remakeDate)}</td><td>{r.width&&r.width+' mm'}</td><td>{r.color}</td><td>{r.ups}</td><td>{r.dar}</td><td>{r.maker}</td><td>{r.country}</td><td>{day(r.approvedDate)}</td><td>{r.remarks}</td>
    <td><div className="icon-actions">{latest&&<IconAction kind="eye" label={'Preview shade card'+(files.length>1?' (latest of '+files.length+')':'')} onClick={()=>onPreview(latest)}/>}{canWrite&&<IconAction kind="upload" label={latest?'Upload another shade card':'Upload shade card'} disabled={busyId===r.id} onClick={()=>pickFile(r)}/>}{!latest&&!canWrite&&<span className="small-note">—</span>}</div></td>
    <td><div className="icon-actions">{canWrite&&<IconAction kind="edit" label="Edit cylinder" onClick={()=>setForm(r)}/>}{canWrite&&<IconAction kind="trash" label="Delete cylinder" onClick={()=>remove(r)}/>}</div></td>
   </tr>})}
  </tbody></table></div>}
  {form&&<CylinderForm companyName={company?.name||''} initial={form.id?form:null} onSave={save} onClose={()=>setForm(null)}/>}
  {note&&<NoteDialog row={note} canEdit={canWrite} onSave={saveNote} onClose={()=>setNote(null)}/>}
 </div>;
}
