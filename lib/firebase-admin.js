import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { getAppCheck } from 'firebase-admin/app-check';
function app() {
 if (getApps().length) return getApps()[0];
 const {FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY} = process.env;
 if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) throw Error('Firebase server credentials are not configured');
 return initializeApp({credential:cert({projectId:FIREBASE_PROJECT_ID, clientEmail:FIREBASE_CLIENT_EMAIL, privateKey:FIREBASE_PRIVATE_KEY.replace(/\\n/g,'\n')})});
}
export function db(){return getFirestore(app())}
export function authAdmin(){return getAuth(app())}
export function appCheckAdmin(){return getAppCheck(app())}
