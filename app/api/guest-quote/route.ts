import {json,body,failure} from '../../../lib/site-request';
import {prices,validPriceBounds} from '../../../lib/prices';
import {guestSlot} from '../../../lib/guest-limit';
export const dynamic='force-dynamic';
export async function POST(request:Request){let release:(()=>void)|undefined;try{
 if(request.headers.get('origin')!==new URL(request.url).origin)return json({error:'不允許跨網站請求。'},403);
 const site=request.headers.get('sec-fetch-site');if(site&&site!=='same-origin')return json({error:'不允許跨網站請求。'},403);
 release=await guestSlot(request);const b=await body(request);
 if(!b||typeof b.name!=='string'||!b.name.trim()||b.name.length>100||typeof b.excluded!=='string'||b.excluded.length>150||typeof b.required!=='string'||b.required.length>150||!validPriceBounds(b.minPrice,b.maxPrice))return json({error:'查價條件格式不正確。'},400);
 return json(await prices(b.name.trim(),b.excluded,b.required,b.minPrice??null,b.maxPrice??null));
 }catch(e:any){const response=failure(e);if(e.status===429)response.headers.set('Retry-After','60');return response}finally{release?.()}}
