import {createReportExportHandler} from '../reports/export.ts';
import {createSystemHandler} from '../system/handler.ts';
import {localPushConfig} from './push.ts';
import {createAgentHandler} from '../agent-onboarding/handler.ts';
import {localOnboardingDependencies} from './onboarding.ts';
import {createProofHandler} from '../accounting/proofs.ts';
import {proofDependencies} from '../accounting/supabaseProofs.ts';
import {createOpenHandler} from '../gift-issuance/open.ts';
import {openDependencies} from '../gift-issuance/supabase.ts';
import {createMediaHandler} from '../gift-issuance/media.ts';
import {mediaDependencies} from '../gift-issuance/mediaSupabase.ts';
import {createLinkMediaHandler} from '../gift-issuance/linkMedia.ts';
import {linkMediaDependencies} from '../gift-issuance/linkMediaSupabase.ts';
import {createFillHandler} from '../gift-issuance/customerFill.ts';
import {fillDependencies} from '../gift-issuance/customerFillSupabase.ts';
import {createCustomerEditHandler} from '../gift-issuance/customerEdit.ts';
import {createCampaignMediaHandler} from '../communications/media.ts';
import {campaignMediaDependencies} from '../communications/supabaseMedia.ts';
import {createSupabaseThemeAssetHandler} from '../theme-management/supabaseAssets.ts';
import {createSupabaseWebsiteAssetHandler} from '../website-cms/supabaseAssets.ts';
import {authenticationService} from '../authentication/service.ts';
import {createAuthenticationHandler} from '../authentication/handler.ts';
import {brevoMailer} from '../authentication/mail.ts';
import {localAuthMail} from './auth-mail.ts';
import {createSuggestionHandler,suggestionDependencies} from '../website-cms/suggestions.ts';
import {createAccountReportHandler,accountReportDependencies} from '../website-cms/accountReports.ts';
import {createMusicHandler} from '../music/handler.ts';

/** Node transport only. All operations use the existing authenticated handlers. */
export function createLocalGateway(env:(key:string)=>string|undefined){
 const handlers:Record<string,(request:Request)=>Promise<Response>>={
  'system-operations':createSystemHandler(env),
  'admin-report-export':createReportExportHandler(env),
  'push-config':async()=>localPushConfig(env),
  'authentication':createAuthenticationHandler(authenticationService(env,localAuthMail(env,brevoMailer(env('BREVO_API_KEY')??'',env('AUTH_EMAIL_BRAND_ORIGIN')??env('AUTH_WEB_ORIGIN')),true)),env('AUTH_WEB_ORIGIN')??'http://127.0.0.1:5173',request=>request.headers.get('x-oomniah-auth-peer')??'local-unknown'),
  'agent-onboarding':createAgentHandler(localOnboardingDependencies(env)),
  'manual-accounting-proofs':createProofHandler(proofDependencies(env)),
  'gift-recipient-open':createOpenHandler(openDependencies(env)),
  'gift-order-media':createMediaHandler(mediaDependencies(env)),
  'gift-link-media':createLinkMediaHandler(linkMediaDependencies(env)),
  'customer-gift-fill':createFillHandler(fillDependencies(env)),
  'customer-gift-edit':createCustomerEditHandler(env),
  'campaign-media':createCampaignMediaHandler(campaignMediaDependencies(env)),
  'theme-assets':createSupabaseThemeAssetHandler(env),
  'website-assets':createSupabaseWebsiteAssetHandler(env),
  'website-suggestions':createSuggestionHandler(suggestionDependencies(env,true)),
  'website-account-reports':createAccountReportHandler(accountReportDependencies(env,true)),
  'music-library':createMusicHandler(env),
 };
 return async(request:Request)=>{
  const name=new URL(request.url).pathname.split('/')[3];
  const handler=handlers[name];
  return handler?handler(request):Response.json({error:'LOCAL_FUNCTION_NOT_FOUND'},{status:404});
 };
}
