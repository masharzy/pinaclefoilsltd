export const MAX_DOCUMENT_PRODUCTS=8;

export async function printA4Document(article,shouldPrint=()=>true){
 if(!article)throw new Error('Document is not ready to print.');
 const images=Array.from(article.querySelectorAll('img'));
 await Promise.allSettled([document.fonts?.ready,...images.map(image=>image.decode?.())]);
 if(!shouldPrint())return;
 // A4 minus the 63.5 mm letterhead, 13 mm bottom margin, and 2 mm rounding allowance.
 const pageHeight=218.5*96/25.4;
 const scale=Math.min(1,pageHeight/Math.max(1,article.scrollHeight));
 article.style.setProperty('--document-print-scale',String(scale));
 window.print();
}
