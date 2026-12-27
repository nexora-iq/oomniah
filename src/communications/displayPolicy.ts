import type {Card} from './api';

type Policy=Pick<Card,'id'|'valid_until'|'frequency'|'delay_hours'>;
const prefix='oomniah-campaign-v1:';
const MAX_KEYS=80;
function read(storage:Storage|undefined,id:string){
 try{return Number(storage?.getItem(prefix+id))||0;}catch{return 0;}
}
export function canShow(card:Policy,now:number,seen:ReadonlySet<string>,storage?:Storage){
 return !seen.has(card.id)&&read(storage,card.id)<=now;
}
export function remember(card:Policy,now:number,seen:Set<string>,storage:Storage|undefined,hide:boolean){
 seen.add(card.id);
 if(!hide&&card.frequency==='visit')return;
 const end=Date.parse(card.valid_until);
 if(!Number.isFinite(end)||end<=now)return;
 const until=hide||card.frequency==='once'?end:Math.min(end,now+card.delay_hours*3600000);
 try{
  if(!storage)return;
  const keys=Array.from({length:storage.length},(_,index)=>storage.key(index))
   .filter((key):key is string=>Boolean(key?.startsWith(prefix)));
  for(const key of keys)if(Number(storage.getItem(key))<=now)storage.removeItem(key);
  if(keys.length>=MAX_KEYS){
   const oldest=keys.filter(key=>storage.getItem(key)!==null).sort((a,b)=>Number(storage.getItem(a))-Number(storage.getItem(b)));
   for(const key of oldest.slice(0,Math.max(0,oldest.length-MAX_KEYS+1)))storage.removeItem(key);
  }
  storage.setItem(prefix+card.id,String(until));
 }catch{/* This tab still remembers the dismissal. */}
}
export function localDismissalStorage(){try{return window.localStorage;}catch{return undefined;}}
