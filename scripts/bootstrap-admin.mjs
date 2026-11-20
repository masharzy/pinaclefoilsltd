// One-time secure owner invitation. Load Firebase credentials privately in a trusted terminal.
// The owner signs in with the same verified Google account; no password is created.
import {initializeApp,cert} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {cleanEmail,inviteKey} from '../lib/staff-invites.js';
const required=['FIREBASE_PROJECT_ID','FIREBASE_CLIENT_EMAIL','FIREBASE_PRIVATE_KEY','BOOTSTRAP_ADMIN_EMAIL'];
if(required.some(x=>!process.env[x]))throw Error('Missing bootstrap environment variables');
initializeApp({credential:cert({projectId:process.env.FIREBASE_PROJECT_ID,clientEmail:process.env.FIREBASE_CLIENT_EMAIL,privateKey:process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g,'\n')})});
const email=cleanEmail(process.env.BOOTSTRAP_ADMIN_EMAIL);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Invalid owner email');
const firestore=getFirestore();const prior=await firestore.collection('staff').where('email','==',email).limit(1).get();if(!prior.empty)throw Error('An owner/staff record already exists for this email');
await firestore.collection('staff_invites').doc(inviteKey(email)).create({name:'Owner',email,role:'owner',permissions:[],active:true,status:'pending',createdAt:new Date().toISOString(),createdBy:'bootstrap'});
console.log('Owner Google invitation created for:',email);
