// Client-side A4 PDF of the page frame (the same render that Print uses). Libraries load on demand.
export function documentFileName(type,record){
 const number=String(type==='challans'?record?.challanNo:record?.billNo??'').replace(/[^a-zA-Z0-9_-]/g,'');
 return (type==='challans'?'Challan':'Bill')+(number?'-'+number:'')+'.pdf';
}

export async function frameToPdf(frame,fileName){
 const doc=frame?.contentDocument;
 if(!doc?.body)throw new Error('Document is not ready.');
 await doc.fonts?.ready;
 const [{default:html2canvas},{jsPDF}]=await Promise.all([import('html2canvas'),import('jspdf')]);
 const page=doc.body;
 const canvas=await html2canvas(page,{scale:3,backgroundColor:'#ffffff',useCORS:true,logging:false,width:page.offsetWidth,height:page.offsetHeight,windowWidth:page.offsetWidth,windowHeight:page.offsetHeight});
 const pdf=new jsPDF({unit:'mm',format:'a4',orientation:'portrait'});
 pdf.addImage(canvas.toDataURL('image/png'),'PNG',0,0,210,297,undefined,'FAST');
 pdf.save(fileName);
}
