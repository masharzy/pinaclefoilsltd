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
