import RecipientOpening from './RecipientOpening';
import {isGiftPublicToken} from '../issuance/giftToken';
import { lazy,Suspense,useCallback,useEffect,useRef,useState,type ReactNode } from 'react';
import GiftOpeningScreen from './GiftOpeningScreen';
import { acquireGift } from './giftData';
import { giftAccessError, isRuntimeMessage, KITTY_THEME, type Gift, type GiftDraft } from './policy';
import type { GiftImage } from './media/types';
import { confirmRecipientAccess } from '../issuance/runtimeLifecycle';
import {useRecipientHost,type RecipientEntry} from './recipientHost';
import {isKittyBoxV61} from './kittyBoxRelease';
import WebsiteStatus from '../pages/oomniah/WebsiteStatus';
const KittyCanvasGift=lazy(()=>import('./HelloKittyV4'));
const emptyPhotos:readonly GiftImage[]=[];

type Bridge = { open: () => boolean; dispose: () => void; prime?:()=>void; cancel?:()=>void };
type RuntimeWindow = Window & { oomniahGift?: Bridge };
import type {RuntimeAssets} from '../theme-management/runtimeSlots';
type Props = { previewAssets?:RuntimeAssets; draftGift?:GiftDraft; shortId?: string; preview?: boolean; images?: readonly GiftImage[]; afterOpen?:ReactNode };
const previewGift: Gift = {
  short_id: 'preview', status: 'active', expires_at: null,
  sender_name: 'أحمد', recipient_name: 'سارة', recipient_gender: 'female',
  message: 'هذه معاينة تجريبية للثيم. ستظهر رسالتك الخاصة هنا عند طلب الهدية ✨',
  song_url: '', song_start_seconds: 0,
};

export default function KittyGift(props:Props){
 const [cycle,setCycle]=useState(0);
 return <KittyRuntime key={cycle} {...props} setCycle={setCycle}/>;
}

function KittyRuntime({ shortId, preview = false, images,afterOpen,previewAssets,draftGift,setCycle }: Props&{setCycle:(update:(value:number)=>number)=>void}) {
  const [attempt, setAttempt] = useState(0);
  const [gift, setGift] = useState<Gift | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [opened, setOpened] = useState(false);
  const [detail, setDetail] = useState('نتحقق من الهدية…');
  const [channel, setChannel] = useState(() => crypto.randomUUID());
  const frame = useRef<HTMLIFrameElement>(null);
  const opening = useRef(false);
  const gatePort=useRef<RecipientEntry>(undefined);
  const resourceTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const version61=!preview&&isKittyBoxV61(KITTY_THEME,gift?.themeRuntimeVersion,gift?.themeRuntimeRelease);
  const recipientMode=!preview&&gift?{
    recipient:gift.recipient_name,gender:gift.recipient_gender,
    activate:async(event:Event,signal:AbortSignal)=>{
      await confirmRecipientAccess(gift,event,signal,async()=>{
        const request=acquireGift(gift.short_id);
        try{
          const checked=await request.promise;
          if(giftAccessError(checked)||checked.theme_slug&&checked.theme_slug!==KITTY_THEME)throw Error('GIFT_ACCESS');
        }finally{request.release();}
      });
      if(!signal.aborted)setOpened(true);
    },
  }:undefined;
  const entry=useRecipientHost(version61?undefined:recipientMode);
  const {portFor}=entry;

  useEffect(() => {
    if(preview)return;
    const restore = (event: PageTransitionEvent) => { if (event.persisted) setCycle(value=>value+1); };
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, [preview,setCycle]);

  const sendGift = useCallback(() => {
    if (!gift) return;
    frame.current?.contentWindow?.postMessage({
      protocol: 'oomniah-gift-v1', channel, type: 'init',
      gift: {
        sender: gift.sender_name, recipient: gift.recipient_name, message: gift.message,
        gender: gift.recipient_gender, song: gift.song_url, start: gift.song_start_seconds,
        images: images ?? gift.images ?? [],
      },
    }, location.origin);
  }, [gift, channel, images]);

  useEffect(() => {
    let active = true;
    if (preview) {
      setGift({...previewGift,...draftGift});
      setDetail('نجهّز الصور والصوت…'); return;
    }
    if (!isGiftPublicToken(shortId)) { setError('رابط الهدية غير صحيح.'); return; }
    const request = acquireGift(shortId);
    request.promise.then(data => {
      if (!active) return;
      const accessError = data.lifecycle_policy!=='legacy'&&data.theme_slug&&data.theme_slug!==KITTY_THEME?'الثيم لا يطابق الرابط.':giftAccessError(data);
      if (accessError) setError(accessError);
      else { setGift(data); setDetail('نجهّز الصور والصوت…'); }
    }).catch(reason => { if (active) setError(reason.message); });
    return () => { active = false; request.release(); };
  }, [shortId, preview, attempt, previewAssets, draftGift]);

  useEffect(() => {
    if (!gift||version61) return;
    const runtimeWindow = frame.current?.contentWindow as RuntimeWindow | null;
    const abort=new AbortController();
    const gate=!preview?portFor(abort.signal):undefined;
    gatePort.current=gate;
    gate?.progress(.5);
    const receive = (event: MessageEvent) => {
      if (!isRuntimeMessage(event, frame.current?.contentWindow ?? null, location.origin, channel)) return;
      if (event.data.type === 'boot') sendGift();
      if (event.data.type === 'ready') {
        clearTimeout(resourceTimer.current);
        if(gate&&event.data.audioWarning){gate.fail('audio');return;}
        setReady(true);
        setDetail('لحظة جميلة بانتظارك');
        gate?.attachAudio({
          state:'ready',prepare:async()=>{},
          prime:()=>runtimeWindow?.oomniahGift?.prime?.(),confirm:()=>{},
          cancel:()=>runtimeWindow?.oomniahGift?.cancel?.(),
        });
        gate?.ready(()=>{if(!runtimeWindow?.oomniahGift?.open())throw Error('GIFT_FRAME');});
      }
      if (event.data.type === 'error') {
        clearTimeout(resourceTimer.current);
        if(gate)gate.fail('assets');else setError('تعذّر تحميل جزء أساسي من الهدية. تحقق من الإنترنت وحاول مجدداً.');
      }
      if (event.data.type === 'restart') {
        clearTimeout(resourceTimer.current);runtimeWindow?.oomniahGift?.dispose();
        setReady(false);setOpened(false);opening.current=false;setDetail('نجهّز الهدية من البداية…');setChannel(crypto.randomUUID());if(gate)setCycle(value=>value+1);
      }
    };
    window.addEventListener('message', receive);
    resourceTimer.current = setTimeout(() => {
      if(gate)gate.fail('assets');else setError('استغرق تجهيز الهدية وقتاً طويلاً. تحقق من الاتصال ثم أعد المحاولة.');
    }, 20000);
    return () => {
      abort.abort();gatePort.current=undefined;window.removeEventListener('message', receive);
      clearTimeout(resourceTimer.current);
      try { runtimeWindow?.oomniahGift?.dispose(); } catch { /* Frame already unloaded. */ }
    };
  }, [gift, channel, sendGift,version61,preview,portFor,setCycle]);

  function openGift() {
    if (!preview||!ready||opening.current||!gift) return;
    try {
      opening.current = true;
      if (!(frame.current?.contentWindow as RuntimeWindow)?.oomniahGift?.open()) throw new Error('not-ready');
      setOpened(true);
    } catch(reason) {
      opening.current = false;
      setError(reason instanceof Error&&/^[\u0600-\u06ff]/.test(reason.message)?reason.message:'تعذّر بدء الهدية. أعد المحاولة.');
    }
  }

  function retry() {
    clearTimeout(resourceTimer.current);
    setGift(null); setReady(false); setOpened(false); setError('');
    setDetail('نتحقق من الهدية…'); opening.current = false;
    setChannel(crypto.randomUUID());
    setAttempt(value => value + 1);
  }

  if(!preview&&error){
    if(error.startsWith('انتهت'))return <WebsiteStatus issue="expired"/>;
    if(error.startsWith('تم إيقاف'))return <WebsiteStatus issue="blocked"/>;
    if(error.startsWith('روابط الهدايا تحت الصيانة'))return <WebsiteStatus issue="service" title="روابط الهدايا تحت الصيانة"/>;
    if(error.startsWith('تعذّر'))return <WebsiteStatus issue="load" retry={retry}/>;
    return <WebsiteStatus issue="missing"/>;
  }
  if(!preview&&!gift)return <RecipientOpening slug={KITTY_THEME}/>;
  if(version61&&gift&&!error){
    return <Suspense fallback={<RecipientOpening slug={KITTY_THEME} recipient={gift.recipient_name} gender={gift.recipient_gender}/>}>
      <KittyCanvasGift recipientMode={recipientMode} kind="box" shortId={gift.short_id} sender={gift.sender_name} recipient={gift.recipient_name} gender={gift.recipient_gender}
        message={gift.message} music={gift.song_url} startSecond={gift.song_start_seconds} photos={images??gift.images??emptyPhotos}/>
      {opened&&afterOpen}
    </Suspense>;
  }
  const visible=preview?opened:entry.phase==='open'||entry.phase==='revealing';
  return <>
    {gift && !error && <iframe key={channel} ref={frame}
      src={`/themes/${KITTY_THEME}/index.html?hosted=1&gift_recipient=${preview?'0':'1'}&channel=${encodeURIComponent(channel)}`}
      className="gift-runtime-frame" data-open={visible} aria-hidden={!visible} inert={preview?!opened:entry.phase!=='open'} tabIndex={visible ? 0 : -1}
      allow="autoplay; fullscreen" title="هدية صندوق كيتي" onLoad={sendGift}
      onError={() => {if(gatePort.current)gatePort.current.fail('markup');else setError('تعذّر تحميل الثيم. أعد المحاولة.');}} />}
    {!preview&&opened&&!error&&afterOpen}
    {!preview&&gift&&!error&&<RecipientOpening slug={KITTY_THEME} recipient={gift.recipient_name} gender={gift.recipient_gender}
      phase={entry.phase} progress={entry.progress} error={entry.error} onOpen={entry.open} onReveal={entry.reveal}
      onRetry={()=>{if(entry.error==='activation')entry.retry();else setCycle(value=>value+1);}}/>}
    {preview&&(!opened||error) ? <GiftOpeningScreen assets={previewAssets} preview={preview} ready={ready && !error} error={error}
      detail={detail} onOpen={openGift} onRetry={retry} /> : null}
  </>;
}
