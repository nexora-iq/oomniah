import {keepsakeImage} from './keepsake-output.js';

export function sceneAssets(signal){
 const jobs=new Map(),urgent=[],background=[];
 let active=0;
 function pump(){
  while(active<2&&(urgent.length||background.length)){
   const job=urgent.shift()??background.shift();
   active++;
   Promise.resolve().then(()=>{
    if(signal.aborted)throw signal.reason;
    return job.load();
   }).then(job.resolve,error=>{
    jobs.delete(job.key);
    job.reject(error);
   }).finally(()=>{active--;pump();});
  }
 }
 function enqueue(key,load,priority){
  let job=jobs.get(key);
  if(!job){
   let resolve,reject;
   const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});
   const pending={promise,resolve,reject};
   job={...pending,key,load};
   jobs.set(key,job);
   (priority?urgent:background).push(job);
  }else if(priority&&background.includes(job)){
   background.splice(background.indexOf(job),1);
   urgent.push(job);
  }
  pump();
  return job.promise;
 }
 const select=(items,priority)=>Promise.all([...new Set(items)].map(url=>
  enqueue(url,()=>keepsakeImage(url,signal),priority)));
 return {
  ready:items=>select(items,true),
  warm:items=>{void select(items,false).catch(()=>{});},
  decode:images=>Promise.all(images.map(image=>enqueue(image,()=>{
   if(!image.getAttribute('src'))throw Error('Scene image has no source');
   return image.decode();
  },true))),
 };
}

// Keep the current scene visible and leave audio alone when an asset fails.
export function sceneTransition({control,signal,load,commit,failed}){
 if(control.disabled||signal.aborted)return;
 control.disabled=true;
 void Promise.resolve().then(load).then(()=>{
  if(!signal.aborted){control.disabled=false;commit();}
 },()=>{
  if(!signal.aborted){control.disabled=false;failed();}
 });
}
