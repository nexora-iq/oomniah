export function allowedEndpoint(text){
 try{
  const url=new URL(text),host=url.hostname;
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.search&&!url.hash&&
   (host==='fcm.googleapis.com'||host==='push.apple.com'||host.endsWith('.push.apple.com')||
    host==='push.services.mozilla.com'||host.endsWith('.push.services.mozilla.com')||host.endsWith('.notify.windows.com'));
 }catch{return false;}
}

export async function dispatch({call,send}){
 const run=await call('oomniah_push_worker_v1',{p_action:'start'});
 if(run.state==='disabled')return {state:'disabled',accepted:0,failed:0};
 let accepted=0,failed=0;
 const finishRun=status=>call('oomniah_push_worker_v1',{
  p_action:'finish',p_input:{run:run.run,status,accepted,failed},
 });
 try{
  const page=await call('oomniah_push_delivery_v1',{p_action:'claim'});
  const processItem=async item=>{
   let status='failed',code='INVALID_ENDPOINT';
   if(allowedEndpoint(item.endpoint)){
    try{
     const response=await send(item);
     if(response.status>=200&&response.status<300){status='accepted';code='SERVICE_ACCEPTED';}
     else if([404,410].includes(response.status)){status='expired';code='SUBSCRIPTION_EXPIRED';}
     else if(response.status===429||response.status>=500){status='retry';code='SERVICE_RETRY';}
     else code='SERVICE_REJECTED';
    }catch{status='retry';code='NETWORK_RETRY';}
   }
   if(status==='accepted')accepted++;else failed++;
   await call('oomniah_push_delivery_v1',{p_action:'finish',p_input:{id:item.id,lease:item.lease,status,code}});
  };
  for(let i=0;i<page.items.length;i+=5){
   const batch=await Promise.allSettled(page.items.slice(i,i+5).map(processItem));
   if(batch.some(result=>result.status==='rejected'))throw Error('PUSH_ACK_FAILED');
  }
  await finishRun('success');
  return {state:'processed',accepted,failed};
 }catch{
  await finishRun('failure').catch(()=>{});
  throw Error('PUSH_WORKER_FAILED');
 }
}
