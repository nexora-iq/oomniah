import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import {createMusicHandler} from '../../../server/music/handler.ts';
Deno.serve(request=>createMusicHandler(hostedRequestEnv(request,key=>Deno.env.get(key),'ISSUANCE_WEB_ORIGIN'))(request));
