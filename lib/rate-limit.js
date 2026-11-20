import {createHash} from 'node:crypto';
import {db} from './firebase-admin.js';
import {HttpError} from './security.js';
// Shared Firestore-based rate limits (no ineffective per-instance memory counters).
export async function limitMutation(user,operation,max=35,windowMs=60000){
 const now=Date.now(),bucket=Math.floor(now/windowMs);
 const key=createHash('sha256').update(user.uid+':'+operation+':'+bucket).digest('hex');
 const ref=db().collection('_rateLimits').doc(key);
 await db().runTransaction(async tx=>{
  const snap=await tx.get(ref),count=Number(snap.data()?.count||0);
  if(count>=max)throw new HttpError(429,'Too many requests. Try again later.');
  tx.set(ref,{count:count+1,expiresAt:new Date((bucket+2)*windowMs)});
 });
}
