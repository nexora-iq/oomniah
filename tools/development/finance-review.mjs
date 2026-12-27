import {readFile,writeFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {stateDir,root} from './paths.mjs';
import {signInLocal} from './accounts.mjs';
import {createManualAccountingApi} from '../../src/agent-accounting/manualApi.ts';

const runtime=JSON.parse(await readFile(join(stateDir,'runtime.json'),'utf8'));
const accounts=JSON.parse(await readFile(join(stateDir,'accounts.json'),'utf8'));
const results=[],clients=[];
const check=(ok,test)=>{if(!ok)throw Error(test);results.push({test,passed:true});console.log(test);};
const make=async name=>{const client=await signInLocal(runtime,accounts,name);clients.push(client);return {client,api:createManualAccountingApi((n,a)=>client.rpc(n,a),undefined,true)};};
const note='عملية اصطناعية في بيئة مراجعة المالك المحلية فقط';
try{
 const owner=await make('owner'),a=await make('agent-a'),b=await make('agent-b');
 const aid=accounts.users['agent-a'].bindingId,bid=accounts.users['agent-b'].bindingId;
 const ar=await a.api.read(aid),br=await b.api.read(bid);
 check(BigInt(ar.summary.platform_due_iqd)>0n,'System A records platform debt without fictitious platform collection');
 check(br.orders.some(o=>o.payment_status==='pending')&&br.summary.available_iqd==='0','System B has no withdrawable commission before confirmed receipt');
 const order=br.orders.find(o=>o.payment_status==='pending');if(!order)throw Error('A fresh synthetic pending B order is required');
 await owner.api.read(bid);
 const partial={order_id:order.id,amount_iqd:'1000',reference:randomUUID(),review_note:note};
 await owner.api.command(bid,'collect',partial,randomUUID());
 check((await b.api.read(bid)).summary.available_iqd==='0','Partial B receipt releases no early commission');
 await owner.api.read(bid);
 const key=randomUUID(),input={...partial,amount_iqd:String(BigInt(order.total_iqd)-1000n),reference:randomUUID()};
 const receipt=await owner.api.command(bid,'collect',input,key);
 const replay=await owner.api.command(bid,'collect',input,key);
 check(JSON.stringify(receipt)===JSON.stringify(replay),'Receipt retry returns same committed result');
 const balance=await b.api.read(bid),amount=balance.summary.available_iqd;
 check(BigInt(amount)>0n,'Full verified B receipt releases the contractual commission');
 const withdrawal=await b.api.command(bid,'withdraw_request',{amount_iqd:amount},randomUUID());
 check((await b.api.read(bid)).summary.reserved_iqd===amount,'Withdrawal request reserves available commission');
 await owner.api.read(bid);await owner.api.command(bid,'withdraw_approve',{withdrawal_id:withdrawal.id},randomUUID());
 const payoutKey=randomUUID(),payout={withdrawal_id:withdrawal.id,amount_iqd:amount,reference:randomUUID(),review_note:note};
 const paid=await owner.api.command(bid,'withdraw_pay',payout,payoutKey);
 check(JSON.stringify(paid)===JSON.stringify(await owner.api.command(bid,'withdraw_pay',payout,payoutKey)),'Manual payout is idempotent');
 check((await b.api.read(bid)).summary.reserved_iqd==='0','Paid withdrawal releases its reservation once');
 const context=await a.api.read(aid),session=(await a.client.auth.getSession()).data.session;
 const proofResponse=await fetch('http://127.0.0.1:5173/functions/v1/manual-accounting-proofs/upload',{
  method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'image/png',
   'x-account-id':aid,'x-request-id':randomUUID(),'x-authority-revision':context.actor_revision},
  body:await readFile(join(root,'public/oomniah-logo.png')),
 });
 const proof=await proofResponse.json();check(proofResponse.ok&&!!proof.id,'Private financial evidence saved through real gateway and Storage');
 const due=context.summary.platform_due_iqd;
 const settlement=await a.api.command(aid,'settlement_request',{proof_id:proof.id,amount_iqd:due},randomUUID());
 await owner.api.read(aid);
 await owner.api.command(aid,'settlement_apply',{settlement_id:settlement.id,amount_iqd:'1000',reference:randomUUID(),review_note:note},randomUUID());
 check((await a.api.read(aid)).settlements.find(s=>s.id===settlement.id)?.status==='partial','Partial A settlement remains partially open');
 await owner.api.command(aid,'settlement_apply',{settlement_id:settlement.id,amount_iqd:String(BigInt(due)-1000n),reference:randomUUID(),review_note:note},randomUUID());
 check((await a.api.read(aid)).summary.platform_due_iqd==='0','Final A settlement clears only its recorded platform debt');
 const denied=await a.client.rpc('oomniah_accounting_read_v2',{p_account_id:bid,p_from:'-infinity',p_to:'infinity',p_offset:0});
 check(!!denied.error,'Agent A cannot read agent B financial records');
}catch(error){results.push({test:error.message,passed:false});process.exitCode=1;}
finally{
 for(const client of clients)await client.auth.signOut();
 await writeFile(join(stateDir,'actual-finance-results.json'),JSON.stringify({actualAuth:true,actualPostgreSQL:true,actualStorage:true,syntheticOnly:true,results},null,2));
 console.log(JSON.stringify({passed:results.filter(x=>x.passed).length,failed:results.filter(x=>!x.passed).length,last:results.at(-1)}));
}
