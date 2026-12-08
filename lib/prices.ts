export type Quote = {name:string;price:number;platform:string;url:string;time:number;source:'live';stock:'in_stock'|'out_of_stock'|'unknown';stockCheckedAt:number};
export function stockFromAvailability(value:unknown):Quote['stock'] {
 if(typeof value!=='string')return 'unknown';
 const match=/^(?:https?:\/\/schema\.org\/)?(InStock|OutOfStock|SoldOut|Discontinued)$/.exec(value);
 return match?.[1]==='InStock'?'in_stock':match?'out_of_stock':'unknown';
}
const headers = {'User-Agent':'PriceIsland/0.2 (personal price comparison)','Accept':'application/json,text/html'};
async function fetchText(url:string,timeout=12000) {
  const allowedHost=new URL(url).hostname,signal=AbortSignal.timeout(timeout);
  const momoResponses: {path:string;status:number}[]=[];
  for(let attempt=0;attempt<4;attempt++){
    const r=await fetch(url,{headers,signal,redirect:'manual'});
    if(allowedHost==='www.momoshop.com.tw'){
      const pathname=new URL(url).pathname;
      const path=pathname==='/search/searchShop.jsp'?pathname:pathname.startsWith('/search/')?'/search/[keyword]':'[other path]';
      momoResponses.push({path,status:r.status});
    }
    if([301,302,303,307,308].includes(r.status)){
      const location=r.headers.get('location');if(!location)throw new Error('來源轉址缺少網址');
      const target=new URL(location,url);if(target.protocol!=='https:'||target.hostname!==allowedHost)throw new Error('來源轉址超出允許的商城網域');url=target.href;continue;
    }
    if(!r.ok){
      if(r.status===403&&momoResponses.length){
        console.warn('momo search returned HTTP 403: '+JSON.stringify(momoResponses));
        throw new Error('momo 自動查價暫時無法使用');
      }
      throw new Error('來源回應 HTTP '+r.status);
    }
    const s=await r.text();if(s.length>4000000)throw new Error('來源資料過大');return s;
  }
  throw new Error('來源轉址次數過多');
}
export function parsePchome(text:string):Quote[] {
 const d=JSON.parse(text),rows=d.Prods??d.prods;
 if(!Array.isArray(rows))throw new Error('PChome 資料格式已變更');
 return rows.flatMap((p:any)=>{const id=p.Id??p.id,price=Number(p.Price??p.price),name=p.Name??p.name;return typeof name==='string'&&typeof id==='string'&&/^[A-Za-z0-9-]+$/.test(id)&&price>0&&Number.isFinite(price)?[{name,price,platform:'PChome',url:'https://24h.pchome.com.tw/prod/'+id,time:Date.now(),source:'live' as const,stock:'unknown' as const,stockCheckedAt:Date.now()}]:[]});
}
export function pchomePageStock(html:string,id:string):Quote['stock'] {
 // Match the primary product, never a recommendation or a script/template copy.
 const clean=html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<template\b[^>]*>[\s\S]*?<\/template>/gi,'');
 const identity=clean.match(/<[^>]+data-regression=["']prod_id["'][^>]*>([^<]{1,150})<\//i);
 if(!identity||identity[1].replace(/\s/g,'')!=='商品編號:'+id)return 'unknown';
 const start=/<div\b[^>]*class=["'][^"']*\bc-blockCombine--addToCart\b[^"']*["'][^>]*>/i.exec(clean);
 if(!start||/\bhidden(?:[\s=>]|$)|aria-hidden=["']true|display\s*:\s*none/i.test(start[0]))return 'unknown';
 const rest=clean.slice(start.index+start[0].length),next=rest.search(/<div\b[^>]*class=["']c-blockCombine(?:[\s"'])/i),section=rest.slice(0,next<0?0:Math.min(next,20000));
 for(const match of section.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)){
  if(/\bhidden(?:[\s=>]|$)|aria-hidden=["']true|display\s*:\s*none/i.test(match[1]+' '+match[2]))continue;
  const label=match[2].replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;|\s/g,'');
  if(label==='有貨通知我')return 'out_of_stock';
 }
 return 'unknown';
}
export async function checkPchomeStock(quotes:Quote[]):Promise<Quote[]> {
 const result=quotes.map(q=>({...q})),deadline=Date.now()+12000;let cursor=0;
 await Promise.all(Array.from({length:Math.min(3,result.length)},async()=>{
  while(cursor<Math.min(result.length,20)&&Date.now()<deadline){const index=cursor++,q=result[index];
   try{const url=new URL(q.url);if(url.hostname!=='24h.pchome.com.tw'||url.protocol!=='https:')continue;const id=url.pathname.match(/^\/prod\/([A-Za-z0-9-]+)$/)?.[1];if(!id)continue;
    const page=await fetchText(q.url,Math.max(1,Math.min(4000,deadline-Date.now())));q.stock=pchomePageStock(page,id);q.stockCheckedAt=Date.now();
   }catch{q.stock='unknown';q.stockCheckedAt=Date.now()}
  }
 }));return result;
}
export function parseMomo(text:string):Quote[] {
 const scripts=[...text.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
 if(!scripts.length)throw new Error('momo 搜尋頁未提供商品資料');
 const products:any[]=[];
 function walk(v:any){if(!v||typeof v!=='object')return;if(Array.isArray(v)){v.forEach(walk);return}if(v['@type']==='Product')products.push(v);else Object.values(v).forEach(walk)}
 for(const m of scripts){try{walk(JSON.parse(m[1]))}catch{}}
 if(!products.length && !/共\s*0\s*件|numberOfItems["']?\s*:\s*0/.test(text))throw new Error('momo 商品格式已變更或暫時無法讀取');
 return products.flatMap(p=>{const o=Array.isArray(p.offers)?p.offers[0]:p.offers,price=Number(o?.price),url=p.url||o?.url;let host='';try{host=new URL(url).hostname}catch{}return typeof p.name==='string'&&price>0&&Number.isFinite(price)&&o?.priceCurrency==='TWD'&&String(url).startsWith('https://')&&(host==='momoshop.com.tw'||host.endsWith('.momoshop.com.tw'))?[{name:p.name,price,platform:'momo',url,time:Date.now(),source:'live' as const,stock:stockFromAvailability(o.availability),stockCheckedAt:Date.now()}]:[]});
}
export function parseAdditionalMarket(text:string,platform:'Yahoo 購物'|'酷澎'|'蝦皮'):Quote[] {
 const host={'Yahoo 購物':'tw.buy.yahoo.com','酷澎':'tw.coupang.com','蝦皮':'shopee.tw'}[platform],products:any[]=[];
 const walk=(value:any,depth=0)=>{if(depth>30||!value||typeof value!=='object')return;if(Array.isArray(value)){value.forEach(x=>walk(x,depth+1));return}if(value['@type']==='Product'||Array.isArray(value['@type'])&&value['@type'].includes('Product'))products.push(value);else Object.values(value).forEach(x=>walk(x,depth+1))};
 for(const m of text.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){try{walk(JSON.parse(m[1]))}catch{}}
 if(!products.length)throw Error('搜尋頁未提供可讀取的商品價格，請前往平台搜尋並手動收錄。');
 const quotes:Quote[]=[];
 for(const p of products){for(const offer of Array.isArray(p.offers)?p.offers:[p.offers]){
  if(!offer||offer['@type']==='AggregateOffer'||offer.priceCurrency!=='TWD')continue;
  const price=Number(offer.price),name=p.name;let url:URL;try{url=new URL(offer.url||p.url)}catch{continue}
  if(typeof name!=='string'||name.length>500||!Number.isFinite(price)||price<=0||url.protocol!=='https:'||url.username||url.password||url.port||!(url.hostname===host||url.hostname==='www.'+host))continue;
  quotes.push({name,price,platform,url:url.href,time:Date.now(),source:'live',stock:stockFromAvailability(offer.availability),stockCheckedAt:Date.now()});
 }}
 if(!quotes.length)throw Error('未取得可核對的台幣商品售價，請前往平台搜尋並手動收錄。');
 return quotes;
}
export async function querySource(platform:string,keyword:string) {
 const q=encodeURIComponent(keyword);
 if(platform==='PChome') return parsePchome(await fetchText('https://ecshweb.pchome.com.tw/search/v4.3/all/results?q='+q+'&page=1&sort=prc/ac'));
 if(platform==='momo')return parseMomo(await fetchText('https://www.momoshop.com.tw/search/'+q+'?viewport=desktop&_isFuzzy=0&searchType=1'));
 if(platform==='Yahoo 購物')return parseAdditionalMarket(await fetchText('https://tw.buy.yahoo.com/search/product?p='+q),'Yahoo 購物');
 if(platform!=='酷澎'&&platform!=='蝦皮')throw Error('不支援的平台');
 try{return parseAdditionalMarket(await fetchText(platform==='酷澎'?'https://www.tw.coupang.com/search?q='+q:'https://shopee.tw/search?keyword='+q),platform)}catch(e:any){if(/HTTP (403|429)/.test(e.message))throw Error('平台限制自動查詢，請前往平台搜尋並手動收錄。');throw e}
}
export function matchesKeyword(name:string,keyword:string) {
 const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
 const title=normalize(name),required=keyword.split(/\s+/).map(normalize).filter(Boolean);
 return required.length>0&&required.every(term=>title.includes(term));
}
export function validPriceBounds(min:unknown,max:unknown){return [min,max].every(v=>v===undefined||v===null||typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<=99999999)&&(min==null||max==null||(min as number)<=(max as number))}
export async function prices(keyword:string,excluded='',required='',minPrice:number|null=null,maxPrice:number|null=null) {
 const sources=['PChome','momo','Yahoo 購物','酷澎','蝦皮'];const results=await Promise.allSettled(sources.map(p=>querySource(p,keyword)));const quotes:Quote[]=[],checks:Record<string,unknown>={};
 const include=required.split(/[,，、\s]+/).filter(Boolean).map(s=>s.toLowerCase());const exclude=excluded.split(/[,，、\s]+/).filter(Boolean).map(s=>s.toLowerCase());
 for(let i=0;i<sources.length;i++){const r=results[i],name=sources[i];if(r.status==='fulfilled'){let rows=r.value.filter(q=>(minPrice===null||q.price>=minPrice)&&(maxPrice===null||q.price<=maxPrice)).filter(q=>matchesKeyword(q.name,keyword)&&(!include.length||include.some(s=>q.name.toLowerCase().includes(s)))&&!exclude.some(s=>q.name.toLowerCase().includes(s)));if(name==='PChome')rows=await checkPchomeStock(rows);quotes.push(...rows);checks[name]={status:'ok',checkedAt:Date.now(),count:rows.length,message:'已取得搜尋結果'+(rows.length?'':'，未找到符合條件的商品')};}else{checks[name]={status:'error',checkedAt:Date.now(),count:0,message:r.reason?.name==='TimeoutError'?'來源逾時':String(r.reason?.message||'來源暫時無法讀取').slice(0,150)};}}
 const unique=[...new Map(quotes.map(q=>[q.url,q])).values()].sort((a,b)=>a.price-b.price);
 return {quotes:unique,checks};
}
