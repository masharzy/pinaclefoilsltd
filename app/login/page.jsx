'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {GoogleAuthProvider,onAuthStateChanged,signInWithPopup,signInWithRedirect,signOut} from 'firebase/auth';
import {firebaseClient,api,setPersistence,browserLocalPersistence} from '@/lib/firebase-client';
import {writeAccountSnapshot,clearAccountSnapshot,readAccountSnapshot} from '@/lib/portal-performance.mjs';
import '../pf-auth.css';
export default function Login(){
 const router=useRouter();
 const[checking,setChecking]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let active=true;let unsubscribe=()=>{};const fallback=setTimeout(()=>{if(active)setChecking(false)},8000);try{const {auth}=firebaseClient();unsubscribe=onAuthStateChanged(auth,async u=>{if(!active)return;if(!u){
   // Firebase may be temporarily unavailable while a valid HttpOnly session still exists.
   try{const response=await fetch('/api/session',{credentials:'same-origin',cache:'no-store'});
     if(response.ok){const data=await response.json();if(active&&data.user){writeAccountSnapshot(window.sessionStorage,data.user);router.replace('/portal');return}}
   }catch{}
   if(active)setChecking(false);return
  }
  const prior=readAccountSnapshot(window.sessionStorage);
  if(prior?.user?.uid===u.uid&&prior.user.active===true){
    // Visual navigation only; the Portal still enforces server-side permissions.
    router.replace('/portal');
    return;
  }
  try{
   const result=await api('/me');
   if(!active)return;
   writeAccountSnapshot(window.sessionStorage,result.user);
   // Session establishment is best-effort and does not delay entering the workspace.
   await api('/session',{method:'POST'}).catch(()=>{});
   router.replace('/portal')
  }
  catch(e){clearAccountSnapshot(window.sessionStorage);await signOut(auth).catch(()=>{});if(active){setChecking(false);setBusy(false);setError(e.message==='Staff access not granted'?'This account has not been approved for staff access.':'Access denied: '+e.message)}}},e=>{if(active){setError(e.message);setChecking(false)}})}
 catch(e){setError(e.message);setChecking(false)}return()=>{active=false;clearTimeout(fallback);unsubscribe()}},[]);
 async function login(){setBusy(true);setError('');try{const{auth}=firebaseClient();await setPersistence(auth,browserLocalPersistence);const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});try{await signInWithPopup(auth,p)}catch(e){if(['auth/popup-blocked','auth/operation-not-supported-in-this-environment'].includes(e.code)){await signInWithRedirect(auth,p);return}throw e}}
 catch(e){setError(e.code==='auth/unauthorized-domain'?'Add this domain to Firebase Authentication authorized domains.':e.code==='auth/operation-not-allowed'?'Enable Google as a sign-in provider in Firebase.':e.code==='auth/popup-closed-by-user'?'The Google sign-in window closed before completion. Please try again and finish Google account selection. On mobile, open this page directly in Chrome and allow popups.':e.message);setBusy(false)}}
 if(checking)return <main className="pfa" style={{minHeight:'100vh',display:'grid',placeItems:'center',background:'#EDEFF1',color:'#0D1117'}}><div role="status">Opening your workspace…</div></main>;
 return <div className="pfa"><header className="pfa-top"><Link href="/" className="pfa-brand"><span className="pfa-mark"/>Pinnacle Foils</Link><Link href="/" className="pfa-return">Back to website</Link></header><main className="pfa-login"><div className="pfa-box"><div className="pfa-label">STAFF ACCESS / PINNACLE FOILS LIMITED</div><h1>Staff Login</h1><p>Sign in with your approved work account. Sign in using your approved Google account to continue to your workspace.</p><div className="pfa-rule"/><button type="button" disabled={busy||checking} className="pfa-button" onClick={login}><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.31 5.48-4.88 7.18l7.73 6C44.3 38.05 46.98 31.91 46.98 24.55Z"/><path fill="#FBBC05" d="M10.53 28.59A14.42 14.42 0 0 1 9.75 24c0-1.6.27-3.14.76-4.59l-7.98-6.2A24 24 0 0 0 0 24c0 3.86.92 7.51 2.56 10.78l7.97-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.8l-7.73-6c-2.15 1.45-4.91 2.3-8.17 2.3-6.27 0-11.58-4.22-13.47-9.91l-7.98 6.2C6.51 42.62 14.62 48 24 48Z"/></svg><span>{busy||checking?'Checking account…':'Continue with Google'}</span><span aria-hidden="true">→</span></button>{error&&<p className="pfa-error" role="alert">{error}</p>}<div className="pfa-secure"><svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" fill="none"><rect x="4" y="10" width="16" height="11"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><div><strong>Secure staff workspace</strong><span>Your permissions are managed by your organization.</span></div></div></div></main><footer className="pfa-bottom">© {new Date().getFullYear()} Pinnacle Foils Limited <span>Private administration</span></footer></div>
}