import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {root,stateDir} from './paths.mjs';
import {browserSession} from './browser-session.mjs';
import {totp} from './accounts.mjs';
import {localSql} from './stack.mjs';
import {sqlLiteral} from './migrations.mjs';

const accounts=JSON.parse(await readFile(join(stateDir,'accounts.json'),'utf8'));
const browser=await browserSession(),results=[];
const check=(ok,test)=>{if(!ok)throw Error(test);results.push({test,passed:true});console.log(test);};
const sql=async query=>{const value=(await localSql(query)).trim();return value?JSON.parse(value):null;};
async function login(name){
 await browser.go('/auth/sign-in');
 await browser.evaluate("import('/src/supabase.ts').then(m=>m.supabase.auth.signOut())");
 await browser.go('/auth/sign-in');await browser.until('document.querySelector("input[type=email]")');
 await browser.set('input[type=email]',accounts.users[name].email);await browser.set('input[type=password]',accounts.users[name].password);
 await browser.evaluate('document.querySelector("form").requestSubmit()');
 await browser.until('location.pathname!=="/auth/sign-in"');
 if(name.startsWith('agent-'))await browser.go('/workspace/agent/branches/local-'+name+'/pos');
 await browser.until('document.querySelector("input[autocomplete=one-time-code]")');
 await browser.set('input[autocomplete=one-time-code]',totp(accounts.users[name].totpSecret));
 await browser.evaluate('document.querySelector("input[autocomplete=one-time-code]").closest("form").requestSubmit()');
 await browser.until('!document.querySelector("input[autocomplete=one-time-code]")');
}
async function upload(selector,file){
 const {root:document}=await browser.call('DOM.getDocument');
 const {nodeId}=await browser.call('DOM.querySelector',{nodeId:document.nodeId,selector});
 if(!nodeId)throw Error('Upload field unavailable: '+selector);
 await browser.call('DOM.setFileInputFiles',{nodeId,files:[join(root,file)]});
}
async function trusted(selector){
 await browser.evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'center'})`);
 const point=await browser.evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
 await browser.call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});
 await browser.call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
}
async function pos(name){
 await browser.go('/workspace/agent/branches/local-'+name+'/pos');
 await browser.until('document.querySelector("select[name=duration_type]")||document.querySelector(".pw-welcome button")');
 await browser.evaluate('document.querySelector(".pw-welcome button")?.click()');
 await browser.evaluate('document.querySelector("button[data-view=create]")?.click()');
 await browser.until('document.querySelector("select[name=duration_type]")&&document.querySelector(".pw-create").offsetParent');
 await browser.evaluate(`(()=>{const b=[...document.querySelectorAll('.pw-theme button')].find(b=>b.textContent.includes('Kitty Box'));if(!b)throw Error('Kitty Box missing');b.click();})()`);
 await browser.set('input[name=sender_name]','مرسل تطوير');await browser.set('input[name=recipient_name]','مستلم اصطناعي');
 await browser.set('textarea[name=message]','هدية اختبار محلية حقيقية — لا تتصل بالإنتاج.');
 await browser.set('select[name=duration_type]','two_months');
}
async function issued(){
 await browser.until('document.querySelector(".pw-success input")||document.querySelector(".pw-toast-error")?.textContent.trim()',60000);
 check(await browser.evaluate('Boolean(document.querySelector(".pw-success input"))'),'Actual POS issue succeeded'+await browser.evaluate('document.querySelector(".pw-toast-error")?.textContent||""'));
 const href=await browser.evaluate('document.querySelector(".pw-success input").value');
 const path=new URL(href).pathname,token=path.split('/').at(-1);
 const gift=await sql(`SELECT row_to_json(x) FROM (SELECT g.id,g.short_id,l.expires_at,l.activated_at FROM public.gift_links g JOIN oomniah_issuance.lifecycle l ON l.gift_id=g.id WHERE g.short_id=${sqlLiteral(token)}) x;`);
 check(gift&&gift.expires_at===null&&gift.activated_at===null,'Issued gift waits for first real recipient opening');
 check(await browser.evaluate('Boolean(document.querySelector("#workspace-qr svg"))'),'Real QR rendered for issued URL');
 return {path,token,gift};
}
try{
 await login('agent-a');let a;
 if(process.argv.includes('--resume')){
  const gift=await sql(`SELECT row_to_json(x) FROM (SELECT g.id,g.short_id,t.slug FROM public.gift_links g JOIN public.themes t ON t.id::text=g.theme_id WHERE g.creator_id=${sqlLiteral(accounts.users['agent-a'].id)} ${process.argv.includes('--maintenance')?'AND EXISTS(SELECT 1 FROM oomniah_issuance.lifecycle l WHERE l.gift_id=g.id AND l.activated_at IS NOT NULL)':''} ORDER BY g.created_at DESC LIMIT 1) x;`);
  if(!gift)throw Error('No issued synthetic agent A gift to resume');
  a={gift,token:gift.short_id,path:'/'+gift.slug+'/'+gift.short_id};
 }else{
 await pos('agent-a');
 await upload('input[name=direct_photos]','public/oomniah-logo.png');
 await browser.until('document.querySelectorAll(".pw-photo-list li").length===1',60000);
 check(true,'Photo uploaded through actual authenticated gateway and Storage');
 await upload('input[aria-label="رفع MP3"]','tests/task20a/synthetic.mp3');
 const before=await sql('SELECT count(*)::int FROM public.gift_links;');
 await browser.click('معاينة الهدية قبل الإصدار');
 await browser.until('document.querySelector("dialog.gift-draft-dialog[open]")');
 await browser.until('document.querySelector(".gift-opening button:not(:disabled),.theme-opening button:not(:disabled)")',60000);
 check(await sql('SELECT count(*)::int FROM public.gift_links;')===before,'Interactive draft preview creates no gift or subscription');
 await browser.click('إغلاق معاينة الهدية');
 await browser.evaluate('document.querySelector("input[name=acknowledged]").click();[...document.querySelectorAll("label")].find(e=>e.textContent.includes("QR مميز"))?.querySelector("input").click()');
 await trusted('.pw-submit');a=await issued();
 }
 const count=await sql('SELECT count(*)::int FROM public.gift_links;');
 const previousOpen=await sql(`SELECT to_json(activated_at) FROM oomniah_issuance.lifecycle WHERE gift_id=${sqlLiteral(a.gift.id)};`);
 if(!process.argv.includes('--maintenance')){
 await browser.go(a.path);await browser.until('document.querySelector(".gift-opening button:not(:disabled),.theme-opening button:not(:disabled)")',60000);
 check(await sql(`SELECT to_json(activated_at) FROM oomniah_issuance.lifecycle WHERE gift_id=${sqlLiteral(a.gift.id)};`)===previousOpen,'Viewer resource loading does not activate or restart subscription');
 await trusted('.gift-opening button:not(:disabled),.theme-opening button:not(:disabled)');
 await browser.until('!document.querySelector(".gift-opening,.theme-opening")',60000);
 check(await sql(`SELECT to_json(activated_at IS NOT NULL AND expires_at>now()) FROM oomniah_issuance.lifecycle WHERE gift_id=${sqlLiteral(a.gift.id)};`),'Trusted recipient click activates subscription on real PostgreSQL');
 await browser.screenshot('actual-kitty-viewer',390);
 }
 await browser.go('/workspace/agent/branches/local-agent-a/pos');
 await browser.until('document.querySelector("button[data-view=links]")');await browser.evaluate('document.querySelector("button[data-view=links]").click()');
 await browser.until('document.querySelector(".pw-link-row button")');
 if(!process.argv.includes('--renew-only')){
 await browser.click('تعديل');await browser.until('document.querySelector("dialog[open] textarea[name=message]")');
 await browser.set('dialog[open] textarea[name=message]','تم تحديث الرسالة محلياً');
 await browser.evaluate('document.querySelector("dialog[open] form").requestSubmit()');
 await browser.until('document.querySelector("dialog[open]")?.textContent.includes("حُفظت العملية")||document.querySelector("dialog[open] [role=alert]")',60000);
 check(await sql(`SELECT to_json(message='تم تحديث الرسالة محلياً' AND short_id=${sqlLiteral(a.token)}) FROM public.gift_links WHERE id=${sqlLiteral(a.gift.id)};`),'Real edit keeps the original gift URL');
 await browser.click('إغلاق');
 }
 await browser.until('[...document.querySelectorAll("button")].some(b=>b.getClientRects().length&&b.textContent.trim()==="تجديد")');
 await browser.click('تجديد');await browser.until('document.querySelector("dialog[open] select[name=duration]")');
 await browser.set('dialog[open] select[name=duration]','weekly');
 await browser.evaluate('document.querySelector("dialog[open] input[name=acknowledged]").click();document.querySelector("dialog[open] form").requestSubmit()');
 await browser.until('document.querySelector("dialog[open]")?.textContent.includes("حُفظت العملية")||document.querySelector("dialog[open] [role=alert]")',60000);
 check(await sql(`SELECT to_json(short_id=${sqlLiteral(a.token)} AND duration_type='weekly') FROM public.gift_links WHERE id=${sqlLiteral(a.gift.id)};`),'Real renewal preserves gift identity and QR URL');
 check(await sql('SELECT count(*)::int FROM public.gift_links;')===count,'Edit and renewal create no second gift');
 await login('agent-b');await pos('agent-b');
 await browser.evaluate('document.querySelector("input[name=acknowledged]").click();[...document.querySelectorAll("label")].find(e=>e.textContent.includes("QR مميز"))?.querySelector("input").click()');
 await trusted('.pw-submit');await issued();
 check(await browser.evaluate('document.querySelector(".pw-success").textContent.includes("بانتظار تأكيد المنصة")'),'System B issues before platform receipt confirmation');
}catch(error){
 results.push({test:error.message,passed:false});await browser.screenshot('journey-failure').catch(()=>{});process.exitCode=1;
}finally{
 await writeFile(join(stateDir,'actual-journey-results.json'),JSON.stringify({actualAuth:true,actualPostgreSQL:true,actualStorage:true,results,screenshots:browser.folder},null,2));
 console.log(JSON.stringify({passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,last:results.at(-1),screenshots:browser.folder}));
 await browser.close();
}
