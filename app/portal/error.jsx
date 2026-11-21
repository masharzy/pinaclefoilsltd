'use client';
import {useEffect} from 'react';
export default function PortalError({error,reset}){
 useEffect(()=>{console.error('Portal rendering error',error?.message||'unknown')},[error]);
 return <main style={{minHeight:'100vh',background:'#EDEFF1',color:'#0D1117',fontFamily:'system-ui',padding:'min(12vh,100px) 24px'}}><div style={{maxWidth:520,margin:'auto'}}><p style={{fontWeight:700,fontSize:12,letterSpacing:2}}>PRIVATE WORKSPACE</p><h1 style={{fontSize:36,margin:'12px 0'}}>Something went wrong</h1><p>We could not display this section. Your saved records have not been changed.</p><button style={{background:'#0D1117',color:'white',padding:'13px 24px',border:0,marginRight:12}} onClick={reset}>Try again</button><a href="/portal" style={{color:'#1F3FBF'}}>Return to Dashboard</a></div></main>
}