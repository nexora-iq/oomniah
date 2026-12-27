export interface MediaDependencies{enabled:boolean;origin:string;authorize(req:Request,slug:string):Promise<{id:string}>;upload(path:string,bytes:Uint8Array):Promise<string>}
export function createMediaHandler(d:MediaDependencies){return async(req:Request)=>{
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Access-Control-Allow-Origin':d.origin,'Access-Control-Allow-Headers':'authorization,content-type,x-pos-slug,x-request-id,x-file-name','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin'};
 const reply=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers});
 if(req.headers.get('Origin')!==d.origin)return reply({error:'MEDIA_ORIGIN_DENIED'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 return reply({error:'MUSIC_LIBRARY_REQUIRED'},410);
};}
