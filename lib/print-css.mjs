// The app's own CSS as the browser applies it when printing: `@media print` rules are unwrapped
// and `@media screen` rules dropped. Preview and PDF render inside a frame with this CSS, so they
// match the printed page.
function collect(rules,out){
 for(const rule of Array.from(rules)){
  if(rule.type===CSSRule.MEDIA_RULE){
   const text=rule.media.mediaText.toLowerCase();
   const print=/\bprint\b/.test(text)&&!/not\s+print/.test(text);
   if(print)collect(rule.cssRules,out);
   else if(/\bscreen\b/.test(text))continue;
   else out.push(rule.cssText);
  }else out.push(rule.cssText);
 }
}
export function printCssText(){
 const out=[];
 for(const sheet of Array.from(document.styleSheets)){
  let rules;
  try{rules=sheet.cssRules}catch{continue}
  const media=(sheet.media?.mediaText||'').toLowerCase();
  if(/\bscreen\b/.test(media)&&!/\bprint\b/.test(media))continue;
  collect(rules,out);
 }
 return out.join('\n');
}
