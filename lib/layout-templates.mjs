// The current bill and challan formats, as editable layouts. Millimetres on an A4 page.
import {ITEM_ROW} from './layout-render.mjs';
export const SAMPLE={
 bill:{billTitle:'Bill',clientName:'The IBN SINA Natural Medicine PLC.',address:'Tanin Center, 3, Asad Gate, Mirpur Road, Dhaka 1207.',billNo:'22728',billDate:'25/11/2026',challanNo:'26637',challanDate:'15/11/2026',orderNo:'INM/PO/26/02089',orderDate:'08/11/2026',grNo:'GR-4471',grDate:'18/11/2026',vatChallanNo:'810',vatChallanDate:'15/11/2026',vendorCode:'V-0192',takaInWords:'Fifty Three Thousand Five Hundred Forty Two Taka and Sixty Two Paisa Only.',subtotal:'46,558.80',vatAmount:'6,983.82',totalAmount:'53,542.62',vatPercent:'15'},
 challan:{clientName:'The IBN SINA Natural Medicine PLC.',address:'Tanin Center, 3, Asad Gate, Mirpur Road, Dhaka 1207.',challanNo:'26637',date:'15/11/2026',orderNo:'INM/PO/26/02089',orderDate:'08/11/2026',vatChallanNo:'810'}
};
export const SAMPLE_ROWS={
 bill:{billItems:[{sl:'1',product:'Alu Printed Foil- Garlistate 185 mm.',qty:'30.05',rate:'1,080.00',net:'32,454.00',vat:'4,868.10',gross:'37,322.10'},{sl:'2',product:'Alu Printed Foil- Zinc 200 mm.',qty:'13.06',rate:'1,080.00',net:'14,104.80',vat:'2,115.72',gross:'16,220.52'}]},
 challan:{challanItems:[{sl:'01.',product:'Alu Printed Foil- Garlistate 185 mm.',packing:'Box : 6',grossWt:'32.40 Kg.',batchNo:'2611A',qty:'30.05 Kg.'}]}
};
const b=t=>'<b>'+t+'</b>';
export function makeTemplate(type){
 let nid=1;
 const base=o=>({id:nid++,locked:0,...o});
 const T=(x,y,w,h,html,o={})=>base({type:'text',x,y,w,h,html,font:'',size:12,lh:1.28,color:'#171717',align:'left',valign:'top',bold:0,italic:0,underline:0,fill:'',bw:0,bc:'#171717',radius:0,pad:0,upper:0,...o});
 const L=(x,y,w)=>base({type:'line',x,y,w,h:.3,th:1,color:'#171717'});
 const TB=(x,y,w,o)=>{
  const rows=o.cells.length,cols=o.cells[0].length,rh=o.rh;
  return base({type:'table',x,y,w,h:rh.reduce((a,c)=>a+c,0),rows,cols,cw:o.cw,rh,cells:o.cells,ca:o.ca,head:o.head!==false?1:0,hfill:'',borders:'all',bw:1,bc:'#343434',pad:1.3,font:'',size:12,color:'#171717',bold:0,bind:o.bind||'',blankLines:o.bind?0:1});
 };
 const page={mt:38.1,mr:13,mb:18,ml:13,snap:true,grid:false,margins:true};
 let els;
 if(type==='challan'){
  const rows=[['SL NO.','PARTICULARS','QUANTITY'],ITEM_ROW.challanItems.slice(),...Array.from({length:7},()=>['','',''])];
  els=[
   T(77,38.1,56,11,'CHALLAN',{font:'Georgia',size:18,bold:1,align:'center',valign:'middle',bw:1,radius:999}),
   T(13,50.1,70,12,b('ORDER NO.:')+' {orderNo}<br>'+b('DATE:')+' {orderDate}'),
   T(133,50.1,64,12,b('CHALLAN NO:')+' {challanNo}<br>'+b('DATE:')+' {date}'),
   T(13,68,184,6,b('Name of Client:')+' '+b('{clientName}')),
   T(13,74,184,6,b('Address:')+' {address}'),
   T(13,80,184,6,b('Vat Challan No:')+' {vatChallanNo}'),
   TB(13,88,184,{cells:rows,cw:[10,71,19],rh:[8,...Array(8).fill(17)],ca:['center','left','right'],bind:'challanItems'}),
   T(13,240,184,6,'Received the above materials in good condition.'),
   L(13,268,48),T(13,269.5,48,6,'Received by'),
   L(149,268,48),T(149,269.5,48,6,'Authorized Signature')
  ];
 }else{
  const blank=()=>Array(7).fill('');
  const items=[['SL No.','Particulars','Quantity (KG)','Unit Price','Net Amount','VAT Amount ({vatPercent}%)','Gross Amount'],
   ITEM_ROW.billItems.slice(),...Array.from({length:7},blank)];
  els=[
   T(70,38.1,70,11,'{billTitle}',{font:'Georgia',size:23,bold:1,align:'center',valign:'middle',bw:1,radius:999,upper:1}),
   T(13,55,112,26,b('D. Challan No.:')+' {challanNo}<br>'+b('Challan Date:')+' {challanDate}<br>'+b('Order No.:')+' {orderNo}<br>'+b('Order Date:')+' {orderDate}<br>'+b('Vendor Code:')+' {vendorCode}'),
   T(133,55,64,26,b('Bill No.:')+' {billNo}<br>'+b('Bill Date:')+' {billDate}<br>'+b('GR No.:')+' {grNo}<br>'+b('GR Date:')+' {grDate}<br>'+b('VAT Challan No.:')+' {vatChallanNo}<br>'+b('VAT Challan Date:')+' {vatChallanDate}'),
   T(13,92,184,6,b('Name of Client:')+' '+b('{clientName}')),
   T(13,98,184,6,b('Address:')+' {address}'),
   TB(13,106,184,{cells:items,cw:[8,30,10,12,13,12,15],rh:[10,...Array(8).fill(8)],ca:['center','left','right','right','right','right','right'],bind:'billItems'}),
   TB(105,180,92,{cells:[['Total (Net Amount)','{subtotal}'],['Total VAT ({vatPercent}%)','{vatAmount}'],['Total Amount Including VAT ({vatPercent}%)','{totalAmount}']],cw:[70,30],rh:[7,7,7],ca:['right','right'],head:false}),
   T(13,205,184,8,b('Taka in words: {takaInWords}'),{size:14}),
   L(13,268,48),T(13,269.5,48,6,'Received by'),
   L(149,268,48),T(149,269.5,48,6,'Authorised Signature')
  ];
 }
 return {page,els,nid};
}
