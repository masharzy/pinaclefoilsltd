// Layout Editor: moves, resizes and formats the items of a bill or challan page. Plain DOM code, mounted by app/portal/layout-editor.jsx.
import {SAMPLE,SAMPLE_ROWS,makeTemplate} from './layout-templates.mjs';
import {elementCss,elementInner,stripHighlight,migrateLayout,ITEM_FIELDS} from './layout-render.mjs';
import {layoutDocumentHtml,printLayout,layoutPdf} from './layout-print.js';

const K=96/25.4;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const round=(n,d=1)=>{const p=10**d;return Math.round(n*p)/p};
const BASE_FONTS=['Times New Roman','Arial','Arial Narrow','Calibri','Cambria','Georgia','Verdana','Tahoma','Trebuchet MS','Courier New','Garamond','Palatino Linotype','Century Gothic','Segoe UI','Nikosh','SolaimanLipi','Kalpurush','Siyam Rupali','Noto Sans Bengali','serif','sans-serif','monospace'];
const DOC_LABEL={bill:'Bills',challan:'Challans'};

export function mountLayoutEditor(root,opts){
 const $=s=>root.querySelector(s);
 const $$=s=>Array.from(root.querySelectorAll(s));
 const stageEl=$('#stage'),sheetEl=$('#sheet'),pageEl=$('#page');
 const disposers=[];
 const listen=(target,type,fn,o)=>{target.addEventListener(type,fn,o);disposers.push(()=>target.removeEventListener(type,fn,o))};

 let layouts={bill:opts.layouts?.bill||null,challan:opts.layouts?.challan||null};
 let fontNames=(opts.fonts||[]).map(f=>f.name);
 let installedFonts=[];
 let S={type:'bill',page:null,els:[],sel:[],nid:1,zoom:1};
 let past=[],future=[],dirty=false;
 let preview=false,editing=null,lastRange=null,clip=[],drag=null;
 const nodes=new Map();
 let pickedData=null,pickedName='',dataTicket=0;
 const guides=[];

 const snap=()=>JSON.stringify({page:S.page,els:S.els,nid:S.nid});
 function commit(){past.push(snap());if(past.length>120)past.shift();future=[];dirty=true;updateUndo();renderBadge()}
 function restore(json){const d=JSON.parse(json);S.page=d.page;S.els=d.els;S.nid=d.nid;S.sel=S.sel.filter(id=>S.els.some(e=>e.id===id));render()}
 function undo(){finishEdit();if(past.length<2)return;future.push(past.pop());restore(past[past.length-1]);dirty=true;updateUndo();renderBadge()}
 function redo(){finishEdit();if(!future.length)return;const j=future.pop();past.push(j);restore(j);dirty=true;updateUndo();renderBadge()}
 function updateUndo(){$('#undo').disabled=past.length<2;$('#redo').disabled=!future.length}
 const nid=()=>S.nid++;

 function loadType(type,fresh=false){
  finishEdit();
  S.type=type;S.sel=[];
  const saved=!fresh&&layouts[type];
  const d=migrateLayout(saved?JSON.parse(JSON.stringify(saved)):makeTemplate(type));
  S.page=d.page;S.els=d.els;S.nid=d.nid||d.els.reduce((m,e)=>Math.max(m,e.id),0)+1;
  past=[snap()];future=[];dirty=!!fresh&&!!layouts[type];
  syncFlags();render();updateUndo();renderBadge();fitZoom();
  if(preview)togglePreview(false);
  fillDataPick();
 }
 function renderBadge(){
  const b=$('#badge');
  const inUse=!!layouts[S.type];
  b.className='badge '+(dirty?'warn':inUse?'ok':'');
  b.textContent=dirty?'Unsaved changes':inUse?'Saved layout is in use':'Built-in format is in use';
 }

 /* ---------- rendering ---------- */
 function ctx(){return {mode:preview?'view':'edit',values:(pickedData&&pickedData.values)||SAMPLE[S.type],rows:(pickedData&&pickedData.rows)||SAMPLE_ROWS[S.type]}}
 const outputData=()=>pickedData||{values:SAMPLE[S.type],rows:SAMPLE_ROWS[S.type]};
 const currentLayout=()=>JSON.parse(snap());
 const fontCss=()=>typeof opts.fontCss==='function'?opts.fontCss():'';
 function buildNode(e){
  const n=document.createElement('div');
  n.className='el'+(e.locked?' locked':'');
  n.dataset.id=e.id;
  n.style.cssText=elementCss(e,S.els.indexOf(e)+1);
  n.innerHTML=elementInner(e,ctx());
  return n;
 }
 function render(){
  if(editing)return;
  pageEl.innerHTML='';nodes.clear();
  pageEl.classList.toggle('grid',!!S.page.grid&&!preview);
  const p=S.page;
  if(p.margins&&!preview){
   const g=(cls,css,label,lcss)=>{const d=document.createElement('div');d.className='mg '+cls;d.style.cssText=css;pageEl.appendChild(d);const l=document.createElement('div');l.className='mglabel';l.textContent=label;l.style.cssText=lcss;pageEl.appendChild(l)};
   g('t','top:'+p.mt+'mm','Top '+p.mt+' mm','left:3mm;top:'+p.mt+'mm;margin-top:-6px');
   g('b','top:'+(297-p.mb)+'mm','Bottom '+p.mb+' mm','left:3mm;top:'+(297-p.mb)+'mm;margin-top:-6px');
   g('l','left:'+p.ml+'mm','Left '+p.ml,'left:'+p.ml+'mm;top:2mm;margin-left:2px');
   g('r','left:'+(210-p.mr)+'mm','Right '+p.mr,'left:'+(210-p.mr)+'mm;top:2mm;margin-left:-46px');
  }
  S.els.forEach(e=>{
   const n=buildNode(e);
   if(S.sel.includes(e.id)&&!preview){
    n.classList.add('sel');
    if(S.sel.length===1&&!e.locked){
     (e.type==='line'?['w','e']:['nw','n','ne','e','se','s','sw','w']).forEach(d=>{const h=document.createElement('div');h.className='h '+d;h.dataset.h=d;n.appendChild(h)});
    }
   }
   nodes.set(e.id,n);pageEl.appendChild(n);
  });
  applyZoom();renderProps();renderPage();renderLayers();renderStatus();syncRibbon();
 }
 function applyZoom(){
  const z=S.zoom;
  sheetEl.style.width=(210*K*z)+'px';sheetEl.style.height=(297*K*z)+'px';
  pageEl.style.transform='scale('+z+')';
  if(previewFrame)previewFrame.style.transform='scale('+z+')';
  $('#zval').textContent=Math.round(z*100)+'%';
 }
 function fitZoom(){
  const w=stageEl.clientWidth-52,h=stageEl.clientHeight-52;
  if(w<100||h<100)return;
  // Fit the page width so text is readable; the page scrolls up and down like Word.
  S.zoom=Math.floor(Math.max(.3,Math.min(1.6,w/(210*K)))*20)/20;
  applyZoom();
 }
 function setZoom(z){S.zoom=Math.max(.3,Math.min(3,round(z,2)));applyZoom()}

 /* ---------- selection ---------- */
 const byId=id=>S.els.find(e=>e.id===id);
 const selEls=()=>S.sel.map(byId).filter(Boolean);
 function select(ids){finishEdit();S.sel=ids;render()}
 function bbox(list){
  const x1=Math.min(...list.map(e=>e.x)),y1=Math.min(...list.map(e=>e.y));
  return {x:x1,y:y1,w:Math.max(...list.map(e=>e.x+e.w))-x1,h:Math.max(...list.map(e=>e.y+e.h))-y1};
 }
 function toMM(cx,cy){const r=pageEl.getBoundingClientRect();return {x:(cx-r.left)/(S.zoom*K),y:(cy-r.top)/(S.zoom*K)}}

 /* ---------- mouse ---------- */
 function clearGuides(){guides.splice(0).forEach(g=>g.remove())}
 function showGuide(kind,pos){const g=document.createElement('div');g.className='guide '+kind;if(kind==='v')g.style.left=pos+'mm';else g.style.top=pos+'mm';pageEl.appendChild(g);guides.push(g)}
 function snapTargets(exclude){
  const p=S.page,xs=[0,p.ml,105,210-p.mr,210],ys=[0,p.mt,148.5,297-p.mb,297];
  S.els.forEach(e=>{if(exclude.includes(e.id))return;xs.push(e.x,e.x+e.w/2,e.x+e.w);ys.push(e.y,e.y+e.h/2,e.y+e.h)});
  return {xs,ys};
 }
 function bestSnap(edges,targets,thr){let best=null;edges.forEach(ed=>targets.forEach(t=>{const d=t-ed;if(Math.abs(d)<=thr&&(best===null||Math.abs(d)<Math.abs(best.d)))best={d,t}}));return best}

 listen(stageEl,'pointerdown',ev=>{
  if(ev.button!==0)return;
  if(editing&&ev.target.closest('[contenteditable=true]'))return;
  if(editing)finishEdit();
  const hd=ev.target.closest('.h'),nd=ev.target.closest('.el');
  const edge=!preview&&tableEdge(ev);
  if(edge){
   const e=edge.e;
   if(!S.sel.includes(e.id)){S.sel=[e.id];render()}
   drag={mode:edge.kind,e,i:edge.i,start:toMM(ev.clientX,ev.clientY),cw:e.cw.slice(),rh:e.rh.slice(),moved:false};
   ev.preventDefault();return;
  }
  const td=ev.target.closest('td');
  if(td&&nd){tableCell={id:+nd.dataset.id,r:+td.dataset.r,c:+td.dataset.c};queueMicrotask(renderProps)}
  if(hd&&nd){
   const e=byId(+nd.dataset.id);
   drag={mode:'resize',dir:hd.dataset.h,e,start:toMM(ev.clientX,ev.clientY),box:{x:e.x,y:e.y,w:e.w,h:e.h},rh:e.rh?e.rh.slice():null,moved:false};
   ev.preventDefault();return;
  }
  if(nd){
   const id=+nd.dataset.id;
   if(preview)return;
   if(ev.shiftKey){S.sel=S.sel.includes(id)?S.sel.filter(i=>i!==id):[...S.sel,id];render();return}
   if(!S.sel.includes(id)){S.sel=[id];render()}
   const list=selEls().filter(e=>!e.locked);
   if(!list.length)return;
   drag={mode:'move',list,starts:list.map(e=>({x:e.x,y:e.y})),start:toMM(ev.clientX,ev.clientY),box:bbox(list),moved:false};
   ev.preventDefault();return;
  }
  if(preview)return;
  if(ev.target.closest('.sheet')||ev.target===stageEl){
   const s=toMM(ev.clientX,ev.clientY);
   const base=ev.shiftKey?S.sel.slice():[];
   if(!ev.shiftKey&&S.sel.length){S.sel=[];render()}
   const m=document.createElement('div');m.className='marq';pageEl.appendChild(m);
   drag={mode:'marquee',start:s,m,base};
   ev.preventDefault();
  }
 });
 listen(window,'pointermove',ev=>{
  const cur=toMM(ev.clientX,ev.clientY);
  if(ev.target instanceof Node&&root.contains(ev.target))$('#stPos').textContent='Cursor '+round(cur.x,1)+' mm, '+round(cur.y,1)+' mm';
  if(!drag){
   const edge=!preview&&!editing&&tableEdge(ev);
   const want=edge?(edge.kind==='col'?'col-resize':'row-resize'):'';
   if(stageEl.dataset.cur!==want){stageEl.dataset.cur=want;stageEl.style.cursor=want;nodes.forEach(n=>{if(n.querySelector('table'))n.style.cursor=want||''})}
   return;
  }
  const thr=6/(S.zoom*K);
  if(drag.mode==='move'){
   let dx=cur.x-drag.start.x,dy=cur.y-drag.start.y;
   if(!drag.moved&&Math.hypot(dx,dy)*S.zoom*K<3)return;
   drag.moved=true;clearGuides();
   const b0=drag.box;let nx=b0.x+dx,ny=b0.y+dy;
   if(S.page.snap&&!ev.altKey){
    const t=snapTargets(S.sel);
    const sx=bestSnap([nx,nx+b0.w/2,nx+b0.w],t.xs,thr),sy=bestSnap([ny,ny+b0.h/2,ny+b0.h],t.ys,thr);
    if(sx){nx+=sx.d;showGuide('v',sx.t)}
    if(sy){ny+=sy.d;showGuide('h',sy.t)}
   }
   dx=nx-b0.x;dy=ny-b0.y;
   drag.list.forEach((e,i)=>{e.x=round(drag.starts[i].x+dx);e.y=round(drag.starts[i].y+dy);const n=nodes.get(e.id);n.style.left=e.x+'mm';n.style.top=e.y+'mm'});
   renderStatus();
  }else if(drag.mode==='resize'){
   const e=drag.e,b0=drag.box,d=drag.dir;
   const dx=cur.x-drag.start.x,dy=cur.y-drag.start.y;
   let x=b0.x,y=b0.y,w=b0.w,h=b0.h;
   const minH=e.type==='line'?.1:2;
   if(d.includes('e'))w=Math.max(2,b0.w+dx);
   if(d.includes('s'))h=Math.max(minH,b0.h+dy);
   if(d.includes('w')){const nw=Math.max(2,b0.w-dx);x=b0.x+(b0.w-nw);w=nw}
   if(d.includes('n')){const nh=Math.max(minH,b0.h-dy);y=b0.y+(b0.h-nh);h=nh}
   if(S.page.snap&&!ev.altKey){
    const t=snapTargets([e.id]);clearGuides();
    if(d.includes('e')){const s=bestSnap([x+w],t.xs,thr);if(s){w+=s.d;showGuide('v',s.t)}}
    if(d.includes('w')){const s=bestSnap([x],t.xs,thr);if(s){x+=s.d;w-=s.d;showGuide('v',s.t)}}
    if(d.includes('s')){const s=bestSnap([y+h],t.ys,thr);if(s){h+=s.d;showGuide('h',s.t)}}
    if(d.includes('n')){const s=bestSnap([y],t.ys,thr);if(s){y+=s.d;h-=s.d;showGuide('h',s.t)}}
   }
   drag.moved=true;
   e.x=round(x);e.y=round(y);e.w=round(w);e.h=round(h);
   if(e.type==='table'&&drag.rh){const sum=drag.rh.reduce((a,c)=>a+c,0);e.rh=drag.rh.map(v=>round(v*e.h/sum,2))}
   const n=nodes.get(e.id);
   n.style.left=e.x+'mm';n.style.top=e.y+'mm';n.style.width=e.w+'mm';n.style.height=e.h+'mm';
   if(e.type==='table')n.querySelectorAll('tr').forEach((tr,i)=>tr.style.height=e.rh[i]+'mm');
   renderStatus();
  }else if(drag.mode==='col'){
   const e=drag.e,i=drag.i;
   const d=(cur.x-drag.start.x)/e.w*100;
   const pair=drag.cw[i]+drag.cw[i+1];
   const a=Math.max(2,Math.min(pair-2,drag.cw[i]+d));
   e.cw[i]=round(a,2);e.cw[i+1]=round(pair-a,2);
   const cols=nodes.get(e.id)?.querySelectorAll('col');
   if(cols){cols[i].style.width=e.cw[i]+'%';cols[i+1].style.width=e.cw[i+1]+'%'}
   drag.moved=true;
   $('#stSel').textContent='Column '+(i+1)+': '+round(e.w*e.cw[i]/100)+' mm   Column '+(i+2)+': '+round(e.w*e.cw[i+1]/100)+' mm';
  }else if(drag.mode==='row'){
   const e=drag.e,i=drag.i;
   e.rh[i]=round(Math.max(2,drag.rh[i]+cur.y-drag.start.y),1);
   e.h=round(e.rh.reduce((a,c)=>a+c,0),2);
   const n=nodes.get(e.id);
   if(n){n.querySelectorAll('tr')[i].style.height=e.rh[i]+'mm';n.style.height=Math.max(e.h,n.querySelector('table').offsetHeight/K)+'mm'}
   drag.moved=true;
   $('#stSel').textContent='Row '+(i+1)+' height: '+e.rh[i]+' mm';
  }else if(drag.mode==='marquee'){
   const s=drag.start,x1=Math.min(s.x,cur.x),y1=Math.min(s.y,cur.y),x2=Math.max(s.x,cur.x),y2=Math.max(s.y,cur.y);
   Object.assign(drag.m.style,{left:x1+'mm',top:y1+'mm',width:(x2-x1)+'mm',height:(y2-y1)+'mm'});
   const ids=[...new Set([...drag.base,...S.els.filter(e=>e.x<x2&&e.x+e.w>x1&&e.y<y2&&e.y+e.h>y1).map(e=>e.id)])];
   S.sel=ids;nodes.forEach((n,id)=>n.classList.toggle('sel',ids.includes(id)));
  }
 });
 listen(window,'pointerup',()=>{
  if(!drag)return;
  const d=drag;drag=null;clearGuides();
  if(d.mode==='marquee'){d.m.remove();render();return}
  if(d.moved){commit();render()}
 });

 /* ---------- typing inside items ---------- */
 listen(stageEl,'dblclick',ev=>{
  if(preview)return;
  const nd=ev.target.closest('.el');if(!nd)return;
  const e=byId(+nd.dataset.id);if(!e||e.locked)return;
  let target=null;
  if(e.type==='text')target=nd.querySelector('.txt-in');
  else if(e.type==='table'){
   target=ev.target.closest('td');if(!target)return;
   if(!target.dataset.tpl&&(target.dataset.raw||+target.dataset.r>=e.rows||(e.bind&&+target.dataset.r>(e.head?1:0)))){toast('Every item prints like the first item row. Double-click a cell in the first item row to change the format.');return}
  }
  else return;
  nd.classList.add('editing');target.contentEditable='true';
  editing={e,node:target,kind:e.type==='text'?'text':'cell',r:target.dataset?.r!==undefined?+target.dataset.r:0,c:target.dataset?.c!==undefined?+target.dataset.c:0,dirty:false};
  target.focus();
  const r=document.createRange();r.selectNodeContents(target);r.collapse(false);
  const s=getSelection();s.removeAllRanges();s.addRange(r);lastRange=r.cloneRange();
  syncRibbon();
 });
 function cleanEditedHtml(node){
  node.querySelectorAll('font').forEach(f=>{const sp=document.createElement('span');if(f.face)sp.style.fontFamily=f.face;if(f.color)sp.style.color=f.color;sp.innerHTML=f.innerHTML;f.replaceWith(sp)});
  return stripHighlight(node.innerHTML).replace(/(<br>)+$/,'');
 }
 function finishEdit(){
  if(!editing)return;
  const ed=editing;editing=null;lastRange=null;
  const html=cleanEditedHtml(ed.node);
  let changed=ed.dirty;
  if(ed.kind==='text'){if(ed.e.html!==html){ed.e.html=html;changed=true}}
  else if(ed.e.cells[ed.r][ed.c]!==html){ed.e.cells[ed.r][ed.c]=html;changed=true}
  if(changed)commit();
  render();
 }
 listen(document,'pointerdown',ev=>{
  if(!editing)return;
  const t=ev.target;
  if(!(t instanceof Node)||editing.node.contains(t))return;
  if(t.closest&&t.closest('.ribbon,.side,.modal,.top'))return;
  if(stageEl.contains(t))return;
  finishEdit();
 },true);
 listen(document,'selectionchange',()=>{
  if(!editing)return;
  const s=getSelection();
  if(s.rangeCount&&editing.node.contains(s.anchorNode)){lastRange=s.getRangeAt(0).cloneRange();syncRibbon()}
 });
 function restoreSelection(){
  if(!editing)return false;
  editing.node.focus();
  const s=getSelection();s.removeAllRanges();
  let r=lastRange;
  if(!r||r.collapsed||!editing.node.contains(r.commonAncestorContainer)){r=document.createRange();r.selectNodeContents(editing.node)}
  s.addRange(r);return true;
 }

 /* ---------- formatting (ribbon) ---------- */
 function fixSizes(px){
  editing.node.querySelectorAll('span').forEach(sp=>{if(sp.style.fontSize==='xxx-large'||sp.style.fontSize==='-webkit-xxx-large')sp.style.fontSize=px+'px'});
  editing.node.querySelectorAll('font[size="7"]').forEach(f=>{const sp=document.createElement('span');sp.style.fontSize=px+'px';sp.innerHTML=f.innerHTML;f.replaceWith(sp)});
 }
 function currentSize(){
  if(editing){
   const s=getSelection();const n=s.anchorNode&&(s.anchorNode.nodeType===3?s.anchorNode.parentElement:s.anchorNode);
   return n?parseFloat(getComputedStyle(n).fontSize)/ (1) :12;
  }
  const e=selEls()[0];return e?.size||12;
 }
 function format(kind,value){
  if(editing){
   restoreSelection();
   document.execCommand('styleWithCSS',false,true);
   if(kind==='font')document.execCommand('fontName',false,value||(editing.e.font||'Arial'));
   else if(kind==='size'){document.execCommand('fontSize',false,'7');fixSizes(value)}
   else if(kind==='color')document.execCommand('foreColor',false,value);
   else if(kind==='b')document.execCommand('bold');
   else if(kind==='i')document.execCommand('italic');
   else if(kind==='u')document.execCommand('underline');
   else if(kind.startsWith('al-')){const v=kind.slice(3);editing.e.align=v;editing.dirty=true;const n=editing.node.closest('.el');if(n)n.style.textAlign=v}
   editing.dirty=true;lastRange=getSelection().rangeCount?getSelection().getRangeAt(0).cloneRange():lastRange;
   syncRibbon();return;
  }
  const list=selEls().filter(e=>e.type==='text'||e.type==='table');
  if(!list.length){toast('Click a text box or table first, or double-click text to format a few words.');return}
  list.forEach(e=>{
   if(kind==='font')e.font=value;else if(kind==='size')e.size=value;else if(kind==='color')e.color=value;
   else if(kind==='b')e.bold=e.bold?0:1;else if(kind==='i')e.italic=e.italic?0:1;else if(kind==='u')e.underline=e.underline?0:1;
   else if(kind.startsWith('al-')){if(e.type==='text')e.align=kind.slice(3);else e.ca=e.ca.map(()=>kind.slice(3))}
   if(e.type==='table'&&(kind==='b'))e.head=e.head;
  });
  commit();render();
 }
 function syncRibbon(){
  const f=$('#fFont');if(!f)return;
  const all=[...new Set([...BASE_FONTS,...fontNames,...installedFonts])];
  const sel=selEls()[0];
  let fam=sel?.font||'',size=sel?.size||12,b=!!sel?.bold,i=!!sel?.italic,u=!!sel?.underline,col=sel?.color||'#171717';
  if(editing){
   const s=getSelection();const n=s.anchorNode&&(s.anchorNode.nodeType===3?s.anchorNode.parentElement:s.anchorNode);
   if(n&&editing.node.contains(n)){
    const cs=getComputedStyle(n);
    fam=cs.fontFamily.split(',')[0].replace(/["']/g,'').trim();size=round(parseFloat(cs.fontSize),1);
    b=parseInt(cs.fontWeight,10)>=600;i=cs.fontStyle==='italic';u=(cs.textDecorationLine||'').includes('underline');
    const m=/rgb\((\d+),\s*(\d+),\s*(\d+)/.exec(cs.color);if(m)col='#'+[1,2,3].map(k=>(+m[k]).toString(16).padStart(2,'0')).join('');
   }
  }
  const sig=all.join('|');
  if(f.dataset.sig!==sig){f.innerHTML='<option value="">Default font</option>'+all.map(x=>'<option>'+esc(x)+'</option>').join('');f.dataset.sig=sig}
  if(fam&&!all.includes(fam)){f.insertAdjacentHTML('beforeend','<option>'+esc(fam)+'</option>')}
  f.value=all.includes(fam)||[...f.options].some(o=>o.value===fam)?fam:'';
  if(document.activeElement!==$('#fSize'))$('#fSize').value=size;
  $('#fB').classList.toggle('on',b);$('#fI').classList.toggle('on',i);$('#fU').classList.toggle('on',u);
  $('#fColor').value=/^#[0-9a-f]{6}$/i.test(col)?col:'#171717';
  const hint=$('#fHint');
  hint.textContent=editing?'Formatting the selected words. Select nothing to format the whole text.':selEls().some(e=>e.type==='text'||e.type==='table')?'Formatting the whole box. Double-click it to change just a few words.':'Click a box to format it, or double-click text to format a few words.';
 }
 root.querySelector('.ribbon').addEventListener('mousedown',ev=>{if(ev.target.closest('button')||ev.target.type==='color')ev.preventDefault()});
 $('#fFont').addEventListener('change',ev=>format('font',ev.target.value));
 let sizeApplied=null;
 const applySize=()=>{const v=parseFloat($('#fSize').value);if(v>=4&&v<=200&&v!==sizeApplied){sizeApplied=v;format('size',v)}};
 $('#fSize').addEventListener('focus',()=>{sizeApplied=parseFloat($('#fSize').value)});
 $('#fSize').addEventListener('keydown',ev=>{if(ev.key==='Enter'){ev.preventDefault();applySize()}});
 $('#fSize').addEventListener('change',applySize);
 $('#fSizeUp').addEventListener('click',()=>format('size',Math.min(200,round(currentSize()+1,1))));
 $('#fSizeDown').addEventListener('click',()=>format('size',Math.max(4,round(currentSize()-1,1))));
 $('#fColor').addEventListener('input',ev=>format('color',ev.target.value));
 ['b','i','u'].forEach(k=>$('#f'+k.toUpperCase()).addEventListener('click',()=>format(k)));
 $$('[data-falign]').forEach(b=>b.addEventListener('click',()=>format('al-'+b.dataset.falign)));

 /* ---------- adding and changing items ---------- */
 const base=o=>({id:nid(),locked:0,...o});
 function placeSpot(w,h){const p=S.page,n=S.els.length%6;return {x:round(Math.min(p.ml+10+n*4,210-p.mr-w)),y:round(Math.min(p.mt+10+n*6,297-p.mb-h))}}
 function addEl(kind,extra){
  finishEdit();
  let e;
  if(kind==='text'){const s=placeSpot(70,10);e=base({type:'text',x:s.x,y:s.y,w:70,h:10,html:'New text',font:'',size:12,lh:1.28,color:'#171717',align:'left',valign:'top',bold:0,italic:0,underline:0,fill:'',bw:0,bc:'#171717',radius:0,pad:0,upper:0})}
  else if(kind==='line'){const s=placeSpot(60,1);e=base({type:'line',x:s.x,y:s.y,w:60,h:.3,th:1,color:'#171717'})}
  else if(kind==='rect'){const s=placeSpot(60,30);e=base({type:'rect',x:s.x,y:s.y,w:60,h:30,fill:'',bw:1,bc:'#171717',radius:0})}
  else if(kind==='table'){const s=placeSpot(100,32);e=base({type:'table',x:s.x,y:s.y,w:100,h:32,rows:4,cols:3,cw:[33.33,33.33,33.34],rh:[8,8,8,8],cells:[['Heading','Heading','Heading'],['','',''],['','',''],['','','']],ca:['left','left','left'],head:1,hfill:'',borders:'all',bw:1,bc:'#343434',pad:1.3,font:'',size:12,color:'#171717',bold:0,bind:''})}
  else e=base({type:'image',x:13,y:12,w:extra.w,h:extra.h,src:extra.src});
  S.els.push(e);S.sel=[e.id];commit();render();setTab('props');
 }
 $$('[data-add]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.add==='image'){$('#imgFile').click();return}addEl(b.dataset.add)}));
 $('#imgFile').addEventListener('change',ev=>{
  const f=ev.target.files[0];ev.target.value='';if(!f)return;
  if(f.size>300*1024){toast('That image is over 300 KB. Use a smaller logo.');return}
  const rd=new FileReader();
  rd.onload=()=>{const im=new Image();im.onload=()=>{const w=40;addEl('image',{src:rd.result,w,h:round(w*im.height/im.width)})};im.src=rd.result};
  rd.readAsDataURL(f);
 });
 $('[data-tool=select]').addEventListener('click',()=>select([]));

 function setProp(k,v){
  finishEdit();
  const list=selEls();if(!list.length)return;
  list.forEach(e=>{
   if(k==='h'&&e.type==='table'){const sum=e.rh.reduce((a,c)=>a+c,0);e.rh=e.rh.map(x=>round(x*v/sum,2))}
   e[k]=v;
   if(e.type==='table')e.h=round(e.rh.reduce((a,c)=>a+c,0),2);
  });
  commit();render();
 }
 function del(){finishEdit();if(!S.sel.length)return;S.els=S.els.filter(e=>!S.sel.includes(e.id));S.sel=[];commit();render()}
 const copy=()=>{clip=JSON.parse(JSON.stringify(selEls()))};
 function paste(){
  finishEdit();if(!clip.length)return;
  const ids=[];
  clip.forEach(c=>{const e=JSON.parse(JSON.stringify(c));e.id=nid();e.x=round(e.x+5);e.y=round(e.y+5);S.els.push(e);ids.push(e.id)});
  clip=clip.map(c=>({...c,x:c.x+5,y:c.y+5}));
  S.sel=ids;commit();render();
 }
 const dup=()=>{copy();paste()};
 function order(dir){
  finishEdit();const list=selEls();if(!list.length)return;
  const rest=S.els.filter(e=>!list.includes(e));
  S.els=dir==='front'?[...rest,...list]:[...list,...rest];
  commit();render();
 }
 function alignTo(axis,where){
  finishEdit();const list=selEls();if(!list.length)return;
  const bb=bbox(list),p=S.page;
  if(axis==='x'){const t=where==='start'?p.ml:where==='mid'?(210-p.mr+p.ml)/2:210-p.mr;const cur=where==='start'?bb.x:where==='mid'?bb.x+bb.w/2:bb.x+bb.w;list.forEach(e=>e.x=round(e.x+t-cur))}
  else{const t=where==='start'?p.mt:where==='mid'?(297-p.mb+p.mt)/2:297-p.mb;const cur=where==='start'?bb.y:where==='mid'?bb.y+bb.h/2:bb.y+bb.h;list.forEach(e=>e.y=round(e.y+t-cur))}
  commit();render();
 }
 function moveAll(dx,dy){finishEdit();S.els.forEach(e=>{e.x=round(e.x+dx);e.y=round(e.y+dy)});commit();render()}
 let tableCell=null;
 // A pointer within 5 screen pixels of a column or row line of a table grabs that line.
 function tableEdge(ev){
  const t=ev.target;
  if(!(t instanceof Element))return null;
  const td=t.closest('td'),nd=t.closest('.el');
  if(!td||!nd)return null;
  const e=byId(+nd.dataset.id);
  if(!e||e.type!=='table'||e.locked)return null;
  const r=td.getBoundingClientRect(),c=+td.dataset.c,row=+td.dataset.r,tol=5;
  if(Math.abs(ev.clientX-r.right)<=tol&&c<e.cols-1)return {kind:'col',e,i:c};
  if(Math.abs(ev.clientX-r.left)<=tol&&c>0)return {kind:'col',e,i:c-1};
  if(Math.abs(ev.clientY-r.bottom)<=tol&&row<e.rows)return {kind:'row',e,i:row};
  if(Math.abs(ev.clientY-r.top)<=tol&&row>0&&row-1<e.rows)return {kind:'row',e,i:row-1};
  return null;
 }
 function cellOp(op){
  finishEdit();
  const e=tableCell&&byId(tableCell.id);
  if(!e||e.type!=='table'){toast('Click a table cell first.');return}
  const r=Math.max(0,Math.min(tableCell.r,e.rows-1)),c=Math.min(tableCell.c,e.cols-1);
  if(op==='rowAbove'||op==='rowBelow'){
   const at=op==='rowAbove'?r:r+1;
   e.cells.splice(at,0,Array(e.cols).fill(''));e.rh.splice(at,0,e.rh[r]||8);e.rows++;
  }else if(op==='colLeft'||op==='colRight'){
   if(e.cols>=12){toast('A table can have up to 12 columns.');return}
   const at=op==='colLeft'?c:c+1,half=round(e.cw[c]/2,2);
   e.cw[c]=half;e.cw.splice(at,0,half);e.ca.splice(at,0,e.ca[c]||'left');
   e.cells.forEach(row=>row.splice(at,0,''));e.cols++;
  }else if(op==='delRowHere'){
   if(e.rows<2)return;
   e.cells.splice(r,1);e.rh.splice(r,1);e.rows--;
  }else if(op==='delColHere'){
   if(e.cols<2)return;
   const w=e.cw[c];e.cw.splice(c,1);e.ca.splice(c,1);e.cells.forEach(row=>row.splice(c,1));e.cols--;
   e.cw[Math.max(0,c-1)]=round(e.cw[Math.max(0,c-1)]+w,2);
  }else if(op==='evenCols'){
   e.cw=e.cw.map(()=>round(100/e.cols,2));
  }
  e.h=round(e.rh.reduce((a,v)=>a+v,0),2);
  tableCell={id:e.id,r:Math.min(r,e.rows-1),c:Math.min(c,e.cols-1)};
  commit();render();
 }
 const menu=document.createElement('div');
 menu.className='le-menu';menu.hidden=true;
 menu.innerHTML=[['rowAbove','Insert row above'],['rowBelow','Insert row below'],['colLeft','Insert column left'],['colRight','Insert column right'],['-'],['delRowHere','Delete this row'],['delColHere','Delete this column'],['-'],['evenCols','Make columns equal']].map(([k,l])=>k==='-'?'<hr>':'<button type="button" data-cell="'+k+'">'+l+'</button>').join('');
 root.appendChild(menu);
 menu.addEventListener('click',ev=>{const b=ev.target.closest('[data-cell]');if(!b)return;menu.hidden=true;cellOp(b.dataset.cell)});
 listen(document,'pointerdown',ev=>{if(!menu.hidden&&!menu.contains(ev.target))menu.hidden=true},true);
 listen(stageEl,'contextmenu',ev=>{
  if(preview)return;
  const td=ev.target.closest('td'),nd=ev.target.closest('.el');
  if(!td||!nd)return;
  ev.preventDefault();finishEdit();
  tableCell={id:+nd.dataset.id,r:+td.dataset.r,c:+td.dataset.c};
  if(!S.sel.includes(tableCell.id)){S.sel=[tableCell.id];render()}
  const box=root.getBoundingClientRect();
  menu.hidden=false;
  menu.style.left=Math.min(ev.clientX-box.left,box.width-200)+'px';
  menu.style.top=Math.min(ev.clientY-box.top,box.height-menu.offsetHeight-8)+'px';
 });
 function tableOp(op){
  finishEdit();const e=selEls()[0];if(!e||e.type!=='table')return;
  if(op==='addRow'){e.cells.push(Array(e.cols).fill(''));e.rh.push(e.rh[e.rh.length-1]||8);e.rows++}
  if(op==='delRow'&&e.rows>1){e.cells.pop();e.rh.pop();e.rows--}
  if(op==='addCol'&&e.cols<12){e.cells.forEach(r=>r.push(''));e.cw.push(round(100/(e.cols+1),2));e.ca.push('left');e.cols++}
  if(op==='delCol'&&e.cols>1){e.cells.forEach(r=>r.pop());e.cw.pop();e.ca.pop();e.cols--}
  e.h=round(e.rh.reduce((a,c)=>a+c,0),2);commit();render();
 }

 /* ---------- keyboard ---------- */
 listen(document,'keydown',ev=>{
  if(!root.isConnected)return;
  const t=ev.target;
  if(editing&&ev.key==='Escape'){ev.preventDefault();finishEdit();return}
  if(t.closest&&t.closest('input,select,textarea,[contenteditable=true]'))return;
  if(!root.contains(t)&&t!==document.body)return;
  const mod=ev.ctrlKey||ev.metaKey,k=ev.key.toLowerCase();
  if(mod&&k==='z'){ev.preventDefault();ev.shiftKey?redo():undo();return}
  if(mod&&k==='y'){ev.preventDefault();redo();return}
  if(mod&&k==='c'){copy();return}
  if(mod&&k==='v'){ev.preventDefault();paste();return}
  if(mod&&k==='d'){ev.preventDefault();dup();return}
  if(mod&&k==='a'){ev.preventDefault();select(S.els.map(e=>e.id));return}
  if(ev.key==='Delete'||ev.key==='Backspace'){ev.preventDefault();del();return}
  if(ev.key==='Escape'){if(preview)togglePreview(false);else select([]);return}
  if(ev.key.startsWith('Arrow')&&S.sel.length){
   ev.preventDefault();
   const st=ev.shiftKey?5:.5;
   const dx=ev.key==='ArrowLeft'?-st:ev.key==='ArrowRight'?st:0,dy=ev.key==='ArrowUp'?-st:ev.key==='ArrowDown'?st:0;
   selEls().filter(e=>!e.locked).forEach(e=>{e.x=round(e.x+dx);e.y=round(e.y+dy)});
   commit();render();
  }
 });
 listen(stageEl,'wheel',ev=>{if(ev.ctrlKey||ev.metaKey){ev.preventDefault();setZoom(S.zoom*(ev.deltaY<0?1.1:.9))}},{passive:false});

 /* ---------- side panels ---------- */
 const fieldList=()=>Object.keys(SAMPLE[S.type]);
 const num=(k,label,v,step=.1,min)=>'<div><span class="lab">'+label+'</span><input type="number" data-k="'+k+'" value="'+v+'" step="'+step+'"'+(min!==undefined?' min="'+min+'"':'')+' id="le-in-'+k+'"></div>';
 const keepFocus=(pane,fn)=>{
  const keep=document.activeElement&&document.activeElement.id&&pane.contains(document.activeElement)?document.activeElement.id:null;
  fn();if(keep){const el=pane.querySelector('#'+keep);if(el)el.focus()}
 };
 function renderProps(){
  const p=$('#pane-props'),list=selEls();
  keepFocus(p,()=>{
   if(!list.length){
    p.innerHTML='<div class="empty"><b>Nothing selected</b><br>Click anything on the page to change it, or add a new item from the tools on the left.</div><div class="sec"><h4>Quick start</h4><div class="btns"><button class="btn" data-act="reset">Start again from the built-in format</button></div><p class="hint">Drag items to move them, drag the square handles to resize, and drag on empty space to select several at once. Double-click text to type, and use the bar above the page for font and size.</p></div>';
    return;
   }
   const e=list[0],multi=list.length>1;
   let h='<div class="sec"><h4>'+(multi?list.length+' items':e.type==='table'&&e.bind?'Items table':e.type)+'</h4>';
   h+='<div class="grid4">'+num('x','X mm',round(e.x))+num('y','Y mm',round(e.y))+num('w','Width',round(e.w))+num('h','Height',round(e.h,2))+'</div>';
   h+='<div class="btns" style="margin-top:8px"><button class="btn" data-act="front">Front</button><button class="btn" data-act="back">Back</button><button class="btn" data-act="dup">Duplicate</button><button class="btn'+(e.locked?' on':'')+'" data-act="lock">'+(e.locked?'Locked':'Lock')+'</button><button class="btn danger" data-act="del">Delete</button></div></div>';
   h+='<div class="sec"><h4>Align to margins</h4><div class="btns"><div class="seg"><button class="btn" data-act="ax-start">Left</button><button class="btn" data-act="ax-mid">Centre</button><button class="btn" data-act="ax-end">Right</button></div><div class="seg"><button class="btn" data-act="ay-start">Top</button><button class="btn" data-act="ay-mid">Middle</button><button class="btn" data-act="ay-end">Bottom</button></div></div></div>';
   if(e.type==='text'&&!multi){
    h+='<div class="sec"><h4>Text box</h4><div class="grid2">'+num('lh','Line height',e.lh||1.28,.05,.8)+'<div><span class="lab">Vertical</span><select data-k="valign" id="le-in-valign">'+['top','middle','bottom'].map(a=>'<option'+(e.valign===a?' selected':'')+'>'+a+'</option>').join('')+'</select></div></div>';
    h+='<div class="btns" style="margin-top:6px"><button class="btn'+(e.upper?' on':'')+'" data-act="upper">CAPITALS</button></div>';
    h+='<div class="row" style="margin-top:8px"><label>Insert field</label><div class="f"><select id="insField"><option value="">Choose&hellip;</option>'+fieldList().map(f=>'<option>'+f+'</option>').join('')+'</select></div></div>';
    h+='<p class="hint">Fields such as {billNo} are filled from each bill. A line whose fields are all empty is left out when printed.</p></div>';
   }
   if(e.type==='text'||e.type==='rect'){
    h+='<div class="sec"><h4>Box</h4>';
    h+='<div class="row"><label>Fill</label><div class="f"><input type="color" data-k="fill" id="le-in-fill" value="'+(e.fill||'#ffffff')+'"><button class="btn" data-act="nofill">No fill</button></div></div>';
    h+='<div class="grid2">'+num('bw','Border px',e.bw||0,.5,0)+num('radius','Corner px',e.radius||0,1,0)+'</div>';
    h+='<div class="row" style="margin-top:6px"><label>Border colour</label><div class="f"><input type="color" data-k="bc" id="le-in-bc" value="'+(e.bc||'#171717')+'"></div></div>';
    if(e.type==='text')h+='<div class="row"><label>Padding mm</label><div class="f"><input type="number" data-k="pad" id="le-in-pad" value="'+(e.pad||0)+'" step=".5" min="0"></div></div>';
    h+='</div>';
   }
   if(e.type==='line')h+='<div class="sec"><h4>Line</h4><div class="grid2">'+num('th','Thickness px',e.th||1,.5,.5)+'<div><span class="lab">Colour</span><input type="color" data-k="color" id="le-in-color" value="'+e.color+'"></div></div></div>';
   if(e.type==='table'&&!multi){
    h+='<div class="sec"><h4>Table</h4>';
    if(e.bind)h+='<p class="hint" style="margin:0 0 8px">This table is filled with the '+(e.bind==='billItems'?'bill':'challan')+'\'s items when printed. Rows here are the empty boxes that stay on the paper.</p>';
    const here=tableCell&&tableCell.id===e.id;
    h+='<div class="btns"><button class="btn" data-act="addRow">+ Row at end</button><button class="btn" data-act="delRow">&minus; Last row</button><button class="btn" data-act="addCol">+ Column at end</button><button class="btn" data-act="delCol">&minus; Last column</button></div>';
    h+='<span class="lab" style="margin-top:8px">'+(here?'Selected cell: row '+(tableCell.r+1)+', column '+(tableCell.c+1):'Click a cell to insert next to it')+'</span><div class="btns"><button class="btn" data-cellop="rowAbove">Row above</button><button class="btn" data-cellop="rowBelow">Row below</button><button class="btn" data-cellop="colLeft">Column left</button><button class="btn" data-cellop="colRight">Column right</button><button class="btn danger" data-cellop="delRowHere">Delete row</button><button class="btn danger" data-cellop="delColHere">Delete column</button></div>';
    const va=e.valign||(e.bind==='challanItems'?'top':'middle');
    h+='<div class="grid2" style="margin-top:6px"><div><span class="lab">Text in rows</span><select data-k="valign" id="le-in-tvalign">'+[['top','Top of the row'],['middle','Middle of the row'],['bottom','Bottom of the row']].map(o=>'<option value="'+o[0]+'"'+(va===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></div></div>';
    h+='<div class="grid2" style="margin-top:6px"><div><span class="lab">Empty rows</span><select data-k="blankLines" id="le-in-blank"><option value="1"'+(e.blankLines!==0?' selected':'')+'>With lines</option><option value="0"'+(e.blankLines===0?' selected':'')+'>No lines (one open box)</option></select></div></div>';
    h+='<div class="grid2" style="margin-top:8px"><div><span class="lab">Borders</span><select data-k="borders" id="le-in-borders">'+[['all','All lines'],['outer','Outer box only'],['h','Horizontal only'],['v','Vertical only'],['none','None']].map(o=>'<option value="'+o[0]+'"'+(e.borders===o[0]?' selected':'')+'>'+o[1]+'</option>').join('')+'</select></div>'+num('bw','Line px',e.bw,.5,0)+num('pad','Cell padding mm',e.pad,.1,0)+'<div><span class="lab">Line colour</span><input type="color" data-k="bc" id="le-in-bc" value="'+e.bc+'"></div></div>';
    h+='<div class="grid2" style="margin-top:6px"><div><span class="lab">Header row</span><select data-k="head" id="le-in-head"><option value="1"'+(e.head?' selected':'')+'>Bold, centred</option><option value="0"'+(e.head?'':' selected')+'>Plain</option></select></div><div><span class="lab">Header fill</span><input type="color" data-k="hfill" id="le-in-hfill" value="'+(e.hfill||'#ffffff')+'"></div></div>';
    h+='<div class="grid2" style="margin-top:6px"><div><span class="lab">Header height mm</span><input type="number" data-rh="head" id="le-in-rhh" value="'+e.rh[0]+'" step=".5" min="3"></div><div><span class="lab">Row height mm</span><input type="number" data-rh="body" id="le-in-rhb" value="'+(e.rh[1]??e.rh[0])+'" step=".5" min="3"></div></div>';
    h+='<span class="lab" style="margin-top:10px">Columns: width % and alignment</span>';
    e.cw.forEach((w,c)=>{h+='<div class="colrow"><span>#'+(c+1)+'</span><input type="number" data-cw="'+c+'" id="le-in-cw'+c+'" value="'+w+'" step=".5" min="2"><select data-ca="'+c+'" id="le-in-ca'+c+'">'+['left','center','right'].map(a=>'<option'+(e.ca[c]===a?' selected':'')+'>'+a+'</option>').join('')+'</select></div>'});
    if(e.bind){
     h+='<div class="row" style="margin-top:8px"><label>Item field</label><div class="f"><select id="insItemField"><option value="">Insert&hellip;</option>'+ITEM_FIELDS[e.bind].map(f=>'<option>'+f+'</option>').join('')+'</select></div></div>';
     h+='<p class="hint" style="margin:0 0 6px">The first item row is the format for every item. Double-click a cell in it to change text, move fields or set a font and size; each item fills it with its own values.</p>';
    }
    h+='<p class="hint">Drag a column or row line to resize it. Right-click a cell to insert or delete rows and columns. Double-click a cell to type.</p></div>';
   }
   p.innerHTML=h;
  });
 }
 $('#pane-props').addEventListener('change',ev=>{
  const t=ev.target;
  if(t.id==='insItemField'){
   const f=t.value;t.value='';if(!f)return;
   if(editing&&editing.kind==='cell'){restoreSelection();document.execCommand('insertText',false,'{'+f+'}');editing.dirty=true}
   else toast('Double-click a cell in the first item row, then insert the field.');
   return;
  }
  if(t.id==='insField'){
   const f=t.value;t.value='';if(!f)return;
   const tok='{'+f+'}';
   if(editing){restoreSelection();document.execCommand('insertText',false,tok);editing.dirty=true}
   else{const e=selEls()[0];if(e&&e.type==='text'){e.html+=' '+tok;commit();render()}}
   return;
  }
  if(t.dataset.k){
   const k=t.dataset.k;let v=t.type==='number'?parseFloat(t.value):t.value;
   if(t.type==='number'&&!isFinite(v))return;
   if(k==='head'||k==='blankLines')v=t.value==='1'?1:0;
   setProp(k,v);return;
  }
  const e=selEls()[0];if(!e)return;
  if(t.dataset.rh){const v=parseFloat(t.value);if(!isFinite(v))return;e.rh=e.rh.map((x,i)=>t.dataset.rh==='head'?(i===0?v:x):(i===0&&e.head?x:v));e.h=round(e.rh.reduce((a,c)=>a+c,0),2);commit();render();return}
  if(t.dataset.cw!==undefined){const v=parseFloat(t.value);if(isFinite(v)){e.cw[+t.dataset.cw]=v;commit();render()}return}
  if(t.dataset.ca!==undefined){e.ca[+t.dataset.ca]=t.value;commit();render()}
 });
 $('#pane-props').addEventListener('click',ev=>{
  const b=ev.target.closest('[data-act]');if(!b)return;
  const a=b.dataset.act,list=selEls();
  if(a==='reset'){confirmStartAgain();return}
  if(a==='front')order('front');else if(a==='back')order('back');
  else if(a==='dup')dup();else if(a==='del')del();
  else if(a==='lock'){finishEdit();list.forEach(x=>x.locked=x.locked?0:1);commit();render()}
  else if(a.startsWith('ax-'))alignTo('x',a.slice(3));
  else if(a.startsWith('ay-'))alignTo('y',a.slice(3));
  else if(a==='upper')setProp('upper',list[0].upper?0:1);
  else if(a==='nofill')setProp('fill','');
  else if(['addRow','delRow','addCol','delCol'].includes(a))tableOp(a);
 });
 $('#pane-props').addEventListener('click',ev=>{const b=ev.target.closest('[data-cellop]');if(b)cellOp(b.dataset.cellop)});

 function renderPage(){
  const p=$('#pane-page'),g=S.page;
  keepFocus(p,()=>{
   p.innerHTML=
   '<div class="sec"><h4>Page margins (mm)</h4><div class="grid2">'+
   '<div><span class="lab">Top</span><input type="number" data-pg="mt" id="le-pg-mt" value="'+g.mt+'" step=".5" min="0"></div>'+
   '<div><span class="lab">Bottom</span><input type="number" data-pg="mb" id="le-pg-mb" value="'+g.mb+'" step=".5" min="0"></div>'+
   '<div><span class="lab">Left</span><input type="number" data-pg="ml" id="le-pg-ml" value="'+g.ml+'" step=".5" min="0"></div>'+
   '<div><span class="lab">Right</span><input type="number" data-pg="mr" id="le-pg-mr" value="'+g.mr+'" step=".5" min="0"></div></div>'+
   '<p class="hint">Margins are guides. Items snap to them and the align buttons use them. Top 38.1 mm is the 1.5 inch gap on the pre-printed paper.</p></div>'+
   '<div class="sec"><h4>Move everything</h4><div class="btns"><button class="btn" data-pa="0,-1">Up 1 mm</button><button class="btn" data-pa="0,1">Down 1 mm</button><button class="btn" data-pa="-1,0">Left 1 mm</button><button class="btn" data-pa="1,0">Right 1 mm</button></div><div class="btns" style="margin-top:6px"><button class="btn" data-pa="0,-5">Up 5 mm</button><button class="btn" data-pa="0,5">Down 5 mm</button></div></div>'+
   '<div class="sec"><h4>Font for all text</h4><div class="row"><label>Font</label><div class="f"><select id="allFont">'+[...new Set([...BASE_FONTS,...fontNames,...installedFonts])].map(f=>'<option>'+esc(f)+'</option>').join('')+'</select></div></div><div class="row"><label>Size px</label><div class="f"><input type="number" id="allSize" value="12" step=".5" min="6"></div></div><div class="btns"><button class="btn" data-pa="allfont">Apply to every item</button></div><p class="hint">This replaces any font or size you set on single words.</p></div>'+
   '<div class="sec"><h4>More fonts</h4><div class="btns"><button class="btn" data-pa="loadfonts">Load all my fonts</button><button class="btn" data-pa="upfont">Upload font file</button></div><input type="file" id="fontFile" accept=".ttf,.otf,.woff,.woff2" hidden><p class="hint">Loading your fonts needs Chrome or Edge and your permission. An uploaded font (up to 650 KB) is saved for everyone, so it prints the same on every computer.</p>'+
   (fontNames.length?'<div class="btns" style="margin-top:6px">'+fontNames.map(n=>'<button class="btn danger" data-pa="delfont:'+esc(n)+'" title="Remove this uploaded font">'+esc(n)+' &times;</button>').join('')+'</div>':'')+'</div>';
  });
 }
 $('#pane-page').addEventListener('change',async ev=>{
  const t=ev.target;
  if(t.dataset.pg){const v=parseFloat(t.value);if(isFinite(v)){finishEdit();S.page[t.dataset.pg]=v;commit();render()}return}
  if(t.id==='fontFile'){
   const f=t.files[0];t.value='';if(!f)return;
   if(f.size>650*1024){toast('That font file is over 650 KB.');return}
   try{
    const buf=new Uint8Array(await f.arrayBuffer());let bin='';
    for(let i=0;i<buf.length;i+=8192)bin+=String.fromCharCode.apply(null,buf.subarray(i,i+8192));
    const ext=(f.name.split('.').pop()||'').toLowerCase();
    const mime=ext==='otf'?'font/otf':ext==='woff'?'font/woff':ext==='woff2'?'font/woff2':'font/ttf';
    const name=f.name.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').replace(/[^\w .\-()]/g,'').trim();
    await opts.onUploadFont(name,mime,btoa(bin));
    toast('Font "'+name+'" added for everyone');
   }catch(e){toast(e?.message||'Could not add that font.')}
  }
 });
 $('#pane-page').addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-pa]');if(!b)return;
  const a=b.dataset.pa;
  if(a==='allfont'){finishEdit();const f=$('#allFont').value,s=parseFloat($('#allSize').value)||12;S.els.forEach(e=>{if(e.type==='text'){e.font=f;e.size=s;e.html=e.html.replace(/<\/?span[^>]*>/g,'')}else if(e.type==='table'){e.font=f;e.size=s}});commit();render();toast('Font applied to every item');return}
  if(a==='loadfonts'){loadLocalFonts();return}
  if(a==='upfont'){$('#fontFile').click();return}
  if(a.startsWith('delfont:')){try{await opts.onDeleteFont(a.slice(8));toast('Font removed')}catch(e){toast(e?.message||'Could not remove the font.')}return}
  const [dx,dy]=a.split(',').map(Number);moveAll(dx,dy);
 });
 async function loadLocalFonts(){
  try{
   if(!window.queryLocalFonts)throw new Error('This browser cannot list installed fonts. Use Chrome or Edge, or upload a font file.');
   const list=await window.queryLocalFonts();
   installedFonts=[...new Set(list.map(f=>f.family))].sort();
   toast(installedFonts.length+' fonts loaded');render();
  }catch(e){toast(e.message||'Could not load fonts')}
 }
 function renderLayers(){
  $('#pane-layers').innerHTML='<div class="sec"><h4>Top to bottom</h4>'+([...S.els].reverse().map(e=>{
   const nm=e.type==='text'?e.html.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim():e.type==='table'?e.rows+' x '+e.cols+' table':e.type;
   return '<div class="layer'+(S.sel.includes(e.id)?' on':'')+'" data-lid="'+e.id+'"><span class="kind">'+e.type+'</span><span class="nm">'+esc(nm||'(empty)')+'</span>'+(e.locked?'<span class="kind">lock</span>':'')+'</div>';
  }).join('')||'<div class="empty">No items yet.</div>')+'</div>';
 }
 $('#pane-layers').addEventListener('click',ev=>{
  const l=ev.target.closest('[data-lid]');if(!l)return;
  const id=+l.dataset.lid;select(ev.shiftKey?(S.sel.includes(id)?S.sel.filter(i=>i!==id):[...S.sel,id]):[id]);
 });
 function renderStatus(){
  const l=selEls();
  $('#stSel').innerHTML=l.length?'<b>'+(l.length>1?l.length+' items':l[0].type)+'</b> &nbsp; X '+round(bbox(l).x)+'  Y '+round(bbox(l).y)+'  W '+round(bbox(l).w)+'  H '+round(bbox(l).h)+' mm':'Nothing selected';
 }
 function setTab(t){
  $$('.tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
  ['props','page','layers'].forEach(n=>$('#pane-'+n).hidden=n!==t);
 }
 $$('.tabs button').forEach(b=>b.addEventListener('click',()=>{finishEdit();setTab(b.dataset.tab)}));

 /* ---------- top bar ---------- */
 function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>t.hidden=true,3200)}
 let previewFrame=null;
 function showPreviewFrame(){
  if(previewFrame)previewFrame.remove();
  previewFrame=document.createElement('iframe');
  previewFrame.className='le-preview-frame';
  previewFrame.title='Print preview';
  previewFrame.srcdoc=layoutDocumentHtml(currentLayout(),outputData(),fontCss());
  sheetEl.appendChild(previewFrame);
  applyZoom();
 }
 function togglePreview(on){
  finishEdit();
  preview=on===undefined?!preview:on;
  root.classList.toggle('previewing',preview);
  $('#bPreview').textContent=preview?'Back to editing':'Preview';
  $('#bPreview').classList.toggle('on',preview);
  if(preview){S.sel=[];showPreviewFrame()}
  else if(previewFrame){previewFrame.remove();previewFrame=null}
  render();setTimeout(fitZoom,30);
 }
 async function doPrint(){
  finishEdit();
  try{toast('Opening print…');await printLayout(currentLayout(),outputData(),fontCss())}
  catch(e){toast(e?.message||'Could not print.')}
 }
 async function doPdf(){
  finishEdit();
  const b=$('#bPdf');b.disabled=true;b.textContent='Making PDF…';
  try{await layoutPdf(currentLayout(),outputData(),fontCss(),pickedName||((S.type==='bill'?'Bill':'Challan')+'-layout.pdf'));toast('PDF downloaded')}
  catch(e){toast(e?.message||'Could not make the PDF.')}
  finally{b.disabled=false;b.textContent='PDF'}
 }
 $('#bPrint').addEventListener('click',doPrint);
 $('#bPdf').addEventListener('click',doPdf);
 async function fillDataPick(){
  const sel=$('#dataPick');
  sel.innerHTML='<option value="">Sample data</option>';pickedData=null;pickedName='';
  if(!opts.loadRecords)return;
  try{
   const list=await opts.loadRecords(S.type);
   sel.innerHTML='<option value="">Sample data</option>'+list.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.label)+'</option>').join('');
   // Start with the newest real bill or challan, so the design shows real text from the first moment.
   if(list.length&&!sel.value){sel.value=list[0].id;sel.dispatchEvent(new Event('change'))}
  }catch(e){}
 }
 $('#dataPick').addEventListener('change',async ev=>{
  const id=ev.target.value;
  if(!id){dataTicket++;pickedData=null;pickedName='';render();if(preview)showPreviewFrame();return}
  const label=ev.target.selectedOptions[0]?.textContent||'';
  const typeAtStart=S.type,ticket=++dataTicket;
  toast('Loading '+label+'…');ev.target.disabled=true;
  try{const r=await opts.loadRecordData(S.type,id);if(S.type!==typeAtStart||ticket!==dataTicket)return;pickedData=r.data;pickedName=r.fileName;render();toast('Showing '+label+'. Preview, Print and PDF use it too.');if(preview)showPreviewFrame()}
  catch(e){toast(e?.message||'Could not load that record.');ev.target.value=''}
  finally{ev.target.disabled=false}
 });
 $('#bPreview').addEventListener('click',()=>togglePreview());
 $('#undo').addEventListener('click',undo);$('#redo').addEventListener('click',redo);
 $('#zin').addEventListener('click',()=>setZoom(S.zoom*1.15));
 $('#zout').addEventListener('click',()=>setZoom(S.zoom/1.15));
 $('#zfit').addEventListener('click',fitZoom);
 const flagBtn=(id,key)=>{$(id).addEventListener('click',()=>{finishEdit();S.page[key]=!S.page[key];commit();render();syncFlags()})};
 flagBtn('#tSnap','snap');flagBtn('#tGrid','grid');flagBtn('#tMargins','margins');
 function syncFlags(){$('#tSnap').classList.toggle('on',!!S.page.snap);$('#tGrid').classList.toggle('on',!!S.page.grid);$('#tMargins').classList.toggle('on',!!S.page.margins)}
 $('#docType').addEventListener('change',ev=>{
  const next=ev.target.value;
  if(dirty){
   ev.target.value=S.type;
   openModal('<h3>Leave without saving?</h3><p>You have changes on the '+(S.type==='bill'?'bill':'challan')+' layout that are not saved.</p><div class="btns"><button class="btn" id="mNo">Keep editing</button><button class="btn danger" id="mYes">Discard changes</button></div>',{mNo:closeModal,mYes:()=>{closeModal();$('#docType').value=next;loadType(next)}});
   return;
  }
  loadType(next);
 });

 /* ---------- dialogs ---------- */
 const modal=$('#modal'),card=$('#modalCard');
 listen(modal,'click',ev=>{if(ev.target===modal)closeModal()});
 function openModal(html,handlers){card.innerHTML=html;modal.hidden=false;Object.entries(handlers||{}).forEach(([id,fn])=>{const b=card.querySelector('#'+id);if(b)b.onclick=fn})}
 function closeModal(){modal.hidden=true}
 function confirmStartAgain(){
  openModal('<h3>Start again from the built-in format?</h3><p>The editor goes back to the format used today. Nothing changes for printing until you save.</p><div class="btns"><button class="btn" id="mNo">Cancel</button><button class="btn danger" id="mYes">Start again</button></div>',{mNo:closeModal,mYes:()=>{closeModal();loadType(S.type,true);dirty=true;renderBadge()}});
 }
 const label=()=>DOC_LABEL[S.type];
 $('#bSave').addEventListener('click',()=>{
  finishEdit();
  openModal('<h3>Save this layout for '+label()+'?</h3><p>Every '+(S.type==='bill'?'bill':'challan')+' that anyone prints, previews or downloads as PDF will use this layout from now on.</p><div class="btns"><button class="btn" id="mNo">Cancel</button><button class="btn on" id="mNext">Continue</button></div>',{
   mNo:closeModal,
   mNext:()=>openModal('<h3>Final check</h3><p>This changes the paper format for <b>all '+label().toLowerCase()+'</b>, for every staff member, on every computer. You can change it again later, or go back to the built-in format.</p><div class="btns"><button class="btn" id="mNo2">Go back</button><button class="btn on" id="mYes">Yes, use this format everywhere</button></div>',{
    mNo2:closeModal,
    mYes:async()=>{
     const b=card.querySelector('#mYes');b.disabled=true;b.textContent='Saving...';
     try{
      const saved=await opts.onSave(S.type,JSON.parse(snap()));
      layouts[S.type]=saved;dirty=false;past=[snap()];future=[];updateUndo();renderBadge();closeModal();
      toast(label()+' layout saved. All new prints use it now.');
     }catch(e){closeModal();toast(e?.message||'Could not save. Nothing was changed.')}
    }
   })
  });
 });
 $('#bUseDefault').addEventListener('click',()=>{
  if(!layouts[S.type]){toast('The built-in format is already in use for '+label()+'.');return}
  openModal('<h3>Go back to the built-in format?</h3><p>The saved '+(S.type==='bill'?'bill':'challan')+' layout stops being used. Bills and challans print in the original format again.</p><div class="btns"><button class="btn" id="mNo">Cancel</button><button class="btn danger" id="mYes">Stop using saved layout</button></div>',{
   mNo:closeModal,
   mYes:async()=>{
    try{await opts.onReset(S.type);layouts[S.type]=null;closeModal();loadType(S.type);toast('Built-in format is in use again for '+label())}
    catch(e){closeModal();toast(e?.message||'Could not change it.')}
   }
  });
 });
 $('#bIO').addEventListener('click',()=>{
  finishEdit();
  openModal('<h3>Export or import this layout</h3><p>Copy the text to keep a backup. To load one, paste it here and press Load. Loading does not save it for everyone.</p><textarea id="ioText" spellcheck="false"></textarea><div class="btns"><button class="btn" id="ioClose">Close</button><button class="btn" id="ioCopy">Copy</button><button class="btn on" id="ioLoad">Load pasted layout</button></div>',{
   ioClose:closeModal,
   ioCopy:async()=>{try{await navigator.clipboard.writeText($('#ioText').value);toast('Copied')}catch(e){$('#ioText').select();toast('Press Ctrl+C to copy')}},
   ioLoad:()=>{
    try{
     const d=JSON.parse($('#ioText').value);
     if(!d.page||!Array.isArray(d.els))throw 0;
     S.page=d.page;S.els=d.els;S.nid=d.nid||d.els.reduce((m,e)=>Math.max(m,e.id),0)+1;S.sel=[];
     commit();render();syncFlags();closeModal();toast('Layout loaded. Press Save to use it.');
    }catch(e){toast('That text is not a layout. Paste the exported text exactly.')}
   }
  });
  $('#ioText').value=JSON.stringify({page:S.page,els:S.els,nid:S.nid},null,1);
 });
 const onResize=()=>fitZoom();
 listen(window,'resize',onResize);
 const beforeUnload=ev=>{if(dirty){ev.preventDefault();ev.returnValue=''}};
 listen(window,'beforeunload',beforeUnload);

 loadType('bill');
 setTimeout(fitZoom,50);

 return {
  setFonts(list){fontNames=list.map(f=>f.name);syncRibbon();if(!editing)renderPage()},
  isDirty:()=>dirty,
  destroy(){disposers.forEach(d=>d())}
 };
}
