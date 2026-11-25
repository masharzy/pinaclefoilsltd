// Prints or makes a PDF of a layout in its own clean page, so no other style of the app can change it.
// The editor's Print / PDF and the Bills / Challans pages all use this, so they come out the same.
import {layoutPageHtml} from './layout-render.mjs';

const BASE_CSS='@page{size:A4 portrait;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}'+
 'body{width:210mm;height:297mm;overflow:hidden;-webkit-print-color-adjust:exact;print-color-adjust:exact}'+
 '.layout-paper{position:relative;width:210mm;height:296.6mm;overflow:hidden;background:#fff;color:#171717;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.28}'+
 '.layout-paper table{border-collapse:collapse;table-layout:fixed;width:100%}.layout-paper td{vertical-align:middle;overflow-wrap:anywhere}.layout-paper img{max-width:none}';

export function layoutDocumentHtml(layout,data,fontCss=''){
 return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Print</title><style>'+BASE_CSS+'</style><style>'+fontCss+'</style></head><body><article class="layout-paper document-print" data-layout-doc="1">'+layoutPageHtml(layout,data)+'</article></body></html>';
}

function makeFrame(html){
 const frame=document.createElement('iframe');
 frame.setAttribute('aria-hidden','true');
 frame.style.cssText='position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;background:#fff';
 document.body.appendChild(frame);
 return new Promise((resolve,reject)=>{
  frame.onload=async()=>{
   try{
    const doc=frame.contentDocument;
    await doc.fonts?.ready;
    await Promise.allSettled(Array.from(doc.images).map(img=>img.decode?.()));
    resolve(frame);
   }catch(error){reject(error)}
  };
  frame.srcdoc=html;
 });
}

export async function printLayout(layout,data,fontCss){
 const frame=await makeFrame(layoutDocumentHtml(layout,data,fontCss));
 const win=frame.contentWindow;
 const cleanup=()=>setTimeout(()=>frame.remove(),1000);
 win.addEventListener('afterprint',cleanup,{once:true});
 win.focus();
 win.print();
 setTimeout(()=>{if(frame.isConnected)frame.remove()},120000);
}

export async function layoutPdf(layout,data,fontCss,fileName){
 const frame=await makeFrame(layoutDocumentHtml(layout,data,fontCss));
 try{const {frameToPdf}=await import('./document-pdf.mjs');await frameToPdf(frame,fileName)}
 finally{frame.remove()}
}
