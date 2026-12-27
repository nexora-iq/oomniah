import {useEffect,useRef,useState,type FormEvent} from 'react';
import {ArrowUpLeft,Lightbulb} from 'lucide-react';
import Turnstile from '../../agent-onboarding/Turnstile';

const endpoint=(import.meta.env.DEV?location.origin:import.meta.env.VITE_SUPABASE_URL)+'/functions/v1/website-suggestions';
const messages:Record<string,string>={
 INPUT:'راجع طول الحقول واكتب فكرتك قبل الإرسال.',
 CHALLENGE:'أكمل التحقق ثم أعد المحاولة.',
 LIMIT:'وصلتنا اقتراحات كثيرة. حاول بعد بضع دقائق.',
};
export default function SuggestionForm({embedded=false,active=true}:{embedded?:boolean;active?:boolean}){
 const [token,setToken]=useState(''),[challenge,setChallenge]=useState(0),[state,setState]=useState<'idle'|'busy'|'success'>('idle');
 const [name,setName]=useState(''),[idea,setIdea]=useState(''),[contact,setContact]=useState(''),[error,setError]=useState('');
 useEffect(()=>{if(!active)setToken('');},[active]);
 const pending=useRef<{id:string;body:string}>(undefined);
 async function send(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!active||!token||!idea.trim()||state==='busy')return;
  const body=JSON.stringify({name,idea,contact});
  if(pending.current?.body!==body)pending.current={id:crypto.randomUUID(),body};
  setState('busy');setError('');
  try{
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({requestId:pending.current.id,name,idea,contact,token}),signal:AbortSignal.timeout(23000)});
   const result=await response.json();
   if(!response.ok||result.accepted!==true){setError(messages[result.error]??'تعذّر إرسال فكرتك. أعد المحاولة.');setState('idle');return;}
   pending.current=undefined;setName('');setIdea('');setContact('');setState('success');
  }catch{setError('تعذّر تأكيد الإرسال. أعد المحاولة.');setState('idle');}
  finally{setToken('');setChallenge(n=>n+1);}
 }
 const content=<>
  {!embedded&&<header><Lightbulb size={31} aria-hidden="true"/><h2>شاركنا أمنيتك</h2>
   <p>عندك فكرة لهدية جديدة أو تجربة تتمنى تشوفها في أمنية؟</p>
   <p>شاركنا فكرتك، وإذا حوّلناها إلى واقع، نهديك هدية من أمنية تقديراً لإبداعك.</p>
  </header>}
  {state==='success'?<div className="of-feedback" role="status">وصلتنا فكرتك. شكرًا لمشاركتك!</div>:
   <form className={'of-suggestion-form'+(embedded?' oml-floating-form':'')} onSubmit={send} aria-busy={state==='busy'}>
    <label><span className="oml-field-caption">الاسم <span>اختياري</span></span><input value={name} onChange={e=>setName(e.target.value)} maxLength={100} autoComplete="name" disabled={state==='busy'}/></label>
    <label><span className="oml-field-caption">فكرتك أو اقتراحك</span><textarea placeholder="احجيلنا عن فكرتك…" value={idea} onChange={e=>setIdea(e.target.value)} required maxLength={2000} rows={4} disabled={state==='busy'}/></label>
    <label><span className="oml-field-caption">وسيلة التواصل <span>اختيارية</span></span><input value={contact} onChange={e=>setContact(e.target.value)} maxLength={180}
     aria-describedby="of-suggestion-privacy" disabled={state==='busy'}/></label>
    <p id="of-suggestion-privacy">نستخدم وسيلة التواصل بشأن اقتراحك والمكافأة فقط.</p>
    {active&&<Turnstile key={challenge} compact action="website_suggestion" onToken={setToken} unavailable="الإرسال غير متاح حالياً."/>}
    {error&&<p role="alert">{error}</p>}
    <button className="of-button" disabled={!active||!token||!idea.trim()||state==='busy'}>{state==='busy'?'جارٍ الإرسال…':'إرسال الفكرة'} <ArrowUpLeft size={17}/></button>
   </form>}
 </>;
 return embedded?content:<section id="suggestions-section" className="of-section of-suggestions"><div className="of-wrap of-suggestions-grid">{content}</div></section>;
}

