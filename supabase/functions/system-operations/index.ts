import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import { createSystemHandler } from '../../../server/system/handler.ts';

Deno.serve(request=>createSystemHandler(hostedRequestEnv(request,key=>Deno.env.get(key),'AUTH_WEB_ORIGIN'))(request));
