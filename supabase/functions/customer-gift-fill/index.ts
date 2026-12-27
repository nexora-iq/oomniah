import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import {createFillHandler} from '../../../server/gift-issuance/customerFill.ts';
import {fillDependencies} from '../../../server/gift-issuance/customerFillSupabase.ts';
Deno.serve(request=>createFillHandler(fillDependencies(hostedRequestEnv(request,key=>Deno.env.get(key),'ISSUANCE_WEB_ORIGIN')))(request));
