// Shrinks scans and photos in the browser before they are uploaded to Google Drive.
// Pages keep the same size and stay readable; only the file gets smaller. If anything goes wrong the original file is uploaded untouched.
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
const MIN_PDF_BYTES=300_000,MIN_IMAGE_BYTES=150_000,MAX_PAGES=40,PDF_EDGE=1800,IMAGE_EDGE=2000,QUALITY=0.7;
export const formatBytes=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const extOf=name=>String(name||'').split('.').pop().toLowerCase();
function loadScript(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.async=true;s.onload=resolve;s.onerror=()=>reject(new Error('script'));document.head.appendChild(s)})}
let pdfjsReady=null;
function pdfjs(){
 if(!pdfjsReady)pdfjsReady=(async()=>{
  await loadScript(PDFJS+'pdf.min.js');
  await loadScript(PDFJS+'pdf.worker.min.js').catch(()=>{});
  window.pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+'pdf.worker.min.js';
  return window.pdfjsLib;
 })().catch(e=>{pdfjsReady=null;throw e});
 return pdfjsReady;
}
const canvasBlob=(canvas,type,q)=>new Promise(r=>canvas.toBlob(r,type,q));
async function compressImage(file){
 const url=URL.createObjectURL(file);
 try{
  const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});
  const k=Math.min(1,IMAGE_EDGE/Math.max(img.naturalWidth,img.naturalHeight));
  const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);
  const blob=await canvasBlob(c,'image/jpeg',QUALITY);
  return blob&&new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'});
 }finally{URL.revokeObjectURL(url)}
}
async function compressPdf(file){
 const lib=await pdfjs();
 const pdf=await lib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
 if(pdf.numPages>MAX_PAGES)return null;
 const {jsPDF}=await import('jspdf');
 let out=null;
 for(let n=1;n<=pdf.numPages;n++){
  const page=await pdf.getPage(n);
  const base=page.getViewport({scale:1});
  const view=page.getViewport({scale:Math.min(3,PDF_EDGE/Math.max(base.width,base.height))});
  const c=document.createElement('canvas');c.width=Math.round(view.width);c.height=Math.round(view.height);
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
  await page.render({canvasContext:g,viewport:view}).promise;
  const data=c.toDataURL('image/jpeg',QUALITY);
  const orient=base.width>base.height?'l':'p';
  if(!out)out=new jsPDF({unit:'pt',format:[base.width,base.height],orientation:orient,compress:true});
  else out.addPage([base.width,base.height],orient);
  out.addImage(data,'JPEG',0,0,base.width,base.height,undefined,'FAST');
  c.width=c.height=0;
 }
 return out&&new File([out.output('blob')],file.name,{type:'application/pdf'});
}
// Returns {file,before,after,compressed}. Never throws: on any problem the original file comes back.
export async function compressForUpload(file){
 const before=file.size,ext=extOf(file.name),same={file,before,after:before,compressed:false};
 try{
  let result=null;
  if(ext==='pdf'&&before>=MIN_PDF_BYTES)result=await compressPdf(file);
  else if(['png','jpg','jpeg','webp'].includes(ext)&&before>=MIN_IMAGE_BYTES)result=await compressImage(file);
  if(result&&result.size>0&&result.size<before*0.85)return {file:result,before,after:result.size,compressed:true};
 }catch{}
 return same;
}
