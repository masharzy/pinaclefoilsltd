import test from 'node:test';
import assert from 'node:assert/strict';
import {COMPANY} from '../lib/company.js';
test('registered company identity supplied from screenshot is not a placeholder',()=>{
 assert.equal(COMPANY.companyName,'Pinnacle Foils Limited');
 assert.equal(COMPANY.industry,'Printing & Packaging');
 assert.ok(COMPANY.officeAddress.includes('Turag'));
 assert.equal(COMPANY.email,'');
});
