const sources={
 entrance:['gif1.webp',267,200],
 talk:['gif2.gif',200,200],
 scan:['gif3.gif',200,200],
 surprise:['gif8.gif',222,200],
 joy:['gif9.gif',200,200],
 duo:['gif6.gif',511,420],
 farewell:['gif10.gif',208,200],
};

export function createCast(life,reduced){
 const prepared=new Map();
 const current=new Map();
 const expanded=new Set();
 const revisions=new Map();

 function prepare(pose){
  if(prepared.has(pose))return prepared.get(pose);
  const [file,w,h]=sources[pose];
  const image=new Image(w,h);
  image.decoding='async';image.draggable=false;
  image.alt=pose==='duo'?'كورومي وماي ميلودي':'كورومي';
  image.dataset.kind=pose;
  const ready=new Promise(resolve=>{
   image.onload=()=>resolve(image);
   image.onerror=()=>resolve(null);
   image.src=new URL('../../'+file,import.meta.url).href;
  });
  const decoded=ready.then(async node=>{
   if(node)await node.decode?.().catch(()=>{});
   return node;
  });
  prepared.set(pose,decoded);
  return decoded;
 }
 function clear(target){
  revisions.set(target,(revisions.get(target)??0)+1);
  current.delete(target);
  target.replaceChildren();delete target.dataset.duo;
 }
 async function show(target,pose,{restart=false}={}){
  if(!restart&&current.get(target)===pose)return;
  const revision=(revisions.get(target)??0)+1;
  revisions.set(target,revision);
  current.set(target,pose);expanded.add(target);
  const original=await prepare(pose);
  if(life.signal.aborted||revisions.get(target)!==revision||!original)return;
  const old=target.querySelector('img:last-child');
  // Link to an already decoded original without retaining an invisible animated element.
  const image=original.cloneNode();
  image.dataset.enter='';
  if(restart&&pose==='entrance'){
   const source=new URL(original.src);source.hash='entrance-'+revision;
   image.src=source.href;
  }
  target.toggleAttribute('data-duo',pose==='duo');
  for(const stale of target.querySelectorAll('img[data-exit]'))stale.remove();
  target.append(image);
  if(old?.isConnected){
   if(reduced.matches)old.remove();
   else{
    old.dataset.exit='';
    life.later(()=>old.remove(),240);
   }
  }
 }
 function reset(){
  for(const target of expanded)clear(target);
  expanded.clear();
 }
 return {prepare,show,clear,reset};
}
