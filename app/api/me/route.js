import {authorize,handle,json} from '@/lib/security';
export const runtime='nodejs';
export async function GET(req){try{const u=await authorize(req);return json({user:u})}catch(e){return handle(e)}}
