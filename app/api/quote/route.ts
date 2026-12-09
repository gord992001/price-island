import {env} from 'cloudflare:workers';
import {identity,json,body,failure} from '../../../lib/site-request';
import {prices,validPriceBounds} from '../../../lib/prices';
import {strictQuoteLimit} from '../../../lib/strict-limit';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{const account=await identity(request,true);const b=await body(request);if(!b||typeof b.name!=='string'||!b.name.trim()||b.name.length>100||typeof b.excluded!=='string'||b.excluded.length>150||typeof b.required!=='string'||b.required.length>150||!validPriceBounds(b.minPrice,b.maxPrice))return json({error:'查價條件格式不正確。'},400);if(env.USER_RATE_LIMITER){const {success}=await env.USER_RATE_LIMITER.limit({key:account.userId});if(!success){const response=json({error:'查價過於頻繁，請稍候一分鐘再試。'},429);response.headers.set('Retry-After','60');return response}}await strictQuoteLimit('user:'+account.userId,10);return json(await prices(b.name,b.excluded,b.required,b.minPrice??null,b.maxPrice??null))}catch(e){const response=failure(e);if(e&&typeof e==='object'&&'status' in e&&e.status===429)response.headers.set('Retry-After','60');return response}}

