import {headers} from 'next/headers';
import './globals.css';
import './pinnacle-site.css';
import './factory-assembly.css';
import './pinnacle-login.css';
export const metadata={icons:{icon:'/pinacle-logo.png',apple:'/pinacle-logo.png'},title:{default:'Pinnacle Foils Limited — Printing & Packaging',template:'%s | Pinnacle Foils Limited'},description:'Pinnacle Foils Limited. Foil printing and packaging in Dhour, Turag, Dhaka, Bangladesh.'};
export default async function RootLayout({children}){await headers();return <html lang="en"><body>{children}</body></html>}
