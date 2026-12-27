import {createClient} from '@supabase/supabase-js';
import {requireLocalUrl} from './paths.mjs';
import {clientOptions} from './accounts.mjs';

export async function prepareLocalStorage(runtime){
 requireLocalUrl(runtime.apiUrl,54321);
 const service=createClient(runtime.apiUrl,runtime.serviceKey,clientOptions);
 const listed=await service.storage.listBuckets();
 if(listed.error)throw Error('Local Storage is not ready');
 // These legacy delivery buckets serve only synthetic development media here.
 // Private identity/proof buckets are created by their reviewed SQL candidates.
 for(const [name,options] of [['songs',{public:true,fileSizeLimit:3*1024*1024,allowedMimeTypes:['audio/mpeg']}],
  ['oomniah_media',{public:true,fileSizeLimit:5*1024*1024,allowedMimeTypes:['image/png','image/jpeg','image/webp']}]]){
  if(listed.data.some(bucket=>bucket.id===name))continue;
  const result=await service.storage.createBucket(name,options);
  if(result.error)throw Error('Local legacy media bucket creation failed: '+name);
 }
}
