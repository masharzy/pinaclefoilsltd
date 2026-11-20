'use client';
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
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
 const user=auth.currentUser;
 if(!user) throw Error('Sign in required');
 const token=await user.getIdToken();
 const headers={...(options.headers||{}),Authorization:`Bearer ${token}`};
 if(check){ const t=await getToken(check);headers['X-Firebase-AppCheck']=t.token; }
 if(options.body && !(options.body instanceof FormData)) headers['Content-Type']='application/json';
 const res=await fetch('/api'+path,{...options,headers,cache:'no-store'});
 if(options.raw){if(!res.ok)throw Error('Download failed');return res}
 const data=await res.json().catch(()=>({}));
 if(!res.ok)throw Error(data.error||'Request failed');
 return data;
}
