import {makeBackup} from '@/lib/backup';
import {handle,json} from '@/lib/security';
export const runtime='nodejs';
export const maxDuration=60;
export async function GET(req){
 if(!process.env.CRON_SECRET||req.headers.get('authorization')!==`Bearer ${process.env.CRON_SECRET}`)return json({error:'Unauthorized'},401);
 try{return json({ok:true,backup:await makeBackup('daily-cron')})}catch(e){return handle(e)}
}
