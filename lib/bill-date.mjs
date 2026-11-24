export function billDateText(value){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value??'');
 return match?[match[3],match[2],match[1]].join(' - '):value||'';
}

/** Printed and previewed documents: dd/mm/yyyy. */
export function documentDateText(value){
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value??'');
 return match?`${match[3]}/${match[2]}/${match[1]}`:value||'';
}

export function parseBillDate(value){
 const match=/^(\d{2})\s*-\s*(\d{2})\s*-\s*(\d{4})$/.exec(value.trim());
 if(!match||match[3]==='0000')return '';
 const iso=[match[3],match[2],match[1]].join('-');
 const date=new Date(iso+'T00:00:00Z');
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===iso?iso:'';
}

export function formatBillDateDraft(text,deleting=false){
 if(/^\d{4}-\d{2}-\d{2}$/.test(text))return billDateText(text);
 const parts=text.replace(/[^0-9-]/g,'').replace(/-+/g,'-').split('-');
 const segments=[];
 for(let i=0;i<2;i++){
  const digits=parts.shift()??'';
  const segment=digits.slice(0,2);
  if(!segment)return segments.join(' - ')+(segments.length&&!deleting?' - ':'');
  if(digits.length>2)parts.unshift(digits.slice(2));
  segments.push(parts.length?segment.padStart(2,'0'):segment);
  if(!parts.length)return segments.join(' - ')+(segment.length===2&&!deleting?' - ':'');
 }
 const year=(parts[0]??'').slice(0,4);
 return segments.join(' - ')+(year||!deleting?' - '+year:'');
}

export function isPossibleBillDateDraft(text){
 const [day,month,year]=text.split('-').map(part=>part.trim());
 if(day.length===2&&(Number(day)<1||Number(day)>31))return false;
 if(month?.length===2&&(Number(month)<1||Number(month)>12))return false;
 if(year?.length===4)return Boolean(parseBillDate(text));
 if(day.length===2&&month?.length===2){
  const maxDays=[31,29,31,30,31,30,31,31,30,31,30,31];
  return Number(day)<=maxDays[Number(month)-1];
 }
 return true;
}
