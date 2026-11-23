import { google } from 'googleapis';
import { Readable } from 'node:stream';
import { db } from './firebase-admin.js';
import { encryptField, decryptField } from './crypto.js';

// drive.file: the app can only see files and folders it created itself.
export const DRIVE_SCOPES=['https://www.googleapis.com/auth/drive.file','openid','email'];
export const DRIVE_FOLDERS=[['root','Pinnacle Foils ERP'],['bills','Bills'],['challans','Challans'],['documents','Documents'],['backups','Backups']];
const connectionRef=()=>db().collection('_system').doc('drive_connection');
let cached=null;

export function driveConfigured(){return !!(process.env.GOOGLE_OAUTH_CLIENT_ID&&process.env.GOOGLE_OAUTH_CLIENT_SECRET)}
export function oauthClient(redirectUri){
 return new google.auth.OAuth2(process.env.GOOGLE_OAUTH_CLIENT_ID,process.env.GOOGLE_OAUTH_CLIENT_SECRET,redirectUri);
}
// Always the host the person is signed in on: the login cookie is only sent back to that host.
export function driveRedirectUri(req){return new URL('/api/drive/callback',req.url).toString()}

// The refresh token saved from Settings → Google Drive (encrypted with the server key).
export async function getDriveConnection({fresh=false}={}){
 if(!fresh&&cached&&Date.now()-cached.at<30000)return cached.value;
 const snap=await connectionRef().get();
 cached={value:snap.exists?snap.data():null,at:Date.now()};
 return cached.value;
}
export async function saveDriveConnection(data){await connectionRef().set(data);cached=null}
export async function clearDriveConnection(){await connectionRef().delete().catch(()=>{});cached=null}

async function googleAuth(){
 const connection=await getDriveConnection();
 if(connection?.refreshTokenEncrypted){
   const o=oauthClient();o.setCredentials({refresh_token:decryptField(connection.refreshTokenEncrypted)});return o;
 }
 if(process.env.GOOGLE_OAUTH_REFRESH_TOKEN){
   const o=oauthClient();
   o.setCredentials({refresh_token:process.env.GOOGLE_OAUTH_REFRESH_TOKEN});return o;
 }
 if(process.env.GOOGLE_SERVICE_ACCOUNT_JSON){
   const json=JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
   return new google.auth.JWT({email:json.client_email,key:json.private_key,scopes:['https://www.googleapis.com/auth/drive.file']});
 }
 throw Error('Google Drive is not connected. Connect it in Settings → Google Drive.');
}
async function drive(){return google.drive({version:'v3',auth:await googleAuth()})}

// Folder for a kind of file: the connected Drive first, then the older environment variables.
export async function folderFor(kind){
 const connection=await getDriveConnection();
 const folders=connection?.folders||{};
 const fallback={backups:process.env.DRIVE_BACKUP_FOLDER_ID,documents:process.env.DRIVE_DOCUMENTS_FOLDER_ID};
 return folders[kind]||(kind==='backups'?fallback.backups:fallback.documents)||folders.documents||'';
}

async function folderUsable(client,id){
 try{const r=await client.files.get({fileId:id,fields:'id,trashed',supportsAllDrives:true});return r.data.trashed!==true}catch{return false}
}
// Creates "Pinnacle Foils ERP" with Bills / Challans / Documents / Backups inside it.
// Folders from an earlier connection are reused while they still exist.
export async function ensureDriveFolders(auth,existing={}){
 const client=google.drive({version:'v3',auth});
 const folders={};
 for(const [key,name] of DRIVE_FOLDERS){
  if(existing[key]&&await folderUsable(client,existing[key])){folders[key]=existing[key];continue}
  const r=await client.files.create({requestBody:{name,mimeType:'application/vnd.google-apps.folder',...(key==='root'?{}:{parents:[folders.root]})},fields:'id',supportsAllDrives:true});
  folders[key]=r.data.id;
 }
 return folders;
}
export async function uploadToDrive(name,mimeType,buffer,folderId){
 if(!folderId)throw Error('Google Drive folder is not set up. Connect Google Drive in Settings.');
 const r=await (await drive()).files.create({requestBody:{name,parents:[folderId],mimeType,description:'Foil ERP private archive'},media:{mimeType,body:Readable.from(buffer)},fields:'id,name,size,createdTime,md5Checksum',supportsAllDrives:true});
 return r.data;
}
export async function downloadDriveFile(id){
 const result=await (await drive()).files.get({fileId:id,alt:'media',supportsAllDrives:true},{responseType:'arraybuffer'});
 return Buffer.from(result.data);
}
export async function deleteDriveFile(id){await (await drive()).files.delete({fileId:id,supportsAllDrives:true})}
