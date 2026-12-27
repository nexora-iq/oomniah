import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import {createSuggestionHandler,suggestionDependencies} from '../../../server/website-cms/suggestions.ts';

Deno.serve(request=>createSuggestionHandler(suggestionDependencies(hostedRequestEnv(request,key=>Deno.env.get(key),'SUGGESTIONS_WEB_ORIGIN')))(request));

