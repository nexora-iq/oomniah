import {ARROW_SLUG,ARROW_V2_RELEASE,ARROW_V2_REVIEW_PATH, approvedThemeRelease, launchTheme, KUROMI_SLUG, STARS_SLUG, STARS_V2_RELEASE, STARS_V2_REVIEW_PATH, BIRTHDAY_SLUG, BIRTHDAY_V2_RELEASE, BIRTHDAY_V2_REVIEW_PATH, RAIN_SLUG, RAIN_V5_RELEASE, RAIN_V5_REVIEW_PATH, LOVE_ME_SLUG, themeDisplayName} from '../theme-management/displayNames';
import {pinnedCinematicRelease, isCinematicSlug, localCinematicPreview} from '../theme-runtime/cinematicReleases';
import {isCurrentGiftTheme,RED_SCARF_SLUG,RED_SCARF_V3_RELEASE,RED_SCARF_V3_REVIEW_PATH,themePolishRelease,themePost05Release} from '../theme-management/displayNames';
import {FIRST_WISH_RELEASE,FIRST_WISH_SLUG} from '../theme-management/firstWish';
import React, { lazy, Suspense, useState, useEffect, useRef, useCallback } from 'react';
import {hasHelloKittyV4Release,usesHelloKittyV4,isHelloKittyV4Review} from '../theme-runtime/helloKittyRelease';
import {isKittyBoxV61,isKittyBoxV61Review} from '../theme-runtime/kittyBoxRelease';
const HelloKittyV4=lazy(()=>import('../theme-runtime/HelloKittyV4'));
const CinematicGift=lazy(()=>import('../theme-runtime/CinematicGift'));
const FirstWish=lazy(()=>import('../theme-runtime/first-wish/FirstWish'));
import PreparedThemeFrame, { type ThemeBridge } from '../theme-runtime/PreparedThemeFrame';
import type { GiftImage } from '../theme-runtime/media/types';
import { useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { FaArrowRight, FaEye, FaCopy, FaTimes, FaMobileAlt, FaCheckCircle } from 'react-icons/fa';
import ThemeOpeningScreen from '../theme-runtime/ThemeOpeningScreen';
import RecipientOpening from '../theme-runtime/RecipientOpening';
import WebsiteStatus from './oomniah/WebsiteStatus';
const KittyGift=lazy(()=>import('../theme-runtime/KittyGift'));
import {runtimeAssetUrls} from '../theme-management/assets';
import {runtimeId, runtimeSlots, runtimeExtension, slotsForTheme, type RuntimeAssets} from '../theme-management/runtimeSlots';
import { KITTY_THEME, PREPARED_THEMES, type GiftDraft } from '../theme-runtime/policy';
import {usePublishedPreviewMedia} from '../theme-management/previewMediaSettings';
import {analyticsRoute} from '../website-cms/analyticsScope';

const ThemeOneSoul=lazy(()=>import('./them-mul-player/ThemeOneSoul/ThemeOneSoul'));
const ThemeVoiceGift=lazy(()=>import('./them-mul-player/ThemeVoiceGift1'));

const noV4Photos:readonly GiftImage[]=[];
const helloKittyPreviewMessage='حبيت أهديك شي مختلف، شي كلما ترجعله تتذكر شكد وجودك حلو بحياتي. أتمنى تبقى ضحكتك وياك بكل أيامك، وتتحقق كل الأمنيات اللي بقلبك. 🎀';
const kittyBoxPreviewMessage='بهالصندوق تركت لك شوية فرح وذكرى حلوة. أتمنى كل مرة تفتحه تتذكر إن لك مكان غالي بقلبي. ♡';
const sampleV4Photos:readonly GiftImage[]=[
  {id:'v4-1',url:'/official/red-thread-detail.webp',order:0},
  {id:'v4-2',url:'/official/hero-gift.webp',order:1},
];
const sampleBirthdayPhotos:readonly GiftImage[]=[
  {id:'birthday-1',url:'/official/red-thread-detail.webp',order:0},
  {id:'birthday-2',url:'/official/hero-gift.webp',order:1},
  {id:'birthday-3',url:'/official/red-thread-story.webp',order:2},
];
const v4PhotoFixtures=new Map([1,3,12].map(count=>[
  count,Array.from({length:count},(_,id)=>({...sampleV4Photos[id%2],id:'v4-'+id,order:id})),
]));
const getCleanYouTubeEmbed = (url: string, start: number) => {
  if (!url) return '';
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  const ytId = (match && match[2].length === 11) ? match[2] : '';
  if (!ytId) return '';
  return `https://www.youtube.com/embed/${ytId}?autoplay=1&loop=1&playlist=${ytId}&controls=0&showinfo=0&rel=0&iv_load_policy=3&modestbranding=1&start=${start || 0}`;
};

const getGreetingText = (sGender: string, rGender: string) => {
  const isSenderMale = sGender === 'male' || sGender === 'ذكر';
  const isReceiverMale = rGender === 'male' || rGender === 'ذكر';
  return `${isSenderMale ? 'أرسل' : 'أرسلت'} ${isReceiverMale ? 'لك' : 'لكِ'} ${isSenderMale ? 'صديقك' : 'صديقتك'}`;
};

const syntheticTrack = "/tests/task20a/synthetic.mp3";

export default function ThemePreview(props:Parameters<typeof ThemePreviewContent>[0]){
 const location=useLocation(),navigate=useNavigate();
 const {themeSlug}=useParams();
 const fromLanding=location.state?.landingPreview===true;
 return <>
  <ThemePreviewContent {...props}/>
  {fromLanding&&(props.draftSlug??themeSlug)!==FIRST_WISH_SLUG&&<button type="button" className="gift-preview-back" onClick={()=>navigate(-1)}>العودة إلى الهدايا</button>}
 </>;
}

function ThemePreviewContent({images,draftSlug,draftGift,draftAssets,onRetry,newOrder=false,runtimeVersion,runtimeRelease,samplePreview=false}:{
 newOrder?:boolean; runtimeVersion?:string; runtimeRelease?:string; samplePreview?:boolean;
 images?:readonly GiftImage[]; draftSlug?:string; draftGift?:GiftDraft; draftAssets?:RuntimeAssets; onRetry?:()=>void;
}) {
  const {themeSlug:routeSlug}=useParams();
  const themeSlug=draftSlug??routeSlug;
  const [attempt,setAttempt]=useState(0);
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const {pathname}=useLocation();
  const draft = query.get('draft');
  const [fallback,setFallback]=useState(false);
  const retry=useCallback(()=>{
    if(onRetry){onRetry();return;}
    setFallback(false);setAttempt(value=>value+1);
  },[onRetry]);
  const embedded = !draftGift && !!draft && runtimeId.test(draft) && window.parent !== window;
  const firstWish=themeSlug===FIRST_WISH_SLUG;
  const firstWishReview=firstWish&&!draftGift&&!embedded&&(
    import.meta.env.MODE==='first-wish-review'||
    import.meta.env.DEV&&import.meta.env.VITE_LOCAL_INTEGRATION_TEST==='1'&&['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  );
  const [resolved,setResolved]=useState<{key:string;assets:RuntimeAssets;version?:string;release?:string;error?:boolean}>();
  const key = themeSlug+'/'+(embedded?draft:'catalog')+'/'+attempt;
  const reviewV4=isHelloKittyV4Review(themeSlug)&&(samplePreview||embedded);
  const reviewBox=isKittyBoxV61Review(themeSlug)&&samplePreview;
  const published=resolved?.key===key?resolved:undefined;
  const usesPublishedRelease=newOrder||(!draftGift&&!embedded);
  const storyVersion=runtimeVersion??(usesPublishedRelease?published?.version:undefined);
  const starsReview=themeSlug===STARS_SLUG&&localCinematicPreview(themeSlug)&&!draftGift&&!embedded&&(pathname===STARS_V2_REVIEW_PATH||query.get('release')===STARS_V2_RELEASE);
  const birthdayReview=themeSlug===BIRTHDAY_SLUG&&localCinematicPreview(themeSlug)&&!draftGift&&!embedded&&pathname===BIRTHDAY_V2_REVIEW_PATH;
  const arrowReview=themeSlug===ARROW_SLUG&&localCinematicPreview(themeSlug)&&!draftGift&&!embedded&&pathname===ARROW_V2_REVIEW_PATH;
  const rainReview=themeSlug===RAIN_SLUG&&localCinematicPreview(themeSlug)&&!draftGift&&!embedded&&pathname===RAIN_V5_REVIEW_PATH;
  const scarfReview=themeSlug===RED_SCARF_SLUG&&localCinematicPreview(themeSlug)&&!draftGift&&!embedded&&pathname===RED_SCARF_V3_REVIEW_PATH;
  const polish=themePolishRelease(themeSlug),post05=themePost05Release(themeSlug);
  const polishReview=!!polish&&localCinematicPreview(themeSlug)&&!draftGift&&!embedded&&
    pathname==='/preview/'+themeSlug&&query.get('revision')==='polish';
  const post05Review=!!post05&&localCinematicPreview(themeSlug)&&!draftGift&&!embedded&&pathname==='/preview/'+themeSlug&&query.get('revision')==='post05';
  const editionReview=post05Review||polishReview||starsReview||birthdayReview||arrowReview||rainReview||scarfReview;
  const publicRoute=analyticsRoute(pathname);
  const publishedMedia=usePublishedPreviewMedia(!draftGift&&!embedded&&!samplePreview&&!editionReview&&
   import.meta.env.MODE!=='first-wish-review'&&publicRoute?.preview&&publicRoute.theme===themeSlug&&
   isCurrentGiftTheme(themeSlug)?themeSlug:undefined);
  const media=publishedMedia.config;
  const reviewRelease=post05Review?post05:query.get('revision')==='polish'&&editionReview?polish:starsReview?STARS_V2_RELEASE:birthdayReview?BIRTHDAY_V2_RELEASE:arrowReview?ARROW_V2_RELEASE:rainReview?RAIN_V5_RELEASE:scarfReview?RED_SCARF_V3_RELEASE:undefined;
  const release=reviewRelease??runtimeRelease??(usesPublishedRelease?published?.release:undefined);
  const localStory=localCinematicPreview(themeSlug)&&!storyVersion&&!release&&samplePreview;
  const v4=reviewV4||usesHelloKittyV4(themeSlug,storyVersion,release);
  const story=pinnedCinematicRelease(themeSlug,storyVersion,release);
  useEffect(()=>{
    const label=themeDisplayName(themeSlug,'');
    if(!label)return;
    const previous=document.title;
    document.title=label+' | أمنية';
    return ()=>{document.title=previous;};
  },[themeSlug]);
  const box=reviewBox||isKittyBoxV61(themeSlug,storyVersion,release);
  useEffect(()=>{
    if(!themeSlug)return;
    if(firstWishReview)return;
    if(draftAssets){setResolved({key,assets:draftAssets});return;}
    if(embedded){
      const timeout=setTimeout(()=>setFallback(true),10000);
      const receive=(event:MessageEvent)=>{
        if(event.origin!==location.origin||event.source!==window.parent||event.data?.type!=='theme-draft-assets'||event.data.channel!==draft)return;
        const assets:RuntimeAssets={};
        for(const slot of runtimeSlots){
          const source=event.data.assets?.[slot];
          if(typeof source==='string'&&source.startsWith('blob:'+location.origin+'/')&&source.endsWith('#preview.'+runtimeExtension(slot)))assets[slot]=source;
        }
        clearTimeout(timeout);setFallback(false);
        setResolved({key,assets});
      };
      window.addEventListener('message',receive);
      window.parent.postMessage({type:'theme-draft-ready',channel:draft},location.origin);
      return()=>{clearTimeout(timeout);window.removeEventListener('message',receive);};
    }
    if(import.meta.env.VITE_ORDER_ISSUANCE_V1!=='true'||!slotsForTheme(themeSlug).length){
      setResolved({key,assets:{}});return;
    }
    const controller=new AbortController();
    const timeout=setTimeout(()=>{controller.abort();setResolved({key,assets:{},error:true});},5000);
    void import('../supabase').then(({supabase})=>
      supabase.rpc('oomniah_theme_runtime_preview_v1',{p_slug:themeSlug}).abortSignal(controller.signal))
      .then(({data,error})=>{if(!controller.signal.aborted)setResolved({key,assets:runtimeAssetUrls('preview',themeSlug,data),version:data?.version,release:approvedThemeRelease(themeSlug,data?.release)?data.release:undefined,error:!!error});})
      .catch(()=>{if(!controller.signal.aborted)setResolved({key,assets:{},error:true});})
      .finally(()=>clearTimeout(timeout));
    return()=>{controller.abort();clearTimeout(timeout);};
  },[themeSlug,draft,embedded,key,draftAssets,firstWishReview]);
  if(!publishedMedia.ready)return <RecipientOpening slug={themeSlug} phase="loading"/>;
  if(firstWish&&(firstWishReview||release===FIRST_WISH_RELEASE&&!!storyVersion||draftGift&&!newOrder&&!runtimeRelease||embedded&&published)){
    const male=firstWishReview&&query.get('voice')==='male';
    const message='بعد سنين، من ترجع لهالهدية، أتمنى تتذكر شكد فرحت وياك.\n\nكل عام وإنت بخير، وكل سنة والضحكة ما تفاركك. 🤍';
    const example:GiftDraft={
      sender_name:'نور',recipient_name:male?'علي':'سارة',recipient_gender:male?'male':'female',
      message:firstWishReview&&query.get('lines')==='50'?Array.from({length:50},(_,line)=>line%7===0&&line<49?'':`${line+1} · بعض اللحظات تبقى بذاكرتنا حتى لو مرّت سنين. 🤍`).join('\n'):message,
      song_url:media?.music??'',song_start_seconds:media?.start??0,
    };
    const gift=draftGift??example;
    const count=draftGift||embedded?0:firstWishReview&&query.get('photos')==='0'?0:firstWishReview&&query.get('photos')==='1'?1:3;
    const demo=Array.from({length:count},(_,index)=>({
      id:'first-wish-demo-'+index,order:index,url:`/official/first-wish/v1/wide/${['01-winter-door','02-wish-tree','04-midnight-globe'][index]}.webp`,
    }));
    return <Suspense fallback={<RecipientOpening slug={FIRST_WISH_SLUG} phase="loading"/>}>
      <FirstWish gift={gift} photos={images??media?.photos??demo}
        mode={{recipient:gift.recipient_name,gender:gift.recipient_gender,activate:async()=>{}}}/>
    </Suspense>;
  }
  if(firstWish)return published?<WebsiteStatus issue="load" retry={retry}/>:<RecipientOpening slug={FIRST_WISH_SLUG} phase="loading"/>;
  if(resolved?.key!==key&&(!(reviewV4||reviewBox||localStory||editionReview)||embedded)){
    if(isCinematicSlug(themeSlug)&&!embedded)return <RecipientOpening slug={themeSlug}/>;
    return <ThemeOpeningScreen theme={themeSlug??''} error={embedded&&fallback?'تعذّر استلام إعدادات المسودة من لوحة الإدارة.':undefined} onOpen={()=>{}} onRetry={retry}/>;
  }
  if(published?.error&&usesPublishedRelease&&!editionReview&&!runtimeVersion&&!runtimeRelease)
    return <WebsiteStatus issue="service" retry={retry}/>;
  if(usesPublishedRelease&&!editionReview&&!runtimeVersion&&!runtimeRelease&&((launchTheme(themeSlug)&&!storyVersion)||
     (!launchTheme(themeSlug)&&!draftSlug&&!embedded)))
    return <WebsiteStatus issue="missing" title="المعاينة غير متاحة"/>;
  if(!v4&&!runtimeVersion&&usesPublishedRelease&&hasHelloKittyV4Release(themeSlug))
    return <ThemeOpeningScreen theme={themeSlug??''} error="تعذّر تجهيز معاينة هذا الإصدار. حاول مجدداً." onOpen={()=>{}} onRetry={retry}/>;
  const notice=resolved?.error&&<div className="gift-preview-back" role="status">تعذّر تحميل إعدادات المعاينة. يُعرض التصميم الأصلي.</div>;
  if(story||(localStory&&isCinematicSlug(themeSlug))){
    const slug=story??themeSlug;
    if(!isCinematicSlug(slug))return null;
    const demo=!draftGift&&localCinematicPreview(slug);
    const birthday=slug===BIRTHDAY_SLUG;
    const stars=slug===STARS_SLUG;
    const kuromi=slug===KUROMI_SLUG;
    const arrow=slug===ARROW_SLUG;
    const polished=(!!polish&&release===polish)||(!!post05&&release===post05);
    const rainV5=slug===RAIN_SLUG&&(release===RAIN_V5_RELEASE||polished);
    const scarfV3=slug===RED_SCARF_SLUG&&(release===RED_SCARF_V3_RELEASE||polished);
    const love=slug===LOVE_ME_SLUG||birthday||stars||kuromi||rainV5||scarfV3;
    const male=demo&&query.get('voice')==='male';
    const longNames=(arrow||birthday||stars||kuromi||rainReview||scarfReview)&&demo&&query.get('names')==='long';
    const example:GiftDraft={
      sender_name:longNames?'نور أحمد عبد الرحمن — Noor Al-Rubaie '.repeat(4).trim():demo?(love?'أحمد':'نور'):'مرسل الهدية',
      sender_gender:(kuromi||rainReview)&&demo?query.get('sender')??undefined:undefined,
      recipient_name:longNames?'علي عبد الرحمن السامرائي — Ali Al-Samarrai '.repeat(4).trim():demo?(stars&&query.get('names')==='arabic'?'عَبْدُ الرَّحْمَن':stars&&query.get('names')==='latin'?'Mariam Noor':male?'علي':'سارة'):'مستلم الهدية',
      recipient_gender:editionReview&&query.get('voice')==='neutral'?'':male?'male':'female',
      message:editionReview&&query.get('lines')==='limit'
        ?[...('ذِكرى  OOMNIA 🌧️\n\nبعد سنين تبقى هاللحظة. '.repeat(1800))].slice(0,50000).join('')
        :(arrow||birthday||stars||kuromi||rainReview||scarfReview)&&demo&&query.get('lines')==='0'?'':demo&&['15','50','200'].includes(query.get('lines')??'')
        ?Array.from({length:Number(query.get('lines'))},(_,i)=>i%5===0?'':(i+1)+' — ذِكرى  🌧️  OOMNIA').join('\n')
        :birthdayReview?(male?'كل عام وإنتَ بخير يا أحلى صدفة بحياتي. أتمنى كل أيامك تكون فرح، وكل أمنياتك تتحقق.':'كل عام وإنتِ بخير يا أحلى صدفة بحياتي. أتمنى كل أيامج تكون فرح، وكل أمنياتج تتحقق.')
        :birthday?'كل عام وأنت بخير، أتمنى هالسنة تحمل لك فرحة تليق بيك. 🎈':rainV5?'بعض اللحظات تبقى ببالنا،\nمهما صار بيناتنا ومهما مرّ وقت.\nكل ما ينزل المطر أتذكّرك،\nوأتمنى لو كنت هسّه يمي.':'بعض اللحظات تبقى ببالنا، مهما صار بينّا وبينها وقت. ❤️',
      song_url:media?.music??(demo&&query.get('track')==='mp3'?(editionReview?'/tests/task20a/stars-review.mp3':syntheticTrack):''),song_start_seconds:media?.start??(demo&&query.get('track')==='mp3'?1:0),
    };
    const reviewShareUrl=(arrow||kuromi)&&demo?new URL('/preview/'+slug,location.origin).href:undefined;
    const count=demo&&(editionReview?['1','2','3','5','12','20']:['1','2','20']).includes(query.get('photos')??'')?Number(query.get('photos')):0;
    const samplePhotos=birthdayReview||rainReview||scarfReview?sampleBirthdayPhotos:sampleV4Photos;
    const publishedV2=!draftGift&&!embedded&&!editionReview&&(release==='v2'||polished)&&(arrow||birthday||stars);
    const reception=(post05Review||polishReview||publishedV2||((rainV5||scarfV3)&&!draftGift&&!embedded)||arrowReview||birthdayReview||(starsReview&&query.get('gate')==='1'))?{recipient:example.recipient_name,gender:example.recipient_gender,activate:async()=>{}}:undefined;
    return <Suspense fallback={<RecipientOpening slug={slug} phase="loading"/>}>
      <CinematicGift slug={slug} version={localStory?undefined:storyVersion} release={release} gift={draftGift??example}
        reviewShareUrl={reviewShareUrl} recipientMode={reception}
        photos={images??media?.photos??Array.from({length:count},(_,i)=>({...samplePhotos[i%samplePhotos.length],id:'story-'+i,order:i}))}/>
      {editionReview&&!polishReview&&!rainReview&&!scarfReview&&<button type="button" className="gift-preview-back" style={birthdayReview||arrowReview?{zIndex:2147482001}:undefined} onClick={()=>navigate('/themes/'+slug)}>العودة إلى الهدايا</button>}
    </Suspense>;
  }
  if(box){
    const fixture=reviewBox&&!draftGift;
    const song=fixture&&query.get('track')==='mp3'?'/tests/task20a/synthetic.mp3':undefined;
    return <Suspense fallback={null}>
      <HelloKittyV4 key={key+':box'} kind="box"
        sender={draftGift?.sender_name??'مرسل الهدية'} recipient={draftGift?.recipient_name??'صاحب الهدية'}
        gender={draftGift?.recipient_gender??(fixture&&query.get('voice')==='male'?'male':'female')}
        message={draftGift?.message??kittyBoxPreviewMessage} photos={images??(fixture&&query.get('photos')==='1'?sampleV4Photos:noV4Photos)}
        music={draftGift?.song_url||song} startSecond={draftGift?.song_start_seconds??(song?1:0)}/>
    </Suspense>;
  }
  if (themeSlug === KITTY_THEME) return <>
    <Suspense fallback={<RecipientOpening slug={themeSlug}/>}>
      <KittyGift key={key} preview images={images} previewAssets={resolved?.assets} draftGift={draftGift}/>
    </Suspense>
    {notice}
    {!embedded&&!draftGift&&<button className="gift-preview-back" onClick={() => navigate(-1)}>رجوع — وضع المعاينة</button>}
  </>;
  if(v4){
    const fixture=reviewV4&&samplePreview&&!draftGift&&!embedded&&query.get('sample')==='v4';
    const requestedCount=fixture?Number(query.get('photos')??'3'):0;
    const count=[0,1,3,12].includes(requestedCount)?requestedCount:3;
    const examplePhotos=fixture?(v4PhotoFixtures.get(count)??noV4Photos):noV4Photos;
    const extra=query.get('long')==='1'&&fixture;
    const message=draftGift?.message.trim()?draftGift.message:extra
      ?Array.from({length:24},(_,i)=>(i+1)+' — '+helloKittyPreviewMessage).join('\n\n'):helloKittyPreviewMessage;
    return <Suspense fallback={null}>
      <HelloKittyV4 key={key+':v4'}
        sender={draftGift?.sender_name??(fixture?(extra?'نور الهدى مجيد عبد الكريم الحسناوي':'نور'):'مرسل الهدية')}
        recipient={draftGift?.recipient_name??(fixture?(extra?'سارة عبد الرحمن نوري سالم الحسيني':'سارة'):'صاحب الهدية')}
        gender={draftGift?.recipient_gender??(fixture&&query.get('voice')==='male'?'male':'female')}
        message={message}
        photos={images??examplePhotos}
        music={draftGift?.song_url||(fixture?(query.get('track')==='youtube'?'https://www.youtube.com/watch?v=b2vxSfbuA8o':query.get('track')==='mp3'?'/tests/task20a/synthetic.mp3':undefined):undefined)}
        startSecond={draftGift?.song_url?draftGift.song_start_seconds:fixture&&query.get('track')==='youtube'?190:0}/>
    </Suspense>;
  }
  return <>{notice}<LegacyThemePreview key={key} themeSlug={themeSlug} images={images} assets={resolved?.assets??{}} embedded={embedded||!!draftGift} draftGift={draftGift} onRetry={retry}/></>;
}

function LegacyThemePreview({themeSlug,images,assets,embedded,draftGift,onRetry}:{
 themeSlug?:string;images?:readonly GiftImage[];assets:RuntimeAssets;embedded:boolean;draftGift?:GiftDraft;onRetry:()=>void;
}) {
  const navigate = useNavigate();
  const bridge = useRef<ThemeBridge>(null);
  const [ready, setReady] = useState(false);
  const [opened, setOpened] = useState(false);
  const [voiceCycle,setVoiceCycle]=useState(0);
  const restartTheme=()=>{setReady(false);setOpened(false);setVoiceCycle(n=>n+1);};
  const [loadError, setLoadError] = useState(false);
  const [videoFallback,setVideoFallback]=useState(false);
  
  // 🌟 استخدام الغرف العشوائية للـ VIP
  const [searchParams] = useSearchParams();
  const roomQuery = searchParams.get('room');
  useEffect(() => { setReady(false); setOpened(false); setLoadError(false); }, [themeSlug, roomQuery]);
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => { if (event.persisted && (PREPARED_THEMES.includes(themeSlug ?? '') || themeSlug === 'voice-gift1')) onRetry(); };
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, [themeSlug,onRetry]);
  useEffect(() => {
    if (themeSlug !== 'voice-gift1' || ready) return;
    const timeout = setTimeout(() => setLoadError(true), 25000);
    return () => clearTimeout(timeout);
  }, [themeSlug, ready]);
  

  const [showMultiplayerHint, setShowMultiplayerHint] = useState(true);
  
  // حالة الزر بعد النسخ
  const [isCopied, setIsCopied] = useState(false);

  const isMultiplayer = themeSlug === 'one-soul' || themeSlug === 'voice-gift1';

  // 1. توليد غرفة عشوائية للثيمات الثنائية
  useEffect(() => {
    if (isMultiplayer && !roomQuery && !draftGift) {
      const uniqueRoomId = 'prev_' + crypto.randomUUID();
      navigate(`/preview/${themeSlug}?room=${uniqueRoomId}`, { replace: true });
    }
  }, [isMultiplayer, roomQuery, navigate, themeSlug,draftGift]);

  // 🌟 البيانات التجريبية
  const mockOrderData = {
    short_id: roomQuery || 'PREVIEW_DEFAULT',
    sender_name: 'أحمد',
    recipient_name: 'سارة',
    message: 'هذه مجرد معاينة تجريبية للثيم! عند طلبك الحقيقي، ستظهر رسالتك الخاصة هنا لتفاجئ من تحب بأجمل طريقة ممكنة ✨.',
    song_url:'',
    song_start_seconds:0,
    sender_gender: 'male',
    recipient_gender: 'female',
    ...draftGift,
  };

  // 🌟 تحويل البيانات للهيكل الذي تتوقعه مكونات الـ VIP (حل مشكلة TypeScript)
  const formattedVipOrderData = {
    sender_name: mockOrderData.sender_name,
    receiver_name: mockOrderData.recipient_name, // استخدام receiver_name بدل recipient_name
    message: mockOrderData.message,
    audio_url: mockOrderData.song_url            // استخدام audio_url بدل song_url
  };

  // 2. تهيئة الثيمات العادية (HTML)
  const iframeUrl = (() => {
    if (!themeSlug || isMultiplayer) return null;
    
    const cleanYtUrl = getCleanYouTubeEmbed(mockOrderData.song_url, mockOrderData.song_start_seconds);
    const greeting = getGreetingText(mockOrderData.sender_gender, mockOrderData.recipient_gender);

    const queryParams = new URLSearchParams({
      sender: mockOrderData.sender_name,
      recipient: mockOrderData.recipient_name,
      message: mockOrderData.message,
      yt: mockOrderData.song_url,
      yt_clean: cleanYtUrl,
      greeting: greeting,
      gender: mockOrderData.recipient_gender
    }).toString();

    return PREPARED_THEMES.includes(themeSlug) ? `/themes/${themeSlug}/index.html` : `/themes/${themeSlug}/index.html?${queryParams}`;
  })();

  // 🌟 دالة النسخ الذكية
  const copyPreviewLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setIsCopied(true);
    setTimeout(() => {
      setIsCopied(false);
    }, 2500);
  };

  // ==========================================
  // عناصر الواجهة المشتركة
  // ==========================================
  const backButton = !embedded&&(
    <button onClick={() => navigate(-1)} style={{ position: 'fixed', top: '20px', left: '20px', zIndex: 9999998, background: 'rgba(255, 255, 255, 0.9)', backdropFilter: 'blur(10px)', border: '1px solid #e2e8f0', borderRadius: '50px', padding: '10px 20px', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'bold', color: '#1e293b', boxShadow: '0 4px 15px rgba(0,0,0,0.1)', cursor: 'pointer' }}>
      <FaArrowRight /> رجوع للمتجر
    </button>
  );

  const previewBadge = !draftGift&&(
    <div style={{ position: 'fixed', bottom: '20px', left: '50%', transform: 'translateX(-50%)', zIndex: 9999998, background: 'rgba(30, 41, 59, 0.85)', backdropFilter: 'blur(10px)', color: '#fff', padding: '10px 20px', borderRadius: '30px', fontSize: '14px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '8px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
      <FaEye color="#0ea5e9" /> وضع المعاينة
    </div>
  );

  const multiplayerHintOverlay = (
    <div style={{
      position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
      background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(5px)',
      display: 'flex', justifyContent: 'center', alignItems: 'center',
      zIndex: 9999999, padding: '20px'
    }}>
      <div style={{
        background: '#ffffff', padding: '30px', borderRadius: '24px', width: '100%', maxWidth: '400px',
        textAlign: 'center', direction: 'rtl', boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
        position: 'relative', animation: 'fadeInScale 0.3s ease'
      }}>
        <button onClick={() => setShowMultiplayerHint(false)} style={{ position: 'absolute', top: '15px', right: '15px', background: '#f1f5f9', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '16px', width: '35px', height: '35px', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', transition: '0.2s' }}>
          <FaTimes />
        </button>
        
        <div style={{ fontSize: '40px', marginBottom: '15px', display: 'flex', justifyContent: 'center', gap: '10px', color: '#0ea5e9' }}>
          <FaMobileAlt /> <FaMobileAlt />
        </div>
        
        <h3 style={{ margin: '0 0 15px', color: '#1e293b', fontSize: '22px', fontWeight: '900' }}>تجربة ثنائية مذهلة!</h3>
        
        <p style={{ margin: '0 0 25px', color: '#475569', fontSize: '16px', lineHeight: '1.7', fontWeight: 'bold' }}>
          هذا الثيم مخصص لشخصين. <br/>
          <span style={{ color: '#dc2626' }}>أبقي الرابط مفتوحاً في هذا الجهاز</span>، 
          وانسخ الرابط وافتحه في جهاز ثاني لتعيش التجربة!
        </p>

        <button 
          onClick={copyPreviewLink} 
          style={{ 
            background: isCopied ? '#10b981' : 'linear-gradient(45deg, #0ea5e9, #3b82f6)', 
            color: '#fff', border: 'none', padding: '14px 20px', borderRadius: '15px', 
            fontWeight: 'bold', width: '100%', cursor: 'pointer', display: 'flex', 
            justifyContent: 'center', alignItems: 'center', gap: '10px', fontSize: '16px', 
            boxShadow: isCopied ? '0 10px 20px rgba(16, 185, 129, 0.3)' : '0 10px 20px rgba(14, 165, 233, 0.3)',
            transition: 'all 0.3s ease'
          }}
        >
          {isCopied ? <><FaCheckCircle /> تم نسخ الرابط بنجاح!</> : <><FaCopy /> انسخ رابط المعاينة</>}
        </button>
      </div>
      <style>{`@keyframes fadeInScale { from { opacity: 0; transform: scale(0.9); } to { opacity: 1; transform: scale(1); } }`}</style>
    </div>
  );

  // ==========================================
  // العرض (Render)
  // ==========================================
  if (themeSlug === 'one-soul') {
    if (!roomQuery&&!draftGift) return null;
    return (
      <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative' }}>
        {backButton}
        {previewBadge}
        {showMultiplayerHint && multiplayerHintOverlay}
        <Suspense fallback={<RecipientOpening slug={themeSlug}/>}><ThemeOneSoul roomId={mockOrderData.short_id} orderData={formattedVipOrderData} /></Suspense>
      </div>
    );
  }

  if (themeSlug === 'voice-gift1') {
    if (!roomQuery&&!draftGift) return null;
    return (
      <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', position: 'relative' }}>
        {backButton}
        {previewBadge}
        {opened && !draftGift && showMultiplayerHint && multiplayerHintOverlay}
        <div inert={!opened} style={{opacity:opened?1:0,pointerEvents:opened?'auto':'none'}}><Suspense fallback={null}><ThemeVoiceGift key={voiceCycle} localPreview={!!draftGift} onRestart={restartTheme} roomId={mockOrderData.short_id} orderData={formattedVipOrderData} images={images} active={opened} onReady={() => setReady(true)} onResourceError={()=>setLoadError(true)} /></Suspense></div>
        {!opened && <ThemeOpeningScreen theme={themeSlug} assets={assets} preview ready={ready} error={loadError?'تعذّر تحميل الهدية. حاول مجدداً.':undefined} onOpen={()=>setOpened(true)} onRetry={onRetry} />}
      </div>
    );
  }

  if (iframeUrl) {
    if (PREPARED_THEMES.includes(themeSlug ?? '')) return <>
      <PreparedThemeFrame key={iframeUrl} ref={bridge} onRestart={restartTheme} src={iframeUrl} images={images} opened={opened} video={assets.video} onAssetError={()=>setVideoFallback(true)}
        gift={{sender:mockOrderData.sender_name,recipient:mockOrderData.recipient_name,message:mockOrderData.message,yt:mockOrderData.song_url,yt_clean:getCleanYouTubeEmbed(mockOrderData.song_url,mockOrderData.song_start_seconds),greeting:getGreetingText(mockOrderData.sender_gender,mockOrderData.recipient_gender),gender:mockOrderData.recipient_gender}} onReady={() => setReady(true)} onError={() => setLoadError(true)} />
      {backButton}{previewBadge}
      {!opened && <ThemeOpeningScreen theme={themeSlug!} assets={assets} preview ready={ready} error={loadError?'تعذّر تحميل الهدية. حاول مجدداً.':undefined} onOpen={()=>{if(bridge.current?.open())setOpened(true);else setLoadError(true);}} onRetry={onRetry}>
        {videoFallback&&<p className="theme-slot-warning" role="status">تعذّر تشغيل الفيديو المخصص. يُعرض الفيديو الأصلي.</p>}
      </ThemeOpeningScreen>}
    </>;
    return (
      <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: '#000', position: 'relative' }}>
        {backButton}
        {previewBadge}
        <iframe src={iframeUrl} style={{ width: '100%', height: '100%', border: 'none', display: 'block' }} allow="autoplay; fullscreen" title="Theme Preview" />
      </div>
    );
  }

  if (PREPARED_THEMES.includes(themeSlug ?? '') || themeSlug==='voice-gift1') return <ThemeOpeningScreen theme={themeSlug!} onOpen={()=>{}} onRetry={onRetry} />;

  return (
    <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#f8fafc', color: '#64748b', fontWeight: 'bold' }}>
      جاري تهيئة المعاينة الحيّة...
    </div>
  );
}
