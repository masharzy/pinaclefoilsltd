'use client';
import {useEffect,useRef,useState} from 'react';
import {COMMON_FONTS,DEFAULT_FONT,customFontCss,deleteCustomFont,loadCustomFonts,queryInstalledFonts,readSavedFont,saveCustomFont,writeSavedFont} from '@/lib/document-font.mjs';

const urls=new Map();

/** Font state shared by Bills and Challans: the chosen font, uploaded fonts and the @font-face CSS. */
export function useDocumentFont(){
 const [font,setFontState]=useState(DEFAULT_FONT);
 const [remember,setRemember]=useState(false);
 const [custom,setCustom]=useState([]);
 const [installed,setInstalled]=useState([]);
 const [message,setMessage]=useState('');
 const [fontCss,setFontCss]=useState('');
 useEffect(()=>{
  const saved=readSavedFont();
  if(saved){setFontState(saved);setRemember(true)}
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
 const setRememberFont=value=>{setRemember(value);writeSavedFont(value?font:'')};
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
 return {font,setFont,remember,setRememberFont,custom,installed,message,fontCss,upload,loadInstalled,removeCustom};
}

export default function FontPicker({state}){
 const input=useRef(null);
 const {font,setFont,remember,setRememberFont,custom,installed,message,upload,loadInstalled,removeCustom}=state;
 const known=new Set([...COMMON_FONTS,...installed,...custom.map(item=>item.name)]);
 const options=!font||known.has(font)?null:<option value={font}>{font}</option>;
 return <div className="document-font-picker">
  <label>Document font{' '}
   <select value={font} onChange={event=>setFont(event.target.value)} aria-label="Document font">
    <option value="">Default (original)</option>
    {options}
    {custom.length>0&&<optgroup label="My uploaded fonts">{custom.map(item=><option key={item.name} value={item.name}>{item.name}</option>)}</optgroup>}
    {installed.length>0&&<optgroup label="Installed on this computer">{installed.map(name=><option key={name} value={name}>{name}</option>)}</optgroup>}
    <optgroup label="Common fonts">{COMMON_FONTS.map(name=><option key={name} value={name}>{name}</option>)}</optgroup>
   </select>
  </label>
  <button type="button" className="secondary-action" onClick={loadInstalled}>Load all my fonts</button>
  <button type="button" className="secondary-action" onClick={()=>input.current?.click()}>Upload font</button>
  {custom.some(item=>item.name===font)&&<button type="button" className="secondary-action" onClick={()=>removeCustom(font)}>Remove this font</button>}
  <input ref={input} type="file" accept=".ttf,.otf,.woff,.woff2" hidden onChange={event=>{upload(event.target.files?.[0]);event.target.value=''}}/>
  <label className="document-font-save"><input type="checkbox" checked={remember} onChange={event=>setRememberFont(event.target.checked)}/> Save for next time</label>
  {message&&<span className="document-font-message" role="status">{message}</span>}
 </div>;
}
