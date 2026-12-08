import {json} from '../../../lib/site-request';
export const dynamic='force-dynamic';
export const GET=()=>json({error:'清單已改存個人 Google Drive，請重新載入網站。'},410);
export const PUT=GET;
