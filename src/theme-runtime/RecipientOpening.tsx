import {lazy,Suspense} from 'react';
import {brandLogo,brandPath} from '../brand/assets';
import type {ResourceIssue,RecipientPhase} from './recipientHost';
import './recipientOpening.css';
const WebsiteStatus=lazy(()=>import('../pages/oomniah/WebsiteStatus'));

const errors:Record<ResourceIssue|'data',string>={
 data:'تعذّر تحميل البيانات من الخدمة. أعد المحاولة.',
 activation:'تعذّر تأكيد فتح الهدية. أعد المحاولة.',
 module:'تعذّر تجهيز تصميم الهدية. أعد المحاولة.',
 markup:'تعذّر تجهيز مشهد الهدية. أعد المحاولة.',
 style:'تعذّر تجهيز تصميم الهدية. أعد المحاولة.',
 assets:'تعذّر تحميل أحد عناصر الهدية. أعد المحاولة.',
 fonts:'تعذّر تحميل خط الهدية. أعد المحاولة.',
 audio:'تعذّر تجهيز أغنية الهدية. تحقق من اتصالك وأعد المحاولة.',
};
const mark=brandLogo('mark','red');
const loadingMessages=['ثواني ونجهّزلكم هدية تبقى بالبال.','كل ذكرى حلوة إلها بداية… وهديتكم قربت.','هاللحظة تستاهل تنتظرونها.','بعض الهدايا تنفتح، وبعضها تبقى ذكرى.','كل ذكرى حلوة تبدي بلحظة.'];
function loadingMessage(id:string){let hash=0;for(const unit of id)hash=(Math.imul(hash,31)+unit.codePointAt(0)!)>>>0;return loadingMessages[hash%loadingMessages.length];}
function RecipientMark({drawing}:{drawing:boolean}){
 return <span className="recipient-entry-logo" data-drawing={drawing||undefined}>
  <img src={mark} width="1255" height="667" alt=""/>
  <img className="recipient-entry-drawing" src={brandPath+'/mark-loader-red.svg'} width="1255" height="667" alt=""/>
 </span>;
}

export default function RecipientOpening({slug,recipient,gender,giftKey,phase='validating',progress=0,error,onRetry,onOpen,onReveal,guide=false}:{
 slug?:string;recipient?:string;gender?:string;phase?:RecipientPhase;progress?:number;
 giftKey?:string;
 error?:ResourceIssue|'data';onRetry?:()=>void;onOpen?:(event:Event)=>void;onReveal?:()=>void;guide?:boolean;
}){
 const ready=phase==='ready'&&!error;
 if(phase==='open')return null;
 const complete=ready||phase==='opening'||phase==='revealing';
 const male=gender==='male'||gender==='ذكر',female=gender==='female'||gender==='أنثى';
 const name=typeof recipient==='string'&&recipient.trim()?recipient.trim():null;
 const personal=complete&&name&&(male||female);
 const problem=error&&(['data','activation'].includes(error)&&!navigator.onLine?
  'الجهاز غير متصل بالإنترنت. اتصل بالشبكة ثم أعد المحاولة.':errors[error]);
 const reception=<section className="recipient-entry" dir="rtl" data-theme={slug} data-fast-pulse={guide||undefined} data-stage={error?'error':phase} data-resource-progress={progress}
  aria-label="استقبال الهدية" aria-busy={!error&&(phase==='validating'||phase==='loading'||phase==='opening')}
  onAnimationEnd={event=>{if(phase==='revealing'&&event.target===event.currentTarget)onReveal?.();}}>
  <div className="recipient-entry-stage">
   <div className="recipient-entry-target">
   <button className="recipient-entry-mark" type="button" aria-label="فتح الهدية" disabled={!ready} onClick={event=>onOpen?.(event.nativeEvent)}>
    <RecipientMark drawing={!error&&(phase==='validating'||phase==='loading')}/>
   </button>
   {ready&&<span className="recipient-entry-open-label" aria-hidden="true">فتح الهدية</span>}
   </div>
   <div className="recipient-entry-copy" role="status" aria-live="polite">
    <h1>{personal?<>{male?'إنتَ':'إنتِ'} <bdi>{name}</bdi>؟</>:'وصلتك مفاجأة من أمنية'}</h1>
    <p>{phase==='opening'?'جارٍ فتح الهدية…':personal?(male?'أكو شخص عنده حچي يريد يكولك إياه...':'أكو شخص عنده حچي يريد يكولج إياه...'):
     complete?'أكو شخص عنده حچي إلك...':<>لحظات وتكون جاهزة<span className="recipient-entry-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></>}</p>
    {!complete&&!error&&<><progress className="recipient-entry-progress" max={1} value={progress>0&&progress<1 ? progress : undefined} aria-label="جارٍ تجهيز الهدية"/><p className="recipient-entry-note">{loadingMessage(giftKey??location.pathname)}</p></>}
   </div>
   {error&&<div className="recipient-entry-retry" role="alert"><p>{problem}</p><button type="button" onClick={onRetry}>إعادة المحاولة</button></div>}
  </div>
 </section>;
 return error&&error!=='activation'?<Suspense fallback={reception}><WebsiteStatus issue={error==='data'?'service':'load'} retry={onRetry}/></Suspense>:reception;
}
