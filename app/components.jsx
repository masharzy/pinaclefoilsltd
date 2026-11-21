import Link from 'next/link';
import PortalNavLink from './portal-nav';
export const Icon=({name,size=20})=>{
 const shapes={
  arrow:<><path d="M5 12h14M13 6l6 6-6 6"/></>,
  arrowUp:<><path d="M12 19V5m-6 6 6-6 6 6"/></>,
  layers:<><path d="m12 2 9 5-9 5-9-5 9-5Zm-9 10 9 5 9-5M3 17l9 5 9-5"/></>,
  shield:<><path d="m12 2 8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/></>,
  box:<><rect x="3" y="7" width="18" height="13" rx="1"/><path d="M3 7 7 3h10l4 4M12 7v13"/></>,
  file:<><path d="M6 2h9l5 5v15H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></>,
  chart:<><path d="M3 3v18h18M7 17V9m5 8V6m5 11v-5"/></>,
  user:<><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a7 7 0 0 1 16 0v2"/></>,
  lock:<><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  check:<><path d="M4 12 10 18 20 6"/></>,
  menu:<><path d="M3 6h18M3 12h18M3 18h18"/></>,
  close:<><path d="M5 5 19 19M19 5 5 19"/></>
 };
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]||shapes.file}</svg>
};
export function Brand({light=false}){return <Link href="/" className={'brand '+(light?'brand-light':'')}><span className="brand-mark"><img src="/pinacle-logo.png" alt="Pinnacle Foils monogram"/></span><span>PINNACLE FOILS<small>LIMITED · PRINTING & PACKAGING</small></span></Link>}
export function PublicNav(){return <header className="public-header"><div className="nav-shell"><Brand/><nav className="public-links"><Link href="/about">Company</Link><Link href="/products">Solutions</Link><Link href="/quality">Quality</Link><Link href="/contact">Contact</Link></nav><PortalNavLink className="nav-portal" portalLabel="Portal" loginLabel="Staff portal"/></div></header>}
export function Footer(){return <footer className="public-footer"><div className="site-container footer-grid"><div><Brand light/><p>Aluminium foil printing and packaging solutions for industrial requirements.</p></div><div><strong>Explore</strong><Link href="/products">Solutions</Link><Link href="/quality">Quality & process</Link><Link href="/about">Our approach</Link></div><div><strong>Company</strong><Link href="/contact">Contact</Link><PortalNavLink loginLabel="Staff sign in"/><p>Dhour, Turag, Dhaka · Bangladesh</p></div></div><div className="site-container footer-bottom"><span>© {new Date().getFullYear()} Pinnacle Foils Limited. All rights reserved.</span><span>Printing & packaging.</span></div></footer>}
export function PublicLayout({children}){return <><PublicNav/>{children}<Footer/></>}
export function SectionHeader({eyebrow,title,description}){return <div className="section-title"><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{description&&<p>{description}</p>}</div>}
export function FoilArtwork(){return <div className="foil-art" aria-label="Illustration of a precision aluminium foil roll" role="img"><div className="foil-art-grid"/><div className="foil-sheet"/><div className="foil-cylinder"><div className="foil-end"><div className="foil-core"/></div></div><div className="foil-caption"><span className="foil-caption-dot"/> MATERIALS THAT MAKE A DIFFERENCE <span>01 / 03</span></div></div>}
