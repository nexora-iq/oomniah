import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {linkMaintenanceEnabled} from './linkMediaUrl';
const LinkMaintenance=lazy(()=>import('./LinkMaintenance'));

export default function LinkMaintenanceActions({gift,onChanged,edit=true,renew=true,preview=false}:{gift:string;onChanged:()=>void;edit?:boolean;renew?:boolean;preview?:boolean}){
 const [kind,setKind]=useState<'edit'|'renew'|null>(null);
 const [previewOnly,setPreviewOnly]=useState(false);
 const modal=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(kind&&!modal.current?.open)modal.current?.showModal();},[kind]);
 if(!linkMaintenanceEnabled||!edit&&!renew)return null;
 return <>
  {renew&&<button type="button" onClick={()=>setKind('renew')}>تجديد</button>}
  {edit&&preview&&<button type="button" onClick={()=>{setPreviewOnly(true);setKind('edit');}}>معاينة الهدية</button>}
  {edit&&<button type="button" onClick={()=>{setPreviewOnly(false);setKind('edit');}}>تعديل</button>}
  {kind&&<dialog ref={modal} onCancel={e=>e.preventDefault()} style={{width:'min(560px, calc(100% - 24px))',maxHeight:'88dvh',overflow:'auto',border:'1px solid #ddd',borderRadius:12}}>
   <Suspense fallback={<p role="status">جارٍ تحميل النموذج…</p>}><LinkMaintenance key={kind} gift={gift} kind={kind} previewOnly={kind==='edit'&&previewOnly} onChanged={onChanged} onClose={()=>setKind(null)}/></Suspense>
  </dialog>}
 </>;
}
