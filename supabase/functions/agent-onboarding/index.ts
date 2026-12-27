import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import { createAgentHandler } from '../../../server/agent-onboarding/handler.ts';
import { supabaseDependencies } from '../../../server/agent-onboarding/supabaseAdapter.ts';
// No environment secrets are loaded by frontend code. No deployment was performed.
Deno.serve(request=>createAgentHandler(supabaseDependencies(hostedRequestEnv(request,key=>Deno.env.get(key),'ONBOARDING_WEB_ORIGIN')))(request));
