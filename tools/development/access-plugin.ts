import type {Plugin} from 'vite';
import {createDeveloperAccessHandler} from '../../server/development/access.ts';

/** Absent from build/preview; never modifies the production App/router. */
export function developerAccessPlugin():Plugin{
 let development=false;
 return {name:'oomniah-developer-access',apply:'serve',
  configResolved(config){development=config.mode==='development';},
  transformIndexHtml:{order:'pre',handler(html,context){
   if(!development||process.env.OOMNIAH_LOCAL_READY!=='1')return html;
   const page=(context.originalUrl??context.path).split('?')[0];
   if(page==='/__preview/agent')return {html:html.replace(/<script\s+type="module"\s+src="\/src\/main\.tsx"><\/script>/,''),tags:[{tag:'script',attrs:{type:'module',src:'/src/development/agent-preview/entry.tsx'},injectTo:'body'}]};
   if(page!=='/__developer')return html;
   html=html.replace(/<script\s+type="module"\s+src="\/src\/main\.tsx"><\/script>/,'');
   return {html,tags:[{tag:'script',attrs:{type:'module',src:'/src/development/access-entry.tsx'},injectTo:'body'}]};
  }},
  configureServer(server){
   if(!development)return;
   const handle=createDeveloperAccessHandler();
   server.middlewares.use(async(req,res,next)=>{
    const path=(req.url??'/').split('?')[0];
    if(path==='/__developer'||path==='/__preview/agent'){
     if(req.headers.host!=='127.0.0.1:5173'||process.env.OOMNIAH_LOCAL_READY!=='1'){
      res.statusCode=404;res.end();return;
     }
     res.setHeader('Content-Security-Policy',"frame-ancestors 'none'");res.setHeader('X-Robots-Tag','noindex, nofollow');
     res.setHeader('Cache-Control','no-store');
     if(path==='/__preview/agent')res.setHeader('Content-Security-Policy',"frame-ancestors 'none'; connect-src 'self' ws://127.0.0.1:5173; form-action 'none'");
    }
    if(!path.startsWith('/__local-access/')){next();return;}
    // Vite's general CORS middleware may allow local origins for source files;
    // this sensitive endpoint deliberately has no cross-origin sharing at all.
    res.removeHeader('Access-Control-Allow-Origin');res.removeHeader('Access-Control-Allow-Credentials');
    try{
     // Validate Host before constructing a URL. Do not trust forwarded headers.
     if(req.headers.host!=='127.0.0.1:5173'){res.statusCode=403;res.end();return;}
     const headers=new Headers();for(const [key,value] of Object.entries(req.headers))if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(','):value);
     const method=req.method??'GET';
     // The handler enforces a 256-byte body limit while streaming.
     const request=new Request('http://127.0.0.1:5173'+req.url,{method,headers,
      ...(method!=='GET'&&method!=='HEAD'?{body:req as unknown as ReadableStream,duplex:'half'}:{})});
     const response=await handle(request,req.socket.remoteAddress);
     res.statusCode=response.status;response.headers.forEach((value,key)=>res.setHeader(key,value));
     res.end(Buffer.from(await response.arrayBuffer()));
    }catch{res.statusCode=503;res.end('{"error":"LOCAL_ACCESS_UNAVAILABLE"}');}
   });
  },
 };
}
