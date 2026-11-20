// Optional demonstration data, intentionally disabled unless explicitly enabled.
// Use only in a NEW TEST FIREBASE PROJECT, NEVER on actual financial records.
import {initializeApp,cert} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {calculateBill} from '../lib/accounting.mjs';
import {encryptField} from '../lib/crypto.js';
if(process.env.ALLOW_DEMO_SEED!=='yes')throw Error('Set ALLOW_DEMO_SEED=yes to seed a brand new test project');
const {FIREBASE_PROJECT_ID,FIREBASE_CLIENT_EMAIL,FIREBASE_PRIVATE_KEY,ENCRYPTION_KEY_BASE64}=process.env;
if(!FIREBASE_PROJECT_ID||!FIREBASE_CLIENT_EMAIL||!FIREBASE_PRIVATE_KEY||!ENCRYPTION_KEY_BASE64)throw Error('Configure Firebase and encryption environment variables');
initializeApp({credential:cert({projectId:FIREBASE_PROJECT_ID,clientEmail:FIREBASE_CLIENT_EMAIL,privateKey:FIREBASE_PRIVATE_KEY.replace(/\\n/g,'\n')})});
const db=getFirestore();
for(const name of ['companies','bills','payments','challans'])if(!(await db.collection(name).limit(1).get()).empty)throw Error('Refusing to seed a nonempty database');
const refA=db.collection('companies').doc('sample-pharma-a');const refB=db.collection('companies').doc('sample-health-b');
const since='2026-01-01',at=new Date().toISOString();
const companies=[{name:'Sample Pharma A',shortName:'SPA',openingPaisa:500000,openingDate:since,addressEncrypted:encryptField('Demo customer'),phoneEncrypted:encryptField(''),createdAt:at,active:true},{name:'Sample Healthcare B',shortName:'SHB',openingPaisa:180000,openingDate:since,addressEncrypted:encryptField('Demo customer'),phoneEncrypted:encryptField(''),createdAt:at,active:true}];
await Promise.all([refA.set(companies[0]),refB.set(companies[1])]);
const date='2026-11-19';
for(let i=0;i<4;i++){
 const isA=i%2===0, c=isA?refA:refB;
 const details=calculateBill([{product:['Blister Foil Sample','Lidding Foil Sample','Strip Foil Sample','Laminated Foil Sample'][i],quantityKg:10+i*2,wastageKg:1+i*.2,rateTkPerKg:1050+i*20}],15);
 await db.collection('bills').add({...details,companyId:c.id,billNo:String(22667+i),billDate:i===3?'':date,postingDate:date,challanNo:String(2651+i),challanDate:date,poNo:'DEMO-PO-'+(i+1),vatPercent:15,status:'posted',createdAt:at,createdBy:'demo'});
 await db.collection('challans').add({companyId:c.id,challanNo:String(2651+i),date,poNo:'DEMO-PO-'+(i+1),status:'issued',items:[{product:'Foil sample',quantityKg:10+i*2,wastageKg:1+i*.2}],createdAt:at,createdBy:'demo'});
}
await db.collection('payments').add({companyId:refA.id,date,reference:'DEMO-CHEQUE',chequePaisa:500000,aitPaisa:35000,rejectPaisa:0,cylinderPaisa:0,createdAt:at,createdBy:'demo'});
await db.collection('_counters').doc('bills').set({next:22671});
await db.collection('_counters').doc('challans').set({next:2655});
console.log('Seeded 2 sample companies, 4 sample bills, 4 sample challans and a payment. Use TEST PROJECT only.');
