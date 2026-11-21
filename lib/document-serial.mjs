export function serialQuery(collection,type,serial){
 return collection.where(type==='bills'?'billNo':'challanNo','in',[String(serial),serial]).limit(1);
}

export async function firstFreeSerial(collection,type,start,read=query=>query.get()){
 if(start==null)return null;
 let next=start;
 while(Number.isSafeInteger(next)&&next>0){
  if((await read(serialQuery(collection,type,next))).empty)return next;
  next++;
 }
 throw new RangeError('Invalid next serial number.');
}
