import {isGiftPublicToken} from '../../src/issuance/giftToken.ts';
import{readBounded}from'../accounting/fileSecurity.ts';
export interface OpenDependencies{enabled:boolean;origin:string;signingSecret:string;activate(shortId:string,requestId:string):Promise<unknown>}
const encoder=new TextEncoder();
const requestId=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const encode=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const decode=(s:string)=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
export function createOpenHandler(d:OpenDependencies){return async(req:Request)=>{
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Access-Control-Allow-Origin':d.origin,'Access-Control-Allow-Headers':'content-type','Access-Control-Allow-Methods':'POST,OPTIONS','Vary':'Origin'};
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(req.headers.get('Origin')!==d.origin)return reply({error:'OPEN_ORIGIN_DENIED'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(!d.enabled||d.signingSecret.length<32)return reply({error:'OPEN_DISABLED'},503);
 if(req.method!=='POST')return reply({error:'OPEN_POST_REQUIRED'},405);
 if(/bot\b|crawler|spider|facebookexternalhit|slackbot|discordbot|preview/i.test(req.headers.get('User-Agent')||''))return reply({error:'OPEN_CRAWLER_DENIED'},403);
 try{
  const body=JSON.parse(new TextDecoder().decode(await readBounded(req,4096)));
  const key=await crypto.subtle.importKey('raw',encoder.encode(d.signingSecret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  if(new URL(req.url).pathname.endsWith('/challenge')){
   if(body.intent!=='recipient_open'||!isGiftPublicToken(body.short_id)||typeof body.request_id!=='string'||!requestId.test(body.request_id))return reply({error:'OPEN_INTENT_REQUIRED'},400);
   const payload=encode(encoder.encode(JSON.stringify({short_id:body.short_id,request_id:body.request_id,intent:'recipient_open',exp:Date.now()+30000,nonce:crypto.randomUUID()})));
   const signature=encode(new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode(payload))));
   return reply({challenge:payload+'.'+signature});
  }
  if(new URL(req.url).pathname.endsWith('/open')){
   if(typeof body.challenge!=='string'||body.challenge.length>2048)return reply({error:'OPEN_CHALLENGE_REQUIRED'},400);
   const[payload,signature,...extra]=body.challenge.split('.');if(extra.length||!signature||!await crypto.subtle.verify('HMAC',key,decode(signature),encoder.encode(payload)))return reply({error:'OPEN_CHALLENGE_INVALID'},403);
   const p=JSON.parse(new TextDecoder().decode(decode(payload)));
   if(p.intent!=='recipient_open'||!isGiftPublicToken(p.short_id)||typeof p.request_id!=='string'||!requestId.test(p.request_id)||!Number.isFinite(p.exp)||p.exp<=Date.now()||p.exp>Date.now()+31000)return reply({error:'OPEN_CHALLENGE_EXPIRED'},403);
   return reply(await d.activate(p.short_id,p.request_id));
  }return reply({error:'OPEN_NOT_FOUND'},404);
 }catch{return reply({error:'OPEN_UNAVAILABLE_RETRY_SAME_REQUEST'},400);}
};}
