// Small, nonsensitive UI snapshot. The browser cannot grant privileges from this data;
// protected APIs always verify Firebase identity and Firestore permissions.
export const ACCOUNT_CACHE_KEY='pf:portal-account:v2';
export const SCREEN_CACHE_KEY='pf:portal-screen:v1';
export const ACCOUNT_TTL=12*60*60*1000;
export const ACCOUNT_REFRESH_TTL=2*60*1000;
export const RESOURCE_TTL=60*1000;
export const REPORT_TTL=45*1000;
export const PORTAL_REFRESH_INTERVAL=20*1000;
export const SCREEN_RESOURCES={
 Overview:['companies','bills','payments'],
 Bills:['companies','products','bills','challans'],
 Challans:['companies','products','challans'],
 'Bill Entry':[],Outstanding:['companies'],'Company Ledger':['companies'],
 'Payments & AIT':['companies','payments'],Companies:['companies'],Products:['products'],'Cylinder & Shade Card':['companies'],'Order Status':['companies'],
 Documents:['companies','documents'],'Staff & Access':['staff'],Backups:['backups'],Settings:['settings','counters'],'Recycle Bin':[],Payment:['companies','payments','bills']
};
export const SCREEN_PERMISSIONS={Overview:'dashboard.read',Bills:'bills.read',Challans:'challans.read',
 'Bill Entry':'billentry.read',Outstanding:'outstanding.read','Company Ledger':'ledger.read',
 'Payments & AIT':'payments.read',Companies:'companies.read',Products:'products.read','Cylinder & Shade Card':'products.read','Order Status':'bills.read',Documents:'documents.read',
 'Staff & Access':'staff.manage',Backups:'backups.manage',Settings:'settings.manage','Layout Editor':'settings.manage','Recycle Bin':'settings.manage',Payment:'settings.manage'};
export function screenAllowed(user,screen){if(!user||user.active!==true)return false;
 if(user.role==='owner')return true;
 if(screen==='Settings'&&((user.permissions||[]).includes('staff.manage')||(user.permissions||[]).includes('backups.manage')))return true;
 const p=SCREEN_PERMISSIONS[screen];return !!p&&(user.permissions||[]).includes(p)||(['Bill Entry','Outstanding','Company Ledger'].includes(screen)&&(user.permissions||[]).includes('reports.read'));
}
export function readAccountSnapshot(storage,now=Date.now()){
 try{const parsed=JSON.parse(storage?.getItem(ACCOUNT_CACHE_KEY)||'null');
  if(!parsed||!parsed.user||!parsed.user.uid||!parsed.at||now-parsed.at>ACCOUNT_TTL||now<parsed.at)return null;
  return parsed;
 }catch{return null}
}
export function writeAccountSnapshot(storage,user,now=Date.now()){
 if(!storage||!user?.uid)return;
 const safe={uid:user.uid,name:user.name||'',email:user.email||'',role:user.role||'staff',active:user.active===true,permissions:Array.isArray(user.permissions)?user.permissions:[]};
 try{storage.setItem(ACCOUNT_CACHE_KEY,JSON.stringify({at:now,user:safe}))}catch{}
}
export function clearAccountSnapshot(storage){try{storage?.removeItem(ACCOUNT_CACHE_KEY);storage?.removeItem(SCREEN_CACHE_KEY)}catch{}}
export function preferredScreen(storage,user,screens){
 let remembered='';try{remembered=storage?.getItem(SCREEN_CACHE_KEY)||''}catch{}
 if(remembered&&screens.includes(remembered)&&screenAllowed(user,remembered))return remembered;
 return screens.find(screen=>screenAllowed(user,screen))||'No access';
}
