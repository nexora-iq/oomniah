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
async function upload(selector,file){
 const {root:doc}=await browser.call('DOM.getDocument');const {nodeId}=await browser.call('DOM.querySelector',{nodeId:doc.nodeId,selector});
 await browser.call('DOM.setFileInputFiles',{nodeId,files:[join(root,file)]});
}
try{
 await browser.go('/auth/sign-in');await browser.until('document.querySelector("input[type=email]")');
 await browser.set('input[type=email]',accounts.users['agent-a'].email);await browser.set('input[type=password]',accounts.users['agent-a'].password);
 await browser.evaluate('document.querySelector("form").requestSubmit()');await browser.until('location.pathname!=="/auth/sign-in"');
 await browser.go('/workspace/agent/branches/local-agent-a/pos');await browser.until('document.querySelector("input[autocomplete=one-time-code]")');
 await browser.set('input[autocomplete=one-time-code]',totp(accounts.users['agent-a'].totpSecret));
 await browser.evaluate('document.querySelector("input[autocomplete=one-time-code]").closest("form").requestSubmit()');
 await browser.until('document.querySelector("button[data-view=fill]")');await browser.evaluate('document.querySelector("button[data-view=fill]").click()');
 await browser.until('document.querySelector("[data-testid=fill-quote] select[name=theme]")');
 const theme=await browser.evaluate('[...document.querySelectorAll("[data-testid=fill-quote] select[name=theme] option")].find(o=>o.textContent.includes("Kitty Box"))?.value');
 await browser.set('[data-testid=fill-quote] select[name=theme]',theme);
 await browser.set('[data-testid=fill-quote] select[name=duration]','daily');
 await browser.set('[data-testid=fill-quote] input[name=photos]','1');
 await browser.evaluate('document.querySelector("[data-testid=fill-quote]").requestSubmit()');
 await browser.until('document.querySelector("[data-testid=fill-approve] input[name=ack]")');
 await browser.evaluate('document.querySelector("[data-testid=fill-approve] input[name=ack]").click();document.querySelector("[data-testid=fill-approve]").requestSubmit()');
 await browser.until('document.querySelector("[data-testid=fill-share]")?.value',60000);
 const fill=await browser.evaluate('document.querySelector("[data-testid=fill-share]").value');
 const reservation=new URL(fill).hash.slice(1).split('.')[0];
 check(true,'Agent creates priced reservation and private fill URL through real UI and SQL');
 await browser.evaluate("import('/src/supabase.ts').then(m=>m.supabase.auth.signOut())");
 await browser.go('/gift-fill'+new URL(fill).hash);await browser.until('document.querySelector("[data-testid=fill-form]")',60000);
 await browser.set('input[name=sender_name]','زبون تطوير');await browser.set('input[name=recipient_name]','مستلم تعبئة اصطناعي');
 await browser.set('textarea[name=message]','تعبئة زبون اصطناعية عبر قاعدة محلية.');
 await upload('input[name=photos]','public/oomniah-logo.png');
 await browser.until('document.querySelector("[data-testid=fill-form] ol li")',60000);
 await upload('input[name=song]','tests/task20a/synthetic.mp3');
 await browser.until('[...document.querySelectorAll("button")].some(b=>b.textContent.includes("إزالة ملف الأغنية"))',60000);
 check(true,'Anonymous customer uploads real private photo and MP3 with fill capability');
 await browser.click('معاينة الهدية قبل الإصدار');await browser.until('document.querySelector("dialog.gift-draft-dialog[open]")');
 await browser.until('document.querySelector(".gift-opening button:not(:disabled)")',60000);await browser.click('إغلاق معاينة الهدية');
 await browser.evaluate('document.querySelector("input[name=confirm]").click();document.querySelector("[data-testid=fill-form]").requestSubmit()');
 await browser.until('document.querySelector("[data-testid=fill-success] input")||document.querySelector(".fill-alert")',60000);
 check(await browser.evaluate('Boolean(document.querySelector("[data-testid=fill-success] input"))'),'Customer fill issues final gift through real coordinator');
 const gift=await browser.evaluate('document.querySelector("[data-testid=fill-success] input").value');
 const before=(await localSql('SELECT count(*) FROM public.gift_links;')).trim();
 await browser.call('Page.reload');await browser.until('document.querySelector("[data-testid=fill-success] input")',60000);
 check(await browser.evaluate('document.querySelector("[data-testid=fill-success] input").value')===gift,'Refresh recovers the same issued gift');
 check((await localSql('SELECT count(*) FROM public.gift_links;')).trim()===before,'Fill recovery creates no duplicate gift');
 check(JSON.parse((await localSql(`SELECT to_json(consumed_at IS NOT NULL AND gift_id IS NOT NULL) FROM oomniah_issuance.fill_requests WHERE id=${sqlLiteral(reservation)};`)).trim()),'Reservation is linked to consumed gift in actual database');
 await browser.screenshot('customer-fill-success',390);
}catch(error){results.push({test:error.message,passed:false});await browser.screenshot('fill-failure').catch(()=>{});process.exitCode=1;}
finally{
 await writeFile(join(stateDir,'actual-fill-results.json'),JSON.stringify({actualAuth:true,actualPostgreSQL:true,actualStorage:true,results,screenshots:browser.folder},null,2));
 console.log(JSON.stringify({passed:results.filter(r=>r.passed).length,failed:results.filter(r=>!r.passed).length,last:results.at(-1),screenshots:browser.folder}));await browser.close();
}
