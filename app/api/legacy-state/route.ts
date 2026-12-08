import {json} from '../../../lib/site-request';
export const dynamic='force-dynamic';
const gone=()=>json({error:'舊版資料搬移接口已關閉，請使用個人 Google Drive。'},410);
export const GET=gone;
export const DELETE=gone;
