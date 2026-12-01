import test from 'node:test';import assert from 'node:assert/strict';
import {sanitizeHtml,fillTokens,sanitizeLayout,layoutPageHtml} from '../lib/layout-render.mjs';
import {makeTemplate} from '../lib/layout-templates.mjs';
import {layoutValues,layoutRows} from '../lib/layout-data.mjs';
test('sanitize strips scripts, handlers and unsafe styles',()=>{
 const out=sanitizeHtml('<b onclick="x()">a</b><script>alert(1)</script><img src=x onerror=1><span style="font-size:20px;background:url(x);color:#f00">b</span> <b');
 assert.ok(!/script|onclick|onerror|img|url/.test(out),out);
 assert.ok(out.includes('font-size:20px')&&out.includes('color:#f00'));
 assert.ok(!out.includes('<b'+'<')); assert.ok(out.endsWith('&lt;b'));
});
test('empty optional lines are dropped and values escaped',()=>{
 const html='<b>GR No.:</b> {grNo}<br>Bill {billNo}<br>Static';
 assert.equal(fillTokens(html,{grNo:'',billNo:'<1>'}),'Bill &lt;1&gt;<br>Static');
});
test('templates validate and fill with real data',()=>{
 for(const type of ['bill','challan']){
  const t=makeTemplate(type);
  const clean=sanitizeLayout(t);
  assert.equal(clean.els.length,t.els.length);
 }
 const rec={billNo:'7',billDate:'2026-11-25',totalPaisa:5354262,subtotalPaisa:4655880,vatPaisa:698382,vatPercent:15,items:[{product:'Foil <A>',quantityKg:2,rateTkPerKg:10,amountPaisa:2000}],grnNo:''};
 const html=layoutPageHtml(sanitizeLayout(makeTemplate('bill')),{values:layoutValues('bills',rec,{name:'ACME',address:'Dhaka'}),rows:layoutRows('bills',rec)});
 assert.ok(html.includes('25/11/2026')&&html.includes('ACME')&&html.includes('Foil &lt;A&gt;'));
 assert.ok(!html.includes('GR No.'));
 assert.ok(html.includes('Fifty Three Thousand Five Hundred Forty Two Taka and Sixty Two Paisa Only.'));
});
test('invalid layouts are rejected',()=>{
 assert.throws(()=>sanitizeLayout({els:[{type:'image',src:'javascript:alert(1)'}]}));
 assert.throws(()=>sanitizeLayout({els:[{type:'weird'}]}));
});
import {highlightTokens,stripHighlight} from '../lib/layout-render.mjs';
test('fields show their value while designing and are saved back as fields',()=>{
 const html='<b>Name:</b> {clientName} and {grNo}';
 const shown=highlightTokens(html,{clientName:'A & B <Co>',grNo:''});
 assert.ok(shown.includes('A &amp; B &lt;Co&gt;')&&shown.includes('{grNo}'));
 const edited='<span style="font-size:20px">'+shown+'</span>';
 assert.equal(stripHighlight(edited),'<span style="font-size:20px"><b>Name:</b> {clientName} and {grNo}</span>');
});
test('challan item row: Box and Gross Wt halves, empty parts dropped, old layouts migrated',()=>{
 const t=makeTemplate('challan');
 t.els.find(e=>e.bind).cells[1]=['01.','old text','1 Kg.'];
 const L=sanitizeLayout(t);
 assert.ok(L.els.find(e=>e.bind).cells[1][1].includes('{grossWt}'));
 const rec={items:[{product:'Foil',packingDetails:'01',grossWeightKg:5,quantityKg:5},{product:'Foil 2',grossWeightKg:3,quantityKg:3}]};
 const html=layoutPageHtml(L,{values:layoutValues('challans',rec,{name:'X'}),rows:layoutRows('challans',rec)});
 assert.ok(html.includes('Box : 01')&&html.includes('Gross Wt : 5.00 Kg.')&&html.includes('Gross Wt : 3.00 Kg.'));
 assert.ok(!html.includes('Batch No.'));
 assert.ok(html.includes('grid-template-columns:1fr 1fr'));
});
import {ledgerForCompany,closingBalance} from '../lib/accounting.mjs';
test('outstanding: cylinder bills add their unpaid part, matching the workbook formula',()=>{
 const co={id:'c',openingPaisa:38597944,openingDate:'2026-01-01'};
 const bills=[{companyId:'c',status:'handed',postingDate:'2026-09-15',totalPaisa:2880060,billNo:'22429'}];
 const pays=[{companyId:'c',date:'2026-09-16',chequePaisa:13388960,aitPaisa:358632}];
 const cyl=[{companyId:'c',date:'2026-09-20',amountPaisa:6000000,paymentPaisa:1200000}];
 const l=ledgerForCompany(co,bills,pays,'2026-09-30',cyl);
 assert.equal(l.closingPaisa,closingBalance(38597944,2880060,13388960,358632,0,4800000));
 assert.equal(l.closingPaisa,27730412+4800000);
});
test('a printed challan has 5 product rows (8 from the 6th product), no lines between blank rows, and the text below moves up',()=>{
 const lay=sanitizeLayout(makeTemplate('challan'));
 // an older saved layout that still draws lines between blank rows
 lay.els.forEach(e=>{if(e.type==='table')e.blankLines=1});
 const mk=n=>({challanNo:'1',date:'2026-12-01',items:Array.from({length:n},(_,i)=>({product:'P'+i,quantityKg:1}))});
 const page=n=>layoutPageHtml(sanitizeLayout(JSON.parse(JSON.stringify(lay))),{values:layoutValues('challans',mk(n),{name:'ACME'}),rows:layoutRows('challans',mk(n))});
 const trs=h=>(h.match(/<tr /g)||[]).length;
 assert.equal(trs(page(1)),1+5);assert.equal(trs(page(5)),1+5);assert.equal(trs(page(6)),1+8);assert.equal(trs(page(8)),1+8);
 const one=page(1);
 assert.ok(/<td data-r="3"[^>]*border-top:0;border-bottom:0;/.test(one),'blank rows have no lines');
 assert.ok(/<td data-r="1"[^>]*border-bottom:0;/.test(one),'no line under the only product');
 const top=h=>{const i=h.indexOf('Received the above');return Number([...h.slice(0,i).matchAll(/top:([\d.]+)mm/g)].pop()[1])};
 assert.ok(top(page(8))-top(one)>=50,'Received text moves up by 3 rows when there are 5 rows');
});
