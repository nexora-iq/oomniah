import {AwsClient} from 'aws4fetch';

export type Env=(name:string)=>string|undefined;
export type MediaObject={backend:'local'|'r2';digest:string};
export type R2Scope='music'|'private'|'public';

export function r2Bucket(env:Env,scope:R2Scope){
 const id=env('R2_ACCOUNT_ID'),key=env('R2_ACCESS_KEY_ID'),secret=env('R2_SECRET_ACCESS_KEY');
 const names={music:'R2_MUSIC_BUCKET',private:'R2_PRIVATE_BUCKET',public:'R2_PUBLIC_BUCKET'} as const;
 const bucket=env(names[scope]);
 if(!id||!key||!secret||!bucket||!/^[a-f0-9]{32}$/i.test(id)||!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket))throw Error('R2_NOT_CONFIGURED');
 const configured=Object.values(names).map(name=>env(name)).filter(Boolean);
 if(configured.length!==3||new Set(configured).size!==3)throw Error('R2_BUCKETS_MUST_BE_SEPARATE');
 const client=new AwsClient({accessKeyId:key,secretAccessKey:secret,region:'auto',service:'s3',retries:1});
 return (path:string,init:RequestInit={})=>client.fetch('https://'+id+'.r2.cloudflarestorage.com/'+bucket+'/'+path.split('/').map(encodeURIComponent).join('/'),init);
}

export function mediaStore(env:Env){
 const base=new URL(env('SUPABASE_URL')??'http://127.0.0.1:54321');
 const key=env('SUPABASE_SERVICE_ROLE_KEY')??'';
 const local=['localhost','127.0.0.1','kong','supabase_kong_oomniah-owner-review'].includes(base.hostname);
 const hasR2=Boolean(env('R2_ACCOUNT_ID')||env('R2_ACCESS_KEY_ID')||env('R2_SECRET_ACCESS_KEY')||env('R2_PRIVATE_BUCKET'));
 const backend=hasR2?'r2':local?'local':null;

 function localFetch(digest:string,init:RequestInit){
  const headers=new Headers(init.headers);
  headers.set('Authorization','Bearer '+key);
  headers.set('apikey',key);
  if(init.method==='POST')headers.set('x-upsert','false');
  return fetch(new URL('/storage/v1/object/'+(init.method==='POST'?'':'authenticated/')+'internal-music/'+digest+'.mp3',base),{...init,headers});
 }
 return {
  backend,
  async put(digest:string,body:ArrayBuffer){
   if(!backend)throw Error('R2_NOT_CONFIGURED');
   const headers={'Content-Type':'audio/mpeg'};
   if(backend==='r2'){
    const result=await r2Bucket(env,'music')('music/'+digest+'.mp3',{method:'PUT',body,headers:{...headers,'x-amz-storage-class':'STANDARD'}});
    if(!result.ok)throw Error('MUSIC_STORAGE_UNAVAILABLE');
   }else{
    const result=await localFetch(digest,{method:'POST',body,headers});
    // A previous attempt can have uploaded the exact content-addressed object already.
    if(!result.ok&&!(await localFetch(digest,{method:'HEAD'})).ok)throw Error('MUSIC_STORAGE_UNAVAILABLE');
   }
  },
  async get(asset:MediaObject,method:string,range?:string){
   const init:RequestInit={method,headers:range?{Range:range}:undefined};
   if(asset.backend==='r2')return r2Bucket(env,'music')('music/'+asset.digest+'.mp3',init);
   return localFetch(asset.digest,init);
  }
 };
}
