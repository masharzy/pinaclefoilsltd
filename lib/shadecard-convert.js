// Move / Copy of a cylinder between lists that do not have the same columns.
// Every value is matched to the destination column with the same meaning (by column name); what has no matching column is written
// into the row's note, so nothing is ever lost.
export const STD_KEYS=['productName','code','bco','remakeBco','date','remakeDate','approvedDate','width','color','ups','dar','maker','country','remarks'];
export const STD_LABELS={productName:'Product Name',code:'Code',bco:'BCO No.',remakeBco:'Remake',date:'Date',remakeDate:'Remake Date',approvedDate:'Shade Card Approve Date',width:'Width',color:'Color',ups:'Ups',dar:'DAR No',maker:'Company',country:'Country',remarks:'Remarks'};
const DATE_KEYS=['date','remakeDate','approvedDate'];
const norm=h=>String(h||'').toLowerCase().replace(/[^a-z0-9]+/g,'');
function aliasOf(n){
 if(!n)return '';
 if(/^(sl|slno|sno|serial|serialno|si|sino)$/.test(n))return 'serial';
 if(/^(productname|product|itemname|productnameandmaterials)$/.test(n))return 'productName';
 if(/^(code|itemcode|productcode)$/.test(n))return 'code';
 if(/^(bco|bcono|bconumber)$/.test(n))return 'bco';
 if(/^(remake|remaked|remakebco|remakebcono|remakeno)$/.test(n))return 'remakeBco';
 if(/approv|aprov|apprv/.test(n))return 'approvedDate';
 if(n==='date')return 'date';
 if(n==='width')return 'width';
 if(/^(color|colour)$/.test(n))return 'color';
 if(n==='ups')return 'ups';
 if(/^dar|mano/.test(n))return 'dar';
 if(/^(company|maker|plate|platemaker)$/.test(n))return 'maker';
 if(n==='country')return 'country';
 if(/^(remark|remarks)$/.test(n))return 'remarks';
 return '';
}
// One key per column of a list: standard key where the meaning is known (a second "Date" column is the remake date), otherwise 'x:<name>#<n>'.
export function columnKeys(columns){
 const seen={},out=[];
 for(const h of columns){
  const n=norm(h);let k=aliasOf(n);const c=(seen[k||n]=(seen[k||n]||0)+1);
  if(k==='date'&&c===2)k='remakeDate';
  else if(k&&k!=='serial'&&c>1)k='x:'+n+'#'+c;
  else if(!k)k='x:'+n+'#'+c;
  out.push(k);
 }
 return out;
}
const pad=n=>String(n).padStart(2,'0');
export function isoFromText(t){
 const m=String(t||'').trim().match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2}|\d{4})$/);
 if(!m)return /^\d{4}-\d{2}-\d{2}$/.test(String(t||'').trim())?String(t).trim():'';
 const y=m[3].length===2?2000+Number(m[3]):Number(m[3]),mo=Number(m[2]),d=Number(m[1]);
 if(mo<1||mo>12||d<1||d>31)return '';
 return y+'-'+pad(mo)+'-'+pad(d);
}
const textFromIso=v=>{const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?m[3]+'.'+m[2]+'.'+m[1].slice(2):String(v||'')};
// The row as {key:value} plus a label for every key.
export function rowToMap(row,folder){
 const map={},labels={};
 if(folder?.columns?.length){
  const keys=columnKeys(folder.columns);
  keys.forEach((k,i)=>{const v=String(row.cells?.[i]??'').trim();if(k==='serial')return;labels[k]=folder.columns[i];if(v)map[k]=v});
 }else{
  for(const k of STD_KEYS){labels[k]=STD_LABELS[k];const v=row[k];if(v!==''&&v!=null)map[k]=DATE_KEYS.includes(k)?textFromIso(v):String(v)}
 }
 return {map,labels};
}
// Builds the destination fields. Returns {fields, note} where fields is {cells,productName} (list with columns) or the standard fields.
export function convertRow(row,fromFolder,toFolder){
 const {map,labels}=rowToMap(row,fromFolder);
 const left={...map};const extra=[];
 let fields;
 if(toFolder?.columns?.length){
  const keys=columnKeys(toFolder.columns);
  const cells=keys.map(k=>{if(k in left){const v=left[k];delete left[k];return v}return ''});
  const p=Number.isInteger(toFolder.prod)&&toFolder.prod>=0?toFolder.prod:-1;
  if(p>=0&&!cells[p]&&row.productName){cells[p]=row.productName;delete left.productName}
  fields={cells,productName:p>=0?cells[p]:''};
 }else{
  fields={};
  for(const k of STD_KEYS){
   const v=left[k];delete left[k];
   if(v===undefined){fields[k]='';continue}
   if(DATE_KEYS.includes(k)){const iso=isoFromText(v);if(iso)fields[k]=iso;else{fields[k]='';extra.push((labels[k]||k)+': '+v)}}
   else fields[k]=v;
  }
  if(!fields.productName)fields.productName=String(row.productName||'').trim()||'Moved cylinder';
 }
 for(const k of Object.keys(left))extra.push((labels[k]||k)+': '+left[k]);
 return {fields,note:extra.join('\n')};
}
