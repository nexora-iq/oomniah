import {useState,type FormEvent} from 'react';
import {BadgeCheck,ExternalLink,Search,ShieldCheck,UserRound} from 'lucide-react';

type VerifiedAccount={id:string;name:string;handle:string;bio?:string;payment_methods?:string[];platforms?:{link:string;platform:string}[]};
export function accountHandle(text:string){
 const input=text.trim();
 if(/^https?:\/\//i.test(input)){
  try{
   const url=new URL(input);
   if(url.username||url.password)return '';
   const host=url.hostname.replace(/^www\./,'');
   const parts=url.pathname.split('/').filter(Boolean);
   if(!['instagram.com','tiktok.com','facebook.com','x.com','threads.net','youtube.com'].includes(host)||parts.length!==1)return '';
   return decodeURIComponent(parts[0]).replace(/^@/,'').toLowerCase();
  }catch{return '';}
 }
 return input.replace(/^@/,'').toLowerCase();
}
function accountUrl(text:string){
 if(!/^https?:\/\//i.test(text.trim()))return;
 try{
  const url=new URL(text.trim());
  if(url.username||url.password||url.port)return;
  return url.hostname.replace(/^www\./,'')+decodeURIComponent(url.pathname).replace(/\/+$/,'').toLowerCase();
 }catch{return;}
}
function publicHref(raw:string){
 try{const url=new URL(raw);if(url.protocol==='https:'&&!url.username&&!url.password)return url.href;}catch{/* Invalid stored link. */}
}

export function VerificationHeading(){
 return <header className="om-verify-heading"><span className="om-verify-icon"><ShieldCheck size={26}/></span>
  <div><h2>التحقق من الحسابات</h2><p>اكتب اسم المستخدم أو رابط الحساب الذي تواصل معك، وطابقه مع دليل أمنية قبل إرسال أي دفعة.</p></div>
 </header>;
}
export default function VerifiedPagesSection({verifiedPages,compact=false}:{verifiedPages:VerifiedAccount[];compact?:boolean}){
 const [input,setInput]=useState(''),[query,setQuery]=useState<{handle:string;url?:string}>();
 const result=query===undefined?undefined:verifiedPages.find(account=>query.url?
  account.platforms?.some(platform=>accountUrl(platform.link)===query.url):accountHandle(account.handle)===query.handle);
 function search(event:FormEvent){
  event.preventDefault();
  const handle=accountHandle(input);
  if(handle)setQuery({handle,url:accountUrl(input)});
 }
 return <>
  <form className="om-verify-form" onSubmit={search}>
   <label className={compact?'of-sr-only':undefined} htmlFor="official-account-handle">اسم المستخدم أو رابط الحساب</label>
   <div><div className="omh-verify-input">{compact&&<UserRound aria-hidden/>}<input id="official-account-handle" required={compact} dir={compact?'auto':'ltr'} spellCheck={false} autoComplete="off" autoCapitalize="none" maxLength={240}
    placeholder={compact?'اسم المستخدم أو رابط الحساب':'@oomniah.co'} value={input} onChange={event=>{setInput(event.target.value);setQuery(undefined);}}/></div>
    <button className="of-button" type="submit" disabled={!compact&&!accountHandle(input)}>{!compact&&<Search size={18}/>} تحقق</button></div>
  </form>
  {query!==undefined&&<p className="om-verify-result" data-found={!!result} role="status">
   {result?<><BadgeCheck size={20}/> <strong>{result.name}</strong> · الحساب مدرج في دليل أمنية.</>:
    <>لم نجد <bdi dir="ltr">@{query.handle}</bdi> في الدليل. تأكد من الاسم أو تواصل مع أمنية.</>}
  </p>}
  {verifiedPages.length>0&&(!compact||!!result)&&<div className="om-verify-grid" aria-label="الحسابات المدرجة">
   {(result?[result]:verifiedPages).map(account=><article key={account.id} className="om-verify-card">
    <h3>{account.name} <BadgeCheck size={19} aria-hidden="true"/></h3><bdi dir="ltr">@{accountHandle(account.handle)}</bdi>
    {account.bio&&<p>{account.bio}</p>}
    {!!account.payment_methods?.length&&<p className="om-verify-methods"><strong>طرق الدفع</strong> {account.payment_methods.join('، ')}</p>}
    {!!account.platforms?.length&&<div className="of-actions">{account.platforms.map(platform=>{
     const href=publicHref(platform.link);
     return href&&<a key={href} className="of-text" href={href} data-site-measure="contact_open" target="_blank" rel="noopener noreferrer">{platform.platform} <ExternalLink size={15}/></a>;
    })}</div>}
   </article>)}
  </div>}
  {!compact&&!verifiedPages.length&&query===undefined&&<p className="of-feedback">لا توجد حسابات في الدليل حالياً.</p>}
 </>;
}
