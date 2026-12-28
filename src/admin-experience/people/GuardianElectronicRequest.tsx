import {useRef,useState,type FormEvent} from 'react';
import {agentApi} from '../../agent-onboarding/api';
import {useAuthoritySession} from '../../authority/client';
import {Button} from '../ui';

export default function GuardianElectronicRequest({application,revision}:{application:string;revision:string}){
 const authority=useAuthoritySession()!;
 const [busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState('');
 const request=useRef<{data:string;id:string}|null>(null);
 async function dispatch(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const form=new FormData(event.currentTarget);
  const input={application_id:application,revision:authority.revision,expected_revision:revision,
   email:String(form.get('email')??'').trim().toLowerCase(),
   verification_reference:String(form.get('reference')??'').trim(),verified:form.has('verified')};
  const data=JSON.stringify(input);
  if(request.current?.data!==data)request.current={data,id:crypto.randomUUID()};
  setBusy(true);setError('');
  try{
   await agentApi.call('/admin/guardian/electronic',{...input,request_id:request.current.id});
   setSent(true);
  }catch(failure){setError((failure as Error).message);}
  finally{setBusy(false);}
 }
 return sent?<p role="status">أُرسل رابط الموافقة إلى بريد ولي الأمر الذي تحققت منه.</p>:
  <form className="ap-form" onSubmit={dispatch}>
   <label>بريد ولي الأمر المتحقق منه<input name="email" type="email" dir="ltr" required maxLength={254}/></label>
   <label>مرجع إثبات الصفة أو الإذن الذي تمت مراجعته<input name="reference" required minLength={6} maxLength={160}/></label>
   <label className="ap-check"><input name="verified" type="checkbox" required/>تحققت بصورة مستقلة من هوية ولي الأمر وصفته وبريده والأذونات اللازمة.</label>
   {error&&<p role="alert">{error}</p>}
   <Button type="submit" busy={busy}>إرسال رابط الموافقة إلى ولي الأمر</Button>
  </form>;
}
