import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import PinnacleV8Runtime from './pinnacle-v8-runtime';

// Original owner-supplied V8 HTML and design tokens are the visual authority.
// The previous website components are deliberately preserved in the repo.
const original=readFileSync(join(process.cwd(),'public','pinnacle','original-homepage-v8.html'),'utf8');
const css=original.match(/<style>([\s\S]*?)<\/style>/i)?.[1]||'';
const markup=original.match(/<body[^>]*>([\s\S]*?)<script\s+src=/i)?.[1]||'';
const sourceRuntime=original.match(/<script>([\s\S]*?)<\/script>/i)?.[1]||'';
const oldSubmit="$('fm').addEventListener('submit',function(e){e.preventDefault();if(e.target.web.value)return;$('ok').textContent='Thank you. We’ll get back to you soon.'});";
const realSubmit=`$('fm').addEventListener('submit',async function(e){
  e.preventDefault();
  var f=e.target,ok=$('ok'),btn=f.querySelector('[type=submit]');
  if(f.elements.web.value)return;
  btn.disabled=true;ok.textContent='Sending...';
  try {
    var res=await fetch('/api/site/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
      name:f.elements.n.value,company:f.elements.c.value,contact:f.elements.p.value,
      productType:f.elements.t.value,message:f.elements.m.value,web:f.elements.web.value
    })});
    if(!res.ok)throw Error('Failed');
    ok.textContent='Thank you. We’ll get back to you soon.';
    f.reset();
  }catch(err){ok.textContent='Something went wrong. Please try again later.'}
  finally{btn.disabled=false}
});`;
const runtime=sourceRuntime.replace(oldSubmit,realSubmit);
export const metadata={title:'Pinnacle Foils Limited — Printed Aluminium Foil for Pharmaceutical Packaging',description:'Pinnacle Foils Limited. Aluminium foil printing for pharmaceutical packaging in Dhour, Turag, Dhaka.'};
export default function Home(){
  return <><style dangerouslySetInnerHTML={{__html:css}}/><div dangerouslySetInnerHTML={{__html:markup}}/><PinnacleV8Runtime scriptCode={runtime}/></>;
}
