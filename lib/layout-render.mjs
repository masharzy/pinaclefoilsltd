// Shared by the Layout Editor and by the bill / challan documents, so what is designed is exactly what prints.
// Pure string code (no DOM), so the server and the tests can use it too.

const TAGS=new Set(['b','strong','i','em','u','span','br','small','sub','sup','div']);
const STYLE_PROPS=new Set(['font-family','font-size','font-weight','font-style','text-decoration','color','background-color','text-align','display','grid-template-columns','column-gap','margin-top','padding-left']);
export const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function cleanStyle(raw){
 const out=[];
 String(raw||'').replace(/&quot;/g,"'").split(';').forEach(part=>{
  const i=part.indexOf(':');if(i<1)return;
  const prop=part.slice(0,i).trim().toLowerCase(),value=part.slice(i+1).trim();
  if(!STYLE_PROPS.has(prop)||!value||value.length>120)return;
  if(!/^[\w\s#.,%'()-]+$/.test(value)||/url|expression|javascript/i.test(value))return;
  out.push(prop+':'+value);
 });
 return out.join(';');
}
/** Keeps simple text formatting only: bold, italic, underline, line breaks and font / size / colour. */
export function sanitizeHtml(html){
 const src=String(html??'').slice(0,12000);
 const re=/<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s[^<>]*)?)\/?>/g;
 let out='',last=0,m;
 const text=t=>t.replace(/</g,'&lt;').replace(/>/g,'&gt;');
 while((m=re.exec(src))){
  out+=text(src.slice(last,m.index));last=re.lastIndex;
  const tag=m[2].toLowerCase();
  if(!TAGS.has(tag))continue;
  if(m[1]){if(tag!=='br')out+='</'+tag+'>';continue}
  if(tag==='br'){out+='<br>';continue}
  const sm=/\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(m[3]||'');
  const style=sm?cleanStyle(sm[1]??sm[2]):'';
  out+='<'+tag+(style?' style="'+style+'"':'')+'>';
 }
 return out+text(src.slice(last));
}
export const TOKEN_RE=/\{(\w+)\}/g;

/* The first item row of an items table is the format of every item (like mail merge in Word). */
export const ITEM_FIELDS={
 billItems:['sl','product','qty','rate','net','vat','gross'],
 challanItems:['sl','product','packing','grossWt','batchNo','qty']
};
export const ITEM_ROW={
 billItems:['{sl}','{product}','{qty}','{rate}','{net}','{vat}','{gross}'],
 challanItems:['{sl}','<div>{product}</div><div style="display:grid;grid-template-columns:1fr 1fr;column-gap:3mm;margin-top:1mm"><span>{packing}</span><span>Gross Wt : {grossWt}</span></div><div style="margin-top:1mm">Batch No. {batchNo}</div>','{qty}']
};
const hasToken=h=>/\{\w+\}/.test(String(h||''));
/** Layouts saved before item rows had fields get the built-in item row. */
export function migrateLayout(layout){
 if(!layout||!Array.isArray(layout.els))return layout;
 layout.els.forEach(e=>{
  if(e.type!=='table'||!e.bind||!ITEM_ROW[e.bind])return;
  const at=e.head?1:0;
  if(e.rows<=at){e.cells.push(Array(e.cols).fill(''));e.rh.push(e.rh[e.rh.length-1]||8);e.rows++;e.h=Math.round(e.rh.reduce((a,b)=>a+b,0)*100)/100}
  if(!e.cells[at].some(hasToken))e.cells[at]=Array.from({length:e.cols},(_,c)=>ITEM_ROW[e.bind][c]??'');
 });
 return layout;
}
/** Replaces {fields} with values. A line whose fields are all empty is dropped (optional lines such as GR No.). */
export function fillTokens(html,values){
 const empty=part=>{const t=[...part.matchAll(TOKEN_RE)];return t.length&&t.every(x=>!String(values[x[1]]??'').trim())};
 html=String(html).replace(/<span\b[^>]*>((?:(?!<\/?span\b)[\s\S])*)<\/span>/g,(m,inner)=>empty(inner)?'<span></span>':m);
 html=html.replace(/<div\b[^>]*>((?:(?!<\/?div\b)[\s\S])*)<\/div>/g,(m,inner)=>empty(inner)?'':m);
 return String(html).split(/<br\s*\/?>/i).map(line=>{
  const tokens=[...line.matchAll(TOKEN_RE)];
  if(tokens.length&&tokens.every(t=>!String(values[t[1]]??'').trim()))return null;
  return line.replace(TOKEN_RE,(m,k)=>esc(values[k]??''));
 }).filter(l=>l!==null).join('<br>');
}
// While designing, a field shows the value it will print (the chosen bill, or sample data), so the design looks like the paper.
export const highlightTokens=(h,values={})=>String(h).replace(TOKEN_RE,(m,k)=>{
 const v=String(values[k]??'').trim();
 return '<span class="tok'+(v?'':' tok-empty')+'" contenteditable="false" data-tok="'+k+'" title="Field: '+k+'">'+(v?esc(v):'{'+k+'}')+'</span>';
});
export const stripHighlight=h=>String(h).replace(/<span\b[^>]*\bdata-tok="(\w+)"[^>]*>[\s\S]*?<\/span>/g,'{$1}');
const cssFont=f=>/^(serif|sans-serif|monospace)$/.test(f)?f:"'"+String(f).replace(/["'\\]/g,'')+"',"+(/arial|helvet|calibri|verdana|tahoma|trebuchet|segoe|century|noto sans|sans/i.test(f)?'sans-serif':'serif');
export const fontCss=cssFont;

export function textCss(e){
 let s='font-size:'+(e.size||12)+'px;line-height:'+(e.lh||1.28)+';color:'+(e.color||'#171717')+';text-align:'+(e.align||'left')+';';
 if(e.font)s+='font-family:'+cssFont(e.font)+';';
 if(e.bold)s+='font-weight:700;';
 if(e.italic)s+='font-style:italic;';
 if(e.underline)s+='text-decoration:underline;';
 if(e.upper)s+='text-transform:uppercase;';
 return s;
}
/** Position and look of one item (a style attribute value). */
export function elementCss(e,z){
 let s='position:absolute;box-sizing:border-box;left:'+e.x+'mm;top:'+e.y+'mm;width:'+e.w+'mm;height:'+(e.type==='line'?Math.max(e.h,.1):e.h)+'mm;z-index:'+z+';';
 if(e.type==='text'){
  s+=textCss(e);
  if(e.fill)s+='background:'+e.fill+';';
  if(e.bw)s+='border:'+e.bw+'px solid '+e.bc+';';
  if(e.radius)s+='border-radius:'+e.radius+'px;';
  if(e.pad)s+='padding:'+e.pad+'mm;';
 }else if(e.type==='rect'){
  if(e.fill)s+='background:'+e.fill+';';
  if(e.bw)s+='border:'+e.bw+'px solid '+e.bc+';';
  if(e.radius)s+='border-radius:'+e.radius+'px;';
 }else if(e.type==='table')s+=textCss({...e,align:'left'});
 else if(e.type==='line')s+='min-height:3px;';
 return s;
}
const cell=(html,ctx,raw)=>ctx.mode==='view'?(raw?html:fillTokens(sanitizeHtml(html),ctx.values||{})):highlightTokens(html,ctx.values||{});

/* A printed challan has room for 5 products (blank cells below the last one, no lines); from 6 products it has room for 8. */
export const challanBodyRows=n=>Math.max(n<=5?5:8,n);
const isChallanPrint=(e,ctx)=>ctx.mode==='view'&&e.bind==='challanItems'&&!!ctx.rows?.challanItems;
function effectiveTable(e,ctx){
 const base={rows:e.rows,cells:e.cells,rh:e.rh,raw:[],tpl:-1};
 const data=e.bind?ctx.rows?.[e.bind]:null;
 if(!data)return base;
 const headN=e.head?1:0,tplRow=e.cells[headN]||[];
 const bodyN=isChallanPrint(e,ctx)?challanBodyRows(data.length):Math.max(e.rows-headN,data.length);
 const cells=e.cells.slice(0,headN),rh=e.rh.slice(0,headN),raw=Array(headN).fill(false);
 const lastRh=e.rh[e.rh.length-1]||8;
 const values=i=>({...(ctx.values||{}),...data[i]});
 for(let i=0;i<bodyN;i++){
  if(data[i]&&ctx.mode!=='view'&&i===0)cells.push({tpl:true,cells:tplRow,values:values(0)});
  else if(data[i])cells.push(tplRow.map(c=>fillTokens(sanitizeHtml(c),values(i))));
  else cells.push(Array(e.cols).fill(''));
  rh.push(e.rh[headN+i]??lastRh);
  raw.push(!!data[i]);
 }
 return {rows:headN+bodyN,cells,rh,raw,tpl:headN};
}
export function tableInner(e,ctx){
 const t=effectiveTable(e,ctx);
 const bd=e.bw+'px solid '+e.bc;
 let h='<table style="border-collapse:collapse;table-layout:fixed;width:100%"><colgroup>'+e.cw.map(w=>'<col style="width:'+w+'%">').join('')+'</colgroup><tbody>';
 for(let r=0;r<t.rows;r++){
  h+='<tr style="height:'+t.rh[r]+'mm">';
  for(let c=0;c<e.cols;c++){
   const isHead=e.head&&r===0;
   const va=isHead?'middle':(e.valign||(e.bind==='challanItems'?'top':'middle'));
   let st='vertical-align:'+va+';overflow-wrap:anywhere;padding:'+(va==='top'?'1.5mm ':'0 ')+e.pad+'mm '+(va==='top'?'1mm':'0')+';text-align:'+(isHead?'center':(e.ca[c]||'left'))+';';
   const top=r===0,bot=r===t.rows-1,lef=c===0,rig=c===e.cols-1;
   if(e.bw){
    if(e.borders==='all')st+='border:'+bd+';';
    else if(e.borders==='outer'){if(top)st+='border-top:'+bd+';';if(bot)st+='border-bottom:'+bd+';';if(lef)st+='border-left:'+bd+';';if(rig)st+='border-right:'+bd+';'}
    else if(e.borders==='h')st+='border-top:'+bd+';border-bottom:'+bd+';';
    else if(e.borders==='v')st+='border-left:'+bd+';border-right:'+bd+';';
   }
   if(e.blankLines===0&&e.bind&&ctx.rows?.[e.bind]&&r>=(e.head?1:0)&&!t.raw[r]){
    const prevFilled=r>0&&(t.raw[r-1]||(e.head&&r===1)||(!e.bind));
    st+='border-bottom:'+(bot?bd:'0')+';border-top:'+(prevFilled?bd:'0')+';';
   }
   if(isChallanPrint(e,ctx)&&r>=(e.head?1:0)&&e.bw){
    // Lines only around products: nothing drawn under the last product or between the blank rows; the bottom line closes the table.
    const blank=!t.raw[r],nextBlank=!bot&&!t.raw[r+1];
    if(blank)st+='border-top:0;border-bottom:'+(bot?bd:'0')+';';
    else if(nextBlank)st+='border-bottom:0;';
   }
   if(e.head&&r===0){st+='font-weight:700;';if(e.hfill)st+='background:'+e.hfill+';'}
   const row=t.cells[r];
   let inner,attr='';
   if(row&&row.tpl){inner=highlightTokens(row.cells[c]||'',row.values);attr=' data-tpl="1" title="Item format: every item prints like this row"'}
   else if(t.raw[r]){inner=row[c]||'';if(ctx.mode!=='view')attr=' data-raw="1" title="Filled from the bill or challan"'}
   else inner=cell(row[c]||'',ctx,false);
   h+='<td data-r="'+r+'" data-c="'+c+'"'+attr+' style="'+st+'">'+inner+'</td>';
  }
  h+='</tr>';
 }
 return h+'</tbody></table>';
}
/** Inner HTML of one item. */
export function elementInner(e,ctx){
 if(e.type==='text'){
  const just=e.valign==='middle'?'center':e.valign==='bottom'?'flex-end':'flex-start';
  return '<div class="txt" style="width:100%;min-height:100%;display:flex;flex-direction:column;justify-content:'+just+'"><div class="txt-in" style="width:100%;overflow-wrap:anywhere;outline:none">'+cell(e.html||'',ctx,false)+'</div></div>';
 }
 if(e.type==='line')return '<div style="position:absolute;left:0;right:0;top:0;border-top:'+(e.th||1)+'px solid '+e.color+'"></div>';
 if(e.type==='image')return '<img alt="" style="width:100%;height:100%;object-fit:contain;display:block" src="'+esc(e.src)+'">';
 if(e.type==='table')return tableInner(e,ctx);
 return '';
}
/** The whole page of a document as HTML (used for real bills and challans). */
export function layoutPageHtml(layout,ctx){
 migrateLayout(layout);
 const view={...ctx,mode:'view'};
 const els=layout.els.map(e=>({...e}));
 // A challan table is as tall as its rows (5 or 8 + the heading): the lines below it (the "Received the above materials" text) move up with it.
 els.forEach(e=>{
  if(e.type!=='table'||!isChallanPrint(e,view))return;
  const t=effectiveTable(e,view),h=Math.round(t.rh.reduce((a,b)=>a+b,0)*100)/100,bottom=e.y+e.h,delta=h-e.h;
  if(delta)els.forEach(o=>{if(o!==e&&o.y>=bottom-.5&&o.y-bottom<20)o.y=Math.round((o.y+delta)*100)/100});
  e.h=h;
 });
 return els.map((e,i)=>'<div style="'+elementCss(e,i+1)+'">'+elementInner(e,view)+'</div>').join('');
}

/* ---------- validation (server saves only layouts that pass this) ---------- */
const num=(v,min,max,d)=>{const n=Number(v);return Number.isFinite(n)?Math.min(max,Math.max(min,n)):d};
const col=(v,d='')=>typeof v==='string'&&/^#[0-9a-fA-F]{3,8}$/.test(v)?v:d;
const flag=v=>v?1:0;
const pick=(v,list,d)=>list.includes(v)?v:d;
const font=v=>typeof v==='string'?v.replace(/[^\w .\-()]/g,'').slice(0,60):'';
const clip=(v,n)=>String(v??'').slice(0,n);
export function sanitizeLayout(input){
 if(!input||typeof input!=='object'||!Array.isArray(input.els))throw new Error('Layout is not valid.');
 if(input.els.length>150)throw new Error('Too many items on the page.');
 const p=input.page||{};
 const page={mt:num(p.mt,0,150,38.1),mr:num(p.mr,0,100,13),mb:num(p.mb,0,150,18),ml:num(p.ml,0,100,13),snap:p.snap!==false,grid:!!p.grid,margins:p.margins!==false};
 const seen=new Set();let nextId=1;
 const els=input.els.map(raw=>{
  const type=pick(raw?.type,['text','line','rect','image','table'],'');
  if(!type)throw new Error('Unknown item type.');
  let id=Number.isInteger(raw.id)&&raw.id>0&&!seen.has(raw.id)?raw.id:0;
  while(!id||seen.has(id))id=nextId++;
  seen.add(id);
  const e={id,type,x:num(raw.x,-50,400,0),y:num(raw.y,-50,400,0),w:num(raw.w,.5,400,10),h:num(raw.h,.1,400,5),locked:flag(raw.locked)};
  if(type==='text'){
   Object.assign(e,{html:sanitizeHtml(raw.html),font:font(raw.font),size:num(raw.size,4,200,12),lh:num(raw.lh,.8,3,1.28),color:col(raw.color,'#171717'),align:pick(raw.align,['left','center','right'],'left'),valign:pick(raw.valign,['top','middle','bottom'],'top'),bold:flag(raw.bold),italic:flag(raw.italic),underline:flag(raw.underline),upper:flag(raw.upper),fill:col(raw.fill),bw:num(raw.bw,0,20,0),bc:col(raw.bc,'#171717'),radius:num(raw.radius,0,999,0),pad:num(raw.pad,0,50,0)});
  }else if(type==='line'){
   Object.assign(e,{th:num(raw.th,.5,20,1),color:col(raw.color,'#171717')});
  }else if(type==='rect'){
   Object.assign(e,{fill:col(raw.fill),bw:num(raw.bw,0,20,1),bc:col(raw.bc,'#171717'),radius:num(raw.radius,0,999,0)});
  }else if(type==='image'){
   if(typeof raw.src!=='string'||!/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(raw.src)||raw.src.length>400000)throw new Error('An image is not valid or is too large (max 300 KB).');
   e.src=raw.src;
  }else{
   const rows=Math.round(num(raw.rows,1,60,1)),cols=Math.round(num(raw.cols,1,12,1));
   if(!Array.isArray(raw.cells))throw new Error('A table is not valid.');
   Object.assign(e,{rows,cols,
    cw:Array.from({length:cols},(_,i)=>num(raw.cw?.[i],2,100,100/cols)),
    rh:Array.from({length:rows},(_,i)=>num(raw.rh?.[i],1,200,8)),
    cells:Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>sanitizeHtml(clip(raw.cells[r]?.[c],3000)))),
    ca:Array.from({length:cols},(_,i)=>pick(raw.ca?.[i],['left','center','right'],'left')),
    head:flag(raw.head),blankLines:raw.blankLines===0?0:1,hfill:col(raw.hfill),borders:pick(raw.borders,['all','outer','h','v','none'],'all'),bw:num(raw.bw,0,20,1),bc:col(raw.bc,'#343434'),pad:num(raw.pad,0,30,1.3),
    font:font(raw.font),size:num(raw.size,4,200,12),color:col(raw.color,'#171717'),bold:0,bind:pick(raw.bind,['billItems','challanItems'],''),valign:pick(raw.valign,['top','middle','bottom'],'')});
   e.h=Math.round(e.rh.reduce((a,b)=>a+b,0)*100)/100;
  }
  return e;
 });
 const out=migrateLayout({page,els,nid:Math.max(nextId,...els.map(e=>e.id+1),1)});
 if(JSON.stringify(out).length>800000)throw new Error('The layout is too large to save.');
 return out;
}
