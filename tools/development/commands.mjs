import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {statfs} from 'node:fs/promises';
import {root} from './paths.mjs';

export function executable(kind){
 const override=process.env[kind==='docker'?'OOMNIAH_DOCKER_BIN':'OOMNIAH_SUPABASE_BIN'];
 if(override)return override;
 if(kind==='docker'){
  const perUser=(process.env.LOCALAPPDATA||'')+'/Programs/DockerDesktop/resources/bin/docker.exe';
  if(existsSync(perUser))return perUser;
  const windows='C:/Program Files/Docker/Docker/resources/bin/docker.exe';
  return existsSync(windows)?windows:'docker';
 }
 // The npm shim is a batch file on Windows; never pass untrusted strings to it.
 return process.platform==='win32'?'supabase.cmd':'supabase';
}

export async function command(binary,args,{cwd=root,input,inherit=false,minFreeBytes=0}={}){
 if(/[\r\n"%!&|<>^]/.test(binary)||args.some(x=>typeof x!=='string'||/[\r\n"%!&|<>^]/.test(x)))throw Error('Unsafe development command argument');
 const enoughSpace=async()=>{const disk=await statfs(cwd);return disk.bavail*disk.bsize>=minFreeBytes;};
 if(minFreeBytes&&!await enoughSpace())throw Error('Local startup needs more free disk space; production was not contacted.');
 return await new Promise((resolve,reject)=>{
  const batch=process.platform==='win32'&&/\.cmd$/i.test(binary);
  const program=batch?process.env.ComSpec||'cmd.exe':binary;
  const argv=batch?['/d','/s','/c',`""${binary}" ${args.map(x=>'"'+x+'"').join(' ')}"`]:args;
  const child=spawn(program,argv,{cwd,windowsHide:true,windowsVerbatimArguments:batch,shell:false,stdio:['pipe',inherit?'inherit':'pipe','pipe'],env:{...process.env,SUPABASE_ACCESS_TOKEN:'',SUPABASE_PROJECT_ID:'',SUPABASE_PROJECT_REF:''}});
  let stdout='',stderr='',stopReason='';
  const watcher=minFreeBytes?setInterval(async()=>{
   if(stopReason)return;
   try{if(await enoughSpace())return;}catch{/* Stop safely if disk monitoring fails. */}
   stopReason='Local service startup stopped before disk exhaustion. Free additional disk space, then run npm run dev; cached images are preserved.';
   // Only the command tree started above is stopped, never Docker Desktop or a
   // user's browser. SQL setup has not begun while service images are pulling.
   if(process.platform==='win32')spawn('taskkill',['/PID',String(child.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});
   else child.kill('SIGTERM');
  },2000):null;
  child.stdout?.on('data',b=>{stdout+=b;});child.stderr?.on('data',b=>{stderr+=b;});
  child.on('error',error=>{if(watcher)clearInterval(watcher);reject(error);});
  child.on('exit',code=>{if(watcher)clearInterval(watcher);if(code===0&&!stopReason)resolve({stdout,stderr});else reject(Object.assign(Error(stopReason||'Local command failed: '+binary+' (exit '+code+')'),{code,stderr,stdout}));});
  child.stdin.end(input);
 });
}

export async function requireDocker({autoStart=false}={}){
 if(process.env.DOCKER_HOST&&!/^(npipe:\/\/|unix:\/\/|tcp:\/\/(127\.0\.0\.1|localhost):)/.test(process.env.DOCKER_HOST))throw Error('Remote Docker hosts are refused for local SQL setup.');
 try{
  const context=await command(executable('docker'),['context','inspect','--format','{{.Endpoints.docker.Host}}']);
  if(!/^(npipe:\/\/|unix:\/\/|tcp:\/\/(127\.0\.0\.1|localhost):)/.test(context.stdout.trim()))throw Error('Nonlocal Docker context');
  try{await command(executable('docker'),['info','--format','{{.ServerVersion}}']);}
  catch(error){
   if(!autoStart||process.platform!=='win32')throw error;
   console.log('Starting the installed Docker Desktop; waiting for the real Linux engine…');
   await command(executable('docker'),['desktop','start','--timeout','180']);
   await command(executable('docker'),['info','--format','{{.ServerVersion}}']);
  }
 }
 catch{throw Error('Supabase Local requires a running Linux Docker engine. Install/start Docker Desktop with WSL2, then run npm run dev again. No production connection or authentication fallback was attempted.');}
}
