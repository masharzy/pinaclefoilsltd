// Client-side A4 PDF of a rendered bill/challan. Libraries are loaded only when a PDF is requested.
export function documentFileName(type,record){
 const number=String(type==='challans'?record?.challanNo:record?.billNo??'').replace(/[^a-zA-Z0-9_-]/g,'');
 return (type==='challans'?'Challan':'Bill')+(number?'-'+number:'')+'.pdf';
}

export async function documentToPdf(article,fileName){
 if(!article)throw new Error('Document is not ready.');
 await Promise.allSettled([document.fonts?.ready,...Array.from(article.querySelectorAll('img')).map(image=>image.decode?.())]);
 const [{default:html2canvas},{jsPDF}]=await Promise.all([import('html2canvas'),import('jspdf')]);
 const canvas=await html2canvas(article,{scale:2.5,backgroundColor:'#ffffff',useCORS:true,logging:false});
 const pdf=new jsPDF({unit:'mm',format:'a4',orientation:'portrait'});
 const pageWidth=210,pageHeight=297,margin=10;
 let width=pageWidth-margin*2;
 let height=canvas.height/canvas.width*width;
 const maxHeight=pageHeight-margin*2;
 if(height>maxHeight){width=width*maxHeight/height;height=maxHeight}
 pdf.addImage(canvas.toDataURL('image/png'),'PNG',(pageWidth-width)/2,margin,width,height,undefined,'FAST');
 pdf.save(fileName);
}
