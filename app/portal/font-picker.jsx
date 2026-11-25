'use client';
import {useEffect,useRef,useState} from 'react';
import {FONT_SIZES,readSavedSize,writeSavedSize,COMMON_FONTS,DEFAULT_FONT,cssFontFamily,customFontCss,deleteCustomFont,loadCustomFonts,queryInstalledFonts,readSavedFont,saveCustomFont,writeSavedFont} from '@/lib/document-font.mjs';

const urls=new Map();

/** Font state shared by Bills and Challans: the chosen font, uploaded fonts and the @font-face CSS. */
export function useDocumentFont(){
 const [font,setFontState]=useState(DEFAULT_FONT);
 const [remember,setRemember]=useState(false);
 const [fontSize,setFontSizeState]=useState('');
 const [custom,setCustom]=useState([]);
 const [installed,setInstalled]=useState([]);
 const [message,setMessage]=useState('');
 const [fontCss,setFontCss]=useState('');
 useEffect(()=>{
  const saved=readSavedFont();
  if(saved){setFontState(saved);setRemember(true)}
  const savedSize=readSavedSize();
  if(savedSize){setFontSizeState(savedSize);setRemember(true)}
  loadCustomFonts().then(setCustom);
 },[]);
 useEffect(()=>{
  const css=customFontCss(custom,urls);
  setFontCss(css);
  let style=document.getElementById('document-custom-fonts');
  if(!style){style=document.createElement('style');style.id='document-custom-fonts';document.head.appendChild(style)}
  style.textContent=css;
 },[custom]);
 const setFont=name=>{setFontState(name);if(remember)writeSavedFont(name)};
 const setFontSize=size=>{setFontSizeState(size);if(remember)writeSavedSize(size)};
 const setRememberFont=value=>{setRemember(value);writeSavedFont(value?font:'');writeSavedSize(value?fontSize:'')};
 async function upload(file){
  if(!file)return;
  try{const name=await saveCustomFont(file);setCustom(await loadCustomFonts());setFont(name);setMessage(`Font "${name}" added.`)}
  catch{setMessage('Could not read that font file.')}
 }
 async function loadInstalled(){
  try{const list=await queryInstalledFonts();setInstalled(list);setMessage(`${list.length} fonts loaded from this computer.`)}
  catch(error){setMessage(error?.message||'Could not load installed fonts.')}
 }
 async function removeCustom(name){
  await deleteCustomFont(name);setCustom(await loadCustomFonts());
  if(font===name)setFont(DEFAULT_FONT);
 }
 return {font,setFont,fontSize,setFontSize,remember,setRememberFont,custom,installed,message,fontCss,upload,loadInstalled,removeCustom};
}

export default function FontPicker({state}){
 const input=useRef(null);
 const {font,setFont,fontSize,setFontSize,remember,setRememberFont,custom,installed,message,upload,loadInstalled,removeCustom}=state;
 const known=new Set([...COMMON_FONTS,...installed,...custom.map(item=>item.name)]);
 const extra=!font||known.has(font)?null:<option value={font}>{font}</option>;
 const isCustom=custom.some(item=>item.name===font);
 return <section className="font-panel" aria-label="Document font">
  <div className="font-panel-main">
   <div className="font-panel-head">
    <span className="font-panel-icon" aria-hidden="true">Aa</span>
    <div><strong>Document font &amp; size</strong><small>Used for Print, Preview and PDF of every bill and challan</small></div>
   </div>
   <div className="font-panel-controls">
    <select className="font-select" value={font} onChange={event=>setFont(event.target.value)} aria-label="Document font">
     <option value="">Default (original)</option>
     {extra}
     {custom.length>0&&<optgroup label="My uploaded fonts">{custom.map(item=><option key={item.name} value={item.name}>{item.name}</option>)}</optgroup>}
     {installed.length>0&&<optgroup label="Installed on this computer">{installed.map(name=><option key={name} value={name}>{name}</option>)}</optgroup>}
     <optgroup label="Common fonts">{COMMON_FONTS.map(name=><option key={name} value={name}>{name}</option>)}</optgroup>
    </select>
    <select className="font-select font-size-select" value={fontSize} onChange={event=>setFontSize(event.target.value)} aria-label="Document font size">
     <option value="">Size: Default</option>
     {FONT_SIZES.map(size=><option key={size} value={String(size)}>{size}px</option>)}
    </select>
    <button type="button" className="font-btn" onClick={loadInstalled}>Load all my fonts</button>
    <button type="button" className="font-btn" onClick={()=>input.current?.click()}>Upload font</button>
    {isCustom&&<button type="button" className="font-btn font-btn-danger" onClick={()=>removeCustom(font)}>Remove</button>}
    <input ref={input} type="file" accept=".ttf,.otf,.woff,.woff2" hidden onChange={event=>{upload(event.target.files?.[0]);event.target.value=''}}/>
   </div>
  </div>
  <div className="font-panel-side">
   <div className="font-sample" style={{...(font?{fontFamily:cssFontFamily(font)}:{}),...(fontSize?{fontSize:fontSize+'px'}:{})}} aria-label="Font sample">
    <span style={fontSize?{fontSize:'inherit'}:undefined}>Bill No. 1024 &middot; Pinnacle Foils Ltd</span>
    <b style={fontSize?{fontSize:'inherit'}:undefined}>Aa Bb 0123456789 &#2476;&#2494;&#2434;&#2482;&#2494;</b>
   </div>
   <label className="font-toggle">
    <input type="checkbox" checked={remember} onChange={event=>setRememberFont(event.target.checked)}/>
    <span className="font-toggle-track" aria-hidden="true"><i/></span>
    <span>Save for next time</span>
   </label>
  </div>
  {message&&<p className="font-panel-message" role="status">{message}</p>}
 </section>;
}
