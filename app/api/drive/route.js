import {randomBytes,createHash} from 'node:crypto';
import {db} from '@/lib/firebase-admin';
import {authorize,handle,json,body,sameOrigin,HttpError} from '@/lib/security';
import {limitMutation} from '@/lib/rate-limit';
import {decryptField} from '@/lib/crypto';
import {DRIVE_SCOPES,DRIVE_FOLDERS,driveConfigured,oauthClient,driveRedirectUri,getDriveConnection,clearDriveConnection} from '@/lib/drive';
import {now} from '@/lib/helpers';
export const runtime='nodejs';

export async function GET(req){
 try{await authorize(req,'settings.manage');
  const connection=await getDriveConnection({fresh:true});
  return json({configured:driveConfigured(),redirectUri:driveRedirectUri(req),connected:!!connection?.refreshTokenEncrypted,
   email:connection?.email||'',connectedAt:connection?.connectedAt||'',
   folders:connection?.folders?DRIVE_FOLDERS.filter(([key])=>key!=='root').map(([key,name])=>name):[],
   legacy:!connection&&!!(process.env.GOOGLE_OAUTH_REFRESH_TOKEN||process.env.GOOGLE_SERVICE_ACCOUNT_JSON)});
 }catch(e){return handle(e)}
}

export async function POST(req){
 try{sameOrigin(req);const user=await authorize(req,'settings.manage');await limitMutation(user,'drive-connection',20,3600000);
  const input=await body(req);
  if(input.action==='connect'){
   if(!driveConfigured())throw new HttpError(400,'Server is missing GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET.');
   const state=randomBytes(32).toString('base64url');
   await db().collection('_system').doc('drive_oauth_state_'+user.uid).set({hash:createHash('sha256').update(state).digest('hex'),expires:Date.now()+10*60*1000});
   const url=oauthClient(driveRedirectUri(req)).generateAuthUrl({access_type:'offline',prompt:'consent',include_granted_scopes:false,scope:DRIVE_SCOPES,state});
   return json({url});
  }
  if(input.action==='disconnect'){
   const connection=await getDriveConnection({fresh:true});
   if(connection?.refreshTokenEncrypted){
    // Best effort: revoke the token at Google. Files already in Drive stay where they are.
    try{await oauthClient().revokeToken(decryptField(connection.refreshTokenEncrypted))}catch{}
   }
   await clearDriveConnection();
   await db().collection('audit').add({action:'drive-disconnect',by:user.uid,at:now()});
   return json({ok:true});
  }
  throw new HttpError(400,'Invalid action');
 }catch(e){return handle(e)}
}
