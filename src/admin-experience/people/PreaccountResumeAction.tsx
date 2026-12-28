import {useRef,useState} from 'react';
import {useAuthoritySession} from '../../authority/client';
import {agentApi} from '../../agent-onboarding/api';
import {Button} from '../ui';

export default function PreaccountResumeAction({application}:{application:string}){
 const authority=useAuthoritySession()!;
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[link,setLink]=useState(''),[copied,setCopied]=useState(false);
 const inFlight=useRef(false);
 async function prepare(){
  if(inFlight.current)return;
  inFlight.current=true;setBusy(true);setError('');
  try{
   const result=await agentApi.call<{link:string}>('/admin/preaccount/resume',{revision:authority.revision,application_id:application});
   setLink(result.link);
  }catch(failure){setError((failure as Error).message);}
  finally{inFlight.current=false;setBusy(false);}
 }
 return <div className="ap-form">
  {link?<><label>رابط استكمال الطلب<input value={link} dir="ltr" readOnly onFocus={event=>event.currentTarget.select()}/></label>
   <p>رابط خاص بالطلب الحالي، صالح 24 ساعة.</p>
   <Button kind="quiet" onClick={()=>void navigator.clipboard.writeText(link).then(()=>setCopied(true),()=>setError('حدد الرابط لنسخه.'))}>نسخ رابط الاستكمال</Button>
   {copied&&<p role="status">نُسخ رابط الاستكمال.</p>}
  </>:<Button kind="quiet" disabled={busy} onClick={()=>void prepare()}>تجهيز رابط استكمال المستمسكات</Button>}
  {error&&<p role="alert">{error}</p>}
 </div>;
}
