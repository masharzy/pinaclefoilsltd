'use client';
import {useEffect,useRef,useState} from 'react';

/** Scroll-controlled industrial illustration. Scene is conceptual, not a photograph of the company factory. */
export default function FactoryAssembly({lang='en'}){
  const section=useRef(null);
  const [progress,setProgress]=useState(0);
  useEffect(()=>{
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0;
    const update=()=>{
      frame=0;
      if(reduce.matches){setProgress(1);return;}
      const el=section.current;if(!el)return;
      const bounds=el.getBoundingClientRect();
      const distance=Math.max(1,bounds.height-window.innerHeight);
      const p=Math.min(1,Math.max(0,-bounds.top/distance));
      setProgress(prev=>Math.abs(prev-p)<0.004?prev:p);
    };
    const onScroll=()=>{if(!frame)frame=window.requestAnimationFrame(update)};
    update();
    window.addEventListener('scroll',onScroll,{passive:true});
    window.addEventListener('resize',onScroll);
    reduce.addEventListener?.('change',onScroll);
    return()=>{window.removeEventListener('scroll',onScroll);window.removeEventListener('resize',onScroll);reduce.removeEventListener?.('change',onScroll);window.cancelAnimationFrame(frame)};
  },[]);
  const moving=Math.max(0,Math.min(1,progress/0.76));
  const smooth=moving*moving*(3-2*moving);
  const final=Math.max(0,Math.min(1,(progress-0.57)/0.29));
  const pieceOpacity=Math.max(0,1-final);
  const shift=(x,y,r)=>({transform:`translate(${x*(1-smooth)}px,${y*(1-smooth)}px) rotate(${r*(1-smooth)}deg)`,opacity:pieceOpacity});
  const bn=lang==='bn';
  const phase=progress<.35?0:progress<.76?1:2;
  return <section ref={section} className="pfl-assembly-scroll" aria-label={bn?'স্ক্রলে কারখানা গঠনের চিত্র':'Scroll to assemble an illustrated facility'}>
    <div className="pfl-assembly-sticky">
      <div className="pfl-assembly-head">
        <div><span className="pfl-assembly-index">03 / {bn?'আমাদের কাজ':'VISUAL EXPERIENCE'}</span>
          <h2>{bn?'একটি প্রক্রিয়া। বহু নিখুঁত ধাপ।':'Every detail. In its place.'}</h2>
          <p>{bn?'স্ক্রল করে দেখুন কীভাবে একেকটি অংশ একত্রে একটি সম্পূর্ণ প্রক্রিয়ার রূপ নেয়।':'Scroll to bring the pieces together. An illustrated look at precision, production and delivery.'}</p>
        </div>
        <div className="pfl-assembly-step" aria-live="off"><span>0{phase+1} / 03</span><strong>{bn?['অংশগুলো','একত্রিত হচ্ছে','সম্পূর্ণ'][phase]:['THE PIECES','IN MOTION','ALL TOGETHER'][phase]}</strong></div>
      </div>
      <div className="pfl-assembly-stage" aria-hidden="true">
        <div className="pfl-assembly-parts" style={{opacity:pieceOpacity}}>
          <div className="pfl-assembly-part pfl-part-roof" style={shift(0,-155,-7)} />
          <div className="pfl-assembly-part pfl-part-left" style={shift(-140,75,-8)} />
          <div className="pfl-assembly-part pfl-part-center" style={shift(85,-25,6)} />
          <div className="pfl-assembly-part pfl-part-right" style={shift(155,25,9)} />
          <div className="pfl-assembly-part pfl-part-bottom" style={shift(0,115,4)} />
        </div>
        <svg className="pfl-assembly-complete" style={{opacity:final,transform:`translateY(${24*(1-final)}px) scale(${.95+final*.05})`}} viewBox="0 0 1180 720" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Illustrated completed foil-printing facility">
          <defs>
            <linearGradient id="pf6wall" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f9fcf8"/><stop offset="1" stopColor="#d8e6de"/></linearGradient>
            <linearGradient id="pf6glass" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#8fc0ae"/><stop offset=".55" stopColor="#335e54"/><stop offset="1" stopColor="#203d3c"/></linearGradient>
            <linearGradient id="pf6roof" x1="0" x2="1"><stop stopColor="#24624a"/><stop offset="1" stopColor="#153e36"/></linearGradient>
            <linearGradient id="pf6foil" x1="0" x2="1"><stop stopColor="#82918e"/><stop offset=".28" stopColor="#fff"/><stop offset=".6" stopColor="#abbcbd"/><stop offset="1" stopColor="#667876"/></linearGradient>
            <filter id="pf6shadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="11"/></filter>
          </defs>
          <ellipse cx="595" cy="628" rx="476" ry="46" fill="#123328" opacity=".13" filter="url(#pf6shadow)"/>
          <polygon points="100,545 784,545 1079,466 390,466" fill="#edf1ec"/>
          <polygon points="100,545 390,622 1079,537 1079,466 784,545" fill="#bdcfbf"/>
          <polygon points="186,512 720,512 970,442 435,442" fill="#97b5a0" opacity=".45"/>
          <polygon points="252,233 773,233 965,160 455,160" fill="url(#pf6roof)"/>
          <polygon points="252,233 773,233 965,160 965,190 773,268 252,266" fill="#0d382b"/>
          <polygon points="252,266 773,268 773,536 252,536" fill="url(#pf6wall)" stroke="#8aa79a" strokeWidth="3"/>
          <polygon points="773,268 965,190 965,459 773,536" fill="#cfdfd4" stroke="#91b3a1" strokeWidth="3"/>
          <path d="M280 284H742M280 308H742" stroke="#9bb5a5" strokeWidth="3" opacity=".55"/>
          <rect x="288" y="330" width="130" height="92" rx="4" fill="url(#pf6glass)" stroke="#598576" strokeWidth="7"/>
          <path d="M353 333V421M290 375H415" stroke="#c9e1d7" strokeWidth="6"/>
          <rect x="444" y="330" width="130" height="92" rx="4" fill="url(#pf6glass)" stroke="#598576" strokeWidth="7"/>
          <path d="M509 333V421M446 375H571" stroke="#c9e1d7" strokeWidth="6"/>
          <rect x="602" y="330" width="138" height="92" rx="4" fill="url(#pf6glass)" stroke="#598576" strokeWidth="7"/>
          <path d="M671 333V421M604 375H738" stroke="#c9e1d7" strokeWidth="6"/>
          <rect x="303" y="461" width="170" height="75" rx="3" fill="#a8b7ad" stroke="#3d6c57" strokeWidth="7"/>
          {[0,1,2,3].map(n=><path key={n} d={`M309 ${474+n*17}H469`} stroke="#e7eeea" strokeWidth="4"/>)}
          <rect x="525" y="467" width="146" height="69" fill="#d9e7df" stroke="#427965" strokeWidth="7"/>
          <rect x="547" y="477" width="104" height="48" fill="url(#pf6glass)"/>
          <polygon points="808,307 935,259 935,344 808,390" fill="url(#pf6glass)" stroke="#719b8b" strokeWidth="6"/>
          <path d="M871 282V366" stroke="#c1e0d1" strokeWidth="5"/>
          <polygon points="808,415 935,369 935,438 808,486" fill="url(#pf6glass)" stroke="#719b8b" strokeWidth="5"/>
          <g transform="translate(710 528)"><ellipse cx="20" cy="79" rx="95" ry="16" fill="#3d574c" opacity=".18"/><rect x="-76" y="-17" width="118" height="81" rx="5" fill="#e9efeb" stroke="#759d8b" strokeWidth="4"/><path d="M-76 13H44" stroke="#0c573e" strokeWidth="11"/><rect x="42" y="9" width="68" height="55" rx="6" fill="#266d51"/><rect x="52" y="18" width="46" height="24" rx="2" fill="#a8d4ca"/><circle cx="-44" cy="69" r="17" fill="#233631" stroke="#e0e7e0" strokeWidth="6"/><circle cx="72" cy="69" r="17" fill="#233631" stroke="#e0e7e0" strokeWidth="6"/></g>
          <g transform="translate(244 552)"><ellipse cx="0" cy="64" rx="86" ry="16" fill="#385146" opacity=".22"/><ellipse cx="-35" cy="8" rx="46" ry="50" fill="url(#pf6foil)" stroke="#788f85" strokeWidth="3"/><ellipse cx="-35" cy="8" rx="19" ry="24" fill="#465f57"/><ellipse cx="42" cy="18" rx="46" ry="50" fill="url(#pf6foil)" stroke="#788f85" strokeWidth="3"/><ellipse cx="42" cy="18" rx="19" ry="24" fill="#465f57"/></g>
          <rect x="535" y="277" width="192" height="42" rx="4" fill="#16513a"/><text x="631" y="305" fontSize="23" fontWeight="750" fill="#fff" textAnchor="middle" letterSpacing="2">PINNACLE</text>
          <g fill="#39835b"><circle cx="162" cy="566" r="23"/><circle cx="132" cy="577" r="15"/><circle cx="997" cy="529" r="25"/><circle cx="1036" cy="532" r="17"/></g>
        </svg>
        <div className="pfl-assembly-progress"><span style={{width:`${Math.round(progress*100)}%`}}/></div>
      </div>
      <span className="pfl-assembly-caption">{bn?'নিজস্ব ধারণামূলক ইলাস্ট্রেশন — প্রকৃত কারখানার ছবি নয়':'ORIGINAL CONCEPT ILLUSTRATION · NOT A PHOTOGRAPH OF THE FACTORY'}</span>
    </div>
  </section>;
}
