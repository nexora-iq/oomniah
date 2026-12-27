import {loadEnv} from 'vite';

// Build previews only against the explicitly approved, isolated backend.
const env={...loadEnv('production',process.cwd(),''),...process.env};
const approved=env.OOMNIAH_REVIEW_SUPABASE_ORIGIN;
const production='https://oqrjziudqmjkvgxydwwc.supabase.co';
const canonicalHost='oomniah.netlify.app';
function reviewTarget({approved,production,client,website,deploy,authentication,otherOrigins=[]}){
 const origin=value=>{try{const url=new URL(value);return value===url.origin&&url.protocol==='https:'?value:undefined;}catch{return undefined;}};
 const supabase=value=>/^https:\/\/[a-z]{20}\.supabase\.co$/.test(value??'');
 return supabase(approved)&&supabase(production)&&approved!==production&&origin(client)===approved&&
  (website===undefined||origin(website)===approved)&&origin(deploy)&&new URL(deploy).hostname!==canonicalHost&&
  (!authentication||authentication===approved+'/functions/v1/authentication')&&otherOrigins.every(value=>value===approved||value===deploy);
}
const otherOrigins=Object.entries(env).filter(([name,value])=>
 name.startsWith('VITE_')&&/(?:API|SUPABASE|UPLOAD|GATEWAY|STORAGE|ORIGIN|ENDPOINT)/.test(name)&&/^https?:/i.test(value??'')
).map(([,value])=>{try{return new URL(value).origin;}catch{return null;}});
const clientSecrets=Object.keys(env).some(name=>name.startsWith('VITE_')&&/(?:SERVICE_ROLE|SECRET|PASSWORD|PRIVATE_KEY)/.test(name)&&env[name]);
if(!reviewTarget({approved,production,client:env.VITE_SUPABASE_URL,website:env.WEBSITE_CMS_PUBLIC_API,deploy:env.DEPLOY_PRIME_URL,authentication:env.VITE_AUTHENTICATION_API_URL,otherOrigins})||
   clientSecrets||env.OOMNIAH_REVIEW_SITE_ORIGIN!==env.DEPLOY_PRIME_URL||env.VITE_LOCAL_INTEGRATION_TEST==='1'||env.VITE_GA4_ENABLED==='true'){
 console.error('Preview refused: configure the isolated Supabase and review domains, disable integration-test mode and analytics.');
 process.exitCode=1;
}
