import {useState,type MouseEventHandler} from 'react';
import {ArrowLeft,Play} from 'lucide-react';
import {Link} from 'react-router-dom';
import {heroDestinations,heroMedia,heroTitle,seasonalHeroScene,type HeroAction,type HeroAsset,type HeroDestination,type HeroConfig} from '../../website-cms/hero';
import type {WebsiteAppearance} from '../../website-cms/appearance';
import {publicPreviewPath} from './websiteCatalogModel';

import HeroAds from './HeroAds';
import type {HeroAd} from './heroAdSource';

function HeroScene({asset,home,appearance}:{asset:HeroAsset;home:boolean;appearance:WebsiteAppearance}){
 const media=heroMedia(asset);
 const [seasonFailed,setSeasonFailed]=useState(false);
 const season=seasonFailed?undefined:seasonalHeroScene(appearance);
 return <figure className="om-white-scene" data-season-scene={!!season}>
  <div className="om-white-scene-media">
   {season?<picture key={appearance}>
    <source media="(max-width:767px)" srcSet={season.media.small} type="image/webp"/>
    <img src={season.media.poster} width={season.media.width} height={season.media.height} alt="صندوق هدية أمنية بشريطها الأحمر" fetchPriority="high" onError={()=>setSeasonFailed(true)}/>
   </picture>:<picture>
     {media.small&&<source media="(max-width:767px)" srcSet={home?'/brand/v1/website/home-final/hero-mobile.webp':media.small} type="image/webp"/>}
     {media.webp&&<source srcSet={media.webp} type="image/webp"/>}
     <img src={media.poster} width={media.width} height={media.height} alt="صندوق هدية أبيض بفيونكة ساتان حمراء وظرف إهداء" fetchPriority="high"/>
   </picture>}
  </div>
 </figure>;
}

export default function WhiteHero({config,testTheme,preview=false,home=true,appearance='white',landingLinks,onTry,onAgentProgram,ads=[],seasonGreeting}:{config:HeroConfig;appearance?:WebsiteAppearance;testTheme?:string;preview?:boolean;home?:boolean;landingLinks?:Partial<Record<HeroDestination,string>>;onTry?:()=>void;onAgentProgram?:MouseEventHandler<HTMLAnchorElement>;ads?:HeroAd[];seasonGreeting?:string}){
 const {title,description,primary,secondary,scene}=config;
 const greeting=seasonGreeting??seasonalHeroScene(appearance)?.greeting;
 const hasCopy=greeting||(title.visible&&title.text)||(description.visible&&description.text);
 function cta(action:HeroAction,main:boolean){
  if(!action.visible||!action.text)return null;
  const to=landingLinks?landingLinks[action.destination]:action.destination==='try'&&testTheme?publicPreviewPath(testTheme):heroDestinations[action.destination]?.to;
  const trigger=action.destination==='try'?onTry:undefined;
  if(!to&&!trigger&&!preview)return null;
  const Icon=action.destination==='try'?Play:ArrowLeft;
  const className='of-button'+(main?'':' of-button-outline');
  const icon=home&&action.destination==='catalog'?null:<Icon aria-hidden size={17} fill={home&&action.destination==='try'?'currentColor':'none'}/>;
  return preview?<span className={className}>{home&&action.destination==='try'&&icon}{action.text}{(!home||action.destination!=='try')&&icon}</span>:
   trigger?<button className={className} type="button" onClick={trigger}>{icon}{action.text}</button>:
   <Link className={className} to={to!} onClick={action.destination==='agents'?onAgentProgram:undefined}>{home&&action.destination==='try'&&icon}{action.text}{(!home||action.destination!=='try')&&icon}</Link>;
 }
 return <section id={preview?undefined:'home-hero'} data-site-section={preview?undefined:'home-hero'}
  className="om-white-hero omx-hero" data-home-board={home&&!preview?'01':undefined} data-home-final={home||undefined} data-copy={!!hasCopy} data-scene={scene.visible}
  data-actions={primary.visible&&!!primary.text||secondary.visible&&!!secondary.text}>
  {scene.visible&&ads.length>0&&<HeroAds key={ads.map(row=>row.id+row.src+row.media).join('|')} rows={ads} preview={preview}/>}
  <div className="of-wrap om-white-hero-frame">
   <div className="om-white-hero-copy">
    {greeting&&<p className="om-hero-greeting">{greeting}</p>}
    {title.visible&&title.text?<h1>{title.text===heroTitle?<><span>هدايا مبتكرة</span><em>وتجارب استثنائية.</em></>:title.text}</h1>:<h1 className="of-sr-only">أمنية</h1>}
    {description.visible&&description.text&&<p>{description.text}</p>}
   </div>
   {scene.visible&&<HeroScene key={scene.asset+appearance} asset={scene.asset} appearance={appearance} home={home}/>}
   {(primary.visible&&primary.text||secondary.visible&&secondary.text)&&<div className="om-white-hero-actions">{cta(primary,true)}{cta(secondary,false)}</div>}
  </div>
 </section>;
}
