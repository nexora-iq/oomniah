import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createClient} from '@supabase/supabase-js';
import {root,requireLocalUrl} from './paths.mjs';
import {localSql} from './stack.mjs';
import {sqlLiteral} from './migrations.mjs';
import {clientOptions,signInLocal,saveAccounts} from './accounts.mjs';

export async function rpc(client,name,args={}){
 const result=await client.rpc(name,args);
 if(result.error)throw Object.assign(Error('Local fixture RPC failed: '+name),{cause:result.error});
 return result.data;
}

/** Explicit sample grants, applied once; later owner revocations are preserved. */
export async function prepareLocalReviewPermissions(runtime,accounts){
 requireLocalUrl(runtime.apiUrl,54321);
 const marker=JSON.parse((await localSql("SELECT to_json(EXISTS(SELECT 1 FROM oomniah_development.installed WHERE path='synthetic-review-permissions-v3'));" )).trim());
 if(marker)return;
 const owner=await signInLocal(runtime,accounts,'owner');
 try{
  for(const name of ['agent-a','agent-b']){
   const account=accounts.users[name],agent=await signInLocal(runtime,accounts,name);
   try{
    for(const permission of ['links.edit','links.renew','finance.refund.request']){
     const context=await rpc(agent,'oomniah_capabilities_v2');
     if(!context.permissions.some(grant=>grant.permission===permission))await rpc(owner,'oomniah_link_agent_grant_v1',{
      p_agent:account.id,p_permission:permission,p_enabled:true,p_revision:(await rpc(owner,'oomniah_capabilities_v2')).revision,
      p_target_revision:context.revision,p_request:randomUUID(),
     });
    }
    await rpc(owner,'oomniah_accounting_bind_manual_v2',{
     p_request:randomUUID(),p_application:account.applicationId,p_account:account.bindingId,
     p_actor_revision:(await rpc(owner,'oomniah_capabilities_v2')).revision,p_due_day:5,p_due_hour:18,
    });
   }finally{await agent.auth.signOut();}
  }
  await localSql("INSERT INTO oomniah_development.installed(path,checksum) VALUES('synthetic-review-permissions-v3','1');");
 }finally{await owner.auth.signOut();}
}

/** Synthetic fixtures use real Auth, MFA and the existing reviewed command RPCs. */
export async function seedLocalFixtures(runtime,accounts){
 requireLocalUrl(runtime.apiUrl,54321);
 const marker=JSON.parse((await localSql("SELECT to_json(EXISTS(SELECT 1 FROM oomniah_development.installed WHERE path='synthetic-fixtures-v1'));")).trim());
 if(marker){
  // One-time correction for the earlier local fixture sequence. Changing an
  // issuance grant intentionally invalidates the financial binding revision.
  const fixed=JSON.parse((await localSql("SELECT to_json(EXISTS(SELECT 1 FROM oomniah_development.installed WHERE path='synthetic-financial-revision-v2'));" )).trim());
  if(fixed)return;
  const owner=await signInLocal(runtime,accounts,'owner');
  try{
   for(const name of ['agent-a','agent-b']){
    const account=accounts.users[name];
    const binding=await rpc(owner,'oomniah_accounting_binding_context_v2',{p_application:account.applicationId});
    if(!binding.ready)await rpc(owner,'oomniah_accounting_bind_manual_v2',{
     p_request:randomUUID(),p_application:account.applicationId,p_account:account.bindingId,
     p_actor_revision:(await rpc(owner,'oomniah_capabilities_v2')).revision,p_due_day:5,p_due_hour:18,
    });
   }
   await localSql("INSERT INTO oomniah_development.installed(path,checksum) VALUES('synthetic-financial-revision-v2','1');");
  }finally{await owner.auth.signOut();}
  return;
 }
 const service=createClient(runtime.apiUrl,runtime.serviceKey,clientOptions);
 const owner=await signInLocal(runtime,accounts,'owner',{enroll:true});
 const capabilities=client=>rpc(client,'oomniah_capabilities_v2');
 const rev=async(client=owner)=>(await capabilities(client)).revision;
 const human=(action,data)=>rpc(owner,'oomniah_agent_review_v2',{p_action:action,p_data:data});
 const backend=(action,actor=null,data={})=>rpc(service,'oomniah_agent_service_v1',{p_action:action,p_actor:actor,p_data:data});
 const authority=async(action,input)=>rpc(owner,'oomniah_authority_command_v2',{
  p_request:randomUUID(),p_action:action,p_input:input,p_actor_revision:await rev(),
 });
 // This is approval of explicitly synthetic development agreements, never a
 // claim that a real customer's identity or a legal contract was verified.
 await localSql(`BEGIN;
  UPDATE oomniah_agents.policy SET approved=true,financial_contract_version='manual-accounting-v2';
  INSERT INTO oomniah_accounting.price_catalog(sku,kind,unit_iqd,active) VALUES('qr','qr',3000,true) ON CONFLICT DO NOTHING;
  INSERT INTO oomniah_issuance.theme_products(theme_id,fee_sku,enabled)
   SELECT id,NULL,status='active' FROM public.themes ON CONFLICT DO NOTHING;
  COMMIT;`);
 const document=await readFile(join(root,'public/oomniah-logo.png'));
 const digest=createHash('sha256').update(document).digest('hex');
 for(const [name,plan] of [['agent-a','A'],['agent-b','B'],['suspended','A']]){
  const account=accounts.users[name];
  account.pageId??=randomUUID();account.bindingId??=randomUUID();account.registrationId??=randomUUID();
  account.inviteHash??=randomBytes(32).toString('hex');
  await saveAccounts(accounts);
  // One synthetic selling page per agent. No employees/sub-branches are created.
  await localSql(`INSERT INTO public.pages(id,name,type,status,owner_percentage,page_percentage,created_at,slug)
   VALUES(${sqlLiteral(account.pageId)},${sqlLiteral('وكيل تطوير '+plan+' '+name)},'partner','active',70,30,now(),${sqlLiteral('local-'+name)}) ON CONFLICT(id) DO NOTHING;`);
  const existing=JSON.parse((await localSql(`SELECT coalesce((SELECT json_build_object('id',a.id,'state',a.state,'user_id',a.user_id) FROM oomniah_agents.applications a JOIN oomniah_agents.invites i ON i.id=a.invite_id WHERE i.token_hash=${sqlLiteral(account.inviteHash)}),'{}'::json);`)).trim());
  if(name==='suspended'&&existing.state==='suspended')continue;
  if(!existing.id){
   const invites=await human('invite_list',{});
   if(!invites.some(invite=>invite.email===account.email&&['issued','opened','reserved'].includes(invite.state))){
    await human('invite_create',{email:account.email,hash:account.inviteHash,percent_a:30,percent_b:25});
   }
   const app=await backend('registration_reserve',null,{hash:account.inviteHash,email:account.email,
    request_id:account.registrationId,full_name:'وكيل تطوير اصطناعي '+plan,dob:'2000-01-01',phone:'+9647700000000',
    plan,consent:true,policy_version:'agent-draft-v1',terms_version:'terms-draft-v1',privacy_version:'privacy-draft-v1'});
   account.applicationId=app.id;
  }else account.applicationId=existing.id;
  await saveAccounts(accounts);
  if(!existing.user_id){
   if(!account.id){
    const created=await service.auth.admin.createUser({email:account.email,password:account.password,email_confirm:true,
     app_metadata:{oomniah_environment:'isolated-local',oomniah_registration_id:account.applicationId},
     user_metadata:{full_name:'وكيل تطوير اصطناعي'}});
    if(created.error||!created.data.user)throw Object.assign(Error('Local invited Auth account creation failed'),{cause:created.error});
    account.id=created.data.user.id;await saveAccounts(accounts);
   }
   const updated=await service.auth.admin.updateUserById(account.id,{app_metadata:{oomniah_environment:'isolated-local',oomniah_registration_id:account.applicationId}});
   if(updated.error)throw Error('Local registration metadata binding failed');
   await backend('registration_bind',null,{id:account.applicationId,request_id:account.registrationId,user_id:account.id});
  }
  const me=await backend('me',account.id,{verified_email:account.email});
  const details=()=>human('details',{application_id:account.applicationId});
  const review=async(action,input)=>human(action,{application_id:account.applicationId,
   request_id:randomUUID(),expected_revision:(await details()).review_revision,...input});
  if((await details()).state!=='active'){
   for(const kind of me.required_documents){
    let item=(await details()).documents.find(doc=>doc.kind===kind&&doc.is_current);
    if(!item){
     const id=randomUUID(),path=account.applicationId+'/'+id+'.png';
     await backend('document_prepare',account.id,{kind});
     const upload=await service.storage.from('agent_identity_private_v1').upload(path,document,{contentType:'image/png',upsert:false});
     if(upload.error)throw Error('Synthetic private identity upload failed');
     await backend('document_commit',account.id,{id,kind,path,sha256:digest,size:document.length});
     item=(await details()).documents.find(doc=>doc.id===id);
    }
    if(item.review_state!=='accepted')await review('document_review',{document_id:item.id,document_version:item.document_version,decision:'accepted',note:'مراجعة وثيقة تطوير اصطناعية فقط'});
   }
   if((await details()).manual_identity_state!=='approved')await review('identity_review',{decision:'approved',note:'هوية اصطناعية في قاعدة التطوير المحلية فقط'});
   await review('approve',{branch_id:account.pageId});
  }
  const agent=await signInLocal(runtime,accounts,name,{enroll:true});
  const binding=await rpc(owner,'oomniah_accounting_binding_context_v2',{p_application:account.applicationId});
  if(!binding.ready)await rpc(owner,'oomniah_accounting_bind_manual_v2',{
   p_request:randomUUID(),p_application:account.applicationId,p_account:account.bindingId,
   p_actor_revision:await rev(),p_due_day:5,p_due_hour:18,
  });
  await rpc(owner,'oomniah_issuance_grant_v1',{p_request:randomUUID(),p_application:account.applicationId,p_enabled:true,
   p_expires_at:null,p_actor_revision:await rev(),p_agent_revision:await rev(agent)});
  // The grant bumps Authority v2; explicitly rebind to that current revision
  // through the existing reviewed RPC instead of editing account authority data.
  await rpc(owner,'oomniah_accounting_bind_manual_v2',{
   p_request:randomUUID(),p_application:account.applicationId,p_account:account.bindingId,
   p_actor_revision:await rev(),p_due_day:5,p_due_hour:18,
  });
  await agent.auth.signOut();
 }
 // Staff are platform employees, never additional agent users.
 for(const [name,permissions] of [['finance',['finance.view','finance.confirm_receipt','finance.review_settlements','finance.confirm_settlement','finance.review_withdrawals','finance.confirm_payout']],['limited',['orders.view']]]){
  const account=accounts.users[name];
  await localSql(`INSERT INTO public.profiles(id,email,fullname,role,is_blocked) VALUES(${sqlLiteral(account.id)},${sqlLiteral(account.email)},'موظف تطوير اصطناعي','employee',false) ON CONFLICT(id) DO NOTHING;`);
  const enrolled=JSON.parse((await localSql(`SELECT to_json(EXISTS(SELECT 1 FROM oomniah_authority.subjects WHERE user_id=${sqlLiteral(account.id)}));`)).trim());
  if(!enrolled)await authority('enroll_staff',{user_id:account.id});
  const staff=await signInLocal(runtime,accounts,name,{enroll:true});
  let subject=await capabilities(staff);
  if(subject.status!=='active')await authority('set_status',{user_id:account.id,status:'active',expected_target_revision:subject.revision});
  for(const permission of permissions){
   subject=await capabilities(staff);
   if(!subject.permissions.some(grant=>grant.permission===permission))await authority('grant',{
    user_id:account.id,permission,scope_kind:'platform',expected_target_revision:subject.revision,
   });
  }
  await staff.auth.signOut();
 }
 // Keep one explicitly suspended synthetic account for owner access-control review.
 const suspended=accounts.users.suspended;
 const target=await rpc(owner,'oomniah_agent_review_v2',{p_action:'details',p_data:{application_id:suspended.applicationId}});
 if(target.state!=='suspended')await rpc(owner,'oomniah_agent_lifecycle_v2',{p_data:{
  application_id:suspended.applicationId,decision:'suspend',reason:'اختبار حساب موقوف اصطناعي',request_id:randomUUID(),
  expected_revision:target.review_revision,expected_authority_revision:target.agent_authority_revision,
 }});
 await localSql("INSERT INTO oomniah_development.installed(path,checksum) VALUES('synthetic-fixtures-v1','1'),('synthetic-financial-revision-v2','1'); NOTIFY pgrst, 'reload schema';");
 await owner.auth.signOut();
}
