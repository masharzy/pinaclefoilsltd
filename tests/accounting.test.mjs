import test from 'node:test';import assert from 'node:assert/strict';
import {calculateBill,closingBalance,ledgerForCompany} from '../lib/accounting.mjs';
test('15% VAT and net/wastage quantities match Bill Entry Excel',()=>{
 const b=calculateBill([{product:'Foil',quantityKg:10,wastageKg:2,rateTkPerKg:100}],15);
 assert.equal(b.subtotalPaisa,100000);assert.equal(b.vatPaisa,15000);assert.equal(b.totalPaisa,115000);assert.equal(b.grandQuantityKg,12);
});
test('old + new - cheque - AIT - reject + cylinder',()=>{
 assert.equal(closingBalance(1150087691,194507688,478970700,21771400,0,0),843853279);
});
test('company ledger creates running balance',()=>{
 const c={id:'c',openingDate:'2026-01-01',openingPaisa:5000};
 const bills=[{companyId:'c',status:'posted',postingDate:'2026-02-05',billNo:'123',totalPaisa:5000}];
 const payments=[{companyId:'c',date:'2026-02-10',chequePaisa:3000,aitPaisa:500,rejectPaisa:0,cylinderPaisa:0}];
 const l=ledgerForCompany(c,bills,payments,'2026-12-31');assert.equal(l.closingPaisa,6500);assert.equal(l.lines.length,2);
});
