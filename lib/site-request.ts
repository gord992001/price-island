import {verifyGoogleToken} from './google-auth';
export const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export async function identity(request:Request,write=false){if(write&&request.headers.get('origin')!==new URL(request.url).origin)throw Object.assign(Error('不允許跨網站請求。'),{status:403});const token=request.headers.get('X-Price-Island-Identity');if(!token||token.length>10000)throw Object.assign(Error('請先連接自己的 Google Drive。'),{status:401});try{return await verifyGoogleToken(token,'price-island','')}catch(e:any){if(e.status)throw e;throw Object.assign(Error('登入已過期或無效，請重新連接 Google Drive。'),{status:401})}}
export async function body(request:Request){
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw Object.assign(Error('請使用 JSON 格式。'),{status:415});
 const reader=request.body?.getReader(),chunks:Uint8Array[]=[];let size=0;
 if(reader)try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16000){await reader.cancel();throw Object.assign(Error('查價條件過長。'),{status:413})}chunks.push(value)}}finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 try{return JSON.parse(new TextDecoder().decode(bytes))}catch{throw Object.assign(Error('資料格式不正確。'),{status:400})}
}
export const failure=(e:any)=>json({error:e.status?e.message:'服務暫時無法使用。'},e.status||500);
