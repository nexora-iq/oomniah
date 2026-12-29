import type {Plugin} from 'vite';
import {localR2Environment} from './r2-env.mjs';
import {servePublicR2} from './r2-public-proxy.ts';

export function localGatewayPlugin():Plugin{
 return {name:'oomniah-local-gateway',apply:'serve',configureServer(server){
  // Also protects /@fs and source requests independently of Vite's fs.deny.
  server.middlewares.use(async(req,res,next)=>{
   let path:string;
   try{
    path=(req.url||'/').split('?')[0];
    for(let i=0;i<3;i++){
     const decoded=decodeURIComponent(path);if(decoded===path)break;path=decoded;
    }
    path=path.replaceAll('\\','/');
   }
   catch{res.statusCode=400;res.end();return;}
   if(/(^|\/)(\.local-development|server)(\/|$)/i.test(path)||/(^|\/)\.env($|\.)/i.test(path)){
    res.statusCode=403;res.end('Private development resource');return;
   }
   if(!path.startsWith('/functions/v1/')){
    if(!await servePublicR2(req,res,path))next();
    return;
   }
   if(process.env.OOMNIAH_LOCAL_READY!=='1'){
    res.statusCode=503;res.end('Start the complete local environment with npm run dev');return;
   }
   const socketHost=req.headers.host;
   if(socketHost!=='127.0.0.1:5173'&&socketHost!=='localhost:5173'){
    res.statusCode=403;res.end();return;
   }
   try{
    const chunks:Buffer[]=[];let size=0;
    for await(const chunk of req){
     const bytes=Buffer.from(chunk);size+=bytes.length;
     if(size>24*1024*1024){res.statusCode=413;res.end();return;}
     chunks.push(bytes);
    }
    const headers=new Headers();
    for(const [key,value] of Object.entries(req.headers))if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(','):value);
    headers.set('x-oomniah-auth-peer',req.socket.remoteAddress??'unknown');
    const method=req.method||'GET';
    const request=new Request('http://'+socketHost+req.url,{method,headers,
     body:method==='GET'||method==='HEAD'?undefined:Buffer.concat(chunks)});
    const module=await server.ssrLoadModule('/server/development/gateway.ts');
    const r2=/^\/functions\/v1\/(music-library|gift-link-media|customer-gift-fill|customer-gift-edit)\//.test(path)?localR2Environment():{};
    const handler=module.createLocalGateway((name:string)=>name.startsWith('R2_')?r2[name]:process.env[name]);
    const response:Response=await handler(request);
    res.statusCode=response.status;
    response.headers.forEach((value,key)=>res.setHeader(key,value));
    res.end(Buffer.from(await response.arrayBuffer()));
   }catch{
    // Never log request URLs, bearer tokens, SQL messages or customer bodies.
    res.statusCode=502;res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify({error:'LOCAL_GATEWAY_UNAVAILABLE'}));
    console.error('Local gateway failed; inspect its targeted test without logging credentials.');
   }
  });
 }};
}
