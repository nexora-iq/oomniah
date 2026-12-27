import http from 'node:http';
import {command,executable,requireDocker} from './commands.mjs';
import {projectId,apiOrigin} from './paths.mjs';

/** The CLI cannot change an already-running container's environment. Recreate
 * only stateless LOCAL Auth, retaining the stopped original for rollback.
 * Database, Auth rows, signing keys, sessions, Storage and other services stay put.
 * Docker API bodies remain in memory; no keys enter shell arguments or files. */
export async function ensureLocalAuthPasswordPolicy(){
 await requireDocker();const docker=executable('docker'),name='supabase_auth_'+projectId;
 const inspect=async n=>JSON.parse((await command(docker,['inspect',n])).stdout)[0];
 const before=await inspect(name),flag='GOTRUE_SECURITY_UPDATE_PASSWORD_REQUIRE_CURRENT_PASSWORD';
 if(before.Config.Labels['com.supabase.cli.project']!==projectId||!before.Config.Image.includes('/supabase/gotrue:')||before.Mounts.length)throw Error('Unexpected local Auth service; no change attempted');
 if(before.Config.Env.includes(flag+'=true'))return;
 const context=JSON.parse((await command(docker,['context','inspect'])).stdout)[0],endpoint=context.Endpoints.docker.Host;
 const prefix='npipe:////./pipe/';if(!endpoint.startsWith(prefix))throw Error('Only the local Windows Docker named pipe is supported');
 const socketPath='\\\\.\\pipe\\'+endpoint.slice(prefix.length);
 const request=(method,path,body)=>new Promise((resolve,reject)=>{const text=body?JSON.stringify(body):undefined;const req=http.request({socketPath,method,path,headers:text?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(text)}:{}},res=>{let raw='';res.setEncoding('utf8');res.on('data',s=>raw+=s);res.on('end',()=>res.statusCode>=200&&res.statusCode<300?resolve(raw?JSON.parse(raw):{}):reject(Error('Local Docker Auth operation failed (HTTP '+res.statusCode+')')));});req.setTimeout(30000,()=>req.destroy(Error('Local Docker timeout')));req.on('error',reject);req.end(text);});
 const version=await request('GET','/version'),networks=Object.keys(before.NetworkSettings.Networks);
 if(networks.length!==1||networks[0]!==projectId+'-loopback')throw Error('Unexpected local Auth network');
 const network=networks[0],backup=name+'_before_task26e_'+Date.now();let renamed=false,created=false;
 try{
  await command(docker,['stop','--time','15',name]);await command(docker,['network','disconnect',network,name]);await command(docker,['rename',name,backup]);renamed=true;
  const keys=['Image','Cmd','Entrypoint','Labels','ExposedPorts','Healthcheck','User','WorkingDir'];const config=Object.fromEntries(keys.filter(k=>before.Config[k]!=null).map(k=>[k,before.Config[k]]));
  config.Env=[...before.Config.Env.filter(s=>!s.startsWith(flag+'=')),flag+'=true'];config.HostConfig=before.HostConfig;
  config.NetworkingConfig={EndpointsConfig:{[network]:{Aliases:before.NetworkSettings.Networks[network].Aliases??[name]}}};
  await request('POST','/v'+version.ApiVersion+'/containers/create?name='+encodeURIComponent(name),config);created=true;await command(docker,['start',name]);
  for(let i=0;i<45;i++){try{const r=await fetch(apiOrigin+'/auth/v1/health',{signal:AbortSignal.timeout(1500)});if(r.ok){const after=await inspect(name);if(after.Config.Env.includes(flag+'=true')){console.log('Local Auth now requires the current password; original stateless container retained for rollback.');return;}}}catch{}await new Promise(r=>setTimeout(r,500));}
  throw Error('Local Auth health did not recover');
 }catch(error){
  if(created){await command(docker,['stop',name]).catch(()=>{});await command(docker,['network','disconnect',network,name]).catch(()=>{});await command(docker,['rename',name,name+'_failed_task26e_'+Date.now()]).catch(()=>{});}
  if(renamed)await command(docker,['rename',backup,name]);await command(docker,['network','connect',network,name]).catch(()=>{});await command(docker,['start',name]).catch(()=>{});throw error;
 }
}
