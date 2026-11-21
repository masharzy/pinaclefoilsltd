'use client';
import {useEffect} from 'react';

export default function PinnacleV8Runtime({scriptCode,nonce}){
  useEffect(()=>{
    let cancelled=false;
    let added=null;
    const execute=()=>{
      if(cancelled || !document.getElementById('gl')) return;
      added=document.createElement('script');
      if(nonce)added.nonce=nonce;
      added.dataset.pinnacleV8='runtime';
      added.textContent=scriptCode;
      document.body.appendChild(added);
    };
    if(window.THREE){execute();}
    else {
      const external=document.createElement('script');
      if(nonce)external.nonce=nonce;
      external.src='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
      external.async=true;
      external.dataset.pinnacleV8='three';
      external.onload=execute;
      external.onerror=()=>{document.querySelectorAll('.rv').forEach(el=>el.classList.add('in'))};
      document.body.appendChild(external);
      added=external;
    }
    return ()=>{cancelled=true;added?.remove();};
  },[scriptCode,nonce]);
  return null;
}
