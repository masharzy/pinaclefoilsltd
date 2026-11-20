import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto';
function key(){const k=Buffer.from(process.env.ENCRYPTION_KEY_BASE64||'','base64');if(k.length!==32)throw Error('Encryption key must be 32 bytes');return k}
export function encryptBytes(bytes){
 const iv=randomBytes(12);const cipher=createCipheriv('aes-256-gcm',key(),iv);
 const encrypted=Buffer.concat([cipher.update(bytes),cipher.final()]);
 const tag=cipher.getAuthTag();
 return Buffer.concat([Buffer.from('FERP1'),iv,tag,encrypted]);
}
export function decryptBytes(bytes){
 const b=Buffer.from(bytes);if(b.subarray(0,5).toString()!=='FERP1')throw Error('Invalid encrypted archive');
 const iv=b.subarray(5,17),tag=b.subarray(17,33),data=b.subarray(33);
 const d=createDecipheriv('aes-256-gcm',key(),iv);d.setAuthTag(tag);
 return Buffer.concat([d.update(data),d.final()]);
}
export function encryptField(text){return encryptBytes(Buffer.from(String(text||''))).toString('base64')}
export function decryptField(value){return value?decryptBytes(Buffer.from(value,'base64')).toString():''}
export function sha256(buffer){return createHash('sha256').update(buffer).digest('hex')}
