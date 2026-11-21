export const MAX_DOCUMENT_PRODUCTS=8;

export async function printA4Document(article,shouldPrint=()=>true){
 if(!article)throw new Error('Document is not ready to print.');
 const images=Array.from(article.querySelectorAll('img'));
 await Promise.allSettled([document.fonts?.ready,...images.map(image=>image.decode?.())]);
 if(!shouldPrint())return;
 const isBill=article.classList.contains('bill-layout');
 const topMarginMm=isBill?50.8:63.5;
 const pageHeight=(297-topMarginMm-13-2)*96/25.4;
 const fixedSignatureGap=isBill?1.5*96:0;
 const scale=Math.min(1,(pageHeight-fixedSignatureGap)/Math.max(1,article.scrollHeight-fixedSignatureGap));
 article.style.setProperty('--document-print-scale',String(scale));
 window.print();
}
