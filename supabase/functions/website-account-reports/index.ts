import {hostedRequestEnv} from '../../../server/runtime/hostedOrigins.ts';
import {createAccountReportHandler,accountReportDependencies} from '../../../server/website-cms/accountReports.ts';

Deno.serve(request=>createAccountReportHandler(accountReportDependencies(hostedRequestEnv(request,key=>Deno.env.get(key),'ACCOUNT_REPORTS_WEB_ORIGIN')))(request));
