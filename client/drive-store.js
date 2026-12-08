// Browser-only Google Drive storage. No Drive access token or state is sent to our Worker.
const BASE='https://www.googleapis.com/drive/v3';
const UPLOAD='https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,appProperties';
export const driveError=(message,status=400)=>Object.assign(new Error(message),{status});
const digest=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(x=>x.toString(16).padStart(2,'0')).join('');
export function headsFromFiles(files){
 const states=new Map();for(const f of files){const p=f.appProperties||{},id=p.stateId;if(!id)continue;const old=states.get(id);if(old&&old.appProperties.hash!==p.hash)throw driveError('Drive 備份版本識別重複且內容不同，請匯出備份後再處理。',409);if(!old||f.id<old.id)states.set(id,f)}
 const parents=new Set();for(const f of states.values())for(const [k,v] of Object.entries(f.appProperties||{}))if(/^p\d+$/.test(k))parents.add(v);
 return [...states.values()].filter(f=>!parents.has(f.appProperties.stateId)).sort((a,b)=>(a.modifiedTime||'').localeCompare(b.modifiedTime||'')||a.id.localeCompare(b.id));
}
export class DriveStore{
 constructor(getToken,validate,choose){this.getToken=getToken;this.validate=validate;this.choose=choose;this.heads=[];this.revision=0;this.pending=null;this.baseData={products:[],history:[]}}
 async request(url,options={}){
  const token=await this.getToken();const r=await fetch(url,{...options,headers:{...options.headers,Authorization:'Bearer '+token},credentials:'omit',cache:'no-store'});
  if(!r.ok){let d;try{d=await r.json()}catch{}if(r.status===401)throw driveError('Drive 授權已過期，請按「連接 Google Drive」重新授權。',401);if(r.status===403){const reasons=(d?.error?.errors||[]).map(x=>x.reason);if(reasons.includes('accessNotConfigured')||reasons.includes('serviceDisabled')||d?.error?.status==='SERVICE_DISABLED')throw driveError('專案尚未啟用 Google Drive API。',403);throw driveError('無法使用 Google Drive；請重新授權，或檢查雲端容量與應用程式設定。',403)}throw driveError('Google Drive 讀寫失敗（HTTP '+r.status+'），目前修改仍保留在此瀏覽器。',r.status)}return r;
 }
 async list(){let files=[],pageToken;do{const q=new URLSearchParams({spaces:'appDataFolder',q:"trashed = false and appProperties has { key='priceIsland' and value='state-v1' }",pageSize:'1000',fields:'nextPageToken,files(id,modifiedTime,appProperties)'});if(pageToken)q.set('pageToken',pageToken);const d=await(await this.request(BASE+'/files?'+q)).json();files.push(...(d.files||[]));pageToken=d.nextPageToken;if(files.length>20000)throw driveError('Drive 備份數量過多，請先匯出資料再整理應用程式儲存空間。')}while(pageToken);return files}
 async read(file){const text=await(await this.request(BASE+'/files/'+encodeURIComponent(file.id)+'?alt=media')).text();if(text.length>2000000)throw driveError('Drive 備份過大。');if(await digest(text)!==file.appProperties.hash)throw driveError('Drive 備份驗證失敗，未載入可能損壞的內容。');let e;try{e=JSON.parse(text)}catch{throw driveError('Drive 備份格式錯誤。')}if(e.schema!==1||e.revision!==file.appProperties.stateId||!this.validate(e.data))throw driveError('Drive 備份格式不相容。');return e}
 async load(){const heads=headsFromFiles(await this.list());this.heads=heads.map(f=>f.appProperties.stateId).sort();if(!heads.length){this.revision=0;this.baseData={products:[],history:[]};return {data:this.baseData,revision:0}}
  let file=heads[0];if(heads.length>1){const options=await Promise.all(heads.map(async f=>({file:f,...await this.read(f)})));const id=await this.choose(options);file=heads.find(f=>f.id===id);if(!file)throw driveError('尚未選擇要使用的 Drive 版本。',409)}const e=await this.read(file);this.revision=e.revision;this.baseData=structuredClone(e.data);return {data:e.data,revision:e.revision};
 }
 async upload(p){const found=(await this.list()).find(f=>f.appProperties.stateId===p.revision);if(found){const e=await this.read(found);if(JSON.stringify(e)!==p.text)throw driveError('同一備份識別的內容不同。',409);return found}
  const boundary='priceisland'+crypto.randomUUID().replaceAll('-','');const properties={priceIsland:'state-v1',stateId:p.revision,hash:p.hash};p.parents.forEach((id,i)=>properties['p'+i]=id);
  const metadata={name:'price-island-'+p.revision+'.json',mimeType:'application/json',parents:['appDataFolder'],appProperties:properties};
  const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(metadata)+'\r\n--'+boundary+'\r\nContent-Type: application/json\r\n\r\n'+p.text+'\r\n--'+boundary+'--';
  const file=await(await this.request(UPLOAD,{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body})).json();file.appProperties=properties;const verified=await this.read(file);if(JSON.stringify(verified)!==p.text)throw driveError('Drive 寫入後核對失敗。');return file;
 }
 async save(data,expected){if(!this.validate(data))throw driveError('資料格式不正確；最多追蹤 100 項商品。');if(JSON.stringify(data).length>1500000)throw driveError('資料超過 1.5 MB，請先匯出備份並縮減清單。');
  if(this.pending){const p=this.pending;await this.upload(p);this.revision=p.revision;this.heads=[p.revision];this.baseData=JSON.parse(p.text).data;this.pending=null;if(JSON.stringify(data)===JSON.stringify(this.baseData))return {revision:this.revision};expected=this.revision;}
  if(expected!==this.revision)throw driveError('此分頁的資料版本已變更，請先備份再重新載入 Drive。',409);
  const current=headsFromFiles(await this.list()).map(f=>f.appProperties.stateId).sort();if(JSON.stringify(current)!==JSON.stringify(this.heads))throw driveError('另一個裝置已更新 Drive。請先匯出目前修改，再重新載入 Drive。',409);
  if(this.heads.length>20)throw driveError('同時修改的版本過多，請先整理 Drive 備份。',409);
  const revision=crypto.randomUUID(),text=JSON.stringify({schema:1,revision,createdAt:Date.now(),data}),p={revision,text,hash:await digest(text),parents:[...this.heads]};this.pending=p;await this.upload(p);this.pending=null;this.revision=revision;this.heads=[revision];this.baseData=structuredClone(data);
  const latest=headsFromFiles(await this.list()).map(f=>f.appProperties.stateId).sort();if(JSON.stringify(latest)!==JSON.stringify(this.heads))throw driveError('偵測到同時修改；各版本已保留在你的 Drive，請重新載入並選擇版本。',409);return {revision};
 }
}
