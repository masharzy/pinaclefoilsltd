import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=(file)=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
test('strict CSP scripts receive request nonce from SSR root',()=>{
 const root=src('app/layout.jsx');const home=src('app/page.jsx');const csp=src('proxy.js');
 assert.match(root,/async function RootLayout/);assert.match(root,/await headers\(\)/);
 assert.match(home,/async function Home/);assert.match(home,/get\('x-nonce'\)/);
 assert.match(csp,/script-src 'self'/);assert.doesNotMatch(csp,/strict-dynamic/);assert.match(csp,/nonce-\$\{nonce\}/);
});
test('Homepage foil scripts explicitly receive matching CSP nonce',()=>{
 const runtime=src('app/pinnacle-v8-runtime.jsx');
 assert.match(runtime,/added\.nonce=nonce/);assert.match(runtime,/external\.nonce=nonce/);
 assert.match(runtime,/cdnjs\.cloudflare\.com/);
});
test('3D original V8 markup and canvas remain in place',()=>{
 const original=src('public/pinnacle/original-homepage-v8.html');
 const home=src('app/page.jsx');
 assert.match(original,/id="gl"/);assert.match(original,/Precision/);
 assert.match(original,/THREE/);assert.match(home,/original-homepage-v8\.html/);
});
test('CSP does not globally allow arbitrary inline JS',()=>{
 const proxy=src('proxy.js');
 assert.doesNotMatch(proxy,/script-src [^\n]*unsafe-inline/);
});
