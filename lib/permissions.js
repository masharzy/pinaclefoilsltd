// Server-enforced permissions. A role defines the maximum permissions that
// can be assigned; every granted permission is also saved on the staff record.
export const PERMISSIONS=[
 'dashboard.read','bills.read','bills.write','bills.create','bills.post',
 'challans.read','challans.write','challans.create','companies.read','companies.write',
 'products.read','products.write','payments.read','payments.write',
 'reports.read','billentry.read','outstanding.read','ledger.read',
 'documents.read','documents.write','staff.manage','settings.manage','backups.manage',
 'bills.duplicate','companies.create','products.create','poconfirm.read','poconfirm.confirm'
];
export const REPORT_ACCESS={'bill-entry':'billentry.read',outstanding:'outstanding.read','outstanding-detail':'outstanding.read',companywise:'ledger.read'};
export const ROLE_PRESETS={
 owner:PERMISSIONS,admin:PERMISSIONS,
 manager:PERMISSIONS.filter(p=>!['staff.manage','backups.manage'].includes(p)),
 billing:['dashboard.read','bills.read','bills.write','bills.post','challans.read','challans.write','companies.read','products.read','billentry.read','documents.read','documents.write'],
 accounts:['dashboard.read','bills.read','challans.read','companies.read','payments.read','payments.write','billentry.read','outstanding.read','ledger.read','documents.read'],
 viewer:['dashboard.read','bills.read','challans.read','companies.read','products.read','billentry.read','outstanding.read','ledger.read'],
 // Factory staff can create, print, preview and download bills/challans, make a duplicate bill, and only ADD companies and products: no edit, status change, delete, upload or cylinder register.
 factory:['bills.read','bills.create','bills.duplicate','challans.read','challans.create','companies.read','companies.create','products.read','products.create','poconfirm.read','poconfirm.confirm'],
 // Custom staff may access only explicit assigned pages; no implicit admin privileges.
 staff:PERMISSIONS.filter(p=>!['staff.manage','settings.manage','backups.manage','reports.read'].includes(p))
};
export const ROLE_LABELS={owner:'Owner',admin:'Administrator',manager:'Manager',billing:'Billing Staff',accounts:'Accounts Staff',viewer:'Read-only',staff:'Custom Staff',factory:'Factory Staff'};
export const ACCESS_GROUPS=[
 {title:'Overview',pages:[['Dashboard','dashboard.read',null]]},
 {title:'Operations',pages:[['Bills','bills.read','bills.write','bills.create'],['Delivery Challans','challans.read','challans.write','challans.create'],['Bill Posting','bills.post',null]]},
 {title:'Financial reports',pages:[['Bill Entry','billentry.read',null],['Outstanding','outstanding.read',null],['Company Ledger','ledger.read',null],['Payments & AIT','payments.read','payments.write']]},
 {title:'Directories',pages:[['Companies','companies.read','companies.write'],['Products','products.read','products.write'],['Documents','documents.read','documents.write']]},
 {title:'System',pages:[['Staff & Access','staff.manage',null],['Settings','settings.manage',null],['Backups','backups.manage',null]]}
];
// Permanent delete is tied to the role itself: only an active Owner or Administrator, never a ticked permission.
export const DELETE_ROLES=['owner','admin'];
export function canDeleteBills(user){return user?.active===true&&DELETE_ROLES.includes(user.role)}
// Factory staff are hard-capped to their preset (create and print only), whatever is stored on the staff record.
// Permissions every factory account has without being ticked on its staff record (added after the first factory accounts were made).
export const FACTORY_ALWAYS=['bills.duplicate','companies.create','products.create','poconfirm.read','poconfirm.confirm'];
export function can(user,permission){return user?.active===true&&(user.role==='owner'||(user.role==='factory'?ROLE_PRESETS.factory.includes(permission)&&(FACTORY_ALWAYS.includes(permission)||(Array.isArray(user.permissions)&&user.permissions.includes(permission))):Array.isArray(user.permissions)&&user.permissions.includes(permission)))}
export function canReport(user,type){return can(user,'reports.read')||can(user,REPORT_ACCESS[type]);}
