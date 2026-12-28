import {loadPublicModule} from '../theme-runtime/publicModules';
import type {GiftAudioController} from '../theme-runtime/media/types';
import RecipientOpening from '../theme-runtime/RecipientOpening';
import WebsiteStatus from './oomniah/WebsiteStatus';
import React, { lazy, Suspense, useEffect, useState, useRef, type ReactNode } from 'react';
import {pinnedCinematicRelease} from '../theme-runtime/cinematicReleases';
const CinematicGift=lazy(()=>import('../theme-runtime/CinematicGift'));
const FirstWish=lazy(()=>import('../theme-runtime/first-wish/FirstWish'));
import {FIRST_WISH_RELEASE,FIRST_WISH_SLUG} from '../theme-management/firstWish';
import {isHelloKittyCinematic,usesHelloKittyV4} from '../theme-runtime/helloKittyRelease';
const HelloKittyV4=lazy(()=>import('../theme-runtime/HelloKittyV4'));
const noKittyPhotos:readonly GiftImage[]=[];
const HelloKittyEdition=lazy(()=>import('../theme-runtime/HelloKittyEdition'));
import {communicationsEnabled} from '../communications/api';
import {GiftCampaigns} from '../communications/PublicCampaigns';
import { useParams } from 'react-router-dom';
import { supabase } from '../supabase';
import { readRecipientGift, purgeLegacyGiftCache, type PublicGift } from '../security/publicData';
import PageLoading from '../brand/PageLoading';
import { SECURITY_RPC_V1 } from '../security/client';
import PreparedThemeFrame, { type ThemeBridge } from '../theme-runtime/PreparedThemeFrame';
import type { GiftImage } from '../theme-runtime/media/types';
import {useRecipientHost,type RecipientEntry,type ResourceIssue,type RecipientMode} from '../theme-runtime/recipientHost';
import KittyGift from '../theme-runtime/KittyGift';
import { KITTY_THEME, giftAccessError } from '../theme-runtime/policy';
import { issuanceEnabled, confirmRecipientAccess, prepareRecipientActivation } from '../issuance/runtimeLifecycle';


// 🌟 استدعاء الثيمات الـ VIP كـ React Components
const loadOneSoul=()=>import('./them-mul-player/ThemeOneSoul/ThemeOneSoul');
const ThemeOneSoul=lazy(loadOneSoul);
// تأكد أن اسم الملف هو ThemeVoiceGift1 أو حسب اللي عندك
import ThemeVoiceGift from './them-mul-player/ThemeVoiceGift1'; 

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
  const action = isSenderMale ? 'أرسل' : 'أرسلت';
  const preposition = isReceiverMale ? 'إلك' : 'إلج';
  const friend = isSenderMale ? (isReceiverMale?'صديقك':'صديقج') : (isReceiverMale?'صديقتك':'صديقتج');
  return `${action} ${preposition} ${friend}`;
};

export default function Viewer({ images, theme, token, initialGift }: { images?: readonly GiftImage[];theme?:string;token?:string;initialGift?:PublicGift }) {
  const params=useParams(),themeSlug=theme??params.themeSlug,shortId=token??params.shortId;
  useEffect(() => {
    try { purgeLegacyGiftCache(sessionStorage); } catch { /* Storage may be disabled. */ }
  }, []);
  const afterOpen=communicationsEnabled&&shortId?<GiftCampaigns key={shortId} shortId={shortId}/>:null;
  return themeSlug===KITTY_THEME?<KittyGift key={shortId} shortId={shortId} images={images} afterOpen={afterOpen}/>:
   <RecipientViewer key={`${themeSlug}/${shortId}`} themeSlug={themeSlug} shortId={shortId} initialGift={initialGift} images={images} afterOpen={afterOpen}/>;
}

function RecipientViewer({images,afterOpen,themeSlug,shortId,initialGift}:{images?:readonly GiftImage[];afterOpen?:ReactNode;themeSlug?:string;shortId?:string;initialGift?:PublicGift}){
  const [dataAttempt,setDataAttempt]=useState(0);
  const [error,setError]=useState<string|null>(null);
  const [orderData,setOrderData]=useState<PublicGift|null>(initialGift??null);
  const [isOpened,setIsOpened]=useState(false);
  const [activationExpiry,setActivationExpiry]=useState<string|null>(null);
  useEffect(()=>{
    const revalidate=()=>setDataAttempt(value=>value+1);
    const restore=(event:PageTransitionEvent)=>{if(event.persisted)revalidate();};
    window.addEventListener('pageshow',restore);
    window.addEventListener('online',revalidate);
    return ()=>{
      window.removeEventListener('pageshow',restore);
      window.removeEventListener('online',revalidate);
    };
  },[]);
  useEffect(()=>{
    if(dataAttempt===0&&initialGift)return;
    let current=true;
    const giftRequest=new AbortController();
    const requestTimeout=setTimeout(()=>giftRequest.abort(),15000);

    const processGift = async () => {
      try {
        if (!themeSlug || !shortId) return;

        // '*' is retained ONLY in the explicitly legacy transport until schema
        // review (sender_gender may be optional). Never retain the full response.
        const result = await readRecipientGift(supabase, shortId, SECURITY_RPC_V1, giftRequest.signal, '*', issuanceEnabled);
        if (!current) return;
        if (result.outcome !== 'ok') { setError(result.outcome === 'activation_expired' ? 'expired' : result.outcome); return; }
        const giftData = result.gift!;
        if (giftData.lifecycle_policy && giftData.lifecycle_policy !== 'legacy' && giftData.theme_slug !== themeSlug && giftData.deliverySlug !== themeSlug) { setError('not_found'); return; }

        if (giftData.status === 'inactive' || giftData.status === 'disabled') { setError('blocked'); return; }
        if (!giftData.serverValidated && new Date(giftData.expires_at!) < new Date()) { setError('expired'); return; }

        setError(null);
        setOrderData(previous=>previous&&JSON.stringify(previous)===JSON.stringify(giftData)?previous:giftData);

      } catch {
        if (!current) return;
        setError(previous=>previous??'resource');
      }
    };

    void processGift().finally(() => clearTimeout(requestTimeout));
    return () => { current = false; clearTimeout(requestTimeout); giftRequest.abort(); };
  },[themeSlug,shortId,dataAttempt,initialGift]);
  useEffect(()=>{if(orderData)prepareRecipientActivation(orderData);},[orderData]);
  // An opened journey can tolerate a transport failure, but a known deadline still applies.
  const expiresAt=isOpened?Date.parse(orderData?.expires_at??activationExpiry??''):NaN;
  useEffect(()=>{
    if(!Number.isFinite(expiresAt))return;
    let timer:number;
    const enforce=()=>{
      clearTimeout(timer);
      const remaining=expiresAt-Date.now();
      if(remaining<=0){setError('expired');return;}
      timer=window.setTimeout(enforce,Math.min(remaining,2147483647));
    };
    enforce();
    window.addEventListener('pageshow',enforce);
    return ()=>{clearTimeout(timer);window.removeEventListener('pageshow',enforce);};
  },[expiresAt]);
  const recipientMode=orderData?{
    recipient:orderData.recipient_name,gender:orderData.recipient_gender,
    activate:async(event:Event,signal:AbortSignal)=>{
      const activated=await confirmRecipientAccess(orderData,event,signal,async activationSignal=>{
        const current=await readRecipientGift(supabase,orderData.short_id,SECURITY_RPC_V1,activationSignal,undefined,issuanceEnabled);
        if(current.outcome!=='ok'||!current.gift||giftAccessError(current.gift)){
          if(!activationSignal.aborted)setError(current.outcome==='activation_expired'?'expired':current.outcome==='ok'?'expired':current.outcome);
          throw Error('GIFT_ACCESS');
        }
      }).catch(failure=>{
        const outcome=(failure as {outcome?:string}).outcome;
        if(!signal.aborted&&outcome&&['blocked','expired','not_found','maintenance','activation_expired'].includes(outcome))setError(outcome==='activation_expired'?'expired':outcome);
        throw failure;
      });
      if(!signal.aborted){
        if(activated)setActivationExpiry(activated.expires_at);
        setIsOpened(true);
      }
    },
  }:undefined;
  const rendererSlug=orderData?.deliverySlug && orderData.theme_slug ? orderData.theme_slug : themeSlug;
  const loading=orderData?<RecipientOpening slug={rendererSlug} phase="loading"/>:<PageLoading/>;
  if(!orderData&&error==='resource')return <WebsiteStatus issue="load" retry={()=>{setError(null);setDataAttempt(n=>n+1);}}/>;
  if(error==='maintenance')return <WebsiteStatus issue="service" title="روابط الهدايا تحت الصيانة"/>;
  if(error==='blocked'||error==='expired')return <WebsiteStatus issue={error}/>;
  if(error==='not_found'||error==='unexpected')return <WebsiteStatus issue="missing"/>;

  if(!orderData||!rendererSlug||!recipientMode)return loading;
  if(rendererSlug===FIRST_WISH_SLUG){
   if(orderData.themeRuntimeRelease!==FIRST_WISH_RELEASE||!orderData.themeRuntimeVersion)return <WebsiteStatus issue="missing"/>;
   return <Suspense fallback={loading}>
    <FirstWish gift={orderData} shortId={orderData.short_id} issuedAt={orderData.issuedAt} mode={recipientMode}
     photos={images??orderData.images??noKittyPhotos}/>
    {isOpened&&afterOpen}
   </Suspense>;
  }
  const story=pinnedCinematicRelease(rendererSlug,orderData.themeRuntimeVersion,orderData.themeRuntimeRelease);
  if(story)return <Suspense fallback={loading}>
    <CinematicGift slug={story} gift={orderData} shortId={orderData.short_id} version={orderData.themeRuntimeVersion} release={orderData.themeRuntimeRelease}
     photos={images??orderData.images??noKittyPhotos} issuedAt={orderData.issuedAt} recipientMode={recipientMode}/>
    {isOpened&&afterOpen}
  </Suspense>;
  if(usesHelloKittyV4(rendererSlug,orderData.themeRuntimeVersion,orderData.themeRuntimeRelease))return <Suspense fallback={loading}>
    <HelloKittyV4 shortId={orderData.short_id} sender={orderData.sender_name} recipient={orderData.recipient_name}
     gender={orderData.recipient_gender} message={orderData.message} photos={images??orderData.images??noKittyPhotos}
     music={orderData.song_url} startSecond={orderData.song_start_seconds} recipientMode={recipientMode}/>
    {isOpened&&afterOpen}
  </Suspense>;
  if(isHelloKittyCinematic(rendererSlug,orderData.themeRuntimeVersion))return <Suspense fallback={loading}>
    <EditionReception slug={rendererSlug} mode={recipientMode} gift={orderData} photos={images??orderData.images??noKittyPhotos}/>
    {isOpened&&afterOpen}
  </Suspense>;
  return <LegacyReception slug={rendererSlug} mode={recipientMode} gift={orderData} photos={images??orderData.images}
   afterOpen={isOpened?afterOpen:undefined}/>;
}

type CompatibilityProps={slug:string;mode:RecipientMode;gift:PublicGift;photos?:readonly GiftImage[];afterOpen?:ReactNode};

function EditionReception({slug,mode,gift,photos,afterOpen}:CompatibilityProps){
 const entry=useRecipientHost(mode),gate=useRef<RecipientEntry>(undefined);
 const {portFor,attempt}=entry;
 useEffect(()=>{
  const abort=new AbortController();
  gate.current=portFor(abort.signal);
  return()=>{abort.abort();gate.current=undefined;};
 },[portFor,attempt]);
 const gated=entry.phase!=='open',revealing=entry.phase==='revealing';
 return <>
  <div className="recipient-host" inert={gated} aria-hidden={gated||undefined} data-revealing={revealing||undefined}>
   <HelloKittyEdition key={attempt} assets={gift.themeAssets} reception={gate} gift={{
    sender:gift.sender_name,recipient:gift.recipient_name,message:gift.message,gender:gift.recipient_gender,
    audio:gift.song_url,start:gift.song_start_seconds,images:photos??noKittyPhotos,
   }}/>
  </div>
  <RecipientOpening slug={slug} recipient={mode.recipient} gender={mode.gender} phase={entry.phase} progress={entry.progress}
   error={entry.error} onRetry={entry.retry} onOpen={entry.open} onReveal={entry.reveal}/>
  {!gated&&afterOpen}
 </>;
}

function LegacyReception({slug,mode,gift,photos,afterOpen}:CompatibilityProps){
 const [cycle,setCycle]=useState(0);
 return <LegacyReceptionCycle key={cycle} slug={slug} mode={mode} gift={gift} photos={photos} afterOpen={afterOpen} restart={()=>setCycle(n=>n+1)}/>;
}

function LegacyReceptionCycle({slug,mode,gift,photos,afterOpen,restart}:CompatibilityProps&{restart:()=>void}){
 const entry=useRecipientHost(mode,true),bridge=useRef<ThemeBridge>(null),gate=useRef<RecipientEntry>(undefined);
 const {attempt,portFor}=entry,oneSoul=slug==='one-soul',voice=slug==='voice-gift1';
 const songHost=useRef<HTMLDivElement>(null),song=useRef<GiftAudioController>(undefined);
 const gated=entry.phase!=='open',revealing=entry.phase==='revealing',visible=!gated||revealing;
 useEffect(()=>{
  const abort=new AbortController();
  const channel=portFor(abort.signal);
  gate.current=channel;
  if(oneSoul)void loadOneSoul().then(async()=>{
   if(abort.signal.aborted)return;
   if(gift.song_url){
    const media=await loadPublicModule('/theme-runtime/runtime.js');
    if(abort.signal.aborted)return;
    const controller=media.createAudioController(gift.song_url,gift.song_start_seconds,undefined,{youtubeContainer:songHost.current});
    song.current=controller;channel?.attachAudio(controller);
   }
   channel?.ready();
  }).catch(()=>channel?.fail('module'));
  return()=>{abort.abort();gate.current=undefined;song.current?.dispose();song.current=undefined;};
 },[attempt,portFor,oneSoul,gift.song_url,gift.song_start_seconds]);
 const reportError=(issue:ResourceIssue)=>gate.current?.fail(issue);
 const data={sender_name:gift.sender_name,receiver_name:gift.recipient_name,message:gift.message,audio_url:gift.song_url};
 return <>
  {oneSoul?<><div ref={songHost} hidden aria-hidden/>{visible&&<Suspense fallback={<RecipientOpening slug={slug} phase="opening"/>}><ThemeOneSoul roomId={gift.short_id} orderData={data} recipientAudio={song.current}/></Suspense>}</>:
   voice?<div className="recipient-host" aria-hidden={gated||undefined} inert={gated} data-revealing={revealing||undefined}
    style={{position:'fixed',inset:0,zIndex:999999}}>
    <ThemeVoiceGift key={attempt} onRestart={restart} roomId={gift.short_id} active={visible} images={photos} reception={gate}
     songStart={gift.song_start_seconds} orderData={data}/>
   </div>:
   <PreparedThemeFrame key={attempt} ref={bridge} recipient onRestart={restart}
    src={'/themes/'+encodeURIComponent(slug)+'/index.html'} images={photos} opened={visible} video={gift.themeAssets?.video}
    gift={{sender:gift.sender_name||'مجهول',recipient:gift.recipient_name||'صديقي',message:gift.message||'',yt:gift.song_url||'',
     yt_clean:getCleanYouTubeEmbed(gift.song_url,gift.song_start_seconds),start:String(gift.song_start_seconds??0),
     greeting:getGreetingText(gift.sender_gender??'',gift.recipient_gender),gender:gift.recipient_gender||'female'}}
    onReady={()=>{
     gate.current?.attachAudio({state:'ready',prepare:async()=>{},prime:()=>bridge.current?.prime?.(),
      confirm:()=>{},cancel:()=>bridge.current?.cancel?.()});
     gate.current?.ready(()=>{if(!bridge.current?.open())throw Error('GIFT_FRAME');});
    }} onError={()=>reportError('assets')}/>}
  <RecipientOpening slug={slug} recipient={mode.recipient} gender={mode.gender} phase={entry.phase} progress={entry.progress}
   error={entry.error} onRetry={entry.retry} onOpen={entry.open} onReveal={entry.reveal}/>
  {!gated&&afterOpen}
 </>;
}
