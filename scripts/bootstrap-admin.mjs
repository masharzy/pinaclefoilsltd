// Run once from a trusted terminal with Firebase credentials loaded via .env.local.
// DO NOT send the credential values in chat or commit them to Git.
import { initializeApp,cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import {getAuth} from 'firebase-admin/auth';
const required=['FIREBASE_PROJECT_ID','FIREBASE_CLIENT_EMAIL','FIREBASE_PRIVATE_KEY','BOOTSTRAP_ADMIN_EMAIL','BOOTSTRAP_ADMIN_PASSWORD'];
if(required.some(x=>!process.env[x]))throw Error('Missing bootstrap environment variables');
if(process.env.BOOTSTRAP_ADMIN_PASSWORD.length<14)throw Error('Use a password of at least 14 characters');
initializeApp({credential:cert({projectId:process.env.FIREBASE_PROJECT_ID,clientEmail:process.env.FIREBASE_CLIENT_EMAIL,privateKey:process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g,'\n')})});
const email=process.env.BOOTSTRAP_ADMIN_EMAIL;
let user;
try{user=await getAuth().getUserByEmail(email)}catch(err){if(err.code!=='auth/user-not-found')throw err;user=await getAuth().createUser({email,password:process.env.BOOTSTRAP_ADMIN_PASSWORD,displayName:'Owner',emailVerified:true})}
const ref=getFirestore().collection('staff').doc(user.uid);
if((await ref.get()).exists)throw Error('Refusing to overwrite existing staff profile');
await ref.set({name:'Owner',email,role:'owner',permissions:[],active:true,createdAt:new Date().toISOString(),createdBy:'bootstrap'});
console.log('Owner account initialized. UID:',user.uid);
