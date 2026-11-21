'use client';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
export {setPersistence,browserLocalPersistence};
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken } from 'firebase/app-check';
let check;
export function firebaseClient(){
 const c={apiKey:process.env.NEXT_PUBLIC_FIREBASE_API_KEY,authDomain:process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,projectId:process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,appId:process.env.NEXT_PUBLIC_FIREBASE_APP_ID};
 if(!c.apiKey||!c.projectId)throw Error('Firebase client is not configured');
 const app=getApps().length?getApp():initializeApp(c);
 if(typeof window!=='undefined' && process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY && !check)check=initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(process.env.NEXT_PUBLIC_FIREBASE_APPCHECK_SITE_KEY),isTokenAutoRefreshEnabled:true});
 return {app,auth:getAuth(app)};
}
export async function api(path,options={}){
 const {auth}=firebaseClient();
 let user=auth.currentUser;
 const headers={...(options.headers||{})};
 if(user)headers.Authorization='Bearer '+await user.getIdToken();
 else headers['X-PF-Request']='1';
 if(check){const t=await getToken(check);headers['X-Firebase-AppCheck']=t.token}
 if(options.body && !(options.body instanceof FormData))headers['Content-Type']='application/json';
 const request={...options,headers,cache:'no-store',credentials:'same-origin'};
 let response=await fetch('/api'+path,request);
 // Only retry authorization once after Firebase renews an expired ID token.
 if(response.status===401&&user){
   const fresh=await user.getIdToken(true);
   response=await fetch('/api'+path,{...request,headers:{...headers,Authorization:'Bearer '+fresh}});
 }
 if(options.raw){if(!response.ok)throw Error('Download failed');return response}
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(data.error||'Request failed');
 return data;
}
