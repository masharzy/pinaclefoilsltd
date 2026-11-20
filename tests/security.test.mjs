import test from 'node:test';import assert from 'node:assert/strict';
import {can,ROLE_PRESETS} from '../lib/permissions.js';
import {encryptBytes,decryptBytes} from '../lib/crypto.js';
import {randomBytes} from 'node:crypto';
test('permissions default-deny and inactive staff denied',()=>{
 assert.equal(can({active:true,role:'billing',permissions:['bills.read']},'staff.manage'),false);
 assert.equal(can({active:false,role:'owner',permissions:[]},'bills.write'),false);
 assert.equal(can({active:true,role:'owner'},'backups.manage'),true);
});
test('AES-256-GCM round trip and tamper rejection',()=>{
 process.env.ENCRYPTION_KEY_BASE64=randomBytes(32).toString('base64');
 const enc=encryptBytes(Buffer.from('private business data'));
 assert.equal(decryptBytes(enc).toString(),'private business data');
 const modified=Buffer.from(enc);modified[modified.length-1]^=1;
 assert.throws(()=>decryptBytes(modified));
});
