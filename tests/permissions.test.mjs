import test from 'node:test';
import assert from 'node:assert/strict';
import {can,canReport,ROLE_PRESETS,PERMISSIONS,REPORT_ACCESS} from '../lib/permissions.js';
test('owner accesses all menus',()=>{assert.ok(can({active:true,role:'owner'},'staff.manage'));assert.ok(canReport({active:true,role:'owner'},'companywise'))});
test('custom staff cannot grant admin-only access',()=>{assert.ok(ROLE_PRESETS.staff.includes('challans.read'));assert.ok(ROLE_PRESETS.staff.includes('outstanding.read'));assert.ok(!ROLE_PRESETS.staff.includes('staff.manage'));assert.ok(!ROLE_PRESETS.staff.includes('backups.manage'));assert.ok(!ROLE_PRESETS.staff.includes('reports.read'))});
test('reports can be granted individually',()=>{const s={active:true,role:'staff',permissions:['outstanding.read']};assert.equal(canReport(s,'outstanding'),true);assert.equal(canReport(s,'outstanding-detail'),true);assert.equal(canReport(s,'companywise'),false);assert.equal(canReport(s,'bill-entry'),false)});
test('inactive users lose access',()=>{assert.equal(can({active:false,role:'owner'},'staff.manage'),false)});
test('legacy report permission remains compatible',()=>{assert.equal(canReport({active:true,role:'accounts',permissions:['reports.read']},'companywise'),true)});
test('report types all have a permission',()=>{assert.deepEqual(Object.keys(REPORT_ACCESS).sort(),['bill-entry','companywise','outstanding','outstanding-detail'].sort());assert.ok(PERMISSIONS.includes('staff.manage'))});
test('factory staff can create and print but never edit, post or upload',()=>{
 const factory={active:true,role:'factory',permissions:ROLE_PRESETS.factory};
 for(const p of ['bills.read','bills.create','challans.read','challans.create'])assert.equal(can(factory,p),true);
 for(const p of ['bills.write','bills.post','challans.write','documents.write','documents.read','settings.manage','payments.read'])assert.equal(can(factory,p),false);
 assert.ok(PERMISSIONS.includes('bills.create')&&PERMISSIONS.includes('challans.create'));
});
test('only owner and admin can delete bills permanently',async()=>{
 const {canDeleteBills}=await import('../lib/permissions.js');
 assert.ok(canDeleteBills({active:true,role:'owner'})&&canDeleteBills({active:true,role:'admin',permissions:[]}));
 for(const role of ['manager','billing','accounts','viewer','factory','staff'])assert.ok(!canDeleteBills({active:true,role,permissions:PERMISSIONS}),role);
 assert.ok(!canDeleteBills({active:false,role:'admin'}));
});
