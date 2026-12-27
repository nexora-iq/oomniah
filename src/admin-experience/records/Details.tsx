import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {recordPath, type RecordKind} from '../../records/api';
import {useRecordDetail} from '../../records/useRecordDetail';
import {RecordProfile} from '../../records/RecordsWorkspace';
import {DetailSkeleton} from '../DetailSheet';
import {ErrorState} from '../ui';
import History from './History';
import {changed, type Row} from './api';

export default function Details({kind, id, row}: {kind: Exclude<RecordKind,'gift'>; id: string; row?: Row}) {
 const navigate=useNavigate();
 const [offset,setOffset]=useState(0),[tab,setTab]=useState('details');
 const record=useRecordDetail('admin',kind,id,offset);
 return <div className="ap-record-details">
   {row?.can_view_contact&&<nav className="ap-profile-tabs">
    <button aria-current={tab==='details'?'page':undefined} onClick={()=>setTab('details')}>التفاصيل</button>
    <button aria-current={tab==='contacts'?'page':undefined} onClick={()=>setTab('contacts')}>سجل التواصل</button>
   </nav>}
   {tab==='contacts'?<History kind={kind} id={id} part="contacts"/>:<>
    {record.error&&<ErrorState message={record.error} retry={record.refresh}/>}
    {record.data?<RecordProfile modern area="admin" kind={kind} detail={record.data} reload={changed}
     go={(type,key)=>navigate(recordPath('admin',type,key))} historyOffset={offset} historyPage={setOffset}/>:!record.error&&<DetailSkeleton/>}
   </>}
 </div>;
}
