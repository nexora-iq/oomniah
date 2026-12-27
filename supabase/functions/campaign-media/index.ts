import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import {createCampaignMediaHandler} from '../../../server/communications/media.ts';
import {campaignMediaDependencies} from '../../../server/communications/supabaseMedia.ts';
Deno.serve(request=>createCampaignMediaHandler(campaignMediaDependencies(hostedRequestEnv(request,key=>Deno.env.get(key),'CAMPAIGN_WEB_ORIGIN')))(request));
