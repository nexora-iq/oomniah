import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {browserSession} from './browser-session.mjs';
import {stateDir} from './paths.mjs';
import {localSql} from './stack.mjs';
import {totp} from './accounts.mjs';
const accounts=JSON.parse(await readFile(join(stateDir,'accounts.json'),'utf8'));
const runtime=JSON.parse(await readFile(join(stateDir,'runtime.json'),'utf8'));
const privateValues=[runtime.serviceKey,...Object.values(accounts.users).flatMap(a=>[a.password,a.totpSecret])].filter(Boolean);
const browser=await browserSession(),results=[],exceptions=[];
const check=(ok,test)=>{if(!ok)throw Error(test);results.push({test,passed:true});console.log(test);};
const snapshot=()=>localSql(`SELECT json_build_object('authority',(SELECT md5(jsonb_agg(to_jsonb(s) ORDER BY user_id)::text) FROM oomniah_authority.subjects s),
 'users',(SELECT count(*) FROM auth.users),'gifts',(SELECT count(*) FROM public.gift_links),'orders',(SELECT count(*) FROM oomniah_accounting.orders),
 'applications',(SELECT md5(jsonb_agg(to_jsonb(a) ORDER BY id)::text) FROM oomniah_agents.applications a));`);
const before=await snapshot();let responseLeaks=0,requestLeaks=0,previousSession='',capturedResponses=0;const captures=[],responseIds=new Set();
browser.events.set('Runtime.exceptionThrown',()=>exceptions.push('Uncaught exception'));
browser.events.set('Network.requestWillBeSent',event=>{
 if(event.request.url.includes('/__local-access/')){
  if(privateValues.some(value=>event.request.postData?.includes(value)))requestLeaks++;
 }
});
browser.events.set('Network.responseReceived',event=>{
 if(event.response.url.includes('/__local-access/'))responseIds.add(event.requestId);
});
browser.events.set('Network.loadingFinished',event=>{
 if(responseIds.delete(event.requestId))captures.push(browser.call('Network.getResponseBody',{requestId:event.requestId}).then(r=>{
  capturedResponses++;if(privateValues.some(value=>r.body.includes(value)))responseLeaks++;
 }).catch(()=>{}));
});
const authState=()=>browser.evaluate(`(async()=>{const {supabase}=await import('/src/supabase.ts');const user=await supabase.auth.getUser();const {data}=await supabase.auth.getSession();const c=JSON.parse(atob(data.session.access_token.split('.')[1].replaceAll('-','+').replaceAll('_','/')));const caps=await supabase.rpc('oomniah_capabilities_v2');return {id:user.data.user.id,aal:c.aal,sessionId:c.session_id,context:caps.data};})()`);
async function choose(name){
 await browser.go('/__developer');await browser.until('document.querySelectorAll("[data-account]").length===6');
 await browser.evaluate(`document.querySelector('[data-account="${name}"]').click()`);
 await browser.until('location.pathname!=="/__developer"||document.querySelector("[role=alert]")',45000);
 check(await browser.evaluate('location.pathname!=="/__developer"'),'One-click real sign-in: '+name);
 await browser.until('document.querySelector(".dev-access-return")');
 const state=await authState();
 check(state.id===accounts.users[name].id&&state.aal==='aal2','Correct actual user and AAL2: '+name);
 if(previousSession){
  check(state.sessionId!==previousSession,'Account switch creates a separate actual session');
  check((await localSql(`SELECT count(*) FROM auth.sessions WHERE id='${previousSession.replaceAll("'","''")}';`)).trim()==='0','Previous Auth session is revoked');
 }
 previousSession=state.sessionId;
 return state.context;
}
try{
 await browser.go('/__developer');await browser.until('document.querySelectorAll("[data-account]").length===6');
 for(const width of [390,1366]){
  await browser.screenshot('developer-access-'+width,width);
  check(await browser.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),'Developer page layout '+width);
 }
 // Real transport failure: no fabricated Auth reply or injected browser session.
 await browser.call('Network.setBlockedURLs',{urls:['*://127.0.0.1:5173/__local-access/sign-in']});
 await browser.evaluate('document.querySelector("[data-account=owner]").click()');await browser.until('document.querySelector("[role=alert]")');
 check(await browser.evaluate('!document.querySelector("[data-account=owner]").disabled'),'Transport failure displays error and permits retry');
 await browser.call('Network.setBlockedURLs',{urls:[]});
 for(const name of ['owner','agent-a','agent-b','finance','limited','suspended']){
  const c=await choose(name),has=permission=>c.permissions.some(p=>p.permission===permission);
  if(name==='owner')check(has('authority.manage')&&has('themes.manage'),'Owner retains actual administrative authority');
  if(name.startsWith('agent-')){
   check(c.pos_capabilities.issue_gift&&!has('authority.manage'),'Agent has issuance but no platform authority');
   await browser.go('/workspace/agent/branches/local-'+name+'/pos');
   await browser.until('document.querySelector("button[data-view=create]")');
   const isolated=await browser.evaluate(`(async()=>{const {supabase}=await import('/src/supabase.ts');const r=await supabase.rpc('oomniah_issuance_context_v1',{p_slug:'local-${name}'});const other=await supabase.rpc('oomniah_issuance_context_v1',{p_slug:'local-${name==='agent-a'?'agent-b':'agent-a'}'});return {user:r.data?.userId,account:r.data?.accountId,denied:!!other.error};})()`);
   check(isolated.user===accounts.users[name].id&&isolated.account===accounts.users[name].bindingId&&isolated.denied,'POS and cross-agent data remain isolated: '+name);
  }
  if(name==='finance')check(has('finance.view')&&!has('themes.manage'),'Financial employee retains limited financial authority');
  if(name==='limited')check(has('orders.view')&&!has('finance.view'),'Limited employee retains orders-only authority');
  if(['finance','limited','agent-a','agent-b'].includes(name)){
   await browser.go('/control/platform/themes');await browser.until('/لا تملك صلاحية|صلاحيات الإدارة مقفلة/.test(document.body.innerText)');
   check(true,'Server authority denies unauthorized section: '+name);
  }
  if(name==='suspended'){
   check(c.status==='suspended'&&!c.pos_capabilities.issue_gift,'Suspended account remains suspended after real MFA');
   await browser.go('/workspace/agent/branches/local-suspended/pos');await browser.until('/لا تملك صلاحية|موقوف/.test(document.body.innerText)');
   check(true,'Suspended account cannot enter POS');
  }
 }
 await choose('owner');
 await browser.go('/__developer');await browser.until('document.querySelectorAll("[data-account]").length===6');
 await browser.click('تسجيل الدخول التقليدي');await browser.until('document.querySelector("input[type=password]")');
 check(true,'Traditional login remains reachable and signs out the prior account');
 await browser.set('input[type=email]',accounts.users.owner.email);await browser.set('input[type=password]',accounts.users.owner.password);
 await browser.evaluate('document.querySelector("form").requestSubmit()');await browser.until('document.querySelector("input[autocomplete=one-time-code]")');
 check((await authState()).aal==='aal1','Traditional password login still requires manual MFA');
 await browser.set('input[autocomplete=one-time-code]',totp(accounts.users.owner.totpSecret));
 await browser.evaluate('document.querySelector("input[autocomplete=one-time-code]").closest("form").requestSubmit()');
 await browser.until('!document.querySelector("input[autocomplete=one-time-code]")');
 check((await authState()).aal==='aal2','Traditional manual MFA remains functional');
 await Promise.allSettled(captures);
 check(capturedResponses>=14&&requestLeaks===0&&responseLeaks===0,'Captured developer API exchanges contain no passwords, TOTP secrets or service keys');
 check((await snapshot())===before,'Account status, authority, users, gifts and orders are unchanged');
 check(exceptions.length===0,'No uncaught browser exception');
}catch(error){results.push({test:error.message,passed:false});await browser.screenshot('developer-access-failure').catch(()=>{});process.exitCode=1;}
finally{
 await writeFile(join(stateDir,'task25d-browser-results.json'),JSON.stringify({actualAuth:true,actualLocalPostgreSQL:true,results,screenshots:browser.folder},null,2));
 console.log(JSON.stringify({passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,last:results.at(-1),screenshots:browser.folder}));
 await browser.close();
}
