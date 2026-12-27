export interface LifecycleGift{short_id:string;lifecycle_policy?:string;server_access?:string;theme_slug?:string;status:string;expires_at:string|null}
export function requiresFirstOpen(gift:LifecycleGift){return gift.lifecycle_policy==='first_open_v1';}
export function createRecipientOpen(endpoint:string,fetcher:typeof fetch=fetch){
 const ids=new Map<string,string>();
 const prepared=new Map<string,{challenge:Promise<string>;expires:number}>();
 const post=async(path:string,body:unknown,signal?:AbortSignal)=>{
  // Keep the site origin on same-origin POSTs without sending the private gift path.
  const r=await fetcher(endpoint.replace(/\/$/,'')+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',referrerPolicy:'strict-origin',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(8000)]):AbortSignal.timeout(8000)});
  const data=await r.json();
  if(!r.ok)throw Object.assign(Error('GIFT_OPEN_REQUEST'),{status:r.status,expiredChallenge:data?.error==='OPEN_CHALLENGE_EXPIRED'});
  return data;
 };
 const prepare=(shortId:string)=>{
  const cached=prepared.get(shortId);
  if(cached&&cached.expires>Date.now())return cached.challenge;
  const id=ids.get(shortId)||crypto.randomUUID();ids.set(shortId,id);
  const challenge=post('/challenge',{short_id:shortId,request_id:id,intent:'recipient_open'}).then(data=>{
   if(typeof data.challenge!=='string')throw Error('GIFT_OPEN_CHALLENGE');return data.challenge as string;
  }).catch(error=>{if(prepared.get(shortId)?.challenge===challenge)prepared.delete(shortId);throw error;});
  prepared.set(shortId,{challenge,expires:Date.now()+24000});return challenge;
 };
 const open=async(shortId:string,signal?:AbortSignal)=>{
  for(let attempt=0;;attempt++){
   try{
    const challenge=await prepare(shortId);
    signal?.throwIfAborted();
    const result=await post('/open',{challenge},signal);
    prepared.delete(shortId);
    if(result.outcome!=='ok'||!result.gift)throw Object.assign(Error('GIFT_OPEN_OUTCOME'),{outcome:result.outcome});
    return result.gift;
   }catch(error){
    prepared.delete(shortId);
    const failure=error as {status?:number;outcome?:string;expiredChallenge?:boolean;name?:string};
    if(attempt||signal?.aborted||failure.outcome||(!failure.expiredChallenge&&failure.status!==undefined&&failure.status<500&&failure.status!==429))throw error;
   }
  }
 };
 return Object.assign(open,{prepare});
}
