// Recycle Bin: every delete in the app moves the record here first. Owner/Admin can restore it or delete it forever.
export const BIN_TYPES={bills:'Bill',challans:'Challan',companies:'Company',products:'Product',orders:'Order status order',cylinders:'Cylinder bill',documents:'Document',shadecards:'Cylinder / Shade card',shadelists:'Cylinder list'};
// Writes the bin copy inside the caller's transaction (the caller deletes the original).
export function binInTransaction(tx,firestore,{type,id,data,label,user,at,extra={}}){
 tx.set(firestore.collection('trash').doc(),{type,recordId:String(id),label:String(label||id),data:JSON.stringify(data),deletedAt:at,deletedBy:user.uid,deletedByName:user.name||user.email||'',...extra});
}
