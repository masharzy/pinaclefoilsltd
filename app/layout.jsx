import {headers} from 'next/headers';
import './globals.css';
export const metadata={title:{default:'Pinnacle Foils Limited — Printing & Packaging',template:'%s | Pinnacle Foils Limited'},description:'Pinnacle Foils Limited. Foil printing and packaging in Dhour, Turag, Dhaka, Bangladesh.'};
export default async function RootLayout({children}){await headers();return <html lang="en"><body>{children}</body></html>}
