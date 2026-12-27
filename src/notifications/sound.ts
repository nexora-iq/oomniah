export const approvedSound='/audio/oomnia-sale-notification.wav';
export function claimSound(account:string,event:string):Promise<boolean>{return new Promise(resolve=>{const r=indexedDB.open('oomniah-sales-sound',1);r.onupgradeneeded=()=>r.result.createObjectStore('seen');r.onerror=()=>resolve(false);r.onsuccess=()=>{const d=r.result,t=d.transaction('seen','readwrite');t.objectStore('seen').add(Date.now(),account+':'+event);t.oncomplete=()=>{d.close();resolve(true);};t.onabort=()=>{d.close();resolve(false);};};});}

let player:HTMLAudioElement|undefined;export function salesAudio(){return player??=new Audio(approvedSound);}

export function stopSalesAudio(){player?.pause();}
