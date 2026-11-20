export const PERMISSIONS = [
 'dashboard.read','bills.read','bills.write','bills.post','challans.read','challans.write',
 'companies.read','companies.write','products.read','products.write','payments.read','payments.write',
 'reports.read','documents.read','documents.write','staff.manage','settings.manage','backups.manage'
];
export const ROLE_PRESETS = {
 owner: PERMISSIONS,
 admin: PERMISSIONS,
 manager: PERMISSIONS.filter(p=>!['staff.manage','backups.manage'].includes(p)),
 billing:['dashboard.read','bills.read','bills.write','bills.post','challans.read','challans.write','companies.read','products.read','reports.read','documents.read','documents.write'],
 accounts:['dashboard.read','bills.read','challans.read','companies.read','payments.read','payments.write','reports.read','documents.read'],
 viewer:['dashboard.read','bills.read','challans.read','companies.read','products.read','reports.read']
};
export function can(user, permission) {
 return user?.active === true && (user.role === 'owner' || (Array.isArray(user.permissions) && user.permissions.includes(permission)));
}
