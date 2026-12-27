import BrandLogo from '../brand/BrandLogo';
import type { ReactNode } from 'react';
import './theme-opening.css';
import OpeningAssets from './OpeningAssets';
import type {RuntimeAssets} from '../theme-management/runtimeSlots';

const identities:Record<string,{name:string;line:string;art:string}>= {
  'them-1-hello-kitty':{name:'رسالة مربوطة بفيونكة',line:'تفاصيل صغيرة، ومفاجأة كبيرة لقلبك',art:'ribbon'},
  'them-3-mekasa':{name:'السكارف الأحمر | Red Scarf',line:'حين تصبح الرسالة حكاية تستحق الانتظار',art:'cinema'},
  'them-4-kromi':{name:'سرّ صغير تحت القمر',line:'خلف هذا الليل البنفسجي، رسالة تخصّك',art:'moon'},
  'them-5-stars':{name:'نجمة تحمل اسمك',line:'بين كل هذه النجوم، هناك رسالة لك وحدك',art:'stars'},
  'them-6-happy-birthday':{name:'لحظتك تستحق الاحتفال',line:'نجمع تفاصيل المفاجأة ونضيء الشموع',art:'cake'},
  'them-8-love-me1':{name:'إلى أقرب قلب',line:'هناك كلمات لا تشبه سوى صاحبها',art:'letter'},
  'them-9-wenter-wendow-final':{name:'تحت المطر',line:'قليل من المطر، وكثير مما نريد قوله',art:'window'},
  'voice-gift1':{name:'هناك صوت ينتظرك',line:'رسالة تُسمع بالقلب، ولحظة تكتمل بكما',art:'wave'},
};
function Artwork({kind}:{kind:string}) {
  if(kind==='ribbon')return <div className="welcome-ribbon"><i/><i/><b>♡</b><span>✦</span></div>;
  if(kind==='cinema')return <div className="welcome-cinema"><i/><b>01</b><span>رسالة · ذكرى · حكاية</span><i/></div>;
  if(kind==='moon')return <div className="welcome-moon"><i/><b>☾</b><span>✧</span><i/></div>;
  if(kind==='stars')return <div className="welcome-stars"><svg viewBox="0 0 240 160"><path d="M30 110 70 40 130 80 190 25 220 115"/><circle cx="30" cy="110" r="4"/><circle cx="70" cy="40" r="5"/><circle cx="130" cy="80" r="4"/><circle cx="190" cy="25" r="6"/><circle cx="220" cy="115" r="4"/></svg><b>✦</b></div>;
  if(kind==='cake')return <div className="welcome-cake"><div><i/><i/><i/></div><b/><span>make a wish</span></div>;
  if(kind==='letter')return <div className="welcome-letter"><i/><b>♡</b><span>لك وحدك</span></div>;
  if(kind==='window')return <div className="welcome-window"><i/><i/><i/><b/><span>❄</span></div>;
  return <div className="welcome-wave">{Array.from({length:11},(_,i)=><i key={i} style={{animationDelay:`${i*.12}s`,height:`${25+(5-Math.abs(5-i))*12}%`}}/>)}<span>♡</span></div>;
}
export default function ThemeOpeningScreen({theme,ready=false,error,onOpen,onRetry,children,assets,preview}:{theme:string;assets?:RuntimeAssets;preview?:boolean;ready?:boolean;error?:string;onOpen:()=>void;onRetry:()=>void;children?:ReactNode}) {
  const identity=identities[theme]??identities['them-1-hello-kitty'];
  return <section className={`theme-welcome welcome-${identity.art}${assets?.decoration||preview&&(assets?.preview||assets?.cover)?' theme-welcome-with-art':''}`} data-state={error?'error':ready?'ready':'loading'} aria-busy={!ready&&!error}>
    <OpeningAssets assets={{background:assets?.background}} preview={preview}/>
    <div className="welcome-atmosphere" aria-hidden="true"><i/><i/><i/></div>
    <article className="welcome-content">
      <header><BrandLogo kind="mark"  width="40" height="40" alt="أمنية"/><span>هديّة من أمنية</span><span className="welcome-edition">{identity.art==='cinema'?'PRIVATE SCREENING':'FOR YOU'}</span></header>
      <div className="welcome-art" aria-hidden="true"><Artwork kind={identity.art}/></div>
      <OpeningAssets assets={{decoration:assets?.decoration,preview:assets?.preview,cover:assets?.cover}} preview={preview}/>
      <div className="welcome-copy" role={error?'alert':'status'} aria-live="polite">
        <p className="welcome-kicker">{error?'نحتاج إلى محاولة أخرى':ready?'كل التفاصيل جاهزة':'نجهّز لحظتك الخاصة'}</p>
        <h1>{error?'تعذّر تجهيز الهدية':identity.name}</h1>
        <p>{error||identity.line}</p>
      </div>
      {!ready&&!error&&<div className="welcome-loading" aria-label="جارٍ تحميل الموارد"><i/><i/><i/><span>نحمّل تفاصيل الهدية فعلياً…</span></div>}
      {error?<button className="welcome-action" onClick={onRetry}>إعادة المحاولة <span aria-hidden="true">↻</span></button>:
        ready?<button id={theme==='voice-gift1'?'voice-open':undefined} className="welcome-action pulse-btn" onClick={onOpen}>افتح الهدية <span aria-hidden="true">↗</span></button>:null}

      {children}
      <footer>صُنعت هذه اللحظة لتبقى <span aria-hidden="true">♡</span></footer>
    </article>
  </section>;
}
