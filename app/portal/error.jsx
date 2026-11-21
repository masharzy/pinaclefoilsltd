'use client';
import {useEffect} from 'react';
import {api} from '@/lib/firebase-client';
export default function PortalError({error,reset}){
 useEffect(()=>{
  console.error('Portal render error',error);
  api('/client-errors',{method:'POST',body:JSON.stringify({screen:'portal',kind:'route',message:String(error?.message||'Page failed').slice(0,280)})}).catch(()=>{});
 },[error]);
 return <main style={{minHeight:'100vh',background:'#EDEFF1',color:'#0D1117',fontFamily:'system-ui',padding:'min(12vh,100px) 24px'}}>
  <div style={{maxWidth:520,margin:'auto'}}><h1>This page could not be displayed</h1>
   <p>The error was reported. No financial records were changed by this page failure.</p>
   <button type="button" style={{background:'#0D1117',color:'white',padding:'13px 24px',border:0,marginRight:12}} onClick={reset}>Try again</button>
   <a href="/portal" style={{color:'#1F3FBF'}}>Return to Portal</a>
  </div>
 </main>;
}
