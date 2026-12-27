import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {stateDir} from './paths.mjs';
import {totp} from './accounts.mjs';
import {browserSession} from './browser-session.mjs';

const accounts=JSON.parse(await readFile(join(stateDir,'accounts.json'),'utf8'));
const browser=await browserSession();
const results=[],exceptions=[],failures=[];
const resume=process.argv.find(value=>value.startsWith('--from='))?.slice(7);
const pendingApi=new Map();
browser.events.set('Page.frameNavigated',event=>{if(!event.frame.parentId)pendingApi.clear();});
const check=(ok,label)=>{if(!ok)throw Error(label);results.push({test:label,passed:true});};
// A stray production request is blocked as a safety boundary, never fulfilled
// with a fake response. All successful API traffic uses actual Supabase Local.
await browser.call('Network.setBlockedURLs',{urls:['*://oqrjziudqmjkvgxydwwc.supabase.co/*']});
browser.events.set('Runtime.exceptionThrown',()=>exceptions.push('Uncaught browser exception'));
browser.events.set('Network.requestWillBeSent',event=>{
 const url=new URL(event.request.url);
 if(url.origin==='http://127.0.0.1:54321'||url.pathname.startsWith('/functions/v1/'))pendingApi.set(event.requestId,url.pathname);
});
browser.events.set('Network.loadingFinished',event=>pendingApi.delete(event.requestId));
browser.events.set('Network.loadingFailed',event=>{pendingApi.delete(event.requestId);if(!event.canceled)failures.push(event.type||'request');});
async function settled(){
 await browser.until('!document.body.innerText.includes("جارٍ تحميل الصلاحيات")');
 const deadline=Date.now()+45000;
 do{await browser.pause(250);}while(pendingApi.size&&Date.now()<deadline);
 check(pendingApi.size===0,'Local API requests completed'+(pendingApi.size?': '+[...pendingApi.values()].join(','):''));
 await browser.until('document.getElementById("root").textContent.trim().length>15');
 check(await browser.evaluate('document.getElementById("root").textContent.trim().length>15'),'Rendered nonempty actual App');
 check(!await browser.evaluate(`Array.from(document.querySelectorAll('[role=alert],.sa-error,.of-feedback')).some(e=>/تعذر|فشل/.test(e.textContent))`),'No rendered data-loading failure');
}
async function login(name){
 await browser.go('/auth/sign-in');
 // Logout uses the real browser SDK/API, not fabricated test sessions.
 await browser.evaluate("import('/src/supabase.ts').then(m=>m.supabase.auth.signOut())");
 await browser.go('/auth/sign-in');
 await browser.until('document.querySelector("input[type=email]")');
 await browser.set('input[type=email]',accounts.users[name].email);
 await browser.set('input[type=password]',accounts.users[name].password);
 await browser.evaluate('document.querySelector("form").requestSubmit()');
 await browser.until('location.pathname!=="/auth/sign-in"');
 if(name.startsWith('agent-'))await browser.go('/workspace/agent/branches/local-'+name+'/pos');
 if(name!=='suspended'){
  await browser.until('document.querySelector("input[autocomplete=one-time-code]")');
  await browser.set('input[autocomplete=one-time-code]',totp(accounts.users[name].totpSecret));
  await browser.evaluate('document.querySelector("input[autocomplete=one-time-code]").closest("form").requestSubmit()');
  await browser.until('!document.querySelector("input[autocomplete=one-time-code]")');
 }
 await settled();results.push({test:'Real UI password login and MFA: '+name,passed:true});
}
try{
 for(const path of (resume?[]:['/','/themes','/prices','/how-it-works','/faq','/about','/contact','/privacy-policy','/terms','/agents','/agents/guide','/agents/terms','/agents/privacy'])){
  await browser.go(path);await settled();
  check(!await browser.evaluate('document.body.innerText.includes("CATALOG_UNAVAILABLE")'),'Public route '+path);
 }
 for(const width of (resume?[]:[360,390,768,1366])){
  await browser.go('/');await browser.screenshot('public-'+width,width);
  check(await browser.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),'Public horizontal layout '+width);
 }
 if(resume!=='agents')await login('owner');
 const sections=['overview','finance','agents','branches','orders','gift-search','team','notifications','communications','themes','website','catalog','settings','audit'];
 for(const section of resume==='agents'?[]:sections.slice(resume?Math.max(0,sections.indexOf(resume)):0)){
  console.log('Reviewing owner section: '+section);
  await browser.go('/control/platform/'+section);await settled();
  check(!await browser.evaluate('document.body.innerText.includes("لا تملك صلاحية")'),'Owner section '+section);
 }
 await browser.screenshot('owner-overview');
 for(const view of resume==='agents'?[]:['treasury','intelligence','weekly','manual']){
  await browser.go('/control/platform/finance/'+view);await settled();
  results.push({test:'Actual finance route '+view,passed:true});
 }
 for(const name of ['agent-a','agent-b']){
  await login(name);
  for(const path of ['/workspace/agent/overview','/workspace/agent/notifications','/workspace/agent/finance']){
   await browser.go(path);await settled();
   check(!await browser.evaluate('document.body.innerText.includes("لا تملك صلاحية فتح هذه المساحة")'),name+' '+path);
  }
  await browser.go('/workspace/agent/branches/local-'+name+'/pos');
  await browser.until('document.querySelector(".pw-welcome button")||document.querySelector("select[name=duration_type]")');
  await browser.evaluate('document.querySelector(".pw-welcome button")?.click()');
  await browser.until('document.querySelector("select[name=duration_type]")');
  check(await browser.evaluate('document.querySelectorAll("select[name=duration_type] option").length>=15'),'Real catalog available to POS '+name);
  await browser.screenshot(name+'-pos',390);
  await browser.go('/control/platform/themes');
  await browser.until('/لا تملك صلاحية|صلاحيات الإدارة مقفلة/.test(document.body.innerText)');
  results.push({test:'Agent denied platform administration: '+name,passed:true});
 }
 await login('finance');
 await browser.go('/control/platform/finance/manual');await settled();
 await browser.go('/control/platform/themes');
 await browser.until('/لا تملك صلاحية|صلاحيات الإدارة مقفلة/.test(document.body.innerText)');
 results.push({test:'Finance staff permission boundary',passed:true});
 await login('limited');
 await browser.go('/control/platform/orders');await settled();
 await browser.go('/control/platform/themes');await browser.until('/لا تملك صلاحية|صلاحيات الإدارة مقفلة/.test(document.body.innerText)');
 results.push({test:'Limited staff permission boundary',passed:true});
 await login('suspended');
 await browser.go('/workspace/agent/branches/local-suspended/pos');
 await browser.until('document.body.innerText.includes("لا تملك صلاحية")||document.body.innerText.includes("موقوف")');
 results.push({test:'Suspended agent cannot enter POS',passed:true});
 check(exceptions.length===0,'No uncaught browser exceptions');
}catch(error){
 results.push({test:error.message,passed:false});
 await browser.screenshot('failure').catch(()=>{});
 process.exitCode=1;
}finally{
 await writeFile(join(stateDir,'owner-review-results.json'),JSON.stringify({
  actualAuth:true,actualLocalSql:true,requestInterception:false,
  results,uncaughtExceptions:exceptions.length,failedRequests:failures.length,screenshotFolder:browser.folder,
 },null,2));
 console.log(JSON.stringify({passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length,
  last:results.at(-1),screenshots:browser.folder}));
 await browser.close();
}
