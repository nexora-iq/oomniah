import {useRef,useState} from 'react';
import {History} from 'lucide-react';
import {Button,ErrorState,Loading,Modal} from '../admin-experience/ui';
import {date} from '../agent-workspace/format';
import type {DraftRow} from '../issuance/workingDrafts';
import {salesRpc} from './api';

type Version={version:number;saved_at:string};

export default function SalesDraftVersions({row,revision,onOpen}:{row:DraftRow;revision:string;onOpen:(id:string)=>void}){
 const [open,setOpen]=useState(false),[versions,setVersions]=useState<Version[]>(),[error,setError]=useState('');
 const [copying,setCopying]=useState<number>();
 const copies=useRef(new Map<number,string>()),locked=useRef(false);
 const args={p_revision:revision,p_id:row.id};

 async function list(){
  setOpen(true);setError('');setVersions(undefined);
  try{setVersions(await salesRpc<Version[]>('oomniah_sales_draft_history_v1',args));}
  catch(failure){setError((failure as Error).message);}
 }
 async function restore(version:number){
  if(locked.current)return;
  locked.current=true;setCopying(version);setError('');
  const copy=copies.current.get(version)??crypto.randomUUID();
  copies.current.set(version,copy);
  try{
   const saved=await salesRpc<{id:string}>('oomniah_sales_draft_history_v1',{...args,p_copy:copy,p_version:version});
   onOpen(saved.id);
  }catch(failure){setError((failure as Error).message);}
  finally{locked.current=false;setCopying(undefined);}
 }
 return <>
  <button type="button" className="aw-icon" title="الإصدارات السابقة" aria-label={'إصدارات '+row.name} onClick={()=>void list()}><History size={17}/></button>
  {open&&<Modal title="إصدارات المسودة" sheet closeDisabled={copying!==undefined} onClose={()=>setOpen(false)}>
   <div className="om-draft-form">
    {error&&(versions?<p role="alert">{error}</p>:<ErrorState message={error} retry={()=>void list()}/>)}
    {!versions&&!error&&<Loading/>}
    {versions?.length===0&&<p>لا توجد إصدارات سابقة محفوظة لهذه المسودة.</p>}
    {versions?.map(({version,saved_at})=><div key={version} className="om-draft-version">
     <span>الإصدار {version} · {date(saved_at)}</span>
     <Button kind="quiet" busy={copying===version} disabled={copying!==undefined} onClick={()=>void restore(version)}>
      {copying===version?'جارٍ الاستعادة…':'استعادة كمسودة مستقلة'}
     </Button>
    </div>)}
   </div>
  </Modal>}
 </>;
}
