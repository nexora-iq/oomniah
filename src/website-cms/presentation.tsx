import {useEffect,useRef,type ReactNode} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {useDraftAssets,useOfficialAccount,usePublicSite} from './publicSite';
import type {EditorialPage,Section,SectionId} from './content';
import {SocialLink} from './SocialLinks';
import {siteTarget} from './social';

import {websiteMetadata} from './metadata';
import {assetUrl} from './assets';
import {brandShare} from '../brand/assets';

function AccountButton({id,label}:{id:string;label:string}){
 const account=useOfficialAccount(id);
 return account?<SocialLink account={account} className="site-cta">{label}</SocialLink>:null;
}
export function WebsiteCta({section}:{section:Section}){
 const site=usePublicSite();
 const {cta,target}=section;
 if(target.startsWith('/#')&&!site.content.sections.some(s=>s.id===target.slice(2)&&s.visible))return null;
 if(!cta||!target)return null;
 if(target.startsWith('account:'))return <AccountButton id={target.slice(8)} label={cta}/>;
 const path=siteTarget(target);
 return path?<Link className="site-cta" to={path}>{cta}</Link>:null;
}
export function SectionMedia({section,src}:{section:Section;src?:string}){
 const draft=useDraftAssets();
 const url=src??(draft?draft[section.image]:assetUrl(section.image));
 return url?<img className="site-banner" src={url} alt={section.alt} loading={section.id==='home-hero'?'eager':'lazy'}
  decoding="async" referrerPolicy="no-referrer" onError={e=>{e.currentTarget.hidden=true;}}/>:null;
}
export function SectionFrame({id,children,heading=false}:{id:SectionId;children:ReactNode;heading?:boolean}){
 const site=usePublicSite();
 const section=site.content.sections.find(s=>s.id===id);
 if(!section||!section.visible)return null;
 const extra=site.version&&<div className="site-insert">
   {heading&&<h2>{section.title}</h2>}
   {!!section.description&&<p>{section.description}</p>}
   <SectionMedia key={section.image} section={section}/><WebsiteCta section={section}/>
  </div>;
 return <div className="site-section" data-site-section={id} id={heading?id:undefined}>
  {id==='home-hero'&&children}
  {extra}
  {id!=='home-hero'&&children}
 </div>;
}
function PolicyBody({body}:{body:string}){
 return body.trim().split(/\n\s*\n/).map((part,index)=>{
  const lines=part.split('\n');
  if(lines.every(line=>line.startsWith('- ')))return <ul key={index}>{lines.map((line,item)=><li key={item}>{line.slice(2)}</li>)}</ul>;
  if(part.startsWith('### '))return <h3 key={index}>{part.slice(4)}</h3>;
  return <p key={index}>{part}</p>;
 });
}

const legalLinks=[
 ['/terms','الشروط والأحكام'],['/privacy-policy','سياسة الخصوصية'],
 ['/agents/terms','شروط الوكلاء'],['/agents/privacy','سياسة خصوصية الوكلاء'],
] as const;

export function WebsitePage({page,icon,policy=false,edition}:{page:EditorialPage;icon:string;policy?:boolean;edition?:string}){
 const {pathname}=useLocation(),article=useRef<HTMLElement>(null),progress=useRef<HTMLProgressElement>(null);
 const showNavigation=policy;
 useEffect(()=>{
  if(!showNavigation)return;
  let frame=0;
  const measure=()=>{
   frame=0;
   if(!article.current||!progress.current)return;
   const bounds=article.current.getBoundingClientRect();
   progress.current.value=Math.max(0,Math.min(1,-(bounds.top-110)/Math.max(1,bounds.height-innerHeight+110)));
  };
  const queue=()=>{if(!frame)frame=requestAnimationFrame(measure);};
  queue();window.addEventListener('scroll',queue,{passive:true});window.addEventListener('resize',queue);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('scroll',queue);window.removeEventListener('resize',queue);};
 },[showNavigation,pathname]);
 const documentBody=<article ref={article} dir="rtl" className={'site-page'+(policy?' of-policy-page':'')}>
  <header>{icon&&<span aria-hidden="true">{icon}</span>}<h1>{page.title}</h1>{page.description&&<p>{page.description}</p>}
   {page.date&&<small>آخر تحديث {/^\d{4}-\d{2}-\d{2}$/.test(page.date)?<time dateTime={page.date}>{page.date}</time>:page.date}</small>}
   {edition&&<small className="of-policy-edition">الإصدار <bdi>{edition}</bdi></small>}
  </header>
  {page.blocks.filter(block=>block.visible!==false).map((block,index)=><section key={index}><h2>{block.title}</h2>
   {policy?<PolicyBody body={block.body}/>:<p>{block.body}</p>}</section>)}
  <Link className="site-cta" to="/">العودة للرئيسية</Link>
 </article>;
 if(!showNavigation)return documentBody;
 return <div className="of-wrap om-legal-layout">
  <aside className="om-legal-index"><nav aria-label="وثائق أمنية">{legalLinks.map(([path,label])=><Link key={path} to={path} aria-current={path===pathname?'page':undefined}>{label}</Link>)}</nav>
   <progress ref={progress} max={1} aria-label="تقدّم القراءة"/>
  </aside>
  {documentBody}
 </div>;
}
export function SiteMetadata({detail}:{detail?:{title:string;description:string;indexable?:boolean;image?:string;imageType?:string;imageWidth?:number;imageHeight?:number;imageAlt?:string}}={}){
 const site=usePublicSite();
 const route=useLocation(),titleOverride=detail?.title,descriptionOverride=detail?.description,indexable=detail?.indexable,imageOverride=detail?.image,typeOverride=detail?.imageType;
 const width=detail?.imageWidth,height=detail?.imageHeight,alt=detail?.imageAlt;
 useEffect(()=>{
  const detailRoute=route.pathname.startsWith('/themes/');
  if(site.version==='draft'||detailRoute!==!!titleOverride)return;
  const metadata=titleOverride?{title:titleOverride,description:descriptionOverride||''}:websiteMetadata(route.pathname,site);
  if(!metadata)return;
  const {title,description}=metadata;
  const pageIndexable=indexable??('indexable' in metadata?metadata.indexable:undefined);
  const previous=document.title;document.title=title;
  const restorers=[()=>{document.title=previous;}];
  function set(property:string,value:string){
   const attr=property.startsWith('og:')?'property':'name';
   const old=document.head.querySelector<HTMLMetaElement>('meta['+attr+'="'+property+'"]');
   const meta=old??document.createElement('meta');
   const original=meta.content;
   if(!old){meta.setAttribute(attr,property);document.head.append(meta);}
   meta.content=value;
   restorers.push(()=>{if(old)old.content=original;else meta.remove();});
  }
  set('title',title);set('description',description);
  for(const prop of ['og:title','twitter:title'])set(prop,'shareTitle' in metadata&&typeof metadata.shareTitle==='string'?metadata.shareTitle:title);
  for(const prop of ['og:description','twitter:description'])set(prop,'shareDescription' in metadata&&typeof metadata.shareDescription==='string'?metadata.shareDescription:description);
  const canonicalBase=document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href;
  const url=new URL(route.pathname.replace(/\/$/,'')||'/',canonicalBase??location.origin).href;
  for(const prop of ['og:url','twitter:url'])set(prop,url);
  const oldCanonical=document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  const canonical=oldCanonical??document.createElement('link');
  const originalHref=canonical.getAttribute('href');
  if(!oldCanonical){canonical.rel='canonical';document.head.append(canonical);}
  canonical.href=url;
  restorers.push(()=>{if(oldCanonical&&originalHref!==null)canonical.setAttribute('href',originalHref);else canonical.remove();});
  const params=new URLSearchParams(route.search);
  const filtered=route.pathname==='/themes'&&['q','budget','occasion','feature'].some(key=>params.has(key));
  const historical=['/terms','/privacy-policy','/agents/terms','/agents/privacy'].includes(route.pathname)&&params.has('version');
  set('robots',filtered||historical||pageIndexable===false?'noindex, follow':'index, follow');
  const image=imageOverride;
  const imageUrl=new URL(image||brandShare.path,url);
  const icon=document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
  const version=icon?new URL(icon.href).searchParams.get('v'):null;
  if(version&&imageUrl.origin===location.origin&&/^\/(brand|official)\//.test(imageUrl.pathname))imageUrl.searchParams.set('v',version);
  set('og:image',imageUrl.href);set('og:image:secure_url',imageUrl.href);
  set('og:image:type',typeOverride??brandShare.type);set('twitter:image',imageUrl.href);
  set('twitter:image:alt',alt??(image?title:brandShare.alt));
  if(width&&height){
   set('og:image:width',String(width));set('og:image:height',String(height));set('og:image:alt',alt??title);
  }else if(image){
   for(const property of ['og:image:width','og:image:height','og:image:alt']){
    const element=document.head.querySelector('meta[property="'+property+'"]');
    if(element){element.remove();restorers.push(()=>document.head.append(element));}
   }
  }else{
   set('og:image:width',String(brandShare.width));set('og:image:height',String(brandShare.height));set('og:image:alt',brandShare.alt);
  }
  return()=>restorers.reverse().forEach(restore=>restore());
 },[site,route.pathname,route.search,titleOverride,descriptionOverride,indexable,imageOverride,typeOverride,width,height,alt]);
 return null;
}
export function SiteHash(){
 const location=useLocation(),previous=useRef({path:'',hash:''});
 useEffect(()=>{
  const same=previous.current.path===location.pathname&&previous.current.hash===location.hash;
  previous.current={path:location.pathname,hash:location.hash};
  if(same&&location.state?.landingScroll!==true)return;
  if(location.state?.landingScroll===false||location.state?.storyY!==undefined||!location.hash||!/^#[a-z][a-z0-9-]+$/i.test(location.hash))return;
  const id=location.hash.slice(1);
  let frame=0,adjust:ReturnType<typeof setTimeout>|undefined,cancelled=false,lastTop=NaN;
  const root=document.getElementById('official-content');
  const measure=()=>{
   frame=0;
   const target=document.getElementById(id);
   if(!target||cancelled)return;
   const offset=parseFloat(getComputedStyle(target).scrollMarginTop)||0;
   const position=id==='home-hero'?0:Math.max(0,Math.round(target.getBoundingClientRect().top+window.scrollY-offset));
   if(position===lastTop)return;
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   const initial=Number.isNaN(lastTop);
   lastTop=position;
   clearTimeout(adjust);
   if(initial||reduced)window.scrollTo({top:position,behavior:reduced?'instant':'smooth'});
   else adjust=setTimeout(()=>window.scrollTo({top:position,behavior:'instant'}),100);
  };
  const queue=()=>{if(!frame&&!cancelled)frame=requestAnimationFrame(measure);};
  const sizes=new ResizeObserver(queue);
  const observer=new MutationObserver(queue);
  if(root){sizes.observe(root);observer.observe(root,{subtree:true,childList:true});}
  const stop=()=>{cancelled=true;sizes.disconnect();observer.disconnect();cancelAnimationFrame(frame);clearTimeout(adjust);};
  window.addEventListener('wheel',stop,{passive:true,once:true});window.addEventListener('touchstart',stop,{passive:true,once:true});
  const end=setTimeout(stop,2100);
  queue();
  return()=>{clearTimeout(end);stop();window.removeEventListener('wheel',stop);window.removeEventListener('touchstart',stop);};
 },[location.pathname,location.hash,location.key,location.state]);
 return null;
}
