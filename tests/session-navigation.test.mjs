import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('dashboard loading is bounded and per-section crash isolated',()=>{
 const s=src('app/portal/page.jsx');
 assert.ok(s.includes('PortalSectionBoundary'));
 assert.ok(s.includes('const watchdog=setTimeout'));
 assert.ok(s.includes('clearTimeout(watchdog)'));
 assert.ok(s.includes('Array.isArray(cache[n]?.items)'));
});
test('browser render failures have private redacted reporting',()=>{
 const s=src('app/api/client-errors/route.js');
 assert.ok(s.includes('await authorize(req)'));
 assert.ok(s.includes('sameOrigin(req)'));
 assert.ok(s.includes('limitMutation'));
 assert.ok(s.includes("'[token]'"));
});
test('public header is session-aware',()=>{
 const nav=src('app/portal-nav.jsx');
 assert.ok(nav.includes("active?'/portal':'/login'"));
 assert.ok(src('app/pf-inner.jsx').includes('PortalNavLink'));
 assert.ok(src('app/page.jsx').includes('<HomePortalNav/>'));
});
test('sign-in form is hidden while login session restores',()=>{
 const s=src('app/login/page.jsx');
 assert.ok(s.includes('if(checking)return'));
 assert.ok(s.includes("router.replace('/portal')"));
 assert.ok(s.includes("prior?.user?.uid===u.uid"));
 assert.ok(!s.includes('Invitation-only workspace'));
});
test('CSP allows Next scripts without blanket unsafe-inline',()=>{
 const s=src('proxy.js');
 assert.ok(s.includes("script-src 'self' 'nonce-"));
 assert.ok(!s.includes('strict-dynamic'));
 assert.ok(!/script-src [^\n]*unsafe-inline/.test(s));
});
