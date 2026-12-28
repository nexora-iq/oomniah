import {lazy,Suspense,useState} from 'react';
import {fillEnabled} from './protocol';
import type {Context} from '../pages/pos/workspaceModel';
import {WorkspaceSkeleton} from '../agent-workspace/Motion';

const FillManager=lazy(()=>import('./FillManager'));
export default function FillManagerEntry({account,canManage=true,canCreate=canManage,canCancel=false,expanded=false,reservation,requests=false,workspace=false,catalog,onDirect}:{account:string;canManage?:boolean;canCreate?:boolean;canCancel?:boolean;expanded?:boolean;reservation?:string;requests?:boolean;workspace?:boolean;catalog?:Context;onDirect?:()=>void}){
 const [open,setOpen]=useState(false);
 if(!fillEnabled)return null;
 return <section className="fill-entry">
  {!expanded&&<button type="button" onClick={()=>setOpen(value=>!value)} aria-expanded={open}>{open?'إغلاق طلبات التعبئة':'إدارة طلبات تعبئة الهدايا'}</button>}
  {(expanded||open)&&<Suspense fallback={workspace?<WorkspaceSkeleton/>:<p role="status">جارٍ تحميل طلبات التعبئة…</p>}><FillManager key={account+':'+(reservation??'')+':'+requests} account={account} canManage={canManage} canCreate={canCreate} canCancel={canCancel} reservation={reservation} requests={requests} workspace={workspace} catalog={catalog} onDirect={onDirect}/></Suspense>}
 </section>;
}
