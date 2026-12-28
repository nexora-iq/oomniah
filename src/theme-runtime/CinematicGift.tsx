import {useEffect, useMemo, useRef} from 'react';
import {giftPath} from '../issuance/giftToken';
import {analyticsRoute} from '../website-cms/analyticsScope';
import type {GiftImage} from './media/types';
import type {GiftDraft} from './policy';
import {cinematicSourceDirectory, cinematicThemes, type CinematicSlug} from './cinematicReleases';
import {ARROW_SLUG,ARROW_V2_RELEASE,BIRTHDAY_SLUG,BIRTHDAY_V2_RELEASE,RAIN_SLUG,RAIN_V5_RELEASE,RED_SCARF_SLUG,RED_SCARF_V3_RELEASE,STARS_SLUG,STARS_V2_RELEASE,themePolishRelease,themePost05Release} from '../theme-management/displayNames';

type OpenGift = (event: Event) => Promise<void>;
import RecipientOpening from './RecipientOpening';
import {useRecipientHost,type RecipientMode} from './recipientHost';
import {mountRecipientResources} from './recipientResources';

export default function CinematicGift({slug, gift, photos, shortId, version, release, reviewShareUrl, onOpen,recipientMode,issuedAt}: {
  slug: CinematicSlug; gift: GiftDraft; photos: readonly GiftImage[]; shortId?: string; version?: string; release?:string; reviewShareUrl?: string; onOpen?: OpenGift;recipientMode?:RecipientMode;issuedAt?:string;
}) {
  const host = useRef<HTMLDivElement>(null), activate = useRef(onOpen);
  activate.current = onOpen;
  const enabled=!!recipientMode;
  const directory=cinematicSourceDirectory(slug,version,release);
  const performanceRelease=directory===themePolishRelease(slug)||directory===themePost05Release(slug);
  const entry=useRecipientHost(recipientMode,true);
  const usesActualNames=performanceRelease||slug===STARS_SLUG&&directory===STARS_V2_RELEASE||slug===BIRTHDAY_SLUG&&directory===BIRTHDAY_V2_RELEASE||slug===ARROW_SLUG&&directory===ARROW_V2_RELEASE||slug===RAIN_SLUG&&directory===RAIN_V5_RELEASE||slug===RED_SCARF_SLUG&&directory===RED_SCARF_V3_RELEASE;
  const source = '/themes/' + slug + '/' + directory + '/src/';
  const needsActivation = !!onOpen;
  const photoSnapshot = JSON.stringify(photos.map(({url, order, alt}) => ({url, order, alt})));
  const {sender_name, sender_gender, recipient_name, recipient_gender, message, song_url, song_start_seconds} = gift;
  const config = useMemo(() => {
    const path = giftPath(slug, shortId);
    const ordered = (JSON.parse(photoSnapshot) as Array<Pick<GiftImage, 'url' | 'order' | 'alt'>>).sort((a,b)=>a.order-b.order);
    return {
      sender: sender_name || (usesActualNames?'':'مرسل الهدية'), recipient: recipient_name || (usesActualNames?'':'مستلم الهدية'),
      gender: ['male','ذكر'].includes(recipient_gender) ? 'male' : (usesActualNames&&!['female','أنثى'].includes(recipient_gender)?'neutral':'female'),
      senderGender: ['male','ذكر'].includes(sender_gender ?? '') ? 'male' : ['female','أنثى'].includes(sender_gender ?? '') ? 'female' : undefined,
      message: message ?? '', music: song_url ?? '', startSecond: song_start_seconds ?? 0,
      photos: ordered.map(({url, alt}) => {
        try {
          const photo = new URL(url, location.origin);
          if (!photo.username && !photo.password && (photo.protocol === 'https:' ||
            (photo.origin === location.origin && (photo.protocol === 'http:' ||
              (photo.protocol === 'blob:' && photo.hash === '#preview.png'))))) return {src: photo.href, alt};
        } catch { /* A missing photo must also prevent a complete export. */ }
        return {src: '/theme-runtime/missing-gift-photo', alt};
      }),
      giftId: path ? shortId : undefined, issuedAt, viewerUrl: path ? new URL(path, location.origin).href : '',
      reviewShareUrl: path ? undefined : reviewShareUrl,
    };
  }, [slug, shortId, issuedAt, reviewShareUrl, photoSnapshot, sender_name, sender_gender, recipient_name, recipient_gender, message, song_url, song_start_seconds, usesActualNames]);

 const {attempt,portFor,setError}=entry;
  useEffect(()=>{
    const route=analyticsRoute(location.pathname);
    if(shortId||recipientMode?.recipient===undefined||!route?.preview||route.theme!==slug||entry.phase!=='open')return;
    const root=host.current?.shadowRoot;
    if(!root)return;
    const report=(action:string)=>window.dispatchEvent(new CustomEvent('oomnia-public-preview',{detail:{slug,action}}));
    report('theme_preview_start');
    const save=root.getElementById('save');
    if(!save)return;
    const observer=new MutationObserver(()=>{
      if(save.closest('[hidden],[inert]')||!save.getClientRects().length)return;
      report('theme_preview_complete');observer.disconnect();
    });
    observer.observe(root,{attributes:true,subtree:true,attributeFilter:['hidden','data-scene','class']});
    return()=>observer.disconnect();
  },[entry.phase,recipientMode?.recipient,shortId,slug]);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const root = element.shadowRoot ?? element.attachShadow({mode:'open'});
    const abort = new AbortController();
    return mountRecipientResources(root,source,{js:'app.js',css:'style.css',html:'markup.html'},config,{
      entry:portFor(abort.signal),onOpen:needsActivation&&!enabled?async event=>{await activate.current?.(event);}:undefined,
    },attempt,abort,setError);
  }, [source,config,attempt,needsActivation,enabled,portFor,setError]);
  return <>
    <div ref={host} className={enabled?'recipient-host':undefined} inert={enabled&&entry.phase!=='open'} aria-hidden={enabled&&entry.phase!=='open'||undefined} data-revealing={enabled&&entry.phase==='revealing'||undefined} data-paused={enabled&&['loading','ready','opening'].includes(entry.phase)||undefined} data-cinematic-gift={cinematicThemes[slug].kind} data-contain-overscroll={performanceRelease||undefined} data-public-preview={!shortId||undefined}/>
    {recipientMode?<RecipientOpening slug={slug} giftKey={shortId} guide={performanceRelease} recipient={recipientMode.recipient} gender={recipientMode.gender}
      phase={entry.phase} progress={entry.progress} error={entry.error} onRetry={entry.retry} onOpen={entry.open} onReveal={entry.reveal}/>
      :entry.error&&<button type="button" onClick={entry.retry}>إعادة تجهيز الهدية</button>}
  </>;
}
