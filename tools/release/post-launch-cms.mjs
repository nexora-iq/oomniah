const literal=value=>`'${value.replaceAll("'","''")}'`;
let source='';process.stdin.setEncoding('utf8');
for await(const chunk of process.stdin)source+=chunk;
const seed=JSON.parse(source);
const {content,accounts}=seed;
if(!content?.sections?.length||content.terms?.blocks?.length!==13||content.privacy?.blocks?.length!==11||
   content.editorial?.agentTerms?.approved!==true||content.editorial?.agentPrivacy?.approved!==true||
   !Array.isArray(accounts)||accounts.length!==4||accounts.some(account=>account.visible!==true)){
 throw Error('Use the published, approved OOMNIA website snapshot with its four official accounts');
}
const qr=3000; // Owner-approved catalog amount recorded in the handoff, previously missing in production.
console.log(`DO $publication$
DECLARE existing oomniah_website.editor; actor_id uuid; version_id uuid; account jsonb;
 baseline jsonb:=${literal(JSON.stringify(content))}::jsonb;
 channels constant jsonb:=${literal(JSON.stringify(accounts))}::jsonb;
BEGIN
 SELECT * INTO STRICT existing FROM oomniah_website.editor WHERE singleton FOR UPDATE;
 IF existing.published IS NULL AND existing.draft IS NULL THEN
  SELECT user_id INTO STRICT actor_id FROM oomniah_authority.owners WHERE oomniah_authority.is_owner(user_id);
  -- Restore the text without creating or changing any production agency contract.
  IF NOT EXISTS(SELECT FROM oomniah_agents.policy p WHERE p.approved AND
   p.terms_version=baseline#>>'{editorial,agentTerms,version}' AND p.privacy_version=baseline#>>'{editorial,agentPrivacy,version}') THEN
   baseline:=jsonb_set(jsonb_set(baseline,'{editorial,agentTerms,approved}','false'),'{editorial,agentPrivacy,approved}','false');
  END IF;
  PERFORM oomniah_website.validate(baseline);
  IF EXISTS(SELECT FROM oomniah_website.images(baseline) i(id) WHERE NOT EXISTS(SELECT FROM oomniah_website.assets a WHERE a.id=i.id)) THEN
   RAISE EXCEPTION 'POST_LAUNCH_MISSING_APPROVED_ASSET';
  END IF;
  IF NOT EXISTS(SELECT FROM oomniah_website.accounts) THEN
   FOR account IN SELECT value FROM jsonb_array_elements(channels) LOOP
    INSERT INTO oomniah_website.accounts(id,platform,label,href,normalized,visible,sort)
    VALUES((account->>'id')::uuid,account->>'platform',account->>'label',account->>'href',account->>'normalized',true,(account->>'sort')::bigint);
   END LOOP;
  END IF;
  INSERT INTO oomniah_website.versions(content,actor) VALUES(baseline,actor_id) RETURNING id INTO version_id;
  INSERT INTO oomniah_website.version_accounts SELECT version_id,id,platform,label,href,visible,sort FROM oomniah_website.accounts;
  INSERT INTO oomniah_website.asset_refs SELECT id,version_id FROM oomniah_website.images(baseline) id;
  UPDATE oomniah_website.editor SET draft=baseline,published=version_id,edited_at=clock_timestamp(),actor=actor_id,revision=revision+1 WHERE singleton;
  INSERT INTO oomniah_audit.events(source,source_key,event,occurred_at,actor_id,actor_role,entity_type,entity_id,result,after_values,historical)
  VALUES('post_launch_01',version_id::text,'website.publish',clock_timestamp(),actor_id,'owner','website',version_id,'success','{"reason":"restore_approved_publication"}',false);
 ELSIF existing.published IS NULL THEN RAISE EXCEPTION 'POST_LAUNCH_UNPUBLISHED_DRAFT_EXISTS';
 END IF;
 IF NOT EXISTS(SELECT FROM oomniah_accounting.price_catalog WHERE sku='qr') THEN
  INSERT INTO oomniah_accounting.price_catalog(sku,kind,unit_iqd,active) VALUES('qr','qr',${qr},true);
 END IF;
END $publication$;`);
