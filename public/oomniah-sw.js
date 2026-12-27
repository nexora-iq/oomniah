/* One root worker for the three apps. Only verified public static files enter Cache Storage. */
const BUILD='__OOMNIAH_PWA_BUILD__';
const OFFLINE='oomniah-pwa-static-'+BUILD;
const PUBLIC='oomniah-public-assets-v1';
const INDEX='/pwa/asset-index.json';
const OFFLINE_PATH='/pwa/offline.html';
const OFFLINE_FILES=[OFFLINE_PATH,'/pwa/offline.js','/pwa/icon-192.png'];
const LIMIT=72*1024*1024;
const pages=new Map(), pending=new Map();
let latest;
let prune=Promise.resolve();

async function readIndex(){
 try {
  const response=await fetch(INDEX,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(3500)});
  if(!response.ok||!(response.headers.get('content-type')||'').includes('application/json'))return;
  const index=await response.json();
  if(/^[a-f0-9]{24}$/.test(index?.build)&&index.assets)latest=index;
  return latest;
 } catch { return latest; }
}

function mimeMatches(path,response){
 const mime=response.headers.get('content-type')||'';
 if(/\.(?:png|avif|webp|jpe?g|svg|gif|ico)$/.test(path))return mime.startsWith('image/');
 if(/\.m?js$/.test(path))return /javascript/.test(mime);
 if(/\.css$/.test(path))return mime.startsWith('text/css');
 if(/\.html$/.test(path))return mime.startsWith('text/html');
 if(/\.webmanifest$/.test(path))return /json/.test(mime);
 return /\.(?:woff2?|ttf)$/.test(path)&&/^(font\/|application\/)/.test(mime);
}

function trim(cache){
 prune=prune.catch(()=>{}).then(async()=>{
  const keys=await cache.keys();
  let total=keys.reduce((size,key)=>size+Number(new URL(key.url).searchParams.get('bytes')||0),0);
  for(const key of keys){
   if(total<=LIMIT)break;
   if(await cache.delete(key))total-=Number(new URL(key.url).searchParams.get('bytes')||0);
  }
 });
 return prune;
}

async function publicAsset(request,url,client){
 const index=await (pages.get(client)??latest??readIndex());
 const info=index?.assets?.[url.pathname];
 if(!Array.isArray(info)||info.length!==2)return fetch(request);
 const [hash,bytes]=info;
 const key=new URL(url.pathname,self.location.origin);
 key.searchParams.set('asset',hash);key.searchParams.set('bytes',String(bytes));
 const cache=await caches.open(PUBLIC);
 const saved=await cache.match(key.href);
 if(saved)return saved;
 if(!pending.has(key.href)){
  const download=(async()=>{
   // Never populate public storage from a request carrying a session or a signed URL.
   for(const policy of ['default','reload']){
    const response=await fetch(url.href,{cache:policy,credentials:'omit',redirect:'error'});
    if(!response.ok||!mimeMatches(url.pathname,response))return response;
    if(Number(response.headers.get('content-length')||0)>4*1024*1024)return response;
    const body=await response.clone().arrayBuffer();
    const digest=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',body))));
    if(digest===hash&&body.byteLength===bytes){
     await cache.put(key.href,response.clone()).then(()=>trim(cache)).catch(()=>{});
     return response;
    }
    if(policy==='reload')return response;
   }
  })().finally(()=>pending.delete(key.href));
  pending.set(key.href,download);
 }
 return (await pending.get(key.href)).clone();
}

self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==self.location.origin)return;
 if(request.mode==='navigate'){
  const index=readIndex();
  if(event.resultingClientId){
   pages.set(event.resultingClientId,index);
   if(pages.size>40)pages.delete(pages.keys().next().value);
  }
  event.waitUntil(index);
  event.respondWith(fetch(request).catch(async()=>{
   // An offline visit receives a neutral page, never HTML from a prior session or gift.
   const offline=await (await caches.open(OFFLINE)).match(OFFLINE_PATH);
   return new Response(offline?await offline.text():'تعذر الاتصال. أعد المحاولة بعد عودة الشبكة.',
    {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'}});
  }));
  return;
 }
 if(url.search||request.headers.has('authorization')||request.headers.has('range'))return;
 if(OFFLINE_FILES.includes(url.pathname)){
  event.respondWith(caches.open(OFFLINE).then(async cache=>(await cache.match(request))??fetch(request)));
  return;
 }
 if(!/^\/(?:assets|brand|official|pwa|theme-runtime|themes)\//.test(url.pathname))return;
 event.respondWith(publicAsset(request,url,event.clientId).catch(()=>fetch(request)));
});
const db=()=>new Promise((resolve,reject)=>{const r=indexedDB.open('oomniah-notification-worker',1);r.onupgradeneeded=()=>{r.result.createObjectStore('seen');r.result.createObjectStore('settings');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
async function setting(value){const d=await db();return new Promise((resolve,reject)=>{const t=d.transaction('settings',value===undefined?'readonly':'readwrite'),s=t.objectStore('settings'),r=value===undefined?s.get('account'):s.put(value,'account');r.onsuccess=()=>resolve(r.result);t.oncomplete=()=>d.close();t.onerror=()=>reject(t.error);});}
async function claim(id){const d=await db();return new Promise(resolve=>{const t=d.transaction('seen','readwrite');t.objectStore('seen').add(true,id);t.oncomplete=()=>{d.close();resolve(true);};t.onabort=()=>{d.close();resolve(false);};});}
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(OFFLINE);
 await Promise.all(OFFLINE_FILES.map(async path=>{
  const response=await fetch(new URL(path,self.location.origin),{cache:'reload',credentials:'omit',redirect:'error'});
  if(!response.ok||!mimeMatches(path,response))throw Error('PWA_OFFLINE_ASSET_UNAVAILABLE');
  await cache.put(path,response);
 }));
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('oomniah-pwa-static-')&&name!==OFFLINE)await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener('message',e=>{if(e.data?.type==='OOMNIAH_PWA_SESSION'){e.waitUntil((async()=>{const current=await setting();if(current&&current!==e.data.account){await setting(null);await(await self.registration.pushManager?.getSubscription())?.unsubscribe();}})());return;}if(e.data?.type==='OOMNIAH_PWA_VERSION'){e.ports?.[0]?.postMessage({build:BUILD});return;}if(e.data?.type==='OOMNIAH_PUSH_ACCOUNT')e.waitUntil(setting(typeof e.data.account==='string'?e.data.account:null));});
function safePath(path){if(path==='/control/platform/notifications'||path==='/workspace/agent/notifications')return path;try{const u=new URL(path,self.location.origin);if(u.origin===self.location.origin&&u.pathname==='/control/platform/orders'&&u.searchParams.size===2&&u.searchParams.get('recordKind')==='order'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(u.searchParams.get('record')||''))return u.pathname+u.search;}catch{}return '/auth/sign-in';}
self.addEventListener('push',e=>e.waitUntil((async()=>{let p;try{p=e.data.json();}catch{return;}const account=await setting();if(!account||p.account!==account||typeof p.id!=='string'||!await claim(account+':'+p.id))return;await self.registration.showNotification('أمنية',{body:'لديك تحديث جديد. افتح حسابك للاطلاع عليه.',tag:'oomniah:'+p.id,renotify:false,data:{path:safePath(p.path),account}});})()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{const current=await setting(),path=current===e.notification.data?.account?safePath(e.notification.data?.path):'/auth/sign-in';const list=await self.clients.matchAll({type:'window',includeUncontrolled:true}),client=list.find(c=>{const url=new URL(c.url);return url.origin===self.location.origin&&/^\/(?:app|control|workspace|auth)(?:\/|$)/.test(url.pathname);});if(client){await client.navigate(new URL(path,self.location.origin).href);await client.focus();}else await self.clients.openWindow(new URL(path,self.location.origin).href);})());});
