import test from 'node:test';
import assert from 'node:assert/strict';
import {evalQty,qtyFields} from '../lib/order-expr.js';
test('plain numbers and sums',()=>{assert.equal(evalQty('245'),245);assert.equal(evalQty('50+150+400'),600);assert.equal(evalQty('1,265'),1265);assert.equal(evalQty('7663.1'),7663.1);assert.equal(evalQty('(10+5)*2'),30)});
test('rejects anything that is not arithmetic',()=>{for(const b of ['abc','1+','alert(1)','1;2','','2**3x',null])assert.equal(evalQty(b),null)});
test('expr kept only for sums',()=>{assert.deepEqual(qtyFields('600'),{qty:600,expr:''});assert.deepEqual(qtyFields('50 + 150'),{qty:200,expr:'50+150'});assert.equal(qtyFields('x'),null)});
