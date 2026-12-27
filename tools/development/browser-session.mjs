import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {stateDir} from './paths.mjs';

/** Real Chrome + real local HTTP. No request interception or session injection. */
export async function browserSession(){
 const binary=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
 if(!binary)throw Error('A Chrome/Edge installation is required for owner review tests');
 const folder=join(stateDir,'browser-review-'+Date.now());await mkdir(folder,{recursive:true});
 const child=spawn(binary,['--headless=new','--disable-gpu','--no-first-run','--disable-extensions',
  '--disable-background-networking','--renderer-process-limit=2','--remote-debugging-port=0',
  '--user-data-dir='+join(folder,'profile'),'about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
 const endpoint=await new Promise((resolve,reject)=>{
  let text='';const timer=setTimeout(()=>reject(Error('Local browser start timed out')),45000);
  child.once('error',reject);child.stderr.on('data',chunk=>{
   text+=chunk;const match=text.match(/DevTools listening on (ws:\/\/[^\s]+)/);
   if(match){clearTimeout(timer);resolve(match[1]);}
  });
 });
 const pages=await(await fetch('http://'+new URL(endpoint).host+'/json/list')).json();
 const socket=new WebSocket(pages.find(page=>page.type==='page').webSocketDebuggerUrl);
 await new Promise(resolve=>socket.addEventListener('open',resolve,{once:true}));
 const pending=new Map(),events=new Map();let sequence=0;
 socket.addEventListener('message',event=>{
  const message=JSON.parse(event.data);
  if(message.id){
   const waiter=pending.get(message.id);if(!waiter)return;
   pending.delete(message.id);clearTimeout(waiter.timer);
   if(message.error)waiter.reject(Error(message.error.message));else waiter.resolve(message.result);
  }else events.get(message.method)?.(message.params);
 });
 const call=(method,params={})=>new Promise((resolve,reject)=>{
  const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('Browser command timed out: '+method));},30000);
  pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));
 });
 const evaluate=async(expression)=>{
  const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
  if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||result.exceptionDetails.text);
  return result.result.value;
 };
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const until=async(expression,timeout=30000)=>{
  const end=Date.now()+timeout;
  while(Date.now()<end){if(await evaluate('(async()=>Boolean(await ('+expression+')))()').catch(()=>false))return;await pause(150);}
  throw Error('Owner review condition timed out: '+expression);
 };
 const go=async path=>{
  if(!path.startsWith('/')||path.startsWith('//'))throw Error('Only local review routes are allowed');
  await call('Page.navigate',{url:'http://127.0.0.1:5173'+path});
  await until('document.readyState==="complete"&&document.getElementById("root")?.textContent.length>0');
 };
 const set=async(selector,value)=>evaluate(`(()=>{const element=document.querySelector(${JSON.stringify(selector)});if(!element)throw Error('Review field missing');const proto=element.tagName==='SELECT'?HTMLSelectElement.prototype:element.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(element,${JSON.stringify(value)});element.dispatchEvent(new Event(element.tagName==='INPUT'?'input':'change',{bubbles:true}));})()`);
 const click=async text=>{
  await until(`[...document.querySelectorAll('button')].some(element=>element.getClientRects().length&&element.textContent.trim()===${JSON.stringify(text)}&&!element.disabled)`);
  return evaluate(`(()=>{const button=[...document.querySelectorAll('button')].find(element=>element.getClientRects().length&&element.textContent.trim()===${JSON.stringify(text)}&&!element.disabled);if(!button)throw Error('Review button unavailable');button.click();})()`);
 };
 const screenshot=async(name,width=1366)=>{
  await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<700});
  await pause(300);
  const result=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  const path=join(folder,name+'.png');await writeFile(path,Buffer.from(result.data,'base64'));return path;
 };
 await call('Runtime.enable');await call('Page.enable');await call('Network.enable');
 return {call,evaluate,events,pause,until,go,set,click,screenshot,folder,
  async close(){
   await Promise.race([call('Browser.close').catch(()=>{}),pause(2000)]);
   for(const waiter of pending.values()){clearTimeout(waiter.timer);waiter.reject(Error('Review browser closed'));}pending.clear();
   socket.close();if(child.exitCode===null)child.kill();child.stderr?.destroy();child.unref();
  }};
}
