const pendingKey='oomniah:agent:welcome:pending';
// Written only on an explicit successful sign-in, never on refresh.
export function markWorkspaceSignIn(user:string){
 try{sessionStorage.setItem(pendingKey,JSON.stringify({user,id:crypto.randomUUID()}));}catch{/* Presentation is optional. */}
}
export function readWelcome(user:string):boolean{
 try{const p=JSON.parse(sessionStorage.getItem(pendingKey)||'null');return p?.user===user&&typeof p.id==='string';}catch{return false;}
}
export function consumeWelcome(user:string){
 if(readWelcome(user))sessionStorage.removeItem(pendingKey);
}
