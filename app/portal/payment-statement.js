// Payment statement: the bills a cheque settled (as laid out in the Company Ledger) and the cheque details, printed on A4 landscape.
const money=p=>(Number(p||0)/100).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
const day=d=>d?String(d).slice(0,10).split('-').reverse().join('/'):'';
const esc=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const kg=v=>Number(v||0).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2});
// lines: [{bill, paidPaisa, paidDate}] · payment: {date, reference, chequePaisa, aitPaisa}
export function statementHtml({company,payment,lines}){
 let tQty=0,tNet=0,tVat=0,tTotal=0,tPaid=0,tDue=0;
 const rows=lines.map(({bill:b,paidPaisa,paidDate},i)=>{
  const items=b.items||[];const product=items.map(x=>x.product).join(', ');const qty=items.reduce((s,x)=>s+Number(x.quantityKg||0),0);
  const rate=[...new Set(items.map(x=>x.rateTkPerKg))].join(', ');
  const prev=Number(b.paidPaisa||0)-Number(paidPaisa||0);// already paid before this payment
  const due=Number(b.totalPaisa||0)-Math.max(0,prev)-Number(paidPaisa||0);
  tQty+=qty;tNet+=Number(b.subtotalPaisa||0);tVat+=Number(b.vatPaisa||0);tTotal+=Number(b.totalPaisa||0);tPaid+=Number(paidPaisa||0);tDue+=due;
  return `<tr><td class="c">${i+1}</td><td class="c">${esc(b.billNo)}</td><td>${day(b.billDate)}</td><td>${day(b.challanDate)}</td><td>${esc(b.poNo)}</td><td class="p">${esc(product)}</td><td class="n">${kg(qty)}</td><td class="n">${esc(rate)}</td><td class="n">${money(b.subtotalPaisa)}</td><td class="n">${money(b.vatPaisa)}</td><td class="n">${money(b.totalPaisa)}</td><td class="n">${money(paidPaisa)}</td><td>${day(paidDate||payment.date)}</td><td class="n">${money(due)}</td></tr>`;
 }).join('');
 const total=Number(payment.chequePaisa||0)+Number(payment.aitPaisa||0);
 return `<!doctype html><html><head><meta charset="utf-8"><title>Payment statement - ${esc(company)}</title><style>
@page{size:A4 landscape;margin:10mm}*{box-sizing:border-box}body{font:11px/1.35 Arial,Helvetica,sans-serif;color:#000;margin:0}
h1{font-size:18px;margin:0}h2{font-size:13px;margin:14px 0 5px}.top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #000;padding-bottom:6px;margin-bottom:8px}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #000;padding:4px 5px;vertical-align:top}th{background:#e8e8e8;font-weight:700;text-align:center}
td.n{text-align:right;white-space:nowrap}td.c{text-align:center}td.p{min-width:120px}tfoot td{font-weight:700;background:#f2f2f2}
.chq{width:auto;min-width:60%}.chq th{text-align:left;width:34%}.chq td{text-align:right;font-weight:700}tr{page-break-inside:avoid}
.sign{display:flex;justify-content:space-between;margin-top:46px}.sign div{border-top:1px solid #000;padding-top:4px;min-width:170px;text-align:center}
</style></head><body>
<div class="top"><div><h1>Pinnacle Foils Limited</h1><div>Payment Statement</div></div><div style="text-align:right"><b>${esc(company)}</b><br>Date: ${day(payment.date)}</div></div>
<h2>Bills settled by this payment</h2>
<table><thead><tr><th>Sl.</th><th>Bill No</th><th>Date of Bill</th><th>Challan Date</th><th>PO No.</th><th>Product Name</th><th>Quantity</th><th>Unit Price</th><th>Net Value</th><th>15% Vat</th><th>Bill Amount</th><th>Paid Amount</th><th>Paid Date</th><th>Due Amount</th></tr></thead>
<tbody>${rows}</tbody><tfoot><tr><td colspan="6" style="text-align:right">Total (${lines.length} bill${lines.length===1?'':'s'})</td><td class="n">${kg(tQty)}</td><td></td><td class="n">${money(tNet)}</td><td class="n">${money(tVat)}</td><td class="n">${money(tTotal)}</td><td class="n">${money(tPaid)}</td><td></td><td class="n">${money(tDue)}</td></tr></tfoot></table>
<h2>Cheque details</h2>
<table class="chq"><tbody><tr><th>Cheque No. / Reference</th><td>${esc(payment.reference)||'&nbsp;'}</td></tr><tr><th>Cheque Date</th><td>${day(payment.date)}</td></tr><tr><th>Cheque Amount</th><td>${money(payment.chequePaisa)}</td></tr><tr><th>AIT</th><td>${money(payment.aitPaisa)}</td></tr><tr><th>Cheque + AIT</th><td>${money(total)}</td></tr></tbody></table>
<div class="sign"><div>Prepared by</div><div>Checked by</div><div>Authorised signature</div></div>
</body></html>`;
}
// Prints through a hidden frame (no pop-up needed); "Save as PDF" in the print dialog downloads it.
export function printStatement(data){
 const f=document.createElement('iframe');f.setAttribute('aria-hidden','true');f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0';
 document.body.appendChild(f);
 const d=f.contentDocument;d.open();d.write(statementHtml(data));d.close();
 const go=()=>{try{f.contentWindow.focus();f.contentWindow.print()}finally{setTimeout(()=>f.remove(),60000)}};
 if(d.readyState==='complete')setTimeout(go,150);else f.onload=()=>setTimeout(go,150);
}
