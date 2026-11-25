// Font choice for Bills and Challans. Used by Print, Preview and PDF alike.
export const DEFAULT_FONT='';
export const COMMON_FONTS=['Times New Roman','Arial','Arial Narrow','Calibri','Cambria','Candara','Century Gothic','Comic Sans MS','Consolas','Constantia','Corbel','Courier New','Garamond','Georgia','Helvetica','Impact','Lucida Sans','Palatino Linotype','Book Antiqua','Bookman Old Style','Segoe UI','Tahoma','Trebuchet MS','Verdana','Nikosh','SolaimanLipi','Kalpurush','Siyam Rupali','Vrinda','Noto Sans Bengali','Noto Serif','Roboto','Open Sans','serif','sans-serif','monospace'];
const KEY='pf-document-font';
const SIZE_KEY='pf-document-size';
export const FONT_SIZES=[10,10.5,11,11.5,12,12.5,13,13.5,14,15,16];
export function readSavedSize(){try{return localStorage.getItem(SIZE_KEY)||''}catch{return ''}}
export function writeSavedSize(size){try{if(size)localStorage.setItem(SIZE_KEY,String(size));else localStorage.removeItem(SIZE_KEY)}catch{}}
const DB='pf-document-fonts';

export function cssFontFamily(name){
 if(!name)return '';
 return /^(serif|sans-serif|monospace|cursive|fantasy)$/.test(name)?name:`"${String(name).replace(/["\\]/g,'')}", serif`;
}
export function readSavedFont(){
 try{return localStorage.getItem(KEY)||''}catch{return ''}
}
export function writeSavedFont(name){
 try{if(name)localStorage.setItem(KEY,name);else localStorage.removeItem(KEY)}catch{}
}

function openDb(){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('fonts',{keyPath:'name'});
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 });
}
const wrap=request=>new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)});

/** Fonts the person uploaded, kept in this browser: [{name,data(ArrayBuffer),type}] */
export async function loadCustomFonts(){
 try{const db=await openDb();return await wrap(db.transaction('fonts').objectStore('fonts').getAll())}catch{return []}
}
export async function saveCustomFont(file){
 const name=file.name.replace(/\.[^.]+$/,'').replace(/[_]+/g,' ').trim()||'Custom font';
 const data=await file.arrayBuffer();
 const db=await openDb();
 await wrap(db.transaction('fonts','readwrite').objectStore('fonts').put({name,data,type:file.type||'font/ttf'}));
 return name;
}
export async function deleteCustomFont(name){
 const db=await openDb();
 await wrap(db.transaction('fonts','readwrite').objectStore('fonts').delete(name));
}
/** @font-face CSS for the uploaded fonts; blob URLs work in this page and in the preview frame. */
export function customFontCss(fonts,urls){
 return fonts.map(font=>{
  if(!urls.has(font.name))urls.set(font.name,URL.createObjectURL(new Blob([font.data],{type:font.type})));
  return `@font-face{font-family:"${font.name.replace(/["\\]/g,'')}";src:url("${urls.get(font.name)}");font-display:block}`;
 }).join('\n');
}
/** Every font installed on this computer (Chrome / Edge). Asks the browser for permission once. */
export async function queryInstalledFonts(){
 if(typeof window==='undefined'||!window.queryLocalFonts)throw new Error('This browser cannot list installed fonts. Use Chrome or Edge, or upload a font file.');
 const fonts=await window.queryLocalFonts();
 return Array.from(new Set(fonts.map(font=>font.family))).sort((a,b)=>a.localeCompare(b));
}
