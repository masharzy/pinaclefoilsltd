import test from 'node:test';import assert from 'node:assert/strict';
import {dhakaYear,yearList} from '../app/portal/year-utils.js';
test('year lists run to next year and keep the selected year',()=>{
 const y=dhakaYear();const l=yearList(2025,y);
 assert.equal(l[0],2025);assert.equal(l.at(-1),y+1);
 assert.ok(yearList(2024,y+5).includes(y+5));assert.ok(yearList(2025,2020).includes(2020));
});
