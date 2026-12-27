import AdminSelect from '../admin-experience/AdminSelect';
import {useRef,useState} from 'react';
import type {ManualApi,ManualSnapshot} from '../agent-accounting/manualApi';
export default function IssuedOrderReview({api,account,data,onChanged}:{api:ManualApi;account:string;data:ManualSnapshot;onChanged:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');const lock=useRef(false),retry=useRef<{id:string;fingerprint:string}|null>(null);
 const actions=data.issued_review_actions;if(!api.reviewIssuedOrder||!actions?.cancel)return null;
 return <form className="ac-card issued-order-review" onSubmit={async e=>{e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);const f=new FormData(e.currentTarget),action='cancel' as const,order=String(f.get('order')),amount=null,reason=String(f.get('reason'));const fingerprint=JSON.stringify({account,order,action,amount,reason});if(retry.current?.fingerprint!==fingerprint)retry.current={id:crypto.randomUUID(),fingerprint};try{await api.reviewIssuedOrder!(account,order,action,amount,reason,retry.current.id);retry.current=null;setMessage('أُوقف الرابط. لم يتغير الدين أو يُرد مبلغ.');await onChanged();}catch(err){setMessage((err as Error).message);}finally{lock.current=false;setBusy(false);}}}>
 <h2>مراجعة رابط صادر</h2><label>الطلب<AdminSelect name="order" required>{data.issued_gifts?.map(g=><option key={g.order_id} value={g.order_id}>{g.order_id} · {g.status}</option>)}</AdminSelect></label><label>القرار<AdminSelect name="action">{actions.cancel&&<option value="cancel">إيقاف الرابط — دون رد مالي</option>}</AdminSelect></label><button disabled={busy||!data.issued_gifts?.length}>حفظ القرار</button>{message&&<p role="status">{message}</p>}
 </form>;
}
