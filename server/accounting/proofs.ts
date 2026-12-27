import {readBounded,validateDocument,digest,MAX_DOCUMENT_BYTES} from './fileSecurity.ts';
export const bucket='oomniah_financial_proofs';
export interface ProofDependencies {
 enabled:boolean;origin:string;
 authenticate(request:Request):Promise<{bearer:string;id:string;confirmed:boolean}>;
 userRpc(bearer:string,name:string,args:Record<string,unknown>):Promise<any>;
 serviceRpc(name:string,args:Record<string,unknown>):Promise<any>;
 storage:{upload(path:string,bytes:Uint8Array):Promise<void>;download(path:string):Promise<Uint8Array>;remove(path:string):Promise<void>;sign(path:string):Promise<string>};
}
export function createProofHandler(d:ProofDependencies){return async(req:Request)=>{
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':d.origin,'Access-Control-Allow-Headers':'authorization,content-type,x-account-id,x-request-id,x-authority-revision,x-proof-purpose,x-target-user','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin'};
 const reply=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(req.headers.get('Origin')&&req.headers.get('Origin')!==d.origin)return reply({error:'AC_ORIGIN_DENIED'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(!d.enabled)return reply({error:'AC_BACKEND_DISABLED'},503);
 if(req.method!=='POST')return reply({error:'AC_METHOD_DENIED'},405);
 try{
  const actor=await d.authenticate(req);if(!actor.confirmed)return reply({error:'AC_CONFIRMED_LOGIN_REQUIRED'},403);
  const path=new URL(req.url).pathname;
  if(path.endsWith('/finance/upload')){
   const revision=req.headers.get('x-authority-revision'),id=req.headers.get('x-request-id');
   const ticket=await d.userRpc(actor.bearer,'oomniah_finance_evidence_v1',{p_revision:revision,p_action:'prepare',p_id:id,p_input:{purpose:req.headers.get('x-proof-purpose'),target:req.headers.get('x-target-user')||null}});
   const bytes=await validateDocument(await readBounded(req,MAX_DOCUMENT_BYTES),req.headers.get('Content-Type')||''),sha=await digest(bytes);
   try{await d.storage.upload(ticket.path,bytes);}catch{const existing=await d.storage.download(ticket.path);if(await digest(existing)!==sha)throw Error('AC_PROOF_CONTENT_CONFLICT');}
   await d.serviceRpc('oomniah_finance_evidence_validated_v1',{p_id:ticket.id,p_sha256:sha,p_size:bytes.length});
   const saved=await d.userRpc(actor.bearer,'oomniah_finance_evidence_v1',{p_revision:revision,p_action:'finish',p_id:ticket.id,p_input:{}});return reply({id:saved.id},201);
  }
  if(path.endsWith('/finance/view')){const b=JSON.parse(new TextDecoder().decode(await readBounded(req,4096))),proof=await d.userRpc(actor.bearer,'oomniah_finance_evidence_v1',{p_revision:b.revision,p_action:'view',p_id:b.proof_id,p_input:{}});return reply({url:await d.storage.sign(proof.path),expires_in:30});}
  if(path.endsWith('/upload')){
   const account=req.headers.get('x-account-id'),id=req.headers.get('x-request-id'),revision=req.headers.get('x-authority-revision');
   const ticket=await d.userRpc(actor.bearer,'oomniah_accounting_proof_prepare_v2',{p_account:account,p_request:id,p_actor_revision:revision});
   const bytes=await validateDocument(await readBounded(req,MAX_DOCUMENT_BYTES),req.headers.get('Content-Type')||'');const sha=await digest(bytes);
   try{await d.storage.upload(ticket.path,bytes);}catch{
    const existing=await d.storage.download(ticket.path);if(await digest(existing)!==sha)throw Error('AC_PROOF_CONTENT_CONFLICT');
   }
   await d.serviceRpc('oomniah_accounting_file_validated_v2',{p_id:ticket.id,p_sha256:sha,p_size:bytes.length});
   // A lost response may follow a committed manifest. Never delete an object
   // on an ambiguous failure; retry the same ticket/content. Unbound private
   // objects require a separately reviewed retention/reconciliation job.
   const saved=await d.userRpc(actor.bearer,'oomniah_accounting_proof_finish_v2',{p_id:ticket.id,p_actor_revision:revision});return reply({id:saved},201);
  }
  if(path.endsWith('/view')){
   const b=JSON.parse(new TextDecoder().decode(await readBounded(req,4096)));
   const proof=await d.userRpc(actor.bearer,'oomniah_accounting_proof_access_v2',{p_proof:b.proof_id});
   return reply({url:await d.storage.sign(proof.path),expires_in:30});
  }return reply({error:'AC_NOT_FOUND'},404);
 }catch(e){const raw=e instanceof Error?e.message:'';return reply({error:/^(AC_|ACCOUNTING_|AUTHORITY_|FINANCE_|STAFF_)[A-Z0-9_]{2,80}$/.test(raw)?raw:'AC_REQUEST_FAILED'},400);}
};}
