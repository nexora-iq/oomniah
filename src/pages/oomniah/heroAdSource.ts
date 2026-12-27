import {useEffect,useState} from 'react';
import {useDraftAssets,usePublicSite,websiteServerNow} from '../../website-cms/publicSite';
import {assetUrl} from '../../website-cms/assets';
import {siteTarget,socialHref} from '../../website-cms/social';
import type {SiteAd} from '../../website-cms/editorial';

export type HeroAd={id:string;src:string;media:SiteAd['media'];alt:string;href?:string;label?:string;external?:boolean};
export function useHeroAds():HeroAd[]{
 const site=usePublicSite(),{content}=site,assets=useDraftAssets(),[now,setNow]=useState(websiteServerNow);
 const section=content.sections.find(row=>row.id==='story-ads-section'&&row.visible);
 const ads=content.editorial?.ads;
 useEffect(()=>{setNow(websiteServerNow());},[content]);
 useEffect(()=>{
  const current=websiteServerNow(),times=(ads??[]).filter(row=>row.placement==='home'&&row.visible&&row.state==='published')
   .flatMap(row=>[Date.parse(row.starts),Date.parse(row.ends)]).filter(time=>time>current);
  if(!times.length)return;
  const timer=setTimeout(()=>setNow(websiteServerNow()),Math.min(2147483000,Math.min(...times)-current+20));
  return()=>clearTimeout(timer);
 },[ads,now]);
 if(!section||(site.version!=='draft'&&site.publicationStatus!=='ready'))return [];
 const items:HeroAd[]=(ads??[]).filter(row=>row.placement==='home'&&row.visible&&row.state==='published'&&
  Date.parse(row.starts)<=now&&now<Date.parse(row.ends)).toSorted((a,b)=>b.priority-a.priority).slice(0,6).flatMap(row=>{
   const src=assets?assets[row.asset]:assetUrl(row.asset,row.media);
   const href=row.type==='external'?socialHref('website',row.href):siteTarget(row.href)||
    (/^\/themes\/[a-z0-9_-]+$/.test(row.href)?row.href:null);
   return src?[{id:row.id,src,media:row.media,alt:row.alt,href:href??undefined,label:row.button,external:row.type==='external'}]:[];
  });
 const image=section.image&&(assets?assets[section.image]:assetUrl(section.image));
 return items.length||!image?items:[{id:'screen-image',src:image,media:'image',alt:section.alt}];
}

