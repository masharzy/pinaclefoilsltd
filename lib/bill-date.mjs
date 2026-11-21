export function billDateText(value){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value??'');
 return match?[match[3],match[2],match[1]].join(' - '):value||'';
}

export function parseBillDate(value){
 const match=/^(\d{2})\s*-\s*(\d{2})\s*-\s*(\d{4})$/.exec(value.trim());
 if(!match||match[3]==='0000')return '';
 const iso=[match[3],match[2],match[1]].join('-');
 const date=new Date(iso+'T00:00:00Z');
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===iso?iso:'';
}
