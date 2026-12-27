import {createReportExportHandler} from '../../server/reports/export.ts';
import {gatewayTargetAllowed} from '../../server/runtime/target.ts';
import {productionSiteOrigin} from '../../src/routing/production.ts';

const env=(key:string)=>process.env[key];
const unavailable=(status:number)=>Response.json({error:'GATEWAY_UNAVAILABLE'},{status,headers:{'Cache-Control':'private, no-store'}});

export default function handleProductionOperations(request:Request){
 const route=new URL(request.url);
 const configured=env('OOMNIAH_PRODUCTION_GATEWAY');
 if(route.origin!==productionSiteOrigin||(configured!==undefined&&configured!=='enabled')||
   env('OOMNIAH_RECIPIENT_CONTINUITY')==='enabled'||!gatewayTargetAllowed(env,'AUTH'))return unavailable(503);
 const origin=request.headers.get('Origin');
 if((origin&&origin!==productionSiteOrigin)||request.headers.get('Sec-Fetch-Site')==='cross-site'||
   (request.method==='POST'&&origin!==productionSiteOrigin))return unavailable(403);
 if(route.pathname==='/functions/v1/admin-report-export')return createReportExportHandler(env)(request);
 return unavailable(404);
}

export const config={path:'/functions/v1/admin-report-export'};
