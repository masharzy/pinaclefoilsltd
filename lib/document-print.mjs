export const MAX_DOCUMENT_PRODUCTS=8;

export async function printA4Document(article,shouldPrint=()=>true){
 if(!article)throw new Error('Document is not ready to print.');
 const images=Array.from(article.querySelectorAll('img'));
 await Promise.allSettled([document.fonts?.ready,...images.map(image=>image.decode?.())]);
 if(!shouldPrint())return;
 article.style.setProperty('--document-print-scale',String(a4PrintScale(article)));
 window.print();
}

/** Shrink factor that makes the document fit one A4 page. Print, preview and PDF all use this. */
export function a4PrintScale(article){
 if(article.dataset?.layoutDoc)return 1;
 const isBill=article.classList.contains('bill-layout');
 const topMarginMm=38.1;
 const pageHeight=(297-topMarginMm-18)*96/25.4;
 const fixedSignatureGap=isBill?1.5*96:0;
 return Math.min(1,(pageHeight-fixedSignatureGap)/Math.max(1,article.scrollHeight-fixedSignatureGap));
}
