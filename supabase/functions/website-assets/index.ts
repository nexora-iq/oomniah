import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import {createSupabaseWebsiteAssetHandler} from '../../../server/website-cms/supabaseAssets.ts';

Deno.serve(request=>createSupabaseWebsiteAssetHandler(hostedRequestEnv(request,key=>Deno.env.get(key),'WEBSITE_ASSETS_WEB_ORIGIN'))(request));
