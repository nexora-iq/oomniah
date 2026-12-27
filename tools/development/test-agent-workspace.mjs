// TASK26B focused real PostgreSQL + real local Auth tests. Never targets hosted DB.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {localSql} from './stack.mjs';
import {signInLocal} from './accounts.mjs';
import {requireLocalUrl} from './paths.mjs';
const runtime=JSON.parse(await readFile('.local-development/runtime.json','utf8'));
requireLocalUrl(runtime.apiUrl,54321);
const accounts=JSON.parse(await readFile('.local-development/accounts.json','utf8'));
const clients={};for(const name of ['owner','agent-a','agent-b','finance','limited'])clients[name]=await signInLocal(runtime,accounts,name);
const file='.local-development/task26b-test-state.json';let state;
try{state=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;state={passed:[],values:{}};}
const save=()=>writeFile(file,JSON.stringify(state,null,2));
const rpc=async(c,name,args={})=>{const r=await c.rpc(name,args);if(r.error)throw Object.assign(Error(r.error.message),{code:r.error.code});return r.data;};
const sql=async q=>JSON.parse((await localSql(q)).trim()||'null');
const ctx={};for(const name of ['agent-a','agent-b'])ctx[name]=await rpc(clients[name],'oomniah_issuance_context_v1',{p_slug:name==='agent-a'?'local-agent-a':'local-agent-b'});
const read=(name)=>rpc(clients[name],'oomniah_agent_workspace_v1',{p_account:ctx[name].accountId});
const finance=(a)=>rpc(clients.owner,'oomniah_accounting_read_v2',{p_account_id:a});
async function step(name,fn){if(state.passed.includes(name)){console.log('SAVED',name);return;}try{await fn();state.passed.push(name);await save();console.log('PASS',name);}catch(e){console.log('FAIL',name,e.message);await save();throw e;}}
async function issue(name,label){
 const c=ctx[name];const request=state.values[label+'Key']??=randomUUID();await save();
 const input={quote_revision:c.quoteRevision,theme_id:c.themes.find(t=>t.slug==='them-2-kitty-box').id,duration_type:'daily',sender_name:'مرسل اختبار محلي',recipient_name:'مستلم اصطناعي',recipient_gender:'female',message:'اختبار TASK26B محلي فقط',song_url:'',song_start_seconds:0,with_barcode:true,discount_code:null,source:'whatsapp',payment_method:'atheer_balance',acknowledged:true,customer_name:'مشتري اصطناعي',customer_contact:'local-review-only'};
 const result=await rpc(clients[name],'oomniah_issue_order_v1',{p_account:c.accountId,p_revision:c.authorityRevision,p_request:request,p_input:input});
 assert.equal(result.outcome,'issued',JSON.stringify(result));state.values[label]=result;await save();return result;
}
async function collect(result,label){
 const c=ctx['agent-b'];const f=await finance(c.accountId);const request=state.values[label+'CollectKey']??=randomUUID();await save();
 return rpc(clients.owner,'oomniah_accounting_command_v2',{p_account_id:c.accountId,p_actor_revision:f.actor_revision,p_agent_revision:f.agent_revision,p_request_id:request,p_operation:'collect',p_input:{order_id:result.order_id,amount_iqd:result.price,reference:'TASK26B-'+request,review_note:'تأكيد قبض اصطناعي محلي موثق'}});
}
async function setLimit(value,label){const c=ctx['agent-b'],f=await finance(c.accountId);return rpc(clients.owner,'oomniah_agent_policy_v1',{p_account:c.accountId,p_revision:f.actor_revision,p_request:state.values[label+'Key']??=randomUUID(),p_limit:value,p_reason:'تعديل حد اصطناعي محلي لاختبار TASK26B'});}
await step('A issue: frozen snapshot, one gift, debt, Thursday, buyer',async()=>{
 const before=await read('agent-a');state.values.aBefore=before.financial.summary;await save();const r=await issue('agent-a','aIssue');
 const o=await sql(`SELECT row_to_json(x) FROM (SELECT o.total_iqd,o.platform_iqd,o.agent_iqd,o.status,e.due_at,extract(isodow FROM e.due_at AT TIME ZONE 'Asia/Baghdad') AS due_day FROM oomniah_accounting.orders o JOIN oomniah_accounting.agent_earnings e ON e.order_id=o.id WHERE o.id='${r.order_id}')x;`);
 const after=await read('agent-a');assert.equal(o.status,'confirmed');assert.equal(o.due_day,4);assert.equal(BigInt(after.financial.summary.platform_due_iqd)-BigInt(before.financial.summary.platform_due_iqd),BigInt(o.platform_iqd));assert.equal(after.links.find(g=>g.id===r.id).customer_name,'مشتري اصطناعي');
 const replay=await issue('agent-a','aIssue');assert.equal(replay.id,r.id);
});
await step('B immediate real link, pending, no early commission or goal',async()=>{
 const before=await read('agent-b');state.values.bBefore=before.financial.summary;state.values.bGoal=before.goal.count;await save();const r=await issue('agent-b','bIssue');const after=await read('agent-b');assert.equal(after.financial.summary.available_iqd,before.financial.summary.available_iqd);assert.equal(after.goal.count,before.goal.count);assert.equal(after.links.find(g=>g.id===r.id).order_status,'awaiting_payment');assert.equal(after.links.find(g=>g.id===r.id).state,'waiting');
});
await step('B reject disables only its unpaid gift, releases slot, no debt',async()=>{
 const c=ctx['agent-b'],f=await finance(c.accountId),r=state.values.bIssue;const before=await read('agent-b');
 const key=state.values.rejectKey??=randomUUID();await save();
 const out=await rpc(clients.owner,'oomniah_agent_payment_review_v1',{p_order:r.order_id,p_revision:f.actor_revision,p_agent_revision:f.agent_revision,p_request:key,p_reason:'تعذر إثبات الدفع في هذا الاختبار المحلي'});assert.equal(out.blocked,true);const after=await read('agent-b');assert.equal(after.pending,before.pending-1);assert.equal(after.links.find(g=>g.id===r.id).state,'disabled');assert.equal(after.financial.summary.platform_due_iqd,'0');
});
await step('B later confirmation restores same token, accrues once, replay safe',async()=>{
 const r=state.values.bIssue;await collect(r,'bIssue');await collect(r,'bIssue');const after=await read('agent-b');const g=after.links.find(g=>g.id===r.id);assert.equal(g.short_id,r.short_id);assert.equal(g.state,'waiting');assert.equal(g.order_status,'confirmed');assert.equal(after.goal.count,state.values.bGoal+1);
 assert.equal(await sql(`SELECT to_json(count(*)) FROM oomniah_accounting.agent_earnings WHERE order_id='${r.order_id}';`),1);
});
await step('Full withdrawal reserves once; later earnings stay available',async()=>{
 const c=ctx['agent-b'],f=await rpc(clients['agent-b'],'oomniah_accounting_read_v2',{p_account_id:c.accountId});const amount=state.values.withdrawAmount??=f.summary.available_iqd;const key=state.values.withdrawKey??=randomUUID();await save();assert(BigInt(amount)>0n);
 const args={p_account_id:c.accountId,p_actor_revision:f.actor_revision,p_agent_revision:f.agent_revision,p_request_id:key,p_operation:'withdraw_request',p_input:{amount_iqd:amount}};
 const r=await rpc(clients['agent-b'],'oomniah_accounting_command_v2',args);state.values.withdraw=r;await save();await rpc(clients['agent-b'],'oomniah_accounting_command_v2',args);assert.equal((await read('agent-b')).financial.summary.available_iqd,'0');
 const newer=await issue('agent-b','newEarning');await collect(newer,'newEarning');const after=await read('agent-b');assert(BigInt(after.financial.summary.available_iqd)>0n);assert(BigInt(after.financial.summary.reserved_iqd)>=BigInt(amount));
});
await step('Pending cap: one real concurrent issuance wins, one rolls back',async()=>{
 const c=ctx['agent-b'],before=await read('agent-b');await setLimit(before.pending+1,'cap');
 // Independent HTTP requests produce independent PostgreSQL transactions.
 const labels=['parallel1','parallel2'];const results=await Promise.allSettled(labels.map(label=>issue('agent-b',label)));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(results.filter(r=>r.status==='rejected'&&r.reason.message==='AGENT_PENDING_LIMIT').length,1);
 const after=await read('agent-b');assert.equal(after.pending,before.pending+1);await setLimit(5,'capRestore');
});
await step('New RPC permission and account isolation gates',async()=>{
 const c=ctx['agent-b'],f=await finance(c.accountId);
 for(const [client,name,args] of [[clients['agent-a'],'oomniah_agent_workspace_v1',{p_account:c.accountId}],
  [clients['agent-b'],'oomniah_agent_policy_v1',{p_account:c.accountId,p_revision:c.authorityRevision,p_request:randomUUID(),p_limit:20,p_reason:'رفض تعديل الوكيل للحد الخاص به'}],
  [clients.limited,'oomniah_agent_payment_review_v1',{p_order:state.values.bIssue.order_id,p_revision:f.actor_revision,p_agent_revision:f.agent_revision,p_request:randomUUID(),p_reason:'رفض حساب غير مخول في اختبار محلي'}]]){const r=await client.rpc(name,args);assert(r.error,name+' must deny');}
});
await step('Baghdad goal boundaries, joining-month exemption, persistent hold',async()=>{
 const a=ctx['agent-b'].accountId;const g=await sql(`SELECT jsonb_build_array(oomniah_agent_ops.goal('${a}','2026-12-31T20:59:59Z'),oomniah_agent_ops.goal('${a}','2026-12-31T21:00:00Z'),oomniah_agent_ops.goal('${a}','2027-01-22T00:00:00Z'),oomniah_agent_ops.goal('${a}','2027-01-31T21:00:00Z'));`);
 assert.equal(g[0].exempt,true);assert.equal(g[1].month,'2027-01-01');assert.equal(g[1].exempt,false);assert.equal(g[1].held,false);assert.equal(g[2].warning,true);assert.equal(g[3].held,true);
});
await step('B renewal queues separately; reject preserves paid term; later receipt applies once',async()=>{
 const browser=JSON.parse(await readFile('.local-development/task26b-browser-state.json','utf8'));const gift=browser.gifts.B;
 assert(gift?.id,'Run the focused browser issuance/opening check first.');
 await collect({...gift,price:String(gift.total_iqd)},'browserB');
 const c=ctx['agent-b'];const before=await sql(`SELECT row_to_json(x) FROM (SELECT g.short_id,g.expires_at,g.status,l.activated_at,l.suspended,i.internal_code FROM public.gift_links g JOIN oomniah_issuance.lifecycle l ON l.gift_id=g.id JOIN oomniah_gift_identity.identities i ON i.gift_id=g.id WHERE g.id='${gift.id}')x;`);
 state.values.renewBefore??=before;await save();
 const quote=await rpc(clients['agent-b'],'oomniah_link_maintenance_v1',{p_gift:gift.id,p_kind:'renew',p_revision:c.authorityRevision});
 const plan=quote.plans.find(p=>p.duration==='weekly');assert(plan);
 const key=state.values.renewKey??=randomUUID();await save();
 const r=state.values.renew??await rpc(clients['agent-b'],'oomniah_link_change_v1',{p_gift:gift.id,p_kind:'renew',p_revision:c.authorityRevision,p_request:key,p_input:{duration:'weekly',renewal_version:quote.renewal_version,quote_revision:quote.quote_revision,expected_iqd:plan.amount_iqd,acknowledged:true,payment_method:'cash'}});
 state.values.renew=r;await save();assert.equal(r.state,'awaiting_payment');
 assert.equal(await sql(`SELECT to_json(expires_at) FROM public.gift_links WHERE id='${gift.id}';`),state.values.renewBefore.expires_at);
 const f=await finance(c.accountId);const reject=await rpc(clients.owner,'oomniah_agent_payment_review_v1',{p_order:r.order_id,p_revision:f.actor_revision,p_agent_revision:f.agent_revision,p_request:state.values.renewRejectKey??=randomUUID(),p_reason:'تعذر تأكيد التجديد الاصطناعي مع حفظ حق الزبون السابق'});assert.equal(reject.blocked,false);await save();
 assert(await sql(`SELECT to_json(g.status='active' AND NOT l.suspended AND g.expires_at='${state.values.renewBefore.expires_at}'::timestamptz) FROM public.gift_links g JOIN oomniah_issuance.lifecycle l ON l.gift_id=g.id WHERE g.id='${gift.id}';`));
 await collect({...r,price:r.amount_iqd},'renew');await collect({...r,price:r.amount_iqd},'renew');
 const after=await sql(`SELECT row_to_json(x) FROM (SELECT g.short_id,g.expires_at,g.status,l.activated_at,l.suspended,i.internal_code FROM public.gift_links g JOIN oomniah_issuance.lifecycle l ON l.gift_id=g.id JOIN oomniah_gift_identity.identities i ON i.gift_id=g.id WHERE g.id='${gift.id}')x;`);
 assert.equal(after.short_id,before.short_id);assert.equal(after.internal_code,before.internal_code);assert.equal(after.activated_at,before.activated_at);assert(new Date(after.expires_at)>new Date(before.expires_at));
 assert.equal(await sql(`SELECT to_json(count(*)) FROM oomniah_issuance.link_renewals WHERE order_id='${r.order_id}';`),1);
});
await step('Urgent notice requires own acknowledgement; no parallel inbox',async()=>{
 const c=clients['agent-b'];const n=await rpc(c,'oomniah_agent_notifications_v1');assert(n.urgent);
 await rpc(c,'oomniah_agent_notifications_v1',{p_event:n.urgent.id});
 const still=await rpc(c,'oomniah_agent_notifications_v1');assert.equal(still.urgent.id,n.urgent.id);
 const foreign=await clients['agent-a'].rpc('oomniah_agent_notice_ack_v1',{p_event:n.urgent.id});assert(foreign.error);
 await rpc(c,'oomniah_agent_notice_ack_v1',{p_event:n.urgent.id});const next=await rpc(c,'oomniah_agent_notifications_v1');assert.notEqual(next.urgent?.id,n.urgent.id);
});
await step('Partial withdrawal is rejected on server',async()=>{
 const c=ctx['agent-b'],f=await rpc(clients['agent-b'],'oomniah_accounting_read_v2',{p_account_id:c.accountId});assert(BigInt(f.summary.available_iqd)>1n);
 const r=await clients['agent-b'].rpc('oomniah_accounting_command_v2',{p_account_id:c.accountId,p_actor_revision:f.actor_revision,p_agent_revision:f.agent_revision,p_request_id:randomUUID(),p_operation:'withdraw_request',p_input:{amount_iqd:'1'}});assert.equal(r.error?.message,'AGENT_WITHDRAW_FULL_BALANCE_ONLY');
});
await step('Receipt/rejection race cannot disable a paid gift; no duplicate earning',async()=>{
 const r=await issue('agent-b','reviewRace'),c=ctx['agent-b'],f=await finance(c.accountId);
 const result=await Promise.allSettled([
  collect(r,'reviewRace'),
  rpc(clients.owner,'oomniah_agent_payment_review_v1',{p_order:r.order_id,p_revision:f.actor_revision,p_agent_revision:f.agent_revision,p_request:state.values.reviewRaceRejectKey??=randomUUID(),p_reason:'اختبار تزامن الرفض مع تأكيد القبض المحلي'})
 ]);assert.equal(result[0].status,'fulfilled');
 const final=await sql(`SELECT json_build_object('status',o.status,'gift_active',g.status='active' AND NOT l.suspended,'earnings',(SELECT count(*) FROM oomniah_accounting.agent_earnings WHERE order_id=o.id)) FROM oomniah_accounting.orders o JOIN oomniah_issuance.pos_sales s ON s.order_id=o.id JOIN public.gift_links g ON g.id=s.gift_id JOIN oomniah_issuance.lifecycle l ON l.gift_id=g.id WHERE o.id='${r.order_id}';`);
 assert.equal(final.status,'confirmed');assert.equal(final.gift_active,true);assert.equal(final.earnings,1);
 const denied=await clients['agent-b'].rpc('oomniah_accounting_command_v2',{p_account_id:c.accountId,p_actor_revision:c.authorityRevision,p_agent_revision:c.authorityRevision,p_request_id:randomUUID(),p_operation:'collect',p_input:{order_id:r.order_id,amount_iqd:r.price,reference:'AGENT-CANNOT-COLLECT',review_note:'لا يحق للوكيل تأكيد قبض المنصة'}});assert.equal(denied.error?.message,'AGENT_CANNOT_CONFIRM_PLATFORM_RECEIPT');
});
console.log('TASK26B focused checks:',state.passed.length,'passed. No hosted access.');
