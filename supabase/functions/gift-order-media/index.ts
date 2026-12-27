import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import{createMediaHandler}from'../../../server/gift-issuance/media.ts';
import{mediaDependencies}from'../../../server/gift-issuance/mediaSupabase.ts';
Deno.serve(request=>createMediaHandler(mediaDependencies(hostedRequestEnv(request,key=>Deno.env.get(key),'ISSUANCE_WEB_ORIGIN')))(request));
