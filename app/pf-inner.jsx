'use client';
import {useMemo,useState} from 'react';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {COMPANY} from '@/lib/company';
import './pf-inner.css';

export const PRODUCTS=[
 {slug:'printed-blister-foil',name:'Printed Aluminium Blister Foil',short:'Printed foil for pharmaceutical tablet and capsule blister packaging.',pattern:'dots',category:'Pharmaceutical packaging'},
 {slug:'custom-printed-foil',name:'Custom Printed Foil',short:'Foil printing arranged around approved customer artwork and specifications.',pattern:'stripe',category:'Custom print'},
 {slug:'foil-printing-solutions',name:'Foil Printing Solutions',short:'Print planning, identification and delivery documentation for customer requirements.',pattern:'cross',category:'Printing services'}
];
const FAQS=[
 {q:'What foil products can you discuss?',a:'We work with printed aluminium foil for pharmaceutical packaging and requirements based on customer-supplied artwork and specifications.'},
 {q:'Can we provide our own artwork?',a:'Yes. Share your artwork and order requirements so the necessary printing details can be reviewed.'},
 {q:'What should I include in an enquiry?',a:'Please share the intended product, quantity, dimensions, artwork details and delivery requirements where available.'},
 {q:'Are specifications confirmed before production?',a:'Specifications and order requirements should be agreed with the team before production. Contact us for the process relevant to your order.'},
 {q:'How can I reach Pinnacle Foils?',a:'Use the enquiry form or the phone number provided on the Contact page.'}
];
const STEPS=[
 ['Artwork','Design and colour sign-off'],
 ['Print','Text and code clarity checked'],
 ['Material & batch','Foil type and batch record'],
 ['Reel & weight','Reel size and weight details'],
 ['Delivery','Challan and paperwork']
];
const routes=[['Home','/'],['Products','/products'],['Services','/services'],['Quality','/quality'],['Facility','/facility'],['About','/about'],['FAQ','/faq'],['Contact','/contact']];
const pageTitles={products:'Our products',services:'Printing services',quality:'Attention to every detail',facility:'Inside our facility',about:'About Pinnacle Foils',faq:'Frequently asked questions',contact:'Contact us',privacy:'Privacy policy',terms:'Terms of use'};
const pageIntro={
 products:'Printed aluminium foil for pharmaceutical packaging and customer-defined printing requirements.',
 services:'A coordinated approach to artwork, printing, checks and documentation.',
 quality:'What matters from approved artwork to documented delivery.',
 facility:'Our operations are based in Dhour, Turag, Dhaka, Bangladesh.',
 about:'A Bangladesh-based aluminium foil printing and packaging company serving primarily pharmaceutical packaging.',
 faq:'Answers to common questions about products, requirements and ordering.',
 contact:'Share your packaging requirement with our team.',
 privacy:'How enquiries submitted through our website are handled.',
 terms:'Important information about using this website.'
};
function Arrow(){return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>}
function Chevron(){return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>}
function Foil({pattern='dots',tall=false}){return <div aria-hidden="true" className={'pf2-foil pf2-foil-'+pattern+(tall?' pf2-tall':'')}/>}
function Section({title,children,id}){return <section className="pf2-section" id={id}><div className="pf2-wrap pf2-cols"><h2>{title}</h2><div className="pf2-section-body">{children}</div></div></section>}
function ListRows({items}){return <dl className="pf2-rows">{items.filter(x=>x[1]).map(([a,b])=><div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}
function LinkAction({href,children}){return <Link href={href} className="pf2-link">{children}</Link>}
function Cards({products=PRODUCTS}){return <div className="pf2-product-grid">{products.map(p=><Link className="pf2-product" href={'/products/'+p.slug} key={p.slug}><Foil pattern={p.pattern}/><h3>{p.name}</h3><p>{p.short}</p><span className="pf2-link">View details</span></Link>)}</div>}
function Accordion({faqs=FAQS}){const [opened,setOpened]=useState({});return <div className="pf2-accordion">{faqs.map((f,i)=><div key={i} className="pf2-qa"><button type="button" aria-expanded={!!opened[i]} aria-controls={'pf2-a-'+i} onClick={()=>setOpened({...opened,[i]:!opened[i]})}><span>{f.q}</span><span aria-hidden="true">{opened[i]?'−':'+'}</span></button>{opened[i]&&<div id={'pf2-a-'+i} className="pf2-answer"><p>{f.a}</p></div>}</div>)}</div>}
function EnquiryForm(){const [submitting,setSubmitting]=useState(false),[status,setStatus]=useState(''),[failed,setFailed]=useState(false);
 async function submit(e){e.preventDefault();const f=e.currentTarget;if(f.elements.web.value)return;setSubmitting(true);setStatus('Sending enquiry…');setFailed(false);
 try{const body={name:f.elements.n.value,company:f.elements.c.value,contact:f.elements.p.value,productType:f.elements.t.value,message:f.elements.m.value,web:f.elements.web.value,sourcePage:'/contact'};
 const response=await fetch('/api/site/enquiries',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!response.ok)throw Error('Unable to submit');f.reset();setStatus("Thank you. We’ll get back to you soon.")}
 catch{setStatus('Something went wrong. Please try again or call us.');setFailed(true)}
 finally{setSubmitting(false)}}
 return <form onSubmit={submit} className="pf2-form"><div className="pf2-form-pair"><label>Your name *<input name="n" required maxLength={100}/></label><label>Company<input name="c" maxLength={140}/></label></div><div className="pf2-form-pair"><label>Phone or email *<input name="p" required maxLength={180}/></label><label>Product type<select name="t"><option value="">Select a product</option>{PRODUCTS.map(p=><option key={p.slug}>{p.name}</option>)}<option>Other</option></select></label></div><label>Your requirement *<textarea name="m" required minLength={8} maxLength={4000} rows={5}/></label><input name="web" className="pf2-hp" tabIndex={-1} autoComplete="off" aria-hidden="true"/><button className="pf2-button pf2-button-light" disabled={submitting} type="submit">{submitting?'Sending…':'Send enquiry'} <Arrow/></button><p className={failed?'pf2-form-status pf2-form-error':'pf2-form-status'} role="status">{status}</p></form>
}
export default function InnerPage({kind,slug}){const [menu,setMenu]=useState(false),[q,setQ]=useState('');const pathname=usePathname();
 const product=PRODUCTS.find(p=>p.slug===slug);const title=kind==='product'?(product?.name||'Product not found'):(pageTitles[kind]||'Pinnacle Foils');
 const intro=kind==='product'?(product?.short||'This product is not available.'):(pageIntro[kind]||'');
 const filtered=useMemo(()=>FAQS.filter(f=>(f.q+' '+f.a).toLowerCase().includes(q.toLowerCase())),[q]);
 return <div className="pf2">
  <a className="pf2-skip" href="#main">Skip to content</a>
  <header className="pf2-header"><div className="pf2-wrap pf2-nav"><Link href="/" className="pf2-brand"><span className="pf2-mark" aria-hidden="true"/><span>Pinnacle Foils</span></Link><nav aria-label="Primary navigation" className={menu?'pf2-links is-open':'pf2-links'}>{routes.map(([name,href])=><Link key={href} onClick={()=>setMenu(false)} aria-current={pathname===href?'page':undefined} href={href}>{name}</Link>)}<Link className="pf2-mobile-login" href="/login">Staff Login</Link></nav><Link className="pf2-staff" href="/login">Staff Login</Link><button className="pf2-menu-button" type="button" aria-expanded={menu} onClick={()=>setMenu(!menu)} aria-label="Toggle navigation">{menu?'Close':'Menu'}</button></div></header>
  <main id="main"><section className="pf2-intro pf2-wrap"><div className="pf2-breadcrumb"><Link href="/">Home</Link><span>/</span>{kind==='product'?<><Link href="/products">Products</Link><span>/</span></>:null}<span>{title}</span></div><h1>{title}</h1><p>{intro}</p><Foil pattern="plain"/></section>
  {kind==='about'&&<><Section title="Who we are"><p className="pf2-lead">Pinnacle Foils Limited is based in Bangladesh and works in aluminium foil printing and packaging, primarily for pharmaceutical applications.</p><ListRows items={[[ 'Company',COMPANY.companyName],['Sector','Aluminium foil printing & packaging'],['Primary market','Pharmaceutical packaging'],['Location','Dhour, Turag, Dhaka, Bangladesh']]}/><LinkAction href="/contact">Discuss your packaging requirement</LinkAction></Section><Section title="What we do"><p>We help customers discuss foil printing requirements, approved artwork, product identification and delivery documentation.</p><p>Order details such as product name, batch, reel count and weight can be recorded on the accompanying delivery challan.</p></Section><Section title="Our approach"><div className="pf2-three"><article><h3>Specification</h3><p>Understand the supplied product and artwork details.</p></article><article><h3>Printing</h3><p>Coordinate print instructions around approved requirements.</p></article><article><h3>Documentation</h3><p>Keep the order, batch and delivery details clear.</p></article></div></Section></>}
  {kind==='services'&&<><Section title="What we can support"><div className="pf2-three"><article><Foil pattern="dots"/><h3>Blister foil printing</h3><p>Printed aluminium foil with customer-supplied pharmaceutical packaging specifications.</p></article><article><Foil pattern="stripe"/><h3>Custom artwork</h3><p>Print layouts and identification based on customer-approved designs.</p></article><article><Foil pattern="cross"/><h3>Delivery paperwork</h3><p>Order, batch, reel and weight information for delivery challans.</p></article></div></Section><Section title="From requirement to delivery"><ol className="pf2-steps">{['Send your requirement','Artwork and quotation','Print approval','Production and delivery'].map((s,i)=><li key={s}><span>{String(i+1).padStart(2,'0')}</span><strong>{s}</strong></li>)}</ol><p className="pf2-note">Industry partner is a Cisco solution — wording supplied for review; no Cisco endorsement or certification is implied.</p><LinkAction href="/contact">Send us your requirement</LinkAction></Section></>}
  {kind==='products'&&<><Section title="Explore our products"><Cards/><LinkAction href="/contact">Not sure which foil you need? Send an enquiry</LinkAction></Section></>}
  {kind==='product'&&(product?<><Section title="Product overview"><div className="pf2-detail"><Foil pattern={product.pattern} tall/><div><h3>{product.name}</h3><p>{product.short}</p><ListRows items={[['Category',product.category],['Specifications','Confirmed with each customer requirement'],['Artwork','Provided and approved by the customer']]}/><Link href={'/contact?product='+product.slug} className="pf2-button">Request a quote <Arrow/></Link></div></div></Section><Section title="Related products"><Cards products={PRODUCTS.filter(p=>p.slug!==product.slug)}/></Section></>:<Section title="Products"><p>This product is not available.</p><LinkAction href="/products">View all products</LinkAction></Section>)}
  {kind==='quality'&&<><Section title="Quality process"><ol className="pf2-steps">{STEPS.map(([name,description],i)=><li key={name}><span>{String(i+1).padStart(2,'0')}</span><strong>{name}</strong><p>{description}</p></li>)}</ol></Section><Section title="Order documentation"><div className="pf2-three"><article><h3>Delivery challan</h3><p>Order, product, batch, quantity and reel details.</p></article><article><h3>Print approval</h3><p>Review artwork and colour requirements before production.</p></article><article><h3>Batch records</h3><p>Documentation aligned to product and customer requirements.</p></article></div></Section></>}
  {kind==='facility'&&<><Section title="Our location"><div className="pf2-facility-grid"><Foil pattern="dots"/><Foil pattern="stripe"/><Foil pattern="cross"/></div><p className="pf2-note">Illustrative foil surfaces. Verified facility photographs can be added by the administrator.</p><ListRows items={[[ 'Location','Dhour, Turag, Dhaka, Bangladesh'],['Primary sector','Foil printing and packaging']]}/></Section></>}
  {kind==='faq'&&<><Section title="Find an answer"><label className="pf2-search-label">Search frequently asked questions<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search topics…" aria-label="Search frequently asked questions"/></label><Accordion faqs={filtered}/>{filtered.length===0&&<p>No matching questions. Please contact us.</p>}</Section></>}
  {kind==='contact'&&<Section title="Get in touch"><div className="pf2-contact-grid"><div><p className="pf2-lead">Tell us about the packaging you need. Include the product type, dimensions and artwork where available.</p><ListRows items={[[ 'Company',COMPANY.companyName],['Address',COMPANY.officeAddress],['Phone',<a key="phone" href={'tel:'+COMPANY.phone.replace(/[^+\d]/g,'')}>{COMPANY.phone}</a>]]}/></div><div className="pf2-contact-dark"><EnquiryForm/></div></div></Section>}
  {kind==='privacy'&&<Section title="Privacy information"><p>When you send an enquiry, we receive the information you enter so the business can respond. Do not submit passwords or sensitive financial information through the public form.</p><p>Authorized staff process enquiries. Contact the business to request correction or deletion of enquiry details.</p></Section>}
  {kind==='terms'&&<Section title="Website information"><p>Information on this website describes our services and is not a binding product specification or quotation. Order details are confirmed separately with the business.</p><p>Contact Pinnacle Foils Limited for current specifications, availability or quotations.</p></Section>}
  {kind!=='contact'&&<section className="pf2-cta"><div className="pf2-wrap"><div><h2>Have a packaging requirement?</h2><p>Tell us what you need. We’ll help you take the next step.</p></div><Link href="/contact" className="pf2-button pf2-button-light">Send enquiry <Arrow/></Link></div></section>}
  </main>
  <footer className="pf2-footer"><div className="pf2-wrap pf2-footer-grid"><div><strong>Pinnacle Foils Limited</strong><p>Aluminium foil printing and packaging.<br/>Dhour, Turag, Dhaka, Bangladesh.</p></div><div><h3>Explore</h3>{routes.slice(1,6).map(([label,href])=><Link key={href} href={href}>{label}</Link>)}</div><div><h3>Support</h3><Link href="/faq">FAQ</Link><Link href="/contact">Contact</Link><Link href="/login">Staff Login</Link></div><div><h3>Information</h3><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><a href={'tel:'+COMPANY.phone.replace(/[^+\d]/g,'')}>{COMPANY.phone}</a></div></div><div className="pf2-wrap pf2-footnote">© {new Date().getFullYear()} Pinnacle Foils Limited</div></footer>
 </div>;
}