export function normalizeBillNumber(value){
 const number=String(value??'').trim().toUpperCase();
 if(!/^[A-Z0-9][A-Z0-9/-]{0,39}$/.test(number))return null;
 if(!/^\d+$/.test(number))return number;
 const numeric=Number(number);
 return Number.isSafeInteger(numeric)&&numeric>0?String(numeric):null;
}

export function serialQuery(collection,type,serial){
 const label=String(serial);
 const values=/^\d+$/.test(label)?[label,Number(label)]:[label];
 return collection.where(type==='bills'?'billNo':'challanNo','in',values);
}

export function originalSerialExists(snapshot){
 return snapshot.docs.some(doc=>doc.data().duplicated!==true);
}

export async function firstFreeSerial(collection,type,start,read=query=>query.get()){
 if(start==null)return null;
 let next=start;
 while(Number.isSafeInteger(next)&&next>0){
  if(!originalSerialExists(await read(serialQuery(collection,type,next))))return next;
  next++;
 }
 throw new RangeError('Invalid next serial number.');
}
