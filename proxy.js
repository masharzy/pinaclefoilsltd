import {NextResponse} from 'next/server';
// Per-request nonces for a stricter script CSP in Next.js 16.
export function proxy(request){
 const nonce=Buffer.from(crypto.randomUUID()).toString('base64');
 const policy=[
   "default-src 'self'",
   "base-uri 'self'",
   "object-src 'self' blob:",
   "worker-src 'self' blob:",
   "frame-ancestors 'none'",
   "form-action 'self'",
   `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://cdnjs.cloudflare.com https://www.google.com https://www.gstatic.com`,
   "style-src 'self' https://fonts.googleapis.com 'unsafe-inline'",
   "font-src 'self' https://fonts.gstatic.com blob: data:",
   "img-src 'self' data: blob: https://www.google.com https://www.gstatic.com",
   "connect-src 'self' https://*.googleapis.com https://*.firebaseapp.com https://accounts.google.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://firebaseappcheck.googleapis.com",
   "frame-src 'self' blob: https://*.firebaseapp.com https://accounts.google.com https://www.google.com https://www.gstatic.com",
   "upgrade-insecure-requests"
 ].join('; ');
 const requestHeaders=new Headers(request.headers);
 requestHeaders.set('x-nonce',nonce);
 requestHeaders.set('Content-Security-Policy',policy);
 const response=NextResponse.next({request:{headers:requestHeaders}});
 response.headers.set('Content-Security-Policy',policy);
 return response;
}
export const config={matcher:[{source:'/((?!_next/static|_next/image|favicon.ico).*)',missing:[{type:'header',key:'next-router-prefetch'},{type:'header',key:'purpose',value:'prefetch'}]}]};
