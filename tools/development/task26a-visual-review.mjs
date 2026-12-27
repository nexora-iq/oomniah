// Screenshot/interaction aid for the isolated visual prototype. No Auth or SQL.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {browserSession} from './browser-session.mjs';
import {stateDir} from './paths.mjs';
const browser=await browserSession(),folder=join(stateDir,'task26a-screenshots');await mkdir(folder,{recursive:true});
const resume=process.argv.includes('--flow-only');
const previous=resume?JSON.parse(await readFile(join(stateDir,'task26a-visual-review.json'),'utf8')):null;
const captures=previous?.captures.filter(c=>c.name!=='inspection-error')??[],issues=[],operations=[];
browser.events.set('Network.requestWillBeSent',e=>{const u=new URL(e.request.url);if(u.port==='54321'||/^\/(functions\/v1|rest\/v1|auth\/v1)/.test(u.pathname))operations.push(u.pathname);});
browser.events.set('Runtime.exceptionThrown',()=>issues.push('Uncaught browser exception'));
async function go(view,system='A'){
 await browser.go('/__preview/agent?view='+view+'&system='+system);await browser.until('document.querySelector(".aw-page-'+view+'")');
 await browser.evaluate('document.fonts.ready');
}
async function shot(name,width){
 await browser.call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});
 await browser.pause(120);
 if(await browser.evaluate('document.documentElement.scrollWidth>innerWidth+2'))issues.push('Horizontal overflow: '+name+' '+width);
 const bounds=await browser.evaluate('(()=>{const r=document.querySelector("dialog[open]")?.getBoundingClientRect();return r?{x:r.x,y:r.y,w:r.width,h:r.height,vw:innerWidth,vh:innerHeight}:null})()');
 if(bounds&&(bounds.x<0||bounds.y<0||bounds.w>bounds.vw||bounds.h>bounds.vh))issues.push('Dialog outside viewport: '+name);
 const image=await browser.call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
 const file=name+'-'+width+'.png';await writeFile(join(folder,file),Buffer.from(image.data,'base64'));captures.push({name,width,file});
}
async function pair(name){await shot(name,390);await shot(name,1366);}
async function close(){await browser.evaluate('document.querySelector(".aw-modal>header button")?.click()');await browser.until('!document.querySelector(".aw-modal")');}
async function openFromGift(text){await browser.go('/__preview/agent?view=links');await browser.until('document.querySelector(".aw-link-card")');await browser.evaluate('document.querySelector(".aw-link-card button").click()');await browser.until('document.querySelector(".aw-modal")');await browser.click(text);await browser.pause(100);}
try{
 if(!resume){
 for(const page of ['home','themes','details','success','business','links','finance','sales','settlements','withdrawals','performance','account','notifications']){
  await go(page);await pair(page);
 }
 for(const width of [360,768]){await go('home');await shot('home',width);}
 await go('finance','B');await pair('finance-B');await browser.click('طلب سحب الأرباح');await pair('withdraw-confirm');await browser.click('تأكيد طلب السحب');
 await browser.until('!document.querySelector(".aw-modal")');
 if(!await browser.evaluate('document.querySelector(".aw-finance-next").textContent.includes("قيد المراجعة")'))issues.push('Withdrawal preview did not update');
 await go('links');await browser.evaluate('document.querySelector(".aw-link-card button").click()');await pair('gift-details');await close();
 for(const [text,name] of [['تجديد الرابط','renew'],['تعديل معلومات الهدية','edit'],['عرض الفاتورة','invoice'],['عرض الباركود','qr'],['تعطيل الرابط','disable']]){await openFromGift(text);await pair(name);await close();}
 await go('account');for(const [text,name] of [['اتفاقية الوكالة','agreement'],['تغيير كلمة المرور','password'],['التواصل مع الإدارة','contact']]){await browser.click(text);await pair(name);await close();}
 await browser.click('تسجيل الخروج');await pair('logout');await close();
 for(const [text,name] of [['مهم','important'],['عاجل','urgent']]){await browser.click(text);await pair(name);await browser.click('تم الاطلاع');}
 await go('performance');for(const state of ['achieved','exempt','warning','suspended']){await browser.set('select[name=preview-goal]',state);await pair('goal-'+state);}
 }
 // Walk the actual draft UI; the actions below only change in-memory fixtures.
 await go('home');await browser.evaluate('document.querySelector(".aw-create-card").click()');await browser.until('document.querySelector(".aw-theme-card")');
 await browser.evaluate('document.querySelector(".aw-theme-card .aw-button:not(.aw-secondary)").click()');await browser.until('document.querySelector(".aw-order-form")');
 for(const [field,value] of [['sender','أحمد'],['recipient','مريم'],['customer','سارة — بيانات اصطناعية'],['contact','@customer_demo']])await browser.set('input[name='+field+']',value);
 await browser.set('textarea[name=message]','هدية معاينة فقط، لا تنشئ رابطاً تجارياً.');
 await browser.evaluate('document.querySelector("input[name=qr]").click()');await browser.click('متابعة وتأكيد الطلب');await browser.until('document.querySelector(".aw-modal")');await pair('order-confirm');
 await browser.click('العودة للتعديل');
 if(await browser.evaluate('document.querySelector("input[name=customer]").value')!=='سارة — بيانات اصطناعية')issues.push('Draft lost after returning from confirmation');
 await browser.click('متابعة وتأكيد الطلب');await browser.click('تأكيد الدفع وإنشاء الرابط');await browser.until('document.querySelector(".aw-success")');
 if(!await browser.evaluate('document.querySelector(".aw-success input").value.startsWith("https://example.invalid/")'))issues.push('Preview delivery URL not isolated');
 await browser.click('مشاركة الرابط');await pair('share');await close();
 // B may not complete a paid preview until the owner-only fixture says received.
 await go('details','B');for(const [field,value] of [['recipient','مريم'],['customer','سارة'],['contact','@demo']])await browser.set('input[name='+field+']',value);
 await browser.set('select[name=preview-payment]','pending');await browser.click('متابعة وتأكيد الطلب');
 if(!await browser.evaluate('[...document.querySelectorAll(".aw-modal button")].find(b=>b.textContent.includes("تأكيد الدفع وإنشاء الرابط"))?.disabled'))issues.push('B pending fixture allowed paid completion');
 await pair('order-confirm-B-pending');await close();
 // Existing real renderer, in draft mode with original assets. Do not open a Viewer URL.
 await browser.click('معاينة الهدية');await browser.until('document.querySelector(".gift-draft-dialog[open]")',15000);await pair('gift-preview');await browser.click('إغلاق معاينة الهدية');
 if(operations.length)issues.push('Operational API requests were observed');
}catch(error){issues.push(error.message);await shot('inspection-error',390).catch(()=>{});}
finally{
 const html='<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>TASK26A — صور المعاينة</title><style>body{font:16px Arial;margin:24px;background:#f8f8f8}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:20px}figure{background:white;padding:12px;margin:0;border-radius:12px}img{max-width:100%;max-height:500px;display:block;margin:auto}a{color:#D71932}figcaption{margin:12px 0}</style><h1>صور معاينة مساحة الوكيل — TASK26A</h1><p>بيانات اصطناعية، دون عمليات فعلية.</p><main>'+captures.map(c=>`<figure><a href="${c.file}"><img src="${c.file}" loading="lazy" alt="${c.name} ${c.width}"></a><figcaption>${c.name} — ${c.width}px</figcaption></figure>`).join('')+'</main></html>';
 await writeFile(join(folder,'index.html'),html);await writeFile(join(stateDir,'task26a-visual-review.json'),JSON.stringify({captures,issues,operationalRequests:operations,folder},null,2));
 console.log(JSON.stringify({screenshots:captures.length,issues,operationalRequests:operations.length,folder}));await browser.close();if(issues.length)process.exitCode=1;
}
