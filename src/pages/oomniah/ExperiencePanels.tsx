import {useEffect,useId,useState,type FormEvent} from 'react';
import {ArrowLeft,Flag,Minus,Plus,Search,ShieldCheck,Store} from 'lucide-react';
import {Link} from 'react-router-dom';
import {certificatePath,isCertificateCode} from '../../admin-experience/people/certificateModel';
import {supabase} from '../../supabase';
import type {TextBlock} from '../../website-cms/content';
import {useOfficialAccounts} from '../../website-cms/publicSite';
import {socialHref,socialInputHref} from '../../website-cms/social';
import {SocialIcon,SocialLink} from '../../website-cms/SocialLinks';
import {contactText} from './landingState';
import {canonicalReportedAccount} from '../../website-cms/accountReport';
import AccountReportForm from './AccountReportForm';

export function FaqList({items,label}:{items:TextBlock[];label:string}){
 const [active,setActive]=useState<string|null>(items[0]?.title??null),id=useId();
 return <div className="omx-faq" aria-label={label}>{items.map((item,index)=>{
  const expanded=active===item.title;
  return <article key={item.title+'-'+index} data-expanded={expanded}>
   <h3><button type="button" aria-expanded={expanded} aria-controls={id+index} onClick={()=>setActive(expanded?null:item.title)}>
    {item.title}<span>{expanded?<Minus size={20}/>:<Plus size={20}/>}</span>
   </button></h3>
   <div className="omx-faq-answer" id={id+index} aria-hidden={!expanded}><div><p>{item.body}</p></div></div>
  </article>;
 })}</div>;
}
const faqGroups=[
 ['gift','الهدايا والروابط',/هدية|هديت|الروابط|الرابط|الرسالة|موسيقى/],
 ['price','الأسعار والدفع',/السعر|أسعار|دفع|الباق|دينار|تكلف/],
 ['privacy','الخصوصية والحسابات',/خصوص|الحساب|وكيل|البيانات|معتمد/],
] as const;
const normalize=(value:string)=>value.normalize('NFKC').replace(/[ـً-ٟ]/g,'').replace(/[أإآ]/g,'ا').toLowerCase().trim();
export function FaqPanel({items,contactTo}:{items:TextBlock[];contactTo?:string}){
 const [query,setQuery]=useState(''),[category,setCategory]=useState('all');
 const groups=faqGroups.filter(([, ,pattern])=>items.some(item=>pattern.test(item.title+' '+item.body)));
 const selected=groups.find(([id])=>id===category);
 const rows=items.filter(item=>(!selected||selected[2].test(item.title+' '+item.body))&&normalize(item.title+' '+item.body).includes(normalize(query)));
 return <>
  <label className="omx-search"><Search aria-hidden size={22}/><input type="search" placeholder="ابحث عن سؤال…" aria-label="ابحث عن سؤال" value={query} onChange={event=>setQuery(event.target.value)}/></label>
  <div className="oml-filter" aria-label="تصنيفات الأسئلة"><button type="button" aria-pressed={category==='all'} onClick={()=>setCategory('all')}>الكل</button>{groups.map(([id,label])=><button key={id} type="button" aria-pressed={category===id} onClick={()=>setCategory(id)}>{label}</button>)}</div>
  {rows.length?<FaqList key={category+query} items={rows} label="نتائج الأسئلة"/>:<p role="status">ما لقينا سؤال يطابق البحث. <button type="button" className="omh-text-link" onClick={()=>{setQuery('');setCategory('all');}}>مسح البحث</button></p>}
  {contactTo&&<p className="omx-modal-contact">ما لكيت جواب لسؤالك؟ <Link className="omh-text-link" to={contactTo} replace state={{landingScroll:true}}>تواصل معنا <ArrowLeft size={18}/></Link></p>}
 </>;
}

export function OfficialAccountButtons(){
 const {rows,more,load,error,retry,loading,loadingMore}=useOfficialAccounts({publishedOnly:true});
 const active=rows.filter(row=>socialHref(row.platform,row.href));
 useEffect(()=>{if(more&&!error&&!loadingMore)load();},[more,error,load,loadingMore]);
 return <>
  {active.length>0&&<div className="omx-channel-list" aria-label="قنوات أمنية الرسمية">
   {active.map(row=><SocialLink key={row.id} account={row} className="omx-channel">
    <SocialIcon platform={row.platform}/>
    <span><strong>{row.platform==='whatsapp'?'الدعم الفني':row.platform==='instagram'?'إنستغرام':row.platform==='tiktok'?'تيك توك':row.platform==='email'?'البريد الإلكتروني':row.label}</strong>
     {row.platform!=='whatsapp'&&<bdi>{contactText(row)}</bdi>}</span>
   </SocialLink>)}
  </div>}
  {error&&<p role="alert">تعذّر تحميل الحسابات. <button type="button" className="omh-text-link" onClick={retry}>إعادة المحاولة</button></p>}
  {!active.length&&!error&&<p role="status">{loading?'جارٍ تحميل الحسابات…':'لا توجد حسابات منشورة حالياً.'}</p>}
 </>;
}
type DirectoryRow={code:string;name:string;instagram:string|null;tiktok:string|null};
function parseDirectory(rows:unknown):DirectoryRow[]{
 if(!Array.isArray(rows))return [];
 return rows.flatMap(row=>{
  if(typeof row?.name!=='string'||typeof row.code!=='string'||!isCertificateCode(row.code))return [];
  const instagram=typeof row.instagram==='string'?socialInputHref('instagram',row.instagram):null;
  const tiktok=typeof row.tiktok==='string'?socialInputHref('tiktok',row.tiktok):null;
  return instagram||tiktok?[{code:row.code,name:row.name,instagram,tiktok}]:[];
 });
}
export function AgentDirectory({onCertificate}:{onCertificate:()=>void}){
 const [entry,setEntry]=useState(''),[query,setQuery]=useState(''),[offset,setOffset]=useState(0),[retry,setRetry]=useState(0);
 const [report,setReport]=useState(false);
 const [state,setState]=useState<{rows:DirectoryRow[];more:boolean;error:boolean}|null>(null);
 useEffect(()=>{
  let mounted=true;const controller=new AbortController();
  setState(null);
  void (async()=>{
   try{
    const {data,error}=await supabase.rpc('oomniah_website_agents_v1',{p_search:query,p_offset:offset}).abortSignal(AbortSignal.any([controller.signal,AbortSignal.timeout(6500)]));
    if(mounted)setState({rows:parseDirectory(data?.rows),more:data?.more===true,error:!!error});
   }catch{if(mounted)setState({rows:[],more:false,error:true});}
  })();
  return()=>{mounted=false;controller.abort();};
 },[query,offset,retry]);
 function verify(event:FormEvent){event.preventDefault();setOffset(0);setQuery(entry.trim());setRetry(value=>value+1);}
 if(report){
  const source=canonicalReportedAccount(query);
  return <AccountReportForm source={source} onBack={()=>setReport(false)}/>;
 }
 return <>
  <p className="omx-modal-lead">تأكد من اعتماد الوكيل قبل إرسال أي دفعة.</p>
  <form className="omx-agent-search" onSubmit={verify}><label className="omx-search"><Search size={21} aria-hidden/>
   <input type="search" value={entry} onChange={e=>setEntry(e.target.value)} maxLength={240} placeholder="ابحث باسم الوكيل أو اسم المستخدم أو رابط الحساب" aria-label="اسم الوكيل أو اسم المستخدم أو رابط الحساب"/>
  </label><button className="omh-button" type="submit">تحقق</button></form>
  <section className="omx-directory"><h3>الوكلاء المعتمدون</h3>
   {!state?<p role="status">جارٍ تحميل الدليل…</p>:state.error?<p role="alert">تعذّر قراءة دليل الوكلاء حالياً. <button type="button" className="omh-text-link" onClick={()=>setRetry(value=>value+1)}>إعادة المحاولة</button></p>:
    !state.rows.length?<div className="omx-directory-empty">
     <p role="status">{query?'ما وجدنا حساباً مطابقاً في دليل الوكلاء المعتمدين.':'ماكو وكلاء معتمدون منشورون حالياً.'}</p>
     {query&&<><p>تأكد من كتابة الحساب. إذا كان يعرض هدايا أمنية للبيع وتريد التحقق منه، تقدر ترسل بلاغاً للمراجعة.</p>
      <button type="button" className="omh-button omh-outline" onClick={()=>setReport(true)}><Flag size={17} aria-hidden/> الإبلاغ عن الحساب</button></>}
    </div>:
    state.rows.map(row=><article className="omx-agent-result" key={row.code}><Store aria-hidden size={30}/><div><h4>{row.name}</h4><strong>معتمد</strong></div>
     {[['instagram',row.instagram],['tiktok',row.tiktok]].map(([platform,href])=>href&&
      <a key={platform} href={href} className="omh-button omh-outline" target="_blank" rel="noopener noreferrer"><SocialIcon platform={platform as 'instagram'|'tiktok'}/> <bdi>{'@'+new URL(href).pathname.split('/').filter(Boolean)[0].replace(/^@/,'')}</bdi><span>{platform==='instagram'?'فتح إنستغرام':'فتح تيك توك'}</span></a>)}
     <Link className="omh-button omh-outline" to={certificatePath(row.code)}><ShieldCheck size={19}/> عرض الشهادة</Link>
    </article>)}
   {state&&!state.error&&(offset>0||state.more)&&<div className="oml-actions"><button className="omh-button omh-outline" type="button" disabled={!offset} onClick={()=>setOffset(offset-25)}>السابق</button>
    <button className="omh-button omh-outline" type="button" disabled={!state.more} onClick={()=>setOffset(offset+25)}>التالي</button></div>}
  </section>
  <button type="button" className="omh-text-link" onClick={onCertificate}><ShieldCheck size={19} aria-hidden/> التحقق من رمز الشهادة</button>
 </>;
}
