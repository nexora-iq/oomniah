import {createServer as createLock} from 'node:net';
import {writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {stateDir,root} from './paths.mjs';
import {startStack} from './stack.mjs';
import {prepareAccounts} from './accounts.mjs';
import {installLocalSchema} from './migrations.mjs';
import {seedLocalFixtures,prepareLocalReviewPermissions} from './fixtures.mjs';
import {localEnvironment} from './environment.mjs';
import {syncThemeSources} from './theme-registry.mjs';
import {prepareLocalStorage} from './storage.mjs';

const lock=createLock(socket=>socket.destroy());
try{
 await new Promise((resolve,reject)=>{lock.once('error',reject);lock.listen(54329,'127.0.0.1',resolve);});
 const {loadEnv}=await import('vite');
 Object.assign(process.env,loadEnv('development',root,'OOMNIAH_'));
 const runtime=await startStack();
 const accounts=await prepareAccounts(runtime);
 await installLocalSchema(accounts.users.owner.id,accounts.pageId,runtime);
 await syncThemeSources(runtime);
 await prepareLocalStorage(runtime);
 await seedLocalFixtures(runtime,accounts);
 await prepareLocalReviewPermissions(runtime,accounts);
 const env=await localEnvironment(runtime);
 Object.assign(process.env,env,{OOMNIAH_LOCAL_READY:'1'});
 const {createServer}=await import('vite');
 const server=await createServer({root,mode:'development'});
 await server.listen();
 console.log('\nOomniah local: http://127.0.0.1:5173');
 console.log('Local email: http://127.0.0.1:54324 | Studio UI omitted to conserve memory.');
 console.log('Development accounts: npm run dev:accounts | MFA code: npm run dev:otp -- owner');
 console.log('No hosted project is used. Ctrl+C stops Vite; local database data is preserved.');
 const shutdown=async()=>{await server.close();lock.close();process.exitCode=0;};
 process.once('SIGINT',shutdown);process.once('SIGTERM',shutdown);
}catch(error){
 lock.close();
 await mkdir(stateDir,{recursive:true});
 // Diagnostics contain only this isolated setup; never served by Vite or Git.
 const details=error.cause?.stderr||error.stderr||error.cause?.stdout||error.stdout||error.cause?.message||error.message;
 await writeFile(join(stateDir,'startup-error.log'),String(details)+'\n',{mode:0o600});
 console.error('\nOomniah local startup stopped safely: '+(error.code==='EADDRINUSE'?'Another local startup/review session already owns port 54329.':error.message));
 console.error('Details: .local-development/startup-error.log. No production fallback, reset or hosted migration was attempted.');
 process.exitCode=1;
}
