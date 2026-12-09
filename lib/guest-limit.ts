// Keep a per-instance concurrency guard alongside Cloudflare's shared quota.
// Only short-lived hashed IP counters are retained, never product names.
import {env} from 'cloudflare:workers';
import {strictQuoteLimit} from './strict-limit';
export function createGuestLimiter(now=()=>Date.now()) {
 const entries=new Map<string,{start:number,count:number,active:number}>();let active=0;
 return (key:string)=>{
  const time=now();for(const [k,v] of entries)if(time-v.start>=60000&&v.active===0)entries.delete(k);
  let entry=entries.get(key);
  if(!entry){if(entries.size>=2000)throw Object.assign(Error('查價服務忙碌，請稍後再試。'),{status:503});entry={start:time,count:0,active:0};entries.set(key,entry)}
  if(time-entry.start>=60000){entry.start=time;entry.count=0}
  if(entry.count>=5||entry.active>=1||active>=20)throw Object.assign(Error('訪客查價過於頻繁，請稍候一分鐘再試。'),{status:429});
  entry.count++;entry.active++;active++;let released=false;
  return ()=>{if(!released){released=true;entry!.active--;active--}};
 };
}
const limiter=createGuestLimiter();
export async function guestSlot(request:Request){
 const ip=request.headers.get('cf-connecting-ip')||'unknown';
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip));
 const key=Array.from(new Uint8Array(bytes)).map(x=>x.toString(16).padStart(2,'0')).join('');
 if(env.GUEST_RATE_LIMITER){
  const {success}=await env.GUEST_RATE_LIMITER.limit({key});
  if(!success)throw Object.assign(Error('訪客查價過於頻繁，請稍候一分鐘再試。'),{status:429});
 }
 await strictQuoteLimit('guest:'+key,5);
 return limiter(key);
}

