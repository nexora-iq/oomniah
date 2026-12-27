import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {browserSession} from './browser-session.mjs';
import {localSql} from './stack.mjs';
const file='.local-development/task26b-browser-state.json';let state;
try{state=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;state={passed:[],gifts:{},screenshots:[]};}
const save=()=>writeFile(file,JSON.stringify(state,null,2));
const sql=async q=>JSON.parse((await localSql(q)).trim()||'null');
const b=await browserSession();const errors=[];b.events.set('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails.text));
const trusted=async selector=>{const r=await b.evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)});b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);await b.call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...r});await b.call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...r});};
async function login(label){await b.go('/__developer');await b.until(`[...document.querySelectorAll('button strong')].some(x=>x.textContent===${JSON.stringify(label)})`);await b.evaluate(`[...document.querySelectorAll('button strong')].find(x=>x.textContent===${JSON.stringify(label)}).closest('button').click()`);await b.until('document.querySelector(".aw-operational .aw-greeting")');
 for(let i=0;i<25;i++){if(!await b.evaluate('Boolean(document.querySelector("dialog[open]"))')){await b.pause(200);if(!await b.evaluate('Boolean(document.querySelector("dialog[open]"))'))break;}await b.click('تم الاطلاع');await b.pause(250);}
}
async function step(name,fn){if(state.passed.includes(name)){console.log('SAVED',name);return;}try{await fn();state.passed.push(name);await save();console.log('PASS',name);}catch(e){console.log('FAIL',name,e.message);console.log('screen',await b.evaluate('document.body.innerText.slice(-1700)'));throw e;}}
try{
 for(const mode of ['A','B'])await step('Real '+mode+' browser login and issuance',async()=>{
  await login('دخول الوكيل '+mode);
  const session=await b.evaluate('import("/src/supabase.ts").then(async m=>{const s=await m.supabase.auth.getSession();const a=await m.supabase.auth.mfa.getAuthenticatorAssuranceLevel();return {user:s.data.session.user.id,aal:a.data.currentLevel};})');assert.equal(session.aal,'aal2');
  state.screenshots.push(await b.screenshot('agent-'+mode+'-desktop',1366));state.screenshots.push(await b.screenshot('agent-'+mode+'-phone',390));
  await b.evaluate('document.querySelector(".aw-create-card").click()');await b.until('document.querySelector(".aw-theme-grid")');
  await b.evaluate('document.querySelector(".aw-art-them-2-kitty-box").closest("article").querySelector("button.aw-button").click()');await b.until('document.querySelector(".aw-order-form")');
  await b.set('input[name=sender]','مرسل محلي');await b.set('input[name=recipient]','مستلم تجريبي '+mode);await b.set('textarea[name=message]','رسالة تشغيل TASK26B — بيانات اصطناعية فقط');await b.set('input[name=customer]','زبون اختبار محلي');await b.set('input[name=contact]','local-review');
  assert.equal(await b.evaluate('document.querySelector("input[name=qr]").checked'),false);
  await b.evaluate('document.querySelector("input[name=qr]").click()');
  await b.set('select[name=source]','whatsapp');await b.set('select[name=payment]','atheer_balance');
  state.screenshots.push(await b.screenshot('agent-'+mode+'-order-phone',390));
  await b.evaluate('document.querySelector(".aw-order-form").requestSubmit()');await b.until('document.querySelector("dialog[open]")');
  const label=mode==='A'?'تأكيد الدفع وإنشاء الرابط':'اعتماد الطلب وإنشاء الرابط';
  await b.click(label);await b.until('document.querySelector(".aw-success input")||document.querySelector("dialog [role=alert]")',30000);
  assert(await b.evaluate('Boolean(document.querySelector(".aw-success input"))'));
  const url=await b.evaluate('document.querySelector(".aw-success input").value');const token=new URL(url).pathname.split('/').at(-1);
  const gift=await sql(`SELECT row_to_json(x) FROM (SELECT g.id,g.short_id,g.is_barcode,s.order_id,o.status,o.total_iqd,l.activated_at,(SELECT count(*) FROM oomniah_accounting.agent_earnings e WHERE e.order_id=o.id) AS earnings FROM public.gift_links g JOIN oomniah_issuance.pos_sales s ON s.gift_id=g.id JOIN oomniah_accounting.orders o ON o.id=s.order_id JOIN oomniah_issuance.lifecycle l ON l.gift_id=g.id WHERE g.short_id='${token}')x;`);
  assert(gift.is_barcode);assert.equal(gift.activated_at,null);assert.equal(gift.status,mode==='A'?'confirmed':'awaiting_payment');assert.equal(gift.earnings,mode==='A'?1:0);
  state.gifts[mode]={...gift,path:new URL(url).pathname};await save();state.screenshots.push(await b.screenshot('agent-'+mode+'-issued',1366));
 });
 await step('Actual Viewer loader does not activate; recipient click activates',async()=>{
  const gift=state.gifts.B;await b.go(gift.path);await b.until('document.querySelector(".gift-opening button:not(:disabled),.theme-opening button:not(:disabled)")',60000);
  assert.equal(await sql(`SELECT to_json(activated_at) FROM oomniah_issuance.lifecycle WHERE gift_id='${gift.id}';`),null);
  await trusted('.gift-opening button:not(:disabled),.theme-opening button:not(:disabled)');await b.until('!document.querySelector(".gift-opening,.theme-opening")',60000);
  assert(await sql(`SELECT to_json(activated_at IS NOT NULL) FROM oomniah_issuance.lifecycle WHERE gift_id='${gift.id}';`));
 });
 console.log('Browser checks',state.passed.length,'passed; JS exceptions',errors);assert.equal(errors.length,0);await save();
}finally{await b.close();}
