import {useId,type CSSProperties,type MouseEvent,type Ref, type RefObject} from 'react';
import './hello-kitty-scene-review.css';

export const kittyArt='/themes/them-1-hello-kitty/bg-image1.png';
export const kittyReviewAssets='/themes/them-1-hello-kitty/scene-review/';
const glints=[[-142,-40],[-121,-125],[-72,-161],[-14,-141],[45,-173],[106,-120],[147,-47],[104,29],[-112,45]];
const openingAssets=['rose-stage.webp','paper-envelope.webp','satin-knot.webp'];

type OpeningProps={
 ready:boolean;failed:boolean;opening:boolean;untying:boolean;issue:string;retryKey:number;
 onOpen:(event:MouseEvent<HTMLButtonElement>)=>void;
 onRetry:()=>void;
};

export function ReviewBackdrop({retryKey}:{retryKey:number}) {
 return <div className="hkr-environment" aria-hidden="true">
  <img key={retryKey} src={kittyReviewAssets+openingAssets[0]} alt="" data-gift-essential/>
  <span className="hkr-light"/><span className="hkr-floor"/>
  <span className="hkr-firefly hkr-firefly-one"/><span className="hkr-firefly hkr-firefly-two"/>
 </div>;
}

function Glints({className=''}:{className?:string}){
 return <span className={'hkr-glints '+className} aria-hidden="true">
  {glints.map(([x,y],i)=><i key={x} style={{'--x':x,'--y':y,'--delay':i*28+'ms'} as CSSProperties}>{i%3===0?'♥':'✦'}</i>)}
 </span>;
}

export function ReviewEnvelope({ready,failed,opening,untying,issue,retryKey,onOpen,onRetry}:OpeningProps) {
 const titleId=useId();
 return <section className="hkr-shot hkr-opening" aria-labelledby={titleId} data-state={untying?'untie':'closed'}>
  <div className="hkr-opening-copy">
   <span className="hkr-line" aria-hidden="true"/>
   <h1 id={titleId}>هاي الهدية إلك <span aria-hidden="true">🎀</span></h1>
  </div>
  <div className="hkr-prop-stage">
   <div className="hkr-contact-shadow" aria-hidden="true"/>
   <div key={retryKey} className="hkr-envelope" aria-hidden="true">
    <span className="hkr-envelope-bed"/>
    <img src={kittyReviewAssets+openingAssets[1]} className="hkr-pocket" alt="" data-gift-essential/>
    <span className="hkr-letter-card"><i>♡</i></span>
    <img src={kittyReviewAssets+openingAssets[1]} className="hkr-flap" alt=""/>
    <span className="hkr-bow">
     <img src={kittyReviewAssets+openingAssets[2]} className="hkr-bow-loop hkr-bow-left" alt="" data-gift-essential/>
     <img src={kittyReviewAssets+openingAssets[2]} className="hkr-bow-loop hkr-bow-right" alt=""/>
     <img src={kittyReviewAssets+openingAssets[2]} className="hkr-bow-tail hkr-tail-left" alt=""/>
     <img src={kittyReviewAssets+openingAssets[2]} className="hkr-bow-tail hkr-tail-right" alt=""/>
     <img src={kittyReviewAssets+openingAssets[2]} className="hkr-bow-knot" alt=""/>
    </span>
    {untying&&<Glints/>}
   </div>
   <button className="hkr-touch" type="button" aria-label="افتح الهدية بلمس الفيونكة"
    disabled={!ready||opening||untying} onClick={onOpen}/>
  </div>
  <div className="hkr-invitation">
   {ready&&!opening&&!untying&&<p>المس الفيونكة</p>}
   {(!ready&&!failed||opening)&&<p role="status">نجهّز هديتك…</p>}
   {failed&&<button type="button" className="hkr-ribbon-button" onClick={onRetry}>إعادة المحاولة</button>}
   {issue&&<p role="alert">{issue}</p>}
  </div>
 </section>;
}

export function KittyPuppet(){
 const prefix=useId(),head=prefix+'-head',body=prefix+'-body',paw=prefix+'-paw',handBed=prefix+'-hand-bed';
 return <svg className="hkr-kitty" viewBox="26 95 389 433" role="img" aria-label="هلو كيتي تلتفت نحوك">
  <defs>
   <clipPath id={head}><path d="M35 246 L93 192 L102 143 L113 109 L355 97 L383 157 L403 277 L375 323 L346 352 L245 359 L211 360 L198 329 L175 317 L164 342 L90 343 L49 300 Z"/></clipPath>
   <clipPath id={body}><path d="M116 335 L143 340 L168 350 L208 354 L251 349 L337 341 L362 526 L117 526 Z"/></clipPath>
   <clipPath id={paw}><path d="M165 343 C175 322 199 304 210 315 C221 326 203 339 200 347 C198 361 199 373 180 394 C163 408 138 409 124 393 C110 375 124 354 141 346 Z"/></clipPath>
   <linearGradient id={handBed} x2="0" y2="1"><stop stopColor="#ffe5ef"/><stop offset="1" stopColor="#f9bdd5"/></linearGradient>
  </defs>
  <g className="hkr-kitty-body" clipPath={'url(#'+body+')'}>
   <image href={kittyArt} width="433" height="577"/>
  </g>
  <g className="hkr-kitty-head">
   <image href={kittyArt} width="433" height="577" clipPath={'url(#'+head+')'}/>
   <g className="hkr-gaze">
    <ellipse cx="160" cy="273" rx="14" ry="18" fill="#fdfcfb"/>
    <ellipse cx="295" cy="276" rx="14" ry="18" fill="#fdfcfb"/>
    <ellipse className="hkr-eye" cx="160" cy="273" rx="9" ry="12" fill="#100a0d"/>
    <ellipse className="hkr-eye" cx="295" cy="276" rx="9" ry="12" fill="#100a0d"/>
   </g>
   <g className="hkr-cheeks" fill={'url(#'+handBed+')'}><ellipse cx="133" cy="294" rx="16" ry="9"/><ellipse cx="321" cy="299" rx="16" ry="9"/></g>
  </g>
  <g className="hkr-kitty-paw" clipPath={'url(#'+paw+')'}>
   <image href={kittyArt} width="433" height="577"/>
  </g>
 </svg>;
}

type NameProps={
 displayLine:string;answer:string;confirmed:boolean;done:boolean; heading:Ref<HTMLElement>; dialogue:RefObject<HTMLSpanElement|null>;
 onConfirm:()=>void;onReplay:()=>void;
};

export function ReviewName({displayLine,answer,confirmed,done,heading,dialogue,onConfirm,onReplay}:NameProps){
 return <section className="hkr-shot hkr-name" data-state={confirmed?'joy':'search'}>
  <div className="hkr-dialogue-pane">
   <p className="hkr-bubble hk-bubble" ref={heading as Ref<HTMLParagraphElement>} tabIndex={-1}>
    <span className="hk-reserve" aria-hidden="true">{displayLine}</span>
    <span className="hk-typed" aria-hidden="true" ref={dialogue}/>
    <span className="hk-sr">{displayLine}</span>
   </p>
  </div>
  <div className="hkr-puppet-stage">
   <div className="hkr-contact-shadow" aria-hidden="true"/>
   <span className="hkr-question" aria-hidden="true">؟</span>
   <KittyPuppet/>
   {confirmed&&<Glints className="hkr-joy-glints"/>}
  </div>
  <div className="hkr-invitation">
   {!confirmed&&<button className="hkr-ribbon-button" type="button" onClick={onConfirm}>{answer}</button>}
   {done&&<button className="hkr-replay" type="button" onClick={onReplay} aria-label="إعادة معاينة المشهدين">↻</button>}
  </div>
 </section>;
}
