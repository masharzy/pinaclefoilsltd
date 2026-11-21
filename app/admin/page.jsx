'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {onAuthStateChanged,signOut} from 'firebase/auth';
import {firebaseClient,api} from '@/lib/firebase-client';
import '../pf-auth.css';
const cards=[
 {name:'ERP dashboard',desc:'Review bills, challans and operations.',href:'/portal',permission:'dashboard.read'},
 {name:'Bills',desc:'Create, print and post customer bills.',href:'/portal',permission:'bills.read'},
 {name:'Delivery challans',desc:'Issue challans and print delivery documents.',href:'/portal',permission:'challans.read'},
 {name:'Outstanding',desc:'Monthly dues and company statements.',href:'/portal',permission:'reports.read'},
 {name:'Payments & AIT',desc:'Record receipts and tax deductions.',href:'/portal',permission:'payments.read'},
 {name:'Staff & Access',desc:'Invite staff and manage their permissions.',href:'/portal',permission:'staff.manage'},
 {name:'Backups',desc:'Manage encrypted accounting backups.',href:'/portal',permission:'backups.manage'}
];
export default function Administration(){const[user,setUser]=useState(null),[error,setError]=useState(''),[checking,setChecking]=useState(true);
 useEffect(()=>{let mounted=true;let unsub=()=>{};try{unsub=onAuthStateChanged(firebaseClient().auth,async u=>{if(!u){location.replace('/login');return}try{const r=await api('/me');if(mounted){setUser(r.user);setChecking(false)}}catch(e){if(mounted){setError(e.message);setChecking(false)}}})}catch(e){setError(e.message);setChecking(false)}return()=>{mounted=false;unsub()}},[]);
 async function logout(){await signOut(firebaseClient().auth);location.replace('/login')}
 const allowed=cards.filter(c=>user&&(user.role==='owner'||user.role==='admin'||user.permissions?.includes(c.permission)));
 return <div className="pfa pfa-admin"><header className="pfa-top"><Link href="/" className="pfa-brand"><span className="pfa-mark"/>Pinnacle Foils</Link><div className="pfa-header-actions"><Link href="/">View website</Link>{user&&<button onClick={logout}>Sign out</button>}</div></header><main className="pfa-admin-main"><div className="pfa-label">PRIVATE / ADMINISTRATION</div><div className="pfa-admin-head"><div><h1>Workspace overview</h1><p>{user?'Signed in as '+(user.name||user.email)+' · '+user.role:'Checking your access…'}</p></div>{user&&<Link className="pfa-button pfa-admin-open" href="/portal">Open ERP →</Link>}</div>{error&&<p role="alert" className="pfa-error">{error}</p>}{checking&&<div className="pfa-panel">Verifying your account and permissions…</div>}{user&&<><div className="pfa-admin-info"><div><span>ACCOUNT</span><strong>{user.email}</strong></div><div><span>ROLE</span><strong>{user.role}</strong></div><div><span>ACCESS</span><strong>{allowed.length} workspace sections</strong></div></div><div className="pfa-admin-grid">{allowed.map(c=><Link key={c.name} href={c.href} className="pfa-panel"><span className="pfa-panel-kicker">MANAGEMENT</span><h2>{c.name}</h2><p>{c.desc}</p><span className="pfa-panel-link">Open workspace →</span></Link>)}</div></>}</main><footer className="pfa-bottom">Pinnacle Foils Limited <span>Authorized personnel only</span></footer></div>}
