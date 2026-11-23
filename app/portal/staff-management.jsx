'use client';
import {useState} from 'react';
import {api} from '@/lib/firebase-client';
import {ACCESS_GROUPS,ROLE_LABELS,ROLE_PRESETS} from '@/lib/permissions';
import './staff-management.css';
const initial=(item)=>item?{name:item.name||'',email:item.email||'',role:ROLE_PRESETS[item.role]?item.role:'staff',active:item.active!==false,permissions:Array.isArray(item.permissions)?item.permissions:[]}:{name:'',email:'',role:'staff',active:true,permissions:['dashboard.read']};
export default function StaffManagement({staff=[],currentUser,onRefresh}){
 const [filter,setFilter]=useState(''),[editing,setEditing]=useState(null),[form,setForm]=useState(null),[saving,setSaving]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const list=Array.isArray(staff)?staff.filter(s=>s&&typeof s==='object'):[];
 const rows=list.filter(s=>(String(s.name||'')+' '+String(s.email||'')).toLowerCase().includes(filter.toLowerCase()));
 const allowed=ROLE_PRESETS[form?.role]||[];
 const groups=ACCESS_GROUPS.map(g=>({...g,pages:g.pages.filter(([name,read,write,create])=>allowed.includes(read)||(write&&allowed.includes(write))||(create&&allowed.includes(create)))})).filter(g=>g.pages.length);
 const open=(item=null)=>{setEditing(item);setForm(initial(item));setError('');setMessage('')};
 const close=()=>{if(!saving){setForm(null);setEditing(null);setError('')}};
 function update(field,value){setForm(f=>({...f,[field]:value}))}
 function chooseRole(role){setForm(f=>({...f,role,permissions:role==='staff'?['dashboard.read']:[...(ROLE_PRESETS[role]||[])]}))}
 function toggle(key,checked,read=null,write=null,create=null){
  setForm(f=>{const p=new Set(f.permissions);
   if(checked){p.add(key);if((key===write||key===create)&&read)p.add(read)}
   else{p.delete(key);if(key===read){if(write)p.delete(write);if(create)p.delete(create)}}
   return {...f,permissions:[...p]}})
 }
 async function save(e){
  e.preventDefault();setSaving(true);setError('');
  try{
   if(!form.email||!form.role||form.role==='owner')throw Error('Enter a valid role and Google email');
   if(!form.permissions.length)throw Error('Select at least one permission');
   await api(editing?'/staff/'+encodeURIComponent(editing.uid):'/staff',{method:editing?'PATCH':'POST',body:JSON.stringify({...form,permissions:form.permissions.filter(p=>allowed.includes(p))})});
   await onRefresh();
   setMessage(editing?'Staff permissions saved.':'Invitation created. This person can now sign in with that Google email.');
   setForm(null);setEditing(null);
  }catch(e){setError(e.message||'Unable to save')}
  finally{setSaving(false)}
 }
 async function status(item){
  if(!window.confirm(item.pending?'Cancel the pending invitation?':item.active?'Disable this staff account?':'Enable this staff account?'))return;
  setSaving(true);setError('');
  try{await api('/staff/'+encodeURIComponent(item.uid),{method:'PATCH',body:JSON.stringify({role:item.role,permissions:Array.isArray(item.permissions)?item.permissions:[],active:item.pending?false:!item.active})});
   await onRefresh();setMessage(item.pending?'Invitation cancelled.':'Staff status updated.')}
  catch(e){setError(e.message||'Unable to change status')}finally{setSaving(false)}
 }
 return <section className="pfstaff">
  <div className="pfstaff-heading"><div><span className="pfstaff-eyebrow">PEOPLE / ACCESS CONTROL</span><h2>Staff & permissions</h2><p>Invite staff by their Google email, assign a role, and select exactly which menus and actions they may use.</p></div><button className="pfstaff-primary" type="button" onClick={()=>open()}>+ Invite staff</button></div>
  <div className="pfstaff-stats"><div><span>TEAM MEMBERS</span><strong>{list.filter(s=>!s.pending).length}</strong></div><div><span>PENDING</span><strong>{list.filter(s=>s.pending).length}</strong></div><div><span>ACTIVE</span><strong>{list.filter(s=>!s.pending&&s.active).length}</strong></div></div>
  {message&&<div className="pfstaff-success" role="status">{message}</div>}{error&&!form&&<div className="pfstaff-error" role="alert">{error}</div>}
  <div className="pfstaff-search"><input value={filter} onChange={e=>setFilter(e.target.value)} placeholder="Search name or Google email" aria-label="Search staff"/></div>
  <div className="pfstaff-members">{rows.length?rows.map(s=><div key={s.uid} className="pfstaff-member">
   <div className="pfstaff-avatar">{String(s.name||s.email||'?').slice(0,1).toUpperCase()}</div>
   <div className="pfstaff-info"><strong>{s.name||'Staff member'}</strong><small>{s.email||'Email missing'}</small></div>
   <div className="pfstaff-role"><strong>{ROLE_LABELS[s.role]||s.role}</strong><small>{s.role==='owner'?'All permissions':(Array.isArray(s.permissions)?s.permissions.length:0)+' permissions'}</small></div>
   <div><span className={'pfstaff-state '+(s.pending?'pending':s.active?'active':'disabled')}>{s.pending?'Pending':s.active?'Active':'Disabled'}</span></div>
   <div className="pfstaff-actions">{s.role!=='owner'&&s.uid!==currentUser?.uid?<><button onClick={()=>open(s)}>Edit access</button><button disabled={saving} onClick={()=>status(s)}>{s.pending?'Cancel invite':s.active?'Disable':'Enable'}</button></>:<small>Protected</small>}</div>
  </div>):<div className="pfstaff-empty">No matching team members. Invite staff to get started.</div>}</div>
  <p className="pfstaff-footnote">Invitation-only Google sign-in. Permissions are enforced on the backend, not just hidden in the sidebar.</p>
  {form&&<div className="pfstaff-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><div className="pfstaff-dialog" role="dialog" aria-modal="true" aria-label={editing?'Edit staff permissions':'Invite staff'}>
   <header><div><span className="pfstaff-eyebrow">STAFF ACCESS</span><h2>{editing?'Edit staff access':'Invite staff member'}</h2></div><button aria-label="Close" type="button" onClick={close}>×</button></header>
   <form onSubmit={save}><div className="pfstaff-dialog-body">
    {error&&<div className="pfstaff-error" role="alert">{error}</div>}
    <div className="pfstaff-fields">
     <label>Staff name<input required maxLength={80} value={form.name} onChange={e=>update('name',e.target.value)} disabled={!!editing} placeholder="Full name"/></label>
     <label>Google email<input type="email" required value={form.email} disabled={!!editing} onChange={e=>update('email',e.target.value)} placeholder="name@gmail.com"/></label>
     <label>Role<select value={form.role} onChange={e=>chooseRole(e.target.value)}>{['staff','viewer','factory','billing','accounts','manager','admin'].map(role=><option key={role} value={role}>{ROLE_LABELS[role]}</option>)}</select></label>
     <label>Status<select value={form.active?'active':'disabled'} onChange={e=>update('active',e.target.value==='active')}><option value="active">Active</option><option value="disabled">Disabled</option></select></label>
    </div>
    <p className="pfstaff-note">{form.role==='staff'?'Custom Staff — choose each menu individually. Sensitive admin settings cannot be granted.':'Role preset applied. You can customize permitted menus and actions below.'}</p>
    <h3>Menu permissions <small>{form.permissions.length} selected</small></h3>
    {groups.map(group=><section className="pfstaff-group" key={group.title}><h4>{group.title}</h4><div className="pfstaff-grid">
     {group.pages.map(([name,read,write,create])=><div key={read} className="pfstaff-perm"><strong>{name}</strong><label><input type="checkbox" checked={form.permissions.includes(read)} onChange={e=>toggle(read,e.target.checked,read,write,create)}/>{read==='bills.post'?'Post':'View'}</label>{create&&allowed.includes(create)?<label title="Create new and print only. Cannot edit."><input type="checkbox" checked={form.permissions.includes(create)} onChange={e=>toggle(create,e.target.checked,read,write,create)}/>Create</label>:null}{write&&allowed.includes(write)?<label><input type="checkbox" checked={form.permissions.includes(write)} onChange={e=>toggle(write,e.target.checked,read,write,create)}/>Manage</label>:<span/>}</div>)}
    </div></section>)}
    {allowed.includes('reports.read')&&<p className="pfstaff-note">This preset also has legacy all-reports access. Select Custom Staff for separate report permissions.</p>}
   </div><footer><button type="button" disabled={saving} onClick={close}>Cancel</button><button className="pfstaff-primary" type="submit" disabled={saving}>{saving?'Saving…':editing?'Save permissions':'Create invitation'}</button></footer></form>
  </div></div>}
 </section>
}