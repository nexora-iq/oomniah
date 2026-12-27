import {runFromEnv} from '../../server/notifications/worker.mjs';

export const config={schedule:'* * * * *'};

export default async function deliverPush(){
 if(process.env.OOMNIAH_PRODUCTION_GATEWAY!=='enabled'||
  process.env.OOMNIAH_RECIPIENT_CONTINUITY==='enabled'||process.env.PUSH_ENVIRONMENT!=='approved-production'){
  return new Response(null,{status:204});
 }
 try{
  await runFromEnv();
  return new Response(null,{status:204});
 }catch{
  return new Response(null,{status:503});
 }
}
