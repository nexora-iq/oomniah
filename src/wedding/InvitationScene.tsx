import {useEffect,useRef,useState,type FormEvent} from 'react';
import {loadPublicModule} from '../theme-runtime/publicModules';
import {dateFormatter,weddingAssets,weddingSongSource,weddingThemeId,type Details,type GuestReply} from './api';
import './wedding.css';

const cover=weddingAssets+'OI-001-cover.webp';
const stage=weddingAssets+'OI-001-stage.webp';
const opening=weddingAssets+'OI-001-opening.mp4';
const loop=weddingAssets+'OI-001-hero-loop.mp4';
const knock=weddingAssets+'OI-001-knock.wav';
type Player={prepare():Promise<void>;play():void;dispose():void};
type Scene='door'|'opening'|'hall';

function Countdown({target}:{target:string}){
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[]);
  const seconds=Math.max(0,Math.floor((Date.parse(target)-now)/1000));
  const digits=Intl.NumberFormat('ar-IQ',{minimumIntegerDigits:2});
  if(!seconds)return <p className="oi-count-done">حان موعد الفرح</p>;
  return <dl className="oi-count" aria-label="الوقت المتبقي"><div><dt>يوم</dt><dd>{digits.format(Math.floor(seconds/86400))}</dd></div><div><dt>ساعة</dt><dd>{digits.format(Math.floor(seconds/3600)%24)}</dd></div><div><dt>دقيقة</dt><dd>{digits.format(Math.floor(seconds/60)%60)}</dd></div><div><dt>ثانية</dt><dd>{digits.format(seconds%60)}</dd></div></dl>;
}

const emptyResponse:GuestReply={name:'',attending:true,companions:0,greeting:''};
function Rsvp({accepting,onRespond}:{accepting:boolean;onRespond?:(response:GuestReply)=>Promise<boolean>}){
  const [draft,setDraft]=useState(emptyResponse),[busy,setBusy]=useState(false),[error,setError]=useState(''),[confirmation,setConfirmation]=useState<boolean>();
  const pending=useRef(false);
  async function submit(event:FormEvent){
    event.preventDefault();
    if(!onRespond||pending.current)return;
    pending.current=true;setBusy(true);setError('');
    try{setConfirmation(await onRespond({...draft,companions:draft.attending?draft.companions:0}));}
    catch(cause){setError((cause as Error).message);}
    finally{pending.current=false;setBusy(false);}
  }
  return <section className="oi-paper oi-rsvp" aria-labelledby="oi-rsvp"><h2 id="oi-rsvp">تأكيد الحضور</h2>
    {confirmation!==undefined?<p role="status">{confirmation?'شكراً! فرحتنا تكمل بحضوركم.':'شكراً لإبلاغنا. وصلت رسالتكم بكل محبّة.'}</p>:
    !onRespond?<p>نموذج التأكيد متاح للمدعوين من رابط الدعوة.</p>:
    !accepting?<p>توقف استقبال الردود.</p>:
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        <label>اسمك<input name="guest" required maxLength={160} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
        <div className="oi-radio" role="group" aria-label="اختيار الحضور">
          <label><input type="radio" name="attending" checked={draft.attending} onChange={()=>setDraft({...draft,attending:true})}/> أؤكّد حضوري</label>
          <label><input type="radio" name="attending" checked={!draft.attending} onChange={()=>setDraft({...draft,attending:false,companions:0})}/> أعتذر عن الحضور</label>
        </div>
        {draft.attending&&<label>عدد المرافقين<input type="number" name="companions" min={0} max={20} step={1} required value={draft.companions} onChange={e=>setDraft({...draft,companions:Number(e.target.value)})}/></label>}
        <label>تهنئة للعروسين <small>اختياري</small><textarea name="greeting" rows={3} maxLength={1000} value={draft.greeting} onChange={e=>setDraft({...draft,greeting:e.target.value})}/></label>
      </fieldset>
      {error&&<p role="alert">{error}</p>}
      <button className="oi-action" disabled={busy}>{busy?'جارٍ الإرسال…':'إرسال الرد'}</button>
    </form>}
  </section>;
}

export default function InvitationScene({details,accepting,onRespond,preview=false}:{details:Details;accepting:boolean;onRespond?:(response:GuestReply)=>Promise<boolean>;preview?:boolean}){
  const [scene,setScene]=useState<Scene>('door'),[hits,setHits]=useState(0),[loopReady,setLoopReady]=useState(false),[loopFailed,setLoopFailed]=useState(false),[openingFrame,setOpeningFrame]=useState(false),[gentle,setGentle]=useState(false),[paused,setPaused]=useState(false);
  const hitsRef=useRef(0),lastHit=useRef(-Infinity),door=useRef<HTMLImageElement>(null),strike=useRef<HTMLAudioElement>(null),openingVideo=useRef<HTMLVideoElement>(null),loopVideo=useRef<HTMLVideoElement>(null),playerHost=useRef<HTMLDivElement>(null),openingTimer=useRef<ReturnType<typeof setTimeout>>(undefined),hallTitle=useRef<HTMLHeadingElement>(null),player=useRef<Player>(null);
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setGentle(media.matches);
    update();media.addEventListener('change',update);
    return ()=>media.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    if(!details.song_url)return;
    const request=new AbortController();
    let source:Awaited<ReturnType<typeof weddingSongSource>>|undefined;
    void (async()=>{
      const runtime=await loadPublicModule('/theme-runtime/runtime.js');
      if(request.signal.aborted)return;
      source=await weddingSongSource(details.song_url,request.signal);
      if(request.signal.aborted||!playerHost.current){source.dispose();return;}
      const ready:Player=runtime.createAudioController(source.url,details.song_start,undefined,{youtubeContainer:playerHost.current});
      player.current=ready;void ready.prepare();
    })().catch(()=>{});
    return ()=>{request.abort();player.current?.dispose();player.current=null;source?.dispose();};
  },[details.song_start,details.song_url]);
  useEffect(()=>()=>clearTimeout(openingTimer.current),[]);
  useEffect(()=>{
    if(scene==='hall'){
      hallTitle.current?.focus({preventScroll:true});
      if(!gentle&&!paused){
        const video=loopVideo.current;
        if(video){
          void video.play().catch(()=>setLoopFailed(true));
          const limit=setTimeout(()=>{if(video.readyState<2)setLoopFailed(true);},3200);
          return ()=>clearTimeout(limit);
        }
      }
    }
  },[scene,gentle,paused]);
  useEffect(()=>{
    if((paused||gentle)&&!loopVideo.current?.paused)loopVideo.current?.pause();
  },[paused,gentle]);
  function finish(){
    clearTimeout(openingTimer.current);
    openingVideo.current?.pause();
    setScene('hall');
  }
  function tap(){
    const time=performance.now();
    if(hitsRef.current>=3||time-lastHit.current<280)return;
    lastHit.current=time;
    const count=++hitsRef.current;
    setHits(count);
    if(strike.current){
      strike.current.currentTime=0;
      void strike.current.play().catch(()=>{});
    }
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!reduce&&door.current)door.current.animate([{transform:'scale(1)'},{transform:'scale(1.035)',offset:.33},{transform:'scale(1)'}],{duration:270,easing:'ease-in-out'});
    if(count!==3)return;
    player.current?.play();
    const video=openingVideo.current;
    if(reduce||!video){openingTimer.current=setTimeout(finish,270);return;}
    setScene('opening');
    // Call play in the trusted gesture, then keep the door visible until a video frame is ready.
    openingTimer.current=setTimeout(()=>{
      void video.play().catch(finish);
      openingTimer.current=setTimeout(finish,16500);
    },270);
  }
  function firstFrame(){
    const video=openingVideo.current;
    if(video?.requestVideoFrameCallback)video.requestVideoFrameCallback(()=>setOpeningFrame(true));
    else setOpeningFrame(true);
  }
  function videoRevealed(){
    const video=loopVideo.current;
    const showFrame=()=>{setLoopFailed(false);setLoopReady(true);};
    if(video?.requestVideoFrameCallback)video.requestVideoFrameCallback(showFrame);
    else showFrame();
  }
  return <main className="oi-invite" dir="rtl" data-scene={scene} data-template={weddingThemeId}>
    <audio ref={strike} src={knock} preload="auto"/>
    <div ref={playerHost} className="oi-song" aria-hidden="true"/>
    <section className="oi-hero" aria-label="دعوة الزفاف">
      <img className="oi-frame" src={stage} alt="" draggable={false}/>
      <video ref={loopVideo} className={scene==='hall'&&loopReady&&!loopFailed&&!gentle?'oi-frame oi-visible':'oi-frame oi-invisible'} muted playsInline loop preload={hits?'auto':'none'} src={loop} onPlaying={videoRevealed} onError={()=>{setLoopReady(false);setLoopFailed(true);}}/>
      <video ref={openingVideo} className={openingFrame&&(scene==='opening'||scene==='hall'&&!loopReady&&!loopFailed&&!gentle)?'oi-frame oi-visible':'oi-frame oi-invisible'} muted playsInline preload="auto" src={opening} onPlaying={firstFrame} onEnded={finish} onError={()=>{if(hitsRef.current===3)finish();}}/>
      {scene!=='hall'&&<img ref={door} className={openingFrame?'oi-frame oi-door-frame oi-invisible':'oi-frame oi-door-frame'} src={cover} alt="" draggable={false} fetchPriority="high"/>}
      {preview&&<span className="oi-preview">معاينة الدعوة</span>}
      {scene==='door'&&<button type="button" className="oi-knock" onClick={event=>{if(event.isTrusted)tap();}} onKeyDown={event=>{if(event.repeat&&(event.key==='Enter'||event.key===' '))event.preventDefault();}} aria-label="اطرق الباب" disabled={hits===3}><span>اطرق الباب ثلاث مرات<br/>لتشاركنا فرحتنا</span><i aria-hidden="true">{[1,2,3].map(step=><b className={hits>=step?'oi-done':''} key={step}/>)}</i></button>}
      <p className="oi-sr" role="status">{hits?('الطرقة '+hits+' من 3'):''}</p>
      {scene==='hall'&&<div className="oi-hall">
        {details.invitation&&details.invitation.length<=130&&<p className="oi-hero-copy">{details.invitation}</p>}
        <h1 ref={hallTitle} tabIndex={-1}><bdi>{details.groom}</bdi><span aria-hidden="true">و</span><bdi>{details.bride}</bdi></h1>
        {(details.groom_family||details.bride_family)&&<p className="oi-family">{[details.groom_family,details.bride_family].filter(Boolean).join(' · ')}</p>}
        {details.welcome&&details.welcome.length<=130&&<p className="oi-hero-copy">{details.welcome}</p>}
        <a href="#oi-details" className="oi-action oi-scroll" onClick={event=>{event.preventDefault();document.getElementById('oi-details')?.scrollIntoView();}}>تفاصيل العرس <span aria-hidden="true">↓</span></a>
      </div>}
      {scene==='hall'&&loopReady&&!gentle&&<button type="button" className="oi-film-control" onClick={()=>setPaused(!paused)}>{paused?'تشغيل الخلفية':'إيقاف حركة الخلفية'}</button>}
    </section>
    {scene==='hall'&&<div id="oi-details" className="oi-details">
      <section className="oi-paper oi-event"><h2>موعد فرحتنا</h2><p><time dateTime={details.event_at}>{dateFormatter.format(new Date(details.event_at))}</time></p>
        <h3>{details.venue}</h3>{details.address&&<p>{details.address}</p>}
        {details.map_url&&<a className="oi-action" href={details.map_url} target="_blank" rel="noopener noreferrer">افتح الموقع على الخرائط</a>}
        {details.countdown&&<Countdown target={details.event_at}/>}
      </section>
      {details.invitation.length>130&&<section className="oi-paper"><h2>دعوتنا إلكم</h2><p className="oi-long-copy">{details.invitation}</p></section>}
      {details.welcome.length>130&&<section className="oi-paper"><p className="oi-long-copy">{details.welcome}</p></section>}
      <Rsvp accepting={accepting} onRespond={onRespond}/>
      <footer className="oi-brand"><img src="/brand/v1/wordmark-red.png" alt="أمنية"/><a href="/">أمنية</a></footer>
    </div>}
  </main>;
}

