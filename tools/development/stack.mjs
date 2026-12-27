import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,dirname,delimiter,isAbsolute} from 'node:path';
import {root,stateDir,stackDir,projectId,apiOrigin,requireLocalUrl} from './paths.mjs';
import {command,executable,requireDocker} from './commands.mjs';
import {ensureLocalAuthPasswordPolicy} from './auth-policy.mjs';

export async function startStack(){
 await requireDocker({autoStart:true});
 // Codex/terminals opened before installation retain the old PATH. The CLI
 // itself spawns docker, so provide the verified executable directory locally.
 const docker=executable('docker');
 if(isAbsolute(docker))process.env.PATH=dirname(docker)+delimiter+(process.env.PATH||'');
 const network=projectId+'-loopback';
 let inspectedNetwork;
 try{inspectedNetwork=await command(executable('docker'),['network','inspect','--format','{{json .Options}}',network]);}
 catch(error){if(!/No such network|network .* not found/i.test(error.stderr||''))throw error;}
 if(inspectedNetwork){
  if(JSON.parse(inspectedNetwork.stdout)['com.docker.network.bridge.host_binding_ipv4']!=='127.0.0.1')throw Error('Existing local network is not loopback-only; startup refused.');
 }else await command(executable('docker'),['network','create','-o','com.docker.network.bridge.host_binding_ipv4=127.0.0.1',network]);
 const folder=join(stackDir,'supabase');
 await mkdir(folder,{recursive:true});
 const template=await readFile(join(root,'supabase/local-development/config.toml'),'utf8');
 let old;try{old=await readFile(join(folder,'config.toml'),'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
 if(old&&old!==template&&old===template.replace('require_current_password = true\n','')){await writeFile(join(folder,'config.toml'),template);old=template;}
 if(old&&old!==template)throw Error('Local stack configuration changed. Review it before replacing an existing development database. No reset was run.');
 if(!old)await writeFile(join(folder,'config.toml'),template);
 // start/status target this unlinked workdir, never the repository's hosted config.
 console.log('Starting Supabase Local (first start downloads its service images)…');
 // Keep Database/Auth/REST/Storage/Realtime/mail. Management UI, image transforms
 // and pooling are not used by the platform and cost memory on an 8 GiB host.
 await command(executable('supabase'),['start','--workdir',stackDir,'--network-id',network,'--exclude','studio,postgres-meta,imgproxy,supavisor'],{minFreeBytes:1024**3});
 await ensureLocalAuthPasswordPolicy();
 const result=await command(executable('supabase'),['status','--workdir',stackDir,'-o','json']);
 const from=result.stdout.indexOf('{'),to=result.stdout.lastIndexOf('}');
 if(from<0||to<from)throw Error('Could not read local Supabase status; credentials were not printed.');
 const status=JSON.parse(result.stdout.slice(from,to+1));
 const url=status.API_URL||status.api_url;
 requireLocalUrl(url,54321);
 if(new URL(url).origin!==apiOrigin)throw Error('Unexpected local API origin');
 const anon=status.ANON_KEY||status.anon_key,service=status.SERVICE_ROLE_KEY||status.service_role_key;
 if(!anon||!service)throw Error('Local Supabase did not return its API credentials. No hosted fallback is permitted.');
 await mkdir(stateDir,{recursive:true});
 const runtime={apiUrl:apiOrigin,anonKey:anon,serviceKey:service,projectId};
 await writeFile(join(stateDir,'runtime.json'),JSON.stringify(runtime,null,2)+'\n',{mode:0o600});
 return runtime;
}

export async function localSql(sql){
 await requireDocker();
 const container='supabase_db_'+projectId;
 const inspected=await command(executable('docker'),['inspect','--format','{{json .Config.Labels}}',container]);
 const labels=JSON.parse(inspected.stdout);
 if(labels['com.supabase.cli.project']!==projectId)throw Error('Local database container identity mismatch; SQL refused.');
 // Supabase's postgres login is deliberately not a superuser and does not own
 // Storage tables. The existing local DBA role runs reviewed setup DDL only;
 // browser/API requests still use their real JWT and unchanged authority gates.
 const result=await command(executable('docker'),['exec','-i',container,'psql','-X','-U','supabase_admin','-d','postgres','-v','ON_ERROR_STOP=1','-A','-t'],{input:sql});
 return result.stdout;
}
