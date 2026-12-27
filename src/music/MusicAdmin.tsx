import {useEffect,useState} from 'react';
import {Music2,Upload,Headphones} from 'lucide-react';
import {Button,Empty,ErrorState,Loading,Metric,Modal,Status} from '../admin-experience/ui';
import AdminSelect from '../admin-experience/AdminSelect';
import ActionMenu from '../admin-experience/ActionMenu';
import MusicUpload from './MusicUpload';
import './musicAdmin.css';
import MusicPicker,{MusicPlayer} from './MusicPicker';
import {useLibrary} from './useLibrary';
import {clock,musicRpc,type MusicRequest,type MusicSelection,type Track} from './api';

const baghdad=new Intl.DateTimeFormat('ar-IQ',{dateStyle:'medium',timeZone:'Asia/Baghdad'});
const size=(bytes:number)=>new Intl.NumberFormat('ar-IQ',{maximumFractionDigits:2}).format(bytes/1048576)+' MiB';
const labels={pending:'بانتظار المراجعة',added:'تمت الإضافة',rejected:'غير معتمد'};
const baseFilters={q:'',category:'',status:'',sort:'date',offset:0};

export default function MusicAdmin(){
 const [tab,setTab]=useState<'library'|'requests'>('library'),[filters,setFilters]=useState(baseFilters),[revision,setRevision]=useState(0);
 const [playing,setPlaying]=useState<Track>(),[editing,setEditing]=useState<Track>(),[uploading,setUploading]=useState(false);
 const [message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const library=useLibrary(true,filters,revision);
 const rows=library.data?.rows??[],stats=library.data?.stats;
 const refresh=()=>setRevision(n=>n+1);
 function change(patch:Partial<typeof filters>){setFilters(previous=>({...previous,offset:0,...patch}));}
 async function action(run:()=>Promise<unknown>,success:string){
  setBusy(true);setError('');setMessage('');
  try{await run();setMessage(success);refresh();}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <div dir="rtl" className="om-music om-admin-music">
  <header className="ap-page-heading"><div><h1>مكتبة الموسيقى</h1><p>الأغاني المتاحة للهدايا وطلبات الإضافة.</p></div><Button onClick={()=>{setPlaying(undefined);setUploading(true);}}><Upload size={17}/> رفع أغنية MP3</Button></header>
  {stats&&<div className="ap-metrics">{[['الأغاني المتاحة',stats.available],['المؤرشفة',stats.archived],['طلبات معلقة',stats.pending],['مساحة الملفات',size(stats.bytes)]].map(([label,value])=><Metric key={label} label={String(label)} value={value}/>)}</div>}
  <nav className="ap-profile-tabs" aria-label="أقسام الموسيقى">
   <button type="button" aria-current={tab==='library'?'page':undefined} onClick={()=>setTab('library')}><Music2 size={17}/> الأغاني</button>
   <button type="button" aria-current={tab==='requests'?'page':undefined} onClick={()=>{setTab('requests');setPlaying(undefined);}}>طلبات الوكلاء</button>
  </nav>
  <section className="ap-card om-music-catalog">
   {uploading&&<MusicUpload onClose={()=>setUploading(false)} onDone={()=>{setUploading(false);refresh();}}/>}
   {message&&<p role="status">{message}</p>}{error&&<p role="alert">{error}</p>}
   {tab==='requests'?<RequestsPanel revision={revision} busy={busy} review={(r,state,selection)=>action(()=>musicRpc('review',{id:r.id,state,track:selection?.track.id}),state==='added'?'تمت الإضافة وأُرسل إشعار للوكيل.':'تم تحديث حالة الطلب.')}/>:<>
    <div className="om-music-filters">
     <label>البحث<input type="search" value={filters.q} placeholder="اسم الأغنية أو الفنان" onChange={e=>change({q:e.target.value})}/></label>
     <label>التصنيف<AdminSelect value={filters.category} onChange={e=>change({category:e.target.value})}><option value="">كل التصنيفات</option>{library.data?.categories.map(c=><option key={c}>{c}</option>)}</AdminSelect></label>
     <label>الحالة<AdminSelect value={filters.status} onChange={e=>change({status:e.target.value})}><option value="">كل الحالات</option><option value="available">متاحة</option><option value="archived">مؤرشفة</option></AdminSelect></label>
     <label>الترتيب<AdminSelect value={filters.sort} onChange={e=>change({sort:e.target.value})}><option value="date">الأحدث</option><option value="name">الاسم</option><option value="duration">الأطول</option><option value="uses">الأكثر استخداماً</option></AdminSelect></label>
    </div>
    {playing&&<div className="om-music-selection om-music-now-playing"><strong><Headphones size={17}/> {playing.name}</strong><MusicPlayer key={playing.id} track={playing}/><button type="button" className="ap-button" onClick={()=>setPlaying(undefined)}>إغلاق المشغل</button></div>}
    {library.loading&&<Loading/>}
    {library.error&&<ErrorState message={library.error} retry={refresh}/>}
    {!library.loading&&!library.error&&(!rows.length?<Empty>لا توجد أغانٍ مطابقة.</Empty>:<div className="om-music-table-wrap"><table className="om-music-table">
     <thead><tr>{['الأغنية','المدة','الحجم','تاريخ الإضافة','الحالة','الهدايا','الإجراءات'].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
     <tbody>{rows.slice(0,30).map(t=><tr key={t.id}>
      <th scope="row"><strong>{t.name}</strong><small>{[t.artist,t.category].filter(Boolean).join(' · ')||'—'}</small></th>
      <td data-label="المدة"><bdi>{clock(t.duration_ms/1000)}</bdi></td><td data-label="الحجم"><bdi>{size(t.bytes)}</bdi></td>
      <td data-label="تاريخ الإضافة">{baghdad.format(new Date(t.created_at))}</td><td data-label="الحالة"><Status tone={t.archived?'neutral':'green'}>{t.archived?'مؤرشفة':'متاحة'}</Status></td>
      <td data-label="الهدايا">{t.uses??0}</td><td className="om-music-row-actions">
       <Button kind="quiet" onClick={()=>setPlaying(t)}>معاينة</Button>
       <ActionMenu label="إجراءات الأغنية">
       <button type="button" className="ap-button" aria-expanded={editing?.id===t.id} onClick={()=>{setError('');setEditing(t);}}>تعديل</button>
       <button type="button" className="ap-button" disabled={busy} onClick={()=>void action(()=>musicRpc('update',{id:t.id,archived:!t.archived}),t.archived?'الأغنية متاحة من جديد.':'تمت أرشفة الأغنية. تبقى متاحة للهدايا المرتبطة.')}>{t.archived?'إتاحة':'أرشفة'}</button>
       </ActionMenu>
      </td></tr>)}</tbody>
    </table></div>)}
    {editing&&<Modal title={'تعديل '+editing.name} closeDisabled={busy} onClose={()=>setEditing(undefined)}><form key={editing.id} className="om-music-form" onSubmit={e=>{e.preventDefault();const input=fields(e.currentTarget);void action(async()=>{await musicRpc('update',{...input,id:editing.id});setEditing(undefined);},'تم حفظ بيانات الأغنية.');}}>
     <Fields track={editing}/>{error&&<p role="alert">{error}</p>}
     <div className="om-music-actions"><button type="submit" className="ap-button" disabled={busy}>حفظ التعديل</button><button type="button" className="ap-button" onClick={()=>setEditing(undefined)}>إلغاء</button></div>
    </form></Modal>}
    <Paging offset={filters.offset} more={rows.length>30} set={offset=>change({offset})}/>
   </>}
  </section>
 </div>;
}

function fields(form:HTMLFormElement){
 const data=Object.fromEntries(new FormData(form));
 return {name:data.name,artist:data.artist,category:data.category,tags:String(data.tags??'').split(/[،,]/).map(s=>s.trim()).filter(Boolean)};
}
function Fields({track}:{track?:Track}){
 return <><label>اسم الأغنية<input name="name" defaultValue={track?.name} required={!!track} maxLength={160} placeholder={track?undefined:'من بيانات الملف إن توفرت'}/></label>
  <label>الفنان<input name="artist" defaultValue={track?.artist} maxLength={160}/></label>
  <label>التصنيف<input name="category" defaultValue={track?.category} maxLength={80}/></label>
  <label>الوسوم<input name="tags" defaultValue={track?.tags.join('، ')} maxLength={480}/></label></>;
}

function Paging({offset,more,set}:{offset:number;more:boolean;set:(offset:number)=>void}){
 return offset>0||more?<div className="om-music-actions"><button type="button" className="ap-button" disabled={!offset} onClick={()=>set(offset-30)}>السابق</button><button type="button" className="ap-button" disabled={!more} onClick={()=>set(offset+30)}>التالي</button></div>:null;
}
function RequestsPanel({revision,busy,review}:{revision:number;busy:boolean;review:(request:MusicRequest,state:'added'|'rejected',choice?:MusicSelection)=>Promise<void>}){
 const [rows,setRows]=useState<MusicRequest[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [offset,setOffset]=useState(0),[retry,setRetry]=useState(0),[active,setActive]=useState<string>(),[choice,setChoice]=useState<MusicSelection>();
 useEffect(()=>{
  const abort=new AbortController();setLoading(true);setError('');
  void musicRpc<{rows:MusicRequest[]}>('requests',{offset},abort.signal).then(result=>{if(!abort.signal.aborted)setRows(result.rows);})
   .catch((e:Error)=>{if(!abort.signal.aborted)setError(e.message);}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});
  return()=>abort.abort();
 },[revision,offset,retry]);
 if(loading)return <p role="status">جارٍ تحميل الطلبات…</p>;
 if(error)return <p role="alert">{error} <button type="button" className="ap-button" onClick={()=>setRetry(retry+1)}>إعادة المحاولة</button></p>;
 return <><ul className="om-music-list">{rows.slice(0,30).map(r=><li key={r.id} className="om-music-request">
  <div><strong>{r.name}</strong> {r.artist&&<span>· {r.artist}</span>} <Status tone={r.state==='added'?'green':r.state==='pending'?'amber':'neutral'}>{labels[r.state]}</Status></div>
  <small>{baghdad.format(new Date(r.created_at))}</small>
  {r.note&&<p>{r.note}</p>}{r.reference&&/^https?:\/\//i.test(r.reference)&&<a href={r.reference} target="_blank" rel="noopener noreferrer">المرجع</a>}
  {r.track_name&&<p>{r.track_name}</p>}
  {r.state==='pending'&&<div className="om-music-actions"><button type="button" className="ap-button" onClick={()=>{setActive(active===r.id?undefined:r.id);setChoice(undefined);}}>ربط أغنية من المكتبة</button>
   <button type="button" className="ap-button" disabled={busy} onClick={()=>void review(r,'rejected')}>رفض الطلب</button></div>}
  {active===r.id&&r.state==='pending'&&<><MusicPicker value={choice} onChange={setChoice}/><button type="button" className="ap-button" disabled={!choice||busy} onClick={()=>void review(r,'added',choice)}>تأكيد الإضافة وإشعار الوكيل</button></>}
 </li>)}</ul>{!rows.length&&<p>لا توجد طلبات إضافة.</p>}<Paging offset={offset} set={setOffset} more={rows.length>30}/></>;
}
