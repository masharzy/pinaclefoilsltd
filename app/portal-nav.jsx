'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {onAuthStateChanged} from 'firebase/auth';
import {firebaseClient} from '@/lib/firebase-client';
import {readAccountSnapshot} from '@/lib/portal-performance.mjs';

// Navigation is a hint only; private API endpoints remain server-authorized.
let status=null;
let started=false;
const listeners=new Set();
function notify(next){status=next;for(const set of listeners)set(next)}
function start(){
 if(started||typeof window==='undefined')return;
 started=true;
 const s=readAccountSnapshot(window.sessionStorage);
 if(s?.user?.active)notify(true);
 try{
   onAuthStateChanged(firebaseClient().auth,async user=>{
     if(user){notify(true);return}
     try{
       const controller=new AbortController();
       const timer=setTimeout(()=>controller.abort(),6000);
       const r=await fetch('/api/session',{credentials:'same-origin',cache:'no-store',signal:controller.signal});
       clearTimeout(timer);
       notify(r.ok);
     }catch{notify(false)}
   },()=>notify(false));
 }catch{notify(false)}
}
export function usePortalNavigation(){
 const [active,setActive]=useState(status);
 useEffect(()=>{listeners.add(setActive);start();if(status!==null)setActive(status);return()=>listeners.delete(setActive)},[]);
 return active;
}
export default function PortalNavLink({className='',portalLabel='Portal',loginLabel='Staff Login',...rest}){
 const active=usePortalNavigation();
 return <Link {...rest} className={className} href={active?'/portal':'/login'}>{active?portalLabel:loginLabel}</Link>;
}
export function HomePortalNav(){
 const active=usePortalNavigation();
 useEffect(()=>{
   document.querySelectorAll('a.staff[href],a[data-staff-portal],a[href="/login"]').forEach(a=>{
     a.setAttribute('href',active?'/portal':'/login');
     a.textContent=active?'Portal':'Staff Login';
   });
 },[active]);
 return null;
}
