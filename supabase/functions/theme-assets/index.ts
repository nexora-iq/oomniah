import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import {createSupabaseThemeAssetHandler} from '../../../server/theme-management/supabaseAssets.ts';

Deno.serve(request=>createSupabaseThemeAssetHandler(hostedRequestEnv(request,key=>Deno.env.get(key),'THEME_ASSETS_WEB_ORIGIN'))(request));
