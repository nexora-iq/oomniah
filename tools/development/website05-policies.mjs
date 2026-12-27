import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {apiOrigin,requireLocalUrl} from './paths.mjs';
import {signInLocal} from './accounts.mjs';
import {localSql} from './stack.mjs';
import {sqlLiteral as literal} from './migrations.mjs';

const keys=['terms','privacy','agentTerms','agentPrivacy'];
const counts=[13,11,15,12];
export const agentDrafts={agentTerms:'website05-agent-terms-v1',agentPrivacy:'website05-agent-privacy-v1'};
export const agreement='website05-agency-v1';
const agreementText='تخضع الوكالة لشروط وأحكام وكلاء أمنية وسياسة خصوصية وكلاء أمنية المرتبطتين بهذه الاتفاقية. يعمل الوكيل وفق النظام المالي والنسبة المحددين في دعوته، وتُستكمل إجراءات التحقق والمراجعة قبل الاعتماد.';

export function finalPolicies(source){
 const docs=parsePolicies(source),goal=docs.agentTerms.blocks[5];
 assert.ok(goal.title.startsWith('6.'));
 const revisions=[
  ['عشر مبيعات مؤهلة','أربع مبيعات مؤهلة'],
  ['في حال تعذر تحقيق الهدف لوجود عذر، يستطيع الوكيل تقديمه إلى إدارة أمنية للنظر في إعفائه من هدف ذلك الشهر.',
   'يُعفى الوكيل من الهدف في شهر الانضمام. ويجوز لمالك أمنية إعفاء الوكيل من الهدف لأي شهر من مدة وكالته.'],
  ['إذا لم يحقق الوكيل الهدف ولم يحصل على إعفاء معتمد، يتم تعطيل حسابه.',
   'إذا لم يحقق الوكيل الهدف دون إعفاء معتمد، تظهر الحالة للمالك للمراجعة واتخاذ قرار تعطيل الحساب.'],
  ['لا يؤدي الإعفاء أو تعطيل الحساب إلى إلغاء الأرباح المستحقة أو حذف سجلات المبيعات السابقة.',
   'لا يؤدي الإعفاء أو تعطيل الحساب إلى إلغاء الأرباح المستحقة أو حذف سجلات المبيعات أو تعطيل روابط هدايا الزبائن السابقة.'],
 ];
 for(const [before,after] of revisions){assert.ok(goal.body.includes(before));goal.body=goal.body.replace(before,after);}
 return docs;
}

export function parsePolicies(source){
 const text=source.replace(/^\uFEFF/,'').replaceAll('\r\n','\n');
 const parts=text.split(/^# الوثيقة \d+ — /m).slice(1);
 assert.equal(parts.length,keys.length,'Expected all four WEBSITE-05 documents');
 return Object.fromEntries(parts.map((part,index)=>{
  const [title,...lines]=part.replace(/\n---\s*$/,'').trimEnd().split('\n');
  const [intro,...sections]=lines.join('\n').trim().split(/^## /m);
  assert.equal(sections.length,counts[index],'Unexpected number of policy sections');
  const blocks=sections.map((block,i)=>{
   const line=block.indexOf('\n');
   const heading=block.slice(0,line),body=block.slice(line+1).trim();
   assert.ok(heading.startsWith((i+1)+'. ')&&body,'Invalid policy section');
   return {title:heading,body};
  });
  return [keys[index],{title,description:intro.trim(),date:'',blocks}];
 }));
}

const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function body(page){
 return {title:page?.title,description:page?.description,blocks:page?.blocks?.map(({title,body})=>({title,body}))};
}
function pick(content){
 return {terms:content?.terms,privacy:content?.privacy,agentTerms:content?.editorial?.agentTerms,agentPrivacy:content?.editorial?.agentPrivacy};
}

export async function saveLocalPolicies(path){
 const docs=parsePolicies(await readFile(path,'utf8'));
 const runtime=JSON.parse(await readFile('.local-development/runtime.json','utf8'));
 assert.equal(requireLocalUrl(runtime.apiUrl,54321),apiOrigin);
 const accounts=JSON.parse(await readFile('.local-development/accounts.json','utf8'));
 const owner=await signInLocal(runtime,accounts,'owner');
 const rpc=async (name,args)=>{
  const {data,error}=await owner.rpc(name,args);
  if(error)throw Error(name+': '+error.code+' '+error.message);
  return data;
 };
 const authority=await rpc('oomniah_capabilities_v2');
 assert.equal(authority.owner,true);
 const before=await rpc('oomniah_website_workspace_v1',{p_revision:authority.revision});
 assert.ok(before.permissions.policies&&before.permissions.publish);
 const old=pick(before.content),values={};
 const today=(await localSql("SELECT (clock_timestamp() AT TIME ZONE 'Asia/Baghdad')::date;")).trim();
 assert.match(today,/^\d{4}-\d{2}-\d{2}$/);
 for(const key of keys){
  const equalText=same(body(docs[key]),body(old[key]));
  const version=agentDrafts[key];
  if(equalText&&old[key]?.date&&(!version||old[key]?.version===version&&old[key]?.approved===false))continue;
  if(version&&old[key]?.approved)throw Error('An approved agent document is present; preserve it for separate review');
  values[key]=version?{...docs[key],version,date:today,approved:false}:docs[key];
 }
 if(!Object.keys(values).length){console.log('WEBSITE-05 documents already match locally');return;}
 const subject=args=>rpc('oomniah_website_save_v1',{
  p_revision:authority.revision,p_expected:before.revision,p_section:'policies',p_request:randomUUID(),p_value:values,...args,
 });
 const preview=await subject({p_action:'preview'});
 for(const key of keys)assert.deepEqual(body(pick(preview.content)[key]),body(docs[key]));
 const receipt=await subject({p_action:'save'});
 for(const key of keys)assert.deepEqual(body(pick(receipt.content)[key]),body(docs[key]));
 for(const key of keys)assert.equal(pick(receipt.content)[key].date,today);
 console.log('WEBSITE-05 saved through the authenticated CMS: '+keys.length+' documents, update date '+today);
}

export async function approveLocalPolicies(path){
 const docs=finalPolicies(await readFile(path,'utf8'));
 const runtime=JSON.parse(await readFile('.local-development/runtime.json','utf8'));
 assert.equal(requireLocalUrl(runtime.apiUrl,54321),apiOrigin);
 const accounts=JSON.parse(await readFile('.local-development/accounts.json','utf8'));
 const owner=await signInLocal(runtime,accounts,'owner');
 const capabilities=await owner.rpc('oomniah_capabilities_v2');
 assert.ifError(capabilities.error);assert.equal(capabilities.data.owner,true);
 const workspace=await owner.rpc('oomniah_website_workspace_v1',{p_revision:capabilities.data.revision});
 assert.ifError(workspace.error);assert.ok(workspace.data.permissions.policies&&workspace.data.permissions.publish);
 const current=pick(workspace.data.content),values={};
 for(const key of ['agentTerms','agentPrivacy']){
  assert.equal(current[key]?.version,agentDrafts[key]);
  if(current[key].approved)assert.deepEqual(body(current[key]),body(docs[key]));
  else values[key]=docs[key];
 }
 for(const key of ['terms','privacy'])assert.deepEqual(body(current[key]),body(docs[key]));
 if(!Object.keys(values).length){console.log('WEBSITE-05 agreement already published locally');return;}
 assert.equal(Object.keys(values).length,2,'Partial policy publication requires review');
 const session=(await owner.auth.getSession()).data.session;
 assert.ok(session);
 const claims=Buffer.from(session.access_token.split('.')[1],'base64url').toString('utf8');
 const sql=`
BEGIN;
SELECT set_config('request.jwt.claims',${literal(claims)},true) IS NOT NULL;
DO $approve$
DECLARE
 actor uuid:=auth.uid(); old_policy oomniah_agents.policy;
 docs jsonb:=${literal(JSON.stringify(values))}::jsonb;
 today text:=to_char(clock_timestamp() AT TIME ZONE 'Asia/Baghdad','YYYY-MM-DD');
BEGIN
 PERFORM oomniah_treasury.founder_context(${literal(capabilities.data.revision)}::bigint);
 IF NOT EXISTS(SELECT FROM oomniah_development.installed WHERE path LIKE '%/308_agent_legal_and_goal_review.candidate.sql')
  OR EXISTS(SELECT FROM oomniah_agents.policy WHERE version=${literal(agreement)} OR terms_version=${literal(agentDrafts.agentTerms)} OR privacy_version=${literal(agentDrafts.agentPrivacy)})
 THEN RAISE EXCEPTION 'WEBSITE05_LOCAL_AGREEMENT_PRECONDITION';END IF;
 SELECT * INTO STRICT old_policy FROM oomniah_agents.policy WHERE version='agent-draft-v1' AND approved AND financial_contract_version IS NOT NULL;
 INSERT INTO oomniah_agents.policy(version,approved,terms_version,privacy_version,guardian_legal_approved,financial_contract_version,draft_text,website_legal_required)
 VALUES(${literal(agreement)},true,${literal(agentDrafts.agentTerms)},${literal(agentDrafts.agentPrivacy)},false,old_policy.financial_contract_version,${literal(agreementText)},true);
 docs:=jsonb_build_object(
  'agentTerms',docs->'agentTerms'||jsonb_build_object('approved',true,'version',${literal(agentDrafts.agentTerms)},'date',today),
  'agentPrivacy',docs->'agentPrivacy'||jsonb_build_object('approved',true,'version',${literal(agentDrafts.agentPrivacy)},'date',today));
 PERFORM public.oomniah_website_save_v1(${literal(capabilities.data.revision)}::bigint,gen_random_uuid(),${literal(workspace.data.revision)}::bigint,'policies','save',docs);
 IF public.oomniah_website_agent_legal_v1('terms',${literal(agentDrafts.agentTerms)}) IS NULL
  OR public.oomniah_website_agent_legal_v1('privacy',${literal(agentDrafts.agentPrivacy)}) IS NULL THEN
  RAISE EXCEPTION 'WEBSITE05_PUBLIC_EDITION_NOT_FOUND';
 END IF;
 INSERT INTO oomniah_audit.events(source,source_key,event,occurred_at,actor_id,actor_role,entity_type,entity_key,result,after_values,historical)
 VALUES('website05_agreement',${literal(agreement)},'website.agency_agreement_approved',clock_timestamp(),actor,'owner','website',${literal(agreement)},'success',
 jsonb_build_object('agreement',${literal(agreement)},'terms',${literal(agentDrafts.agentTerms)},'privacy',${literal(agentDrafts.agentPrivacy)}),false);
END $approve$;
COMMIT;
`;
 try{await localSql(sql);}
 catch(error){throw Error('Local agreement transaction failed: '+(error.stderr?.match(/ERROR: +([^\r\n]+)/)?.[1]??'unknown error'));}
 console.log('WEBSITE-05 local agreement and both matched editions saved atomically');
}

const path=process.argv[2];
if(path&&process.argv[1]?.endsWith('website05-policies.mjs')){
 if(process.argv.includes('--approve-final'))await approveLocalPolicies(path);
 else await saveLocalPolicies(path);
}

