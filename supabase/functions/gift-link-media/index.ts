import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import {createLinkMediaHandler} from '../../../server/gift-issuance/linkMedia.ts';
import {linkMediaDependencies} from '../../../server/gift-issuance/linkMediaSupabase.ts';
Deno.serve(request=>createLinkMediaHandler(linkMediaDependencies(hostedRequestEnv(request,key=>Deno.env.get(key),'ISSUANCE_WEB_ORIGIN')))(request));
