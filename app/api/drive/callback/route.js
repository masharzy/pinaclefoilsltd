import {createHash,timingSafeEqual} from 'node:crypto';
import {db} from '@/lib/firebase-admin';
import {authorize} from '@/lib/security';
import {encryptField} from '@/lib/crypto';
import {oauthClient,driveRedirectUri,getDriveConnection,saveDriveConnection,ensureDriveFolders} from '@/lib/drive';
import {now} from '@/lib/helpers';
export const runtime='nodejs';

const back=(req,result)=>new Response(null,{status:303,headers:{Location:new URL('/portal?drive='+result,req.url).toString(),'Cache-Control':'no-store'}});

// Google sends the browser here after consent. The signed-in session cookie identifies the owner.
export async function GET(req){
 try{
  const user=await authorize(req,'settings.manage');
  const params=new URL(req.url).searchParams;
  const code=params.get('code'),state=params.get('state')||'';
  if(params.get('error')||!code)return back(req,'denied');
  const stateRef=db().collection('_system').doc('drive_oauth_state_'+user.uid);
  const saved=await stateRef.get();
  await stateRef.delete().catch(()=>{});
  const expected=saved.exists?Buffer.from(saved.data().hash,'hex'):null;
  const actual=createHash('sha256').update(state).digest();
  if(!expected||expected.length!==actual.length||!timingSafeEqual(expected,actual)||saved.data().expires<Date.now())return back(req,'error');
  const client=oauthClient(driveRedirectUri(req));
  const {tokens}=await client.getToken(code);
  if(!tokens.refresh_token)return back(req,'error');
  client.setCredentials(tokens);
  const identity=tokens.id_token?await client.verifyIdToken({idToken:tokens.id_token,audience:process.env.GOOGLE_OAUTH_CLIENT_ID}):null;
  const email=String(identity?.getPayload()?.email||'').toLowerCase();
  const previous=await getDriveConnection({fresh:true});
  const folders=await ensureDriveFolders(client,previous?.email===email?previous?.folders:{});
  await saveDriveConnection({refreshTokenEncrypted:encryptField(tokens.refresh_token),email,folders,connectedAt:now(),connectedBy:user.uid});
  await db().collection('audit').add({action:'drive-connect',email,by:user.uid,at:now()});
  return back(req,'connected');
 }catch(error){
  console.error('drive-callback',String(error?.message||error).slice(0,200));
  return back(req,'error');
 }
}
