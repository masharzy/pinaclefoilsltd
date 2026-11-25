'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {a4PrintScale} from '@/lib/document-print.mjs';
import {printCssText} from '@/lib/print-css.mjs';
import {BillPrint,ChallanDocument} from './document-layout';

// Keeps the page exactly 210 x 297 mm and anchored at the top, as on paper.
const FRAME_RULES=`
html:has(.document-print),body:has(.document-print),html,body{margin:0!important;padding:0!important;width:210mm!important;height:297mm!important;min-height:0!important;overflow:hidden!important;background:#fff!important}
.portal-direct-print{position:absolute!important;left:0!important;top:0!important;width:100%!important;pointer-events:auto}
.invoice-paper.bill-layout.document-print,.challan-paper.document-print{zoom:1!important;transform:scale(var(--document-print-scale,1));transform-origin:top center}
`;

/** A4 page rendered with the print CSS. Used by Preview and by PDF download. */
export default function PageFrame({model,onReady,hidden=false,font,fontSize,fontCss=''}){
 const frameRef=useRef(null);
 const [root,setRoot]=useState(null);
 const srcDoc=useMemo(()=>'<!doctype html><html><head><meta charset="utf-8"><style>'+printCssText()+'</style><style>'+FRAME_RULES+'</style><style>'+fontCss+'</style></head><body><div id="pf-root" class="portal-direct-print"></div></body></html>',[fontCss]);
 const fit=useMemo(()=>hidden||typeof window==='undefined'?1:Math.min(1,(window.innerWidth-64)/794),[hidden]);
 useEffect(()=>{
  if(!root)return;
  let cancelled=false;
  const frames=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
  (async()=>{
   await root.ownerDocument.fonts?.ready;
   await frames();
   const article=root.querySelector('.document-print');
   if(cancelled||!article)return;
   // Measure as the print flow does: no top padding and no page-height minimum yet, scale 1.
   const keep=['padding-top','min-height','--document-print-scale'];
   article.style.setProperty('padding-top','0');
   article.style.setProperty('min-height','0');
   article.style.setProperty('--document-print-scale','1');
   await frames();
   const scale=a4PrintScale(article);
   keep.forEach(k=>article.style.removeProperty(k));
   article.style.setProperty('--document-print-scale',String(scale));
   await frames();
   if(!cancelled)onReady?.(frameRef.current);
  })();
  return()=>{cancelled=true};
 },[root,model,font,fontSize]);
 return <>
  <iframe ref={frameRef} title="A4 preview" srcDoc={srcDoc} className={hidden?'pf-page-frame pf-page-frame-hidden':'pf-page-frame'} style={hidden?undefined:{zoom:fit}} aria-hidden={hidden||undefined}
   onLoad={()=>setRoot(frameRef.current?.contentDocument?.getElementById('pf-root')||null)}/>
  {root&&createPortal(model.type==='challans'?<ChallanDocument {...model} font={font} fontSize={fontSize}/>:<BillPrint {...model} font={font} fontSize={fontSize}/>,root)}
 </>;
}
