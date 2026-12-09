import {env} from 'cloudflare:workers';

export async function strictQuoteLimit(key:string,limit:5|10){
 if(!env.QUOTE_LIMITER)throw Object.assign(Error('查價服務暫時無法使用。'),{status:503});
 const id=env.QUOTE_LIMITER.idFromName(key);
 const response=await env.QUOTE_LIMITER.get(id).fetch('https://quote-limiter/check?limit='+limit);
 if(!response.ok)throw Object.assign(Error('查價服務暫時無法使用。'),{status:503});
 const result=await response.json() as {success:boolean};
 if(!result.success)throw Object.assign(Error('查價過於頻繁，請稍候一分鐘再試。'),{status:429});
}

