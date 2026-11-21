import {createHash} from 'node:crypto';
export function cleanEmail(value){return typeof value==='string'?value.trim().toLowerCase():''}
export function inviteKey(email){return createHash('sha256').update(cleanEmail(email)).digest('hex')}
export function canBootstrapOwner(decoded, ownerEmail){return isVerifiedGoogleIdentity(decoded) && cleanEmail(decoded?.email) === cleanEmail(ownerEmail) && !!cleanEmail(ownerEmail)}
export function isVerifiedGoogleIdentity(decoded){return decoded?.email_verified===true && decoded?.firebase?.sign_in_provider==='google.com' && !!cleanEmail(decoded?.email)}
