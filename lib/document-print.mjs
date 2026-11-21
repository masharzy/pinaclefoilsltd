export const MAX_DOCUMENT_PRODUCTS=8;

export async function printA4Document(article,shouldPrint=()=>true){
 if(!article)throw new Error('Document is not ready to print.');
 const images=Array.from(article.querySelectorAll('img'));
 await Promise.allSettled([document.fonts?.ready,...images.map(image=>image.decode?.())]);
 if(!shouldPrint())return;
 // A4 is 297 mm tall. Reserve 26 mm for page margins and 2 mm for rounding.
 const pageHeight=269*96/25.4;
 const scale=Math.min(1,pageHeight/Math.max(1,article.scrollHeight));
 article.style.setProperty('--document-print-scale',String(scale));
 window.print();
}
