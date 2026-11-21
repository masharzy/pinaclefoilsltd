// Verifies server credentials at deployment build time without printing any secrets.
// No users are returned or written. Fails production build rather than deploying a broken admin login.
import {createPrivateKey} from 'node:crypto';
import {initializeApp,cert,deleteApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
const {FIREBASE_PROJECT_ID:projectId,FIREBASE_CLIENT_EMAIL:clientEmail,FIREBASE_PRIVATE_KEY:rawKey}=process.env;
if(!projectId&&!clientEmail&&!rawKey){
 console.log('[auth-preflight] Firebase server credential variables are absent; skipping local development check.');
 process.exit(0);
}
if(!projectId||!clientEmail||!rawKey)throw Error('[auth-preflight] Required server credentials are incomplete.');
const privateKey=rawKey.replace(/\\n/g,'\n').trim();
try{
 createPrivateKey(privateKey);
 console.log('[auth-preflight] Private key PEM is valid.');
}catch{
 throw Error('[auth-preflight] FIREBASE_PRIVATE_KEY is not a valid PEM. Paste the private_key VALUE from the Firebase service account JSON, without outer quotes, preserving its BEGIN/END lines.');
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
