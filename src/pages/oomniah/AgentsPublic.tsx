import {useEffect,useState,type MouseEvent} from 'react';
import {Link,useLocation,useNavigate,useSearchParams} from 'react-router-dom';
import {ArrowLeft,ArrowRight} from 'lucide-react';
import {usePublicSite} from '../../website-cms/publicSite';
import {supabase} from '../../supabase';
import {defaultPortal,draftLegal,guideSeed,type LegalDocument} from '../../website-cms/editorial';
import {WebsitePage} from '../../website-cms/presentation';
import {ShellHeading} from './storefront';
import {AgentProgramContent} from './LandingSections';
import {useWhiteLanding} from './landingNavigation';
import './agent-program.css';

const shots:Record<string,string>={
 'chapter-3':'/official/guide/account.webp','chapter-5':'/official/guide/pos.webp',
 'chapter-7':'/official/guide/reservations.webp','chapter-10':'/official/guide/receipt.webp','chapter-12':'/official/guide/finance.webp',
};
export function AgentsPublic(){
 const {content}=usePublicSite(),portal=content.editorial?.portal??defaultPortal;
 const {state}=useLocation(),navigate=useNavigate(),landing=useWhiteLanding();
 const from=typeof state?.programFrom==='string'&&/^\/(?:[?#]|$)/.test(state.programFrom)?state.programFrom:'/#join-us-section';
 const y=typeof state?.programY==='number'?state.programY:undefined;
 function back(event:MouseEvent<HTMLAnchorElement>){
  if(y===undefined||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
  event.preventDefault();
  navigate(from,{replace:true,state:{landingScroll:false,programY:y}});
 }
 return <div className="of-wrap of-inner omx-agent-program-page">
  <Link className="of-public-back" to={from} onClick={back} state={{landingScroll:true}}><ArrowRight size={17} aria-hidden/> العودة إلى الموقع</Link>
  {portal.visible&&landing.allowed('join-us-section')?
   <AgentProgramContent title={portal.title} description={portal.description} contactTo={landing.contactTo??undefined}
    directoryVisible={landing.allowed('verified-pages-section')&&content.editorial?.directory?.visible!==false}/>:
   <><h1>برنامج الوكلاء</h1><p role="status">طلبات الانضمام إلى برنامج الوكلاء غير متاحة حالياً.</p></>}
 </div>;
}
export function AgentGuide(){
 const [selected,setSelected]=useState(''),[zoom,setZoom]=useState<string>();
 const chapters=guideSeed.filter(c=>c.visible);
 const index=Math.max(0,chapters.findIndex(c=>c.id===selected)),chapter=chapters[index];
 useEffect(()=>{
  const button=document.querySelector('.of-guide nav button[aria-current="step"]');
  if(button&&matchMedia('(max-width:899px)').matches)button.scrollIntoView({block:'nearest',inline:'nearest'});
 },[chapter?.id]);
 const src=shots[chapter?.id];
 return <div className="of-wrap of-inner"><ShellHeading title="دليل الوكيل" description="اتبع الرحلة من استقبال الدعوة إلى تسليم الهدية ومتابعة المستحقات."/>
 {chapter?<div className="of-guide"><nav aria-label="فصول دليل الوكيل">{chapters.map((item,i)=><button type="button" key={item.id} aria-current={i===index?'step':undefined} onClick={()=>setSelected(item.id)}>{i+1}. {item.title}</button>)}</nav>
 <article aria-live="polite"><p>الفصل {index+1} من {chapters.length}</p><progress value={index+1} max={chapters.length} aria-label="تقدم الدليل"/><h2>{chapter.title}</h2><p>{chapter.body}</p>
 {src&&<button className="of-zoom" type="button" onClick={()=>setZoom(src)} aria-label={'تكبير صورة '+chapter.title}><img src={src} alt={'لقطة لواجهة '+chapter.title} loading="lazy"/></button>}
 <div className="of-actions"><button className="of-button of-button-outline" disabled={!index} onClick={()=>setSelected(chapters[index-1].id)}>السابق</button><button className="of-button" disabled={index===chapters.length-1} onClick={()=>setSelected(chapters[index+1].id)}>التالي <ArrowLeft size={17}/></button></div></article></div>:<p>لا توجد فصول منشورة حالياً.</p>}
 {zoom&&<dialog ref={node=>{if(node&&!node.open)node.showModal();}} className="of-lightbox" onCancel={()=>setZoom(undefined)}><button className="of-button" onClick={()=>setZoom(undefined)}>إغلاق</button><img src={zoom} alt="لقطة مكبّرة من دليل الوكيل"/></dialog>}
 </div>;
}
export function AgentLegal({kind}:{kind:'terms'|'privacy'}){
 const {content,version}=usePublicSite();
 const [params]=useSearchParams(),requested=version==='draft'?null:params.get('version');
 const [archive,setArchive]=useState<{key:string;document:(LegalDocument&{published_at?:string})|null}>();
 const key=kind+':'+requested;
 useEffect(()=>{
  if(version==='draft'||requested===null)return;
  const controller=new AbortController();
  void supabase.rpc('oomniah_website_agent_legal_v1',{p_kind:kind,p_version:requested}).abortSignal(controller.signal).then(({data,error})=>{
   if(!controller.signal.aborted)setArchive({key,document:error?null:data});
  });
  return()=>controller.abort();
 },[key,kind,requested,version]);
 const current=(kind==='terms'?content.editorial?.agentTerms:content.editorial?.agentPrivacy);
 const page=(requested!==null?archive?.key===key?archive.document:null:current)??draftLegal(kind);
 if(requested!==null&&archive?.key!==key)return <p role="status" className="of-wrap of-feedback">جارٍ تحميل النسخة القانونية…</p>;
 return page.approved||version==='draft'?<WebsitePage page={page} icon="" policy edition={page.version}/>:<div className="of-wrap of-inner"><ShellHeading title={page.title}/><p className="of-feedback">{requested?'هذه النسخة غير متاحة.':kind==='terms'?'شروط الوكلاء غير متاحة حالياً.':'سياسة خصوصية الوكلاء غير متاحة حالياً.'}</p></div>;
}
