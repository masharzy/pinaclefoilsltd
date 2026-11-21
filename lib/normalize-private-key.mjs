// Accept PEM in standard, JSON-escaped, or quoted JSON-string form.
// The private key never leaves the server and is never logged.
export function normalizePrivateKey(value) {
 let v=String(value??'').trim();
 for(let i=0;i<2;i++){
   if(v.startsWith('{')&&v.endsWith('}')){
     let obj;try{obj=JSON.parse(v)}catch{break}
     if(typeof obj?.private_key!=='string')break;
     v=obj.private_key.trim();continue;
   }
   if(v.startsWith('"')&&v.endsWith('"')){
     try{const parsed=JSON.parse(v);if(typeof parsed==='string'){v=parsed.trim();continue}}catch{}
     v=v.slice(1,-1).trim();continue;
   }
   if(v.startsWith("'")&&v.endsWith("'")){v=v.slice(1,-1).trim();continue}
   break;
 }
 v=v.replace(/\\r\\n/g,'\n').replace(/\\n/g,'\n').replace(/\r\n/g,'\n').replace(/\r/g,'\n');
 return v.trim();
}
