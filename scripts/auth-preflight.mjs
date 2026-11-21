// Verifies server credentials at deployment build time without printing any secrets.
// No users are returned or written. Fails production build rather than deploying a broken admin login.
import {createPrivateKey} from 'node:crypto';
import {initializeApp,cert,deleteApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {normalizePrivateKey} from '../lib/normalize-private-key.mjs';
const {FIREBASE_PROJECT_ID:projectId,FIREBASE_CLIENT_EMAIL:clientEmail,FIREBASE_PRIVATE_KEY:rawKey}=process.env;
if(!projectId&&!clientEmail&&!rawKey){
 console.log('[auth-preflight] Firebase server credential variables are absent; skipping local development check.');
 process.exit(0);
}
if(!projectId||!clientEmail||!rawKey){
 if(process.env.VERCEL_ENV==='preview'){
   console.warn('[auth-preflight] Preview has no server service-account secrets. Public UI can build; authenticated API integration is deliberately unavailable.');
   process.exit(0);
 }
 throw Error('[auth-preflight] Required server credentials are incomplete.');
}
const privateKey=normalizePrivateKey(rawKey);
try{
 createPrivateKey(privateKey);
 console.log('[auth-preflight] Private key PEM is valid.');
}catch{
 console.error('[auth-preflight] PEM markers present:',privateKey.includes('-----BEGIN PRIVATE KEY-----')&&privateKey.includes('-----END PRIVATE KEY-----')?'yes':'no');
 throw Error('[auth-preflight] FIREBASE_PRIVATE_KEY invalid. Replace with the complete private_key VALUE from your Firebase JSON, including BEGIN/END lines.');
}
if(!/^[^\s@]+@[^\s@]+\.iam\.gserviceaccount\.com$/.test(clientEmail)){
 throw Error('[auth-preflight] FIREBASE_CLIENT_EMAIL must be the service account client_email, not your Gmail.');
}
const app=initializeApp({credential:cert({projectId,clientEmail,privateKey})},'auth-preflight');
try{
 await getAuth(app).listUsers(1);
 console.log('[auth-preflight] Firebase Admin credentials and Authentication API verified.');
}catch(error){
 const code=String(error?.code||'unknown');
 const msg=String(error?.message||'').replace(/eyJ[A-Za-z0-9._-]{30,}/g,'[redacted-token]').slice(0,180);
 console.error('[auth-preflight] Firebase Authentication API failed:',code,msg);
 throw Error('Firebase Admin credentials cannot access this Firebase project. Check project ID, service account and Firebase IAM role.');
}finally{await deleteApp(app)}
