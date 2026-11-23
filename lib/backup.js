import { db } from './firebase-admin.js';
import { encryptBytes, decryptBytes, sha256 } from './crypto.js';
import { uploadToDrive, downloadDriveFile, folderFor } from './drive.js';
import { HttpError } from './security.js';
const COLLECTIONS=['companies','products','challans','bills','payments','staff','settings','documents','audit','_counters'];
export async function makeBackup(source='manual'){
 const date=new Date().toISOString(); const ref=db().collection('_locks').doc('backup');
 const locked=await db().runTransaction(async tx=>{
  const snap=await tx.get(ref); const now=Date.now();
  if(snap.exists && snap.data().until>now) return false;
  tx.set(ref,{until:now+15*60*1000});return true;
 });
 if(!locked)throw new HttpError(409,'Backup already running');
 try{
  const payload={format:'foil-erp-backup-v1',createdAt:date,collections:{}};
  for(const name of COLLECTIONS){
   const snapshot=await db().collection(name).get();
   payload.collections[name]=snapshot.docs.map(d=>({id:d.id,data:JSON.parse(JSON.stringify(d.data()))}));
  }
  const serialized=Buffer.from(JSON.stringify(payload));
  const encrypted=encryptBytes(serialized);
  const uploaded=await uploadToDrive(`foil-erp-${date.replace(/[:.]/g,'-')}.ferp`, 'application/octet-stream',encrypted,await folderFor('backups'));
  const manifest={driveId:uploaded.id,name:uploaded.name,createdAt:date,source,sha256:sha256(encrypted),bytes:encrypted.length,counts:Object.fromEntries(Object.entries(payload.collections).map(([k,v])=>[k,v.length]))};
  await db().collection('backups').add(manifest);
  return manifest;
 } finally {await ref.delete().catch(()=>{})}
}
export async function previewBackup(id){
 const meta=await db().collection('backups').doc(id).get();if(!meta.exists)throw new HttpError(404,'Backup not found');
 const buffer=await downloadDriveFile(meta.data().driveId);
 if(sha256(buffer)!==meta.data().sha256)throw new HttpError(400,'Backup checksum failed');
 const payload=JSON.parse(decryptBytes(buffer).toString('utf8'));
 if(payload.format!=='foil-erp-backup-v1')throw new HttpError(400,'Backup format invalid');
 return payload;
}
export async function restoreBackup(id){
 const payload=await previewBackup(id);
 // Restore is MERGE only: no deletion of newer records.
 let count=0;
 for(const name of COLLECTIONS){
  if(name==='staff'||name==='audit')continue; // Existing access and audit history MUST NOT be overwritten by imported snapshots.
  const items=payload.collections[name]||[];
  for(let i=0;i<items.length;i+=400){
   const batch=db().batch();
   for(const r of items.slice(i,i+400)){
    if(!r.id||typeof r.data!=='object')throw new HttpError(400,'Archive record invalid');
    if(name==='_counters'){
      const existing=await db().collection(name).doc(r.id).get();
      const current=Number(existing.data()?.next||0);
      batch.set(db().collection(name).doc(r.id),{next:Math.max(current,Number(r.data.next||0))},{merge:true});
    }else{batch.set(db().collection(name).doc(r.id),r.data,{merge:true})}
    count++;
   }
   await batch.commit();
  }
 }
 await db().collection('audit').add({action:'restore',backupId:id,at:new Date().toISOString(),records:count});
 return {records:count};
}
