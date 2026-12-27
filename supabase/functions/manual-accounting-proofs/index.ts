import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import{createProofHandler}from '../../../server/accounting/proofs.ts';
import{proofDependencies}from '../../../server/accounting/supabaseProofs.ts';
Deno.serve(request=>createProofHandler(proofDependencies(hostedRequestEnv(request,key=>Deno.env.get(key),'ACCOUNTING_WEB_ORIGIN')))(request));
