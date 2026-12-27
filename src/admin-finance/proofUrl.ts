/** Only short-lived signed URLs from the configured private proof bucket. */
export function trustedProofUrl(value:string,base:string){
 const u=new URL(value),target=new URL(base);
 if(u.origin!==target.origin||u.username||u.password||u.hash||!u.pathname.startsWith('/storage/v1/object/sign/oomniah_financial_proofs/'))throw Error('عنوان الإثبات غير معتمد.');
 if(u.protocol!=='https:'&&!(u.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(u.hostname)))throw Error('عنوان الإثبات غير آمن.');
 return u.href;
}
