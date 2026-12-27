import {useEffect,useState} from 'react';
import WhiteHero from '../../pages/oomniah/WhiteHero';
import type {HeroAd} from '../../pages/oomniah/heroAdSource';
import {websiteAppearance} from '../../website-cms/appearance';
import {defaultHero} from '../../website-cms/hero';
import {usePublicSite} from '../../website-cms/publicSite';
import type {SiteContent} from '../../website-cms/content';
import {Button} from '../ui';
import {call,type Snapshot} from './api';
import '../../pages/oomniah/official.css';
import '../../pages/oomniah/brand-site.css';
import '../../pages/oomniah/cinematic.css';
import '../../pages/oomniah/white-website.css';
import '../../pages/oomniah/white-home-final.css';
import '../../pages/oomniah/website-palette.css';
import '../../pages/oomniah/website-appearance-final.css';
import '../../pages/oomniah/website-experience-02.css';

export default function ScreenHeroPreview({content,data,revision}:{content:SiteContent;data:Snapshot;revision:string}){
 const [mobile,setMobile]=useState(false),[media,setMedia]=useState<HeroAd[]>([]),[error,setError]=useState(false),[loaded,setLoaded]=useState(false);
 const published=usePublicSite(),appearance=websiteAppearance(content.appearance??published.content.appearance);
 const config=published.content.website_hero?.[appearance]??defaultHero;
 useEffect(()=>{
  const section=content.sections.find(row=>row.id==='story-ads-section'&&row.visible);
  const now=Date.parse(data.now),controller=new AbortController(),urls:string[]=[];
  setError(false);setLoaded(false);
  const publishedRows=(content.editorial?.ads??[]).filter(row=>row.placement==='home'&&row.visible&&row.state==='published'&&Date.parse(row.starts)<=now&&Date.parse(row.ends)>now)
   .toSorted((a,b)=>b.priority-a.priority).slice(0,6);
  const rows=section?(publishedRows.length?publishedRows:section.image?[{id:'screen-image',asset:section.image,media:'image' as const,alt:section.alt}]:[]):[];
  void Promise.all(rows.map(async(row)=>{
   try{
    const raw=await call<string>('oomniah_website_asset_admin_v1',{p_revision:revision,p_asset:row.asset},controller.signal);
    if(controller.signal.aborted)return null;
    const mime=data.assets.find(asset=>asset.id===row.asset)?.mime;
    if(mime!==(row.media==='video'?'video/mp4':'image/png'))return null;
    const src=URL.createObjectURL(new Blob([Uint8Array.from(atob(raw),value=>value.charCodeAt(0))],{type:mime}));
    urls.push(src);return {id:row.id,src,media:row.media,alt:row.alt};
   }catch{return null;}
  })).then(result=>{
   if(controller.signal.aborted)return;
   setMedia(result.filter((row):row is HeroAd=>row!==null));setError(result.some(row=>row===null));setLoaded(true);
  });
  return()=>{controller.abort();urls.forEach(src=>URL.revokeObjectURL(src));};
 },[content,data.now,data.assets,revision]);
 return <>
  <div className="ap-actions"><Button kind={mobile?'quiet':'primary'} onClick={()=>setMobile(false)}>الحاسوب</Button>
   <Button kind={mobile?'primary':'quiet'} onClick={()=>setMobile(true)}>الهاتف</Button></div>
  <p className="ap-note">المعاينة تعرض العناصر المؤهلة للرئيسية في وقت قراءة الإعدادات.</p>
  {error&&<p role="alert">تعذّر عرض بعض الوسائط. تُستخدم الخلفية المعتمدة عند غيابها.</p>}
  <div className="of-site of-brand-site of-cinematic om-hero-preview omx-screen-preview" data-preview-mobile={mobile} data-public-appearance data-website-theme={appearance} dir="rtl">
   <WhiteHero config={config} appearance={appearance} ads={loaded?media:[]} seasonGreeting={published.content.website_atmosphere?.[appearance]?.greeting} preview onTry={()=>{}}/>
  </div>
 </>;
}
