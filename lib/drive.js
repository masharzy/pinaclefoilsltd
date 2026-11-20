import { google } from 'googleapis';
import { Readable } from 'node:stream';
function googleAuth(){
 if(process.env.GOOGLE_OAUTH_REFRESH_TOKEN){
   const o=new google.auth.OAuth2(process.env.GOOGLE_OAUTH_CLIENT_ID,process.env.GOOGLE_OAUTH_CLIENT_SECRET);
   o.setCredentials({refresh_token:process.env.GOOGLE_OAUTH_REFRESH_TOKEN});return o;
 }
 if(process.env.GOOGLE_SERVICE_ACCOUNT_JSON){
   const json=JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
   return new google.auth.JWT({email:json.client_email,key:json.private_key,scopes:['https://www.googleapis.com/auth/drive.file']});
 }
 throw Error('Google Drive credentials missing');
}
function drive(){return google.drive({version:'v3',auth:googleAuth()})}
export async function uploadToDrive(name,mimeType,buffer,folderId){
 if(!folderId)throw Error('Drive folder not configured');
 const r=await drive().files.create({requestBody:{name,parents:[folderId],mimeType,description:'Foil ERP private archive'},media:{mimeType,body:Readable.from(buffer)},fields:'id,name,size,createdTime,md5Checksum',supportsAllDrives:true});
 return r.data;
}
export async function downloadDriveFile(id){
 const result=await drive().files.get({fileId:id,alt:'media',supportsAllDrives:true},{responseType:'arraybuffer'});
 return Buffer.from(result.data);
}
export async function deleteDriveFile(id){await drive().files.delete({fileId:id,supportsAllDrives:true})}
