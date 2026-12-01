// PO Confirmation: the POs we post are listed here and the factory confirms that it received each work order.
// One entry per company + PO number (a PO with several products is one entry).
export const poKey=(companyId,po)=>String(companyId)+'_'+String(po||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100);
