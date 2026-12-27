const reported=new Set<string>();
const correlation=()=>globalThis.crypto?.randomUUID?.()??'unavailable';
let trace:string|undefined;

export function reportRecipientIssue(stage:'read'|'opening'|'assets'|'audio',kind:'network'|'response'|'module'|'markup'|'style'|'assets'|'fonts'|'audio'|'activation',status?:number,sceneReady?:boolean,audioState?:string){
 const key=[stage,kind,status].join(':');
 if(reported.has(key)||reported.size>=6)return;
 reported.add(key);
 const agent=navigator.userAgent;
 const browser=/Edg\//.test(agent)?'edge':/Firefox\//.test(agent)?'firefox':/Chrome\/|CriOS\//.test(agent)?'chrome':/Safari\//.test(agent)?'safari':'other';
 trace??=correlation();
 void fetch('/functions/v1/recipient-diagnostics',{method:'POST',headers:{'Content-Type':'application/json'},
  credentials:'omit',cache:'no-store',referrerPolicy:'strict-origin',keepalive:true,body:JSON.stringify({stage,kind,status,sceneReady,audioState,browser,trace})}).catch(()=>{});
}
