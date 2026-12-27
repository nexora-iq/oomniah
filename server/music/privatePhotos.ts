import {r2Bucket,type Env} from './storage.ts';

type PhotoRef={digest:string;bytes:number};
export const photoR2Enabled=(env:Env)=>Boolean(env('R2_ACCOUNT_ID')&&env('R2_PRIVATE_BUCKET'));
const path=(digest:string)=>'gift-photos/'+digest+'.png';
async function checksum(bytes:Uint8Array<ArrayBuffer>){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function copyPrivatePhoto(env:Env,bytes:Uint8Array){
 const payload=new Uint8Array(bytes);
 const digest=await checksum(payload);
 const request=r2Bucket(env,'private');
 const result=await request(path(digest),{method:'PUT',body:payload,signal:AbortSignal.timeout(15000),headers:{
  'Content-Type':'image/png','x-amz-storage-class':'STANDARD','Cache-Control':'private, no-store',
 }});
 if(!result.ok)throw Error('R2_PHOTO_UPLOAD_FAILED');
 const ref={digest,bytes:payload.length};
 if(!await readPrivatePhoto(env,ref))throw Error('R2_PHOTO_VERIFICATION_FAILED');
 return ref;
}
export async function readPrivatePhoto(env:Env,ref:PhotoRef){
 const result=await r2Bucket(env,'private')(path(ref.digest),{signal:AbortSignal.timeout(3500)});
 if(!result.ok||Number(result.headers.get('Content-Length'))!==ref.bytes)return null;
 const bytes=new Uint8Array(await result.arrayBuffer());
 if(bytes.length!==ref.bytes||await checksum(bytes)!==ref.digest)return null;
 return bytes;
}
