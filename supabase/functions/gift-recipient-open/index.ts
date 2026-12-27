import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import{createOpenHandler}from'../../../server/gift-issuance/open.ts';
import{openDependencies}from'../../../server/gift-issuance/supabase.ts';
Deno.serve(request=>createOpenHandler(openDependencies(hostedRequestEnv(request,key=>Deno.env.get(key),'ISSUANCE_WEB_ORIGIN')))(request));
