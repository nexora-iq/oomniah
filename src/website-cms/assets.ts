const idPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function assetEndpoint(){
 let url:URL;
 try{url=new URL(import.meta.env.VITE_WEBSITE_ASSETS_API||'/functions/v1/website-assets',window.location.origin);}
 catch{return null;}
 if(url.username||url.password||url.search||url.hash||url.origin!==location.origin&&
  (!/^https:\/\/[a-z]{20}\.supabase\.co$/.test(url.origin)||url.hostname==='oqrjziudqmjkvgxydwwc.supabase.co'))return null;
 return url.href.replace(/\/$/,'');
}
export function assetUrl(id:string,kind:'image'|'video'='image'){
 const endpoint=idPattern.test(id)&&assetEndpoint();
 return endpoint?endpoint+'/'+kind+'?'+new URLSearchParams({id}):undefined;
}
