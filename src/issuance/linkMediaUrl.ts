const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isLinkMediaId=(value:unknown):value is string=>typeof value==='string'&&uuid.test(value);
export const linkMaintenanceEnabled=import.meta.env?.VITE_LINK_MAINTENANCE_V1==='true';

export function linkMediaEndpoint() {
 const endpoint=new URL(import.meta.env?.VITE_LINK_MEDIA_API||'/functions/v1/gift-link-media',location.origin);
 if(endpoint.username||endpoint.password||endpoint.hash||endpoint.search||
  (endpoint.origin!==location.origin&&(endpoint.protocol!=='https:'||!/^[a-z]{20}\.supabase\.co$/.test(endpoint.hostname)||endpoint.hostname==='oqrjziudqmjkvgxydwwc.supabase.co')))
  throw Error('عنوان خدمة وسائط الرابط غير معتمد.');
 return endpoint.href.replace(/\/$/,'');
}

export function linkMediaUrl(short:string,id:string,kind:'photo'|'song') {
 return linkMediaEndpoint()+(kind==='song'?'/read.mp3':'/read')+'?'+new URLSearchParams({short,id});
}
