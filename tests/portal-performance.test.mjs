import test from 'node:test';
import assert from 'node:assert/strict';
import {ACCOUNT_CACHE_KEY,ACCOUNT_TTL,SCREEN_CACHE_KEY,readAccountSnapshot,writeAccountSnapshot,clearAccountSnapshot,preferredScreen,SCREEN_RESOURCES,screenAllowed} from '../lib/portal-performance.mjs';
function storage(){const m=new Map();return {getItem:x=>m.get(x)??null,setItem:(x,v)=>m.set(x,v),removeItem:x=>m.delete(x)}}
const staff={uid:'uid123',role:'staff',active:true,permissions:['challans.read'],name:'Tester',email:'test@example.com'};
test('account snapshot requires matching identity and short TTL',()=>{const s=storage();writeAccountSnapshot(s,staff,100000);assert.equal(readAccountSnapshot(s,100000+ACCOUNT_TTL-1)?.user.uid,'uid123');assert.equal(readAccountSnapshot(s,100000+ACCOUNT_TTL+1),null)});
test('snapshot contains no token or document records',()=>{const s=storage();writeAccountSnapshot(s,{...staff,idToken:'secret',records:[1]},Date.now());assert.equal(s.getItem(ACCOUNT_CACHE_KEY).includes('secret'),false);assert.equal(s.getItem(ACCOUNT_CACHE_KEY).includes('records'),false)});
test('remembered menu must still match permissions',()=>{const s=storage();s.setItem(SCREEN_CACHE_KEY,'Settings');assert.equal(preferredScreen(s,staff,['Challans','Settings']),'Challans');s.setItem(SCREEN_CACHE_KEY,'Challans');assert.equal(preferredScreen(s,staff,['Challans','Settings']),'Challans')});
test('no stale identity on logout',()=>{const s=storage();writeAccountSnapshot(s,staff);s.setItem(SCREEN_CACHE_KEY,'Challans');clearAccountSnapshot(s);assert.equal(readAccountSnapshot(s),null);assert.equal(s.getItem(SCREEN_CACHE_KEY),null)});
test('initial dashboard loads only relevant data',()=>{assert.deepEqual(SCREEN_RESOURCES.Overview,['companies','bills','payments']);assert.deepEqual(SCREEN_RESOURCES['Staff & Access'],['staff']);assert.deepEqual(SCREEN_RESOURCES['Bill Entry'],[])});
test('permissions enforced even when screen is remembered',()=>{assert.equal(screenAllowed(staff,'Challans'),true);assert.equal(screenAllowed(staff,'Staff & Access'),false);assert.equal(screenAllowed({...staff,active:false},'Challans'),false)});
