'use client';
import {useEffect,useRef} from 'react';
import {mountLayoutEditor} from '@/lib/layout-editor-core.js';
import './layout-editor.css';

const MARKUP=`
<div class="app">
 <header class="top">
  <div class="brand">Layout Editor<small>BILLS AND CHALLANS</small></div>
  <div class="grp"><select id="docType" aria-label="Document"><option value="bill">Bill</option><option value="challan">Challan</option></select><span class="badge" id="badge"></span></div>
  <div class="grp"><button class="tb" id="undo" title="Undo (Ctrl+Z)">Undo</button><button class="tb" id="redo" title="Redo (Ctrl+Y)">Redo</button></div>
  <div class="grp"><button class="tb" id="zout" aria-label="Zoom out">&minus;</button><span class="zoomval" id="zval">100%</span><button class="tb" id="zin" aria-label="Zoom in">+</button><button class="tb" id="zfit">Fit</button></div>
  <div class="grp"><button class="tb on" id="tSnap" title="Snap to margins, centre and other items">Snap</button><button class="tb" id="tGrid" title="Show a 5 mm grid">Grid</button><button class="tb on" id="tMargins" title="Show page margins">Margins</button></div>
  <div class="grp" style="margin-left:auto"><select id="dataPick" aria-label="Data used for preview and print" title="Data used for Preview, Print and PDF"><option value="">Sample data</option></select><button class="tb" id="bPreview">Preview</button><button class="tb" id="bPrint">Print</button><button class="tb" id="bPdf">PDF</button><button class="tb" id="bIO">Export / Import</button><button class="tb" id="bUseDefault" title="Go back to the built-in format">Use built-in format</button><button class="tb pri" id="bSave">Save layout</button></div>
 </header>
 <div class="ribbon" role="toolbar" aria-label="Text formatting">
  <select id="fFont" aria-label="Font"></select>
  <div class="sizebox"><button class="rb" id="fSizeDown" title="Smaller" type="button">A&minus;</button><input type="number" id="fSize" step=".5" min="4" max="200" aria-label="Font size in px"><button class="rb" id="fSizeUp" title="Bigger" type="button">A+</button></div>
  <div class="rseg"><button class="rb" id="fB" type="button" title="Bold" style="font-weight:800">B</button><button class="rb" id="fI" type="button" title="Italic" style="font-style:italic">I</button><button class="rb" id="fU" type="button" title="Underline" style="text-decoration:underline">U</button></div>
  <input type="color" id="fColor" title="Text colour" aria-label="Text colour">
  <div class="rseg"><button class="rb" data-falign="left" type="button" title="Align left">Left</button><button class="rb" data-falign="center" type="button" title="Centre">Centre</button><button class="rb" data-falign="right" type="button" title="Align right">Right</button></div>
  <span class="fhint" id="fHint"></span>
 </div>
 <div class="main">
  <nav class="rail" aria-label="Tools">
   <button class="tool on" data-tool="select" title="Select and move"><svg viewBox="0 0 24 24"><path d="M5 3l14 8-6 2-3 6z"/></svg>Select</button>
   <hr>
   <button class="tool" data-add="text" title="Add text"><svg viewBox="0 0 24 24"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg>Text</button>
   <button class="tool" data-add="table" title="Add table"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="1"/><path d="M3 10h18M3 15h18M9 5v14M15 5v14"/></svg>Table</button>
   <button class="tool" data-add="line" title="Add line"><svg viewBox="0 0 24 24"><path d="M4 12h16"/></svg>Line</button>
   <button class="tool" data-add="rect" title="Add box"><svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="1"/></svg>Box</button>
   <button class="tool" data-add="image" title="Add image or logo"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="1"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>Image</button>
   <input type="file" id="imgFile" accept="image/png,image/jpeg,image/gif,image/webp" hidden>
  </nav>
  <section class="stage" id="stage" aria-label="Page"><div class="sheet" id="sheet"><div class="page" id="page"></div></div></section>
  <aside class="side">
   <div class="tabs" role="tablist"><button class="on" data-tab="props" role="tab">Properties</button><button data-tab="page" role="tab">Page</button><button data-tab="layers" role="tab">Layers</button></div>
   <div class="pane" id="pane-props"></div><div class="pane" id="pane-page" hidden></div><div class="pane" id="pane-layers" hidden></div>
  </aside>
 </div>
 <footer class="status"><span>Page <b>A4 210 &times; 297 mm</b></span><span id="stSel">Nothing selected</span><span id="stPos">Cursor &ndash;</span><span style="margin-left:auto">Double-click text or a table cell to type. Arrow keys nudge, Shift+arrows move 5 mm.</span></footer>
</div>
<div class="toast" id="toast" hidden></div>
<div class="modal" id="modal" hidden><div class="card" id="modalCard"></div></div>`;

export default function LayoutEditor({layouts,fonts,fontCss,onSave,onReset,onUploadFont,onDeleteFont,loadRecords,loadRecordData}){
 const root=useRef(null),editor=useRef(null),handlers=useRef({});
 handlers.current={onSave,onReset,onUploadFont,onDeleteFont,loadRecords,loadRecordData,fontCss};
 useEffect(()=>{
  editor.current=mountLayoutEditor(root.current,{
   layouts,fonts,
   onSave:(type,layout)=>handlers.current.onSave(type,layout),
   onReset:type=>handlers.current.onReset(type),
   onUploadFont:(name,mime,data)=>handlers.current.onUploadFont(name,mime,data),
   onDeleteFont:name=>handlers.current.onDeleteFont(name),
   loadRecords:type=>handlers.current.loadRecords(type),
   loadRecordData:(type,id)=>handlers.current.loadRecordData(type,id),
   fontCss:()=>handlers.current.fontCss||''
  });
  return()=>editor.current?.destroy();
 },[]);
 useEffect(()=>{editor.current?.setFonts(fonts)},[fonts]);
 return <div className="le" ref={root} dangerouslySetInnerHTML={{__html:MARKUP}}/>;
}
