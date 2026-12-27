import{createRecipientOpen,requiresFirstOpen,type LifecycleGift}from'./giftLifecycle';
// Keep readers/opening available independently when new issuance is paused.
export const issuanceEnabled=import.meta.env.VITE_GIFT_LIFECYCLE_V1==='true'||import.meta.env.VITE_ORDER_ISSUANCE_V1==='true';
const open=createRecipientOpen(import.meta.env.VITE_RECIPIENT_OPEN_API||'/functions/v1/gift-recipient-open');
export function prepareRecipientActivation(gift:LifecycleGift){
 if(issuanceEnabled&&requiresFirstOpen(gift)&&gift.expires_at===null)void open.prepare(gift.short_id).catch(()=>{});
}
export async function activateRecipientGift<T extends LifecycleGift>(gift:T,event?:{isTrusted:boolean},signal?:AbortSignal):Promise<T>{
 if(!issuanceEnabled||!requiresFirstOpen(gift))return gift;
 if(!event?.isTrusted)throw Error('اضغط زر فتح الهدية مباشرة.');
 return await open(gift.short_id,signal) as T;
}

export async function confirmRecipientAccess<T extends LifecycleGift>(
 gift:T,event:Event,signal:AbortSignal,revalidate:(signal:AbortSignal)=>Promise<void>,
){
 if(!event.isTrusted||signal.aborted)throw Error('GIFT_GESTURE_REQUIRED');
 if(issuanceEnabled&&requiresFirstOpen(gift)&&!gift.expires_at)return activateRecipientGift(gift,event,signal);
 else await revalidate(signal);
}
