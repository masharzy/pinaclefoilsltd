import test from 'node:test';
import assert from 'node:assert/strict';
import {challanDate,challanWeight,validChallanItems} from '../lib/challan-format.mjs';

test('printed challan follows sample date and kilogram conventions',()=>{
 assert.equal(challanDate('2026-07-27'),'27/07/2026');
 assert.equal(challanDate(''),'');
 assert.equal(challanWeight(95.48),'95.48 Kg.');
 assert.equal(challanWeight(100.65),'100.65 Kg.');
 assert.equal(challanWeight(null),'');
});

test('delivery line validation permits packing and batch, rejects invalid quantities',()=>{
 const good={product:'PM03202/V02 Kefuclav 500 FCT Blister Foil 178mm',quantityKg:95.48,grossWeightKg:100.65,packingDetails:'Box : 07 Reels',batchNo:'25/E/2026/01B'};
 assert.equal(validChallanItems([good]),true);
 assert.equal(validChallanItems([{...good,quantityKg:-4}]),false);
 assert.equal(validChallanItems([{...good,quantityKg:Infinity}]),false);
 assert.equal(validChallanItems([{...good,grossWeightKg:-1}]),false);
 assert.equal(validChallanItems([]),false);
});
