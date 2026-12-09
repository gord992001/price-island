import {DurableObject} from 'cloudflare:workers';

type Window = {start:number;count:number};

export class StrictQuoteLimiter extends DurableObject<Cloudflare.Env> {
 async fetch(request:Request){
  const limit=Number(new URL(request.url).searchParams.get('limit'));
  if(limit!==5&&limit!==10)return new Response(null,{status:400});
  const now=Date.now();
  const success=await this.ctx.storage.transaction(async transaction=>{
   const previous=await transaction.get<Window>('window');
   if(!previous||now-previous.start>=60000){
    await transaction.put('window',{start:now,count:1});
    return true;
   }
   if(previous.count>=limit)return false;
   await transaction.put('window',{start:previous.start,count:previous.count+1});
   return true;
  });
  return Response.json({success},{headers:{'Cache-Control':'no-store'}});
 }
}

