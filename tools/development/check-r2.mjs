import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {r2Bucket} from '../../server/music/storage.ts';
import {localR2Environment} from './r2-env.mjs';

try{
 const config=localR2Environment();
 if(!config.R2_ACCOUNT_ID)throw Error('Shared production R2 buckets are disabled in local development.');
 const sample=new TextEncoder().encode('OOMNIA R2 development test. Synthetic bytes only.');
 const path='development-check/'+randomUUID()+'.bin';
 for(const scope of ['music','private','public']){
  const options={signal:AbortSignal.timeout(25000)};
  const request=r2Bucket(name=>config[name],scope);
  let uploaded=false;
  try{
   const write=await request(path,{...options,method:'PUT',body:sample,headers:{'Content-Type':'application/octet-stream','x-amz-storage-class':'STANDARD'}});
   assert.ok(write.ok,scope+' write failed (HTTP '+write.status+')');uploaded=true;
   const read=await request(path,{...options,headers:{Range:'bytes=0-9'}});
   assert.equal(read.status,206,scope+' ranged read failed');
   assert.deepEqual(new Uint8Array(await read.arrayBuffer()),sample.subarray(0,10));
   const full=await request(path,options);
   assert.ok(full.ok,scope+' full read failed (HTTP '+full.status+')');
   assert.deepEqual(new Uint8Array(await full.arrayBuffer()),sample);
   const name={music:'R2_MUSIC_BUCKET',private:'R2_PRIVATE_BUCKET',public:'R2_PUBLIC_BUCKET'}[scope];
   const anonymous=await fetch('https://'+config.R2_ACCOUNT_ID+'.r2.cloudflarestorage.com/'+config[name]+'/'+path,options);
   assert.ok([400,401,403].includes(anonymous.status),scope+' unexpectedly allowed unsigned S3 request');
   console.log(scope+': STANDARD write, matching reads, range and unsigned denial passed.');
  }finally{
   if(uploaded){
    const removed=await request(path,{method:'DELETE',signal:AbortSignal.timeout(10000)});
    assert.ok(removed.ok,scope+' synthetic object cleanup failed (HTTP '+removed.status+')');
   }
  }
 }
}catch(error){
 console.error(error instanceof assert.AssertionError?error.message:
  error.message==='Shared production R2 buckets are disabled in local development.'?error.message:
  /^Complete the three|^Local R2 requires/.test(error.message)?error.message:'R2 check did not complete. Check local configuration and network.');
 process.exitCode=1;
}
