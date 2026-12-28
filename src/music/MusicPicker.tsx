import {useEffect,useRef,useState} from 'react';
import {Music2,Pause,Play,X} from 'lucide-react';
import {Button,Loading,Modal} from '../admin-experience/ui';
import {useAuthoritySession} from '../authority/client';
import {ChoiceDialog} from '../issuance/GiftFormControls';
import MusicUpload from './MusicUpload';
import {clock,musicRpc,previewMusic,type MusicRequest,type MusicSelection,type Track} from './api';
import {useLibrary} from './useLibrary';
import './music.css';

export function MusicPlayer({track,start=0,playFrom}:{track:Track;start?:number;playFrom?:number}){
 const ref=useRef<HTMLAudioElement>(null),previewAt=useRef(0),lastPreview=useRef(0);
 const id=track.id;
 previewAt.current=start;
 const [src,setSrc]=useState(''),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const abort=new AbortController();let object='';
  setSrc('');setError('');
  void previewMusic({id},abort.signal).then(blob=>{
   if(!abort.signal.aborted){object=URL.createObjectURL(blob);setSrc(object);}
  }).catch((e:Error)=>{if(!abort.signal.aborted)setError(e.message);});
  return()=>{abort.abort();if(object)URL.revokeObjectURL(object);};
 },[id,retry]);
 useEffect(()=>{
  const audio=ref.current;
  if(!audio||!src||!playFrom||audio.readyState<1)return;
  lastPreview.current=playFrom;audio.currentTime=previewAt.current;void audio.play().catch(()=>{});
 },[playFrom,src]);
 return <div className="om-music-player">
  {error?<div role="alert">{error} <button type="button" onClick={()=>setRetry(retry+1)}>إعادة المحاولة</button></div>:src?
   <audio ref={ref} controls preload="metadata" src={src} aria-label={'معاينة '+track.name}
    onLoadedMetadata={e=>{e.currentTarget.currentTime=start;if(playFrom&&lastPreview.current!==playFrom){lastPreview.current=playFrom;void e.currentTarget.play().catch(()=>{});}}}/>:<span role="status">جارٍ تجهيز المعاينة…</span>}
 </div>;
}

export function TrackEditor({track,start,setStart,loadPreview=previewMusic,onReady}:{
 track:Pick<Track,'id'|'duration_ms'>;start:number;setStart:(time:number)=>void;loadPreview?:(track:Pick<Track,'id'>,signal:AbortSignal)=>Promise<Blob>;onReady?:(ready:boolean)=>void;
}){
 const audio=useRef<HTMLAudioElement>(null);
 const [source,setSource]=useState(''),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const [time,setTime]=useState(0),[playing,setPlaying]=useState(false);
 const trackId=track.id;
 const duration=track.duration_ms/1000,maxStart=Math.max(0,Math.ceil(duration)-1);
 useEffect(()=>{
  const abort=new AbortController();let url='';
  setSource('');setError('');setTime(0);setPlaying(false);onReady?.(false);
  void loadPreview({id:trackId},abort.signal).then(async blob=>{
   if(abort.signal.aborted)return;
   url=URL.createObjectURL(blob);setSource(url);
  }).catch((failure:Error)=>{if(!abort.signal.aborted)setError(failure.message);});
  return()=>{abort.abort();if(url)URL.revokeObjectURL(url);};
 },[trackId,retry,loadPreview,onReady]);
 function play(at?:number){
  const element=audio.current;if(!element)return;
  if(at!==undefined)element.currentTime=at;
  if(at===undefined&&!element.paused){element.pause();return;}
  void element.play().catch(()=>{onReady?.(false);setError('تعذّر تشغيل المعاينة. اضغط إعادة المحاولة.');});
 }
 const update=(value:number)=>setStart(Math.max(0,Math.min(maxStart,Math.trunc(value)||0)));
 return <div className="om-track-editor">
  {error?<p role="alert">{error} <button type="button" onClick={()=>setRetry(n=>n+1)}>إعادة المحاولة</button></p>:source?
   <audio ref={audio} src={source} preload="metadata" onLoadedMetadata={()=>{if(audio.current)audio.current.currentTime=start;onReady?.(true);}} onError={()=>{onReady?.(false);setError('تعذّر تشغيل الملف الصوتي. أعد المحاولة.');}} onTimeUpdate={event=>setTime(event.currentTarget.currentTime)} onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)}/>:<p role="status">جارٍ تجهيز المعاينة…</p>}
  <div className="om-track-start"><label>بدء تشغيل الهدية من
   <div className="om-music-actions">
   <input aria-label="نقطة البداية بالدقائق والثواني" placeholder="MM:SS" dir="ltr" key={start} defaultValue={clock(start)} onBlur={event=>{
    const match=/^(\d{1,4}):([0-5]\d)$/.exec(event.target.value.trim());
    if(match)update(Number(match[1])*60+Number(match[2]));
    event.target.value=clock(match?Math.min(maxStart,Number(match[1])*60+Number(match[2])):start);
   }} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();}}}/>
   </div><input dir="ltr" type="range" min={0} max={maxStart} value={playing?Math.min(time,maxStart):start} onChange={event=>{
    const value=event.target.valueAsNumber;update(value);if(audio.current)audio.current.currentTime=value;
   }}/></label>
   <div className="om-track-progress"><bdi>{clock(time)} / {clock(duration)}</bdi>
   <button type="button" disabled={!source||!!error} onClick={()=>playing?play():play(start)}>{playing?<Pause size={18}/>:<Play size={18}/>} {playing?'إيقاف مؤقت':'استمع من هذه اللحظة'}</button></div></div>
 </div>;
}

export default function MusicPicker({value,onChange,agent=false,owner=false,autoOpen=false,trackOnly=false,browseOnly=false,card=false,awaiting=false,onAwaiting}:{value?:MusicSelection;onChange:(value?:MusicSelection)=>void;agent?:boolean;owner?:boolean;autoOpen?:boolean;trackOnly?:boolean;browseOnly?:boolean;card?:boolean;awaiting?:boolean;onAwaiting?:(waiting:boolean)=>void}){
 const account=useAuthoritySession()?.user_id;
 const historyKey=account?'oomniah:music-search:'+account:null;
 const [open,setOpen]=useState(autoOpen),[q,setQ]=useState(''),[category,setCategory]=useState(''),[offset,setOffset]=useState(0),[retry,setRetry]=useState(0);
 const [track,setTrack]=useState<Track|undefined>(value?.track),[start,setStart]=useState(value?.start??0),[panel,setPanel]=useState<'library'|'requests'|'upload'>('library');
 const [focused,setFocused]=useState(false),[history,setHistory]=useState<string[]>([]),[added,setAdded]=useState(false);
 const {data,loading,error}=useLibrary((open||browseOnly)&&panel==='library',{q,category,status:'available',sort:'name',offset},retry);
 useEffect(()=>{try{const stored=historyKey?JSON.parse(localStorage.getItem(historyKey)??'[]'):[];setHistory(Array.isArray(stored)?stored.filter(item=>typeof item==='string').slice(0,7):[]);}catch{setHistory([]);}},[historyKey]);
 function saveHistory(next:string[]){setHistory(next);try{if(historyKey)localStorage.setItem(historyKey,JSON.stringify(next));}catch{/* Optional device history. */}}
 function remember(value:string){const query=value.trim().slice(0,100);if(query)saveHistory([query,...history.filter(item=>item!==query)].slice(0,7));}
 function startLibrary(){setTrack(value?.track);setStart(value?.start??0);setPanel('library');setOpen(true);}
 function close(){remember(q);setOpen(false);setFocused(false);setPanel('library');setTrack(undefined);}
 const library=<div className={'om-picker-content'+(track&&panel==='library'?' om-picker-has-track':'')}>
  {panel==='requests'?<><button type="button" className="aw-text-button" onClick={()=>setPanel('library')}>العودة إلى المكتبة</button><AgentMusicRequests onSent={()=>onAwaiting?.(true)}/></>:<>
   <div className="om-music-filters">
    <label>البحث<input type="search" maxLength={100} value={q} placeholder="اسم الأغنية أو الفنان" onFocus={()=>setFocused(true)} onChange={event=>{setQ(event.target.value);setOffset(0);}} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();remember(q);}}}/></label>
    <ChoiceDialog label="تصنيف الأغاني" value={category} options={[{value:'',label:'كل التصنيفات'},...(data?.categories??[]).map(label=>({value:label,label}))]} onChange={value=>{setCategory(value);setOffset(0);}}/>
   </div>
   {focused&&!q&&history.length>0&&<section className="om-search-history" aria-label="عمليات البحث الأخيرة"><header><b>عمليات البحث الأخيرة</b><button type="button" className="aw-text-button" onClick={()=>saveHistory([])}>مسح السجل</button></header>{history.map(item=><div key={item}><button type="button" onClick={()=>{setQ(item);setOffset(0);remember(item);}}>{item}</button><button type="button" aria-label={'حذف '+item} onClick={()=>saveHistory(history.filter(value=>value!==item))}><X size={15}/></button></div>)}</section>}
   {added&&<p role="status">أُضيفت الأغنية للمكتبة.</p>}
   <div className="om-picker-list-scroll">
   {loading&&<Loading/>}
   {error&&<p role="alert">{error} <button type="button" onClick={()=>setRetry(n=>n+1)}>إعادة المحاولة</button></p>}
   {!loading&&!error&&data&&(!data.rows.length?<p role="status">لا توجد أغنيات مطابقة.</p>:<ul className="om-music-list">{data.rows.slice(0,30).map(row=>
    <li key={row.id}><button type="button" aria-pressed={track?.id===row.id} onClick={()=>{remember(q);setTrack(row);setStart(row.id===track?.id?start:row.id===value?.track.id?value.start:0);}}>
     <Music2 size={18}/><strong>{row.name}</strong><span>{row.artist||'—'} · <bdi>{clock(row.duration_ms/1000)}</bdi></span>
    </button></li>)}</ul>)}
   {(offset>0||(data?.rows.length??0)>30)&&<div className="om-music-actions">
    <button type="button" disabled={!offset} onClick={()=>setOffset(offset-30)}>السابق</button>
    <button type="button" disabled={(data?.rows.length??0)<=30} onClick={()=>setOffset(offset+30)}>التالي</button>
   </div>}
   </div>
   <div className="om-music-actions">
    {agent&&<button type="button" className="aw-text-button" onClick={()=>{remember(q);setTrack(undefined);setPanel('requests');}}>طلب إضافة الأغنية ومتابعة الطلبات</button>}
    {owner&&<button type="button" className="aw-text-button" onClick={()=>{setTrack(undefined);setPanel('upload');}}>إضافة أغنية للمكتبة</button>}
   </div>
  </>}
  {track&&panel==='library'&&<div className="om-music-selection om-picker-bottom">
   <strong>{track.name}{track.artist?' · '+track.artist:''}</strong>
   {trackOnly?<MusicPlayer key={track.id} track={track}/>:<TrackEditor key={track.id} track={track} start={start} setStart={setStart}/>}
   {!browseOnly&&<Button onClick={()=>{onChange({track,start});onAwaiting?.(false);close();}}>اعتماد الأغنية</Button>}
  </div>}
 </div>;
 return <div className="om-music" dir="rtl">
  {card&&!browseOnly?<button type="button" className="om-music-card" aria-haspopup="dialog" aria-expanded={open} onClick={startLibrary}><Music2 size={20}/><span><strong>أغنية الهدية</strong><small>{value?value.track.name+' · '+clock(value.start):'أضف أغنية من مكتبة أمنية'}</small></span><b>{value?'تغيير':'اختيار'}</b></button>:!browseOnly&&<div className="om-music-actions">
   <button type="button" className="ap-button aw-secondary" aria-haspopup="dialog" aria-expanded={open} onClick={startLibrary}><Music2 size={16}/> {value?'تغيير الأغنية':'اختيار أغنية'}</button>
   {value&&<><span>{value.track.name}{!trackOnly&&<> · <bdi>{clock(value.start)}</bdi></>}</span><button type="button" className="aw-text-button" onClick={()=>{onChange(undefined);setTrack(undefined);}}>إزالة</button></>}
  </div>}
  {card&&value&&<button type="button" className="aw-text-button" onClick={()=>{onChange(undefined);setTrack(undefined);}}>إزالة الأغنية</button>}
  {awaiting&&!value&&<p role="status">هذا الطلب ينتظر اختيار الأغنية. يمكنك المتابعة بعد إضافتها إلى المكتبة أو تعديل الاتفاق مع الزبون. <button type="button" className="aw-text-button" onClick={()=>onAwaiting?.(false)}>أكّد الاتفاق على المتابعة دون أغنية</button></p>}
  {browseOnly?library:open&&<Modal dismissOnBackdrop title="مكتبة أمنية الموسيقية" wide center className="om-music-dialog" onClose={close} closeDisabled={panel==='upload'}>{library}</Modal>}
  {panel==='upload'&&owner&&<MusicUpload onClose={()=>setPanel('library')} onDone={()=>{setQ('');setCategory('');setOffset(0);setAdded(true);setRetry(n=>n+1);setPanel('library');}}/>}
 </div>;
}

const states={pending:'بانتظار المراجعة',added:'تمت الإضافة',rejected:'غير معتمد'};
function AgentMusicRequests({onSent}:{onSent:()=>void}){
 const [rows,setRows]=useState<MusicRequest[]>([]),[offset,setOffset]=useState(0),[revision,setRevision]=useState(0);
 const [message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 useEffect(()=>{
  const abort=new AbortController();setLoading(true);
  void musicRpc<{rows:MusicRequest[]}>('requests',{offset},abort.signal).then(v=>{if(!abort.signal.aborted)setRows(v.rows);})
   .catch((e:Error)=>{if(!abort.signal.aborted)setError(e.message);}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});
  return()=>abort.abort();
 },[offset,revision]);
 const [fields,setFields]=useState({name:'',artist:'',reference:'',note:''});
 async function submit(){
  if(!fields.name.trim()||busy)return;
  if(fields.reference&&!/^https?:\/\/[^\s]+$/i.test(fields.reference.trim())){setError('أدخل رابطاً مرجعياً صالحاً.');return;}
  setBusy(true);setError('');setMessage('');
  try{await musicRpc('request',fields);setFields({name:'',artist:'',reference:'',note:''});onSent();setMessage('تم تسجيل طلب إضافة الأغنية.');setOffset(0);setRevision(n=>n+1);}
  catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 return <div className="om-music-requests">
  <fieldset className="om-music-form" onKeyDown={e=>{if(e.key==='Enter'&&(e.target instanceof HTMLInputElement)){e.preventDefault();void submit();}}}>
   <legend>طلب إضافة أغنية</legend>
   <label>اسم الأغنية<input value={fields.name} onChange={e=>setFields({...fields,name:e.target.value})} maxLength={160}/></label>
   <label>الفنان<input value={fields.artist} onChange={e=>setFields({...fields,artist:e.target.value})} maxLength={160}/></label>
   <label>رابط مرجعي (اختياري)<input type="url" value={fields.reference} onChange={e=>setFields({...fields,reference:e.target.value})} dir="ltr" maxLength={500}/></label>
   <label>ملاحظة (اختيارية)<textarea value={fields.note} onChange={e=>setFields({...fields,note:e.target.value})} maxLength={500}/></label>
   <button type="button" className="aw-secondary" disabled={busy||!fields.name.trim()} onClick={()=>void submit()}>إرسال الطلب للإدارة</button>
  </fieldset>
  {error&&<p role="alert">{error} <button type="button" onClick={()=>{setError('');setRevision(n=>n+1);}}>إعادة التحميل</button></p>}
  {message&&<p role="status">{message}</p>}
  {loading?<p role="status">جارٍ تحميل طلباتك…</p>:!rows.length?<p>لا توجد طلبات إضافة.</p>:<ul className="om-music-list">{rows.slice(0,30).map(r=><li key={r.id}><strong>{r.name}</strong> · {states[r.state]}</li>)}</ul>}
  {(offset>0||rows.length>30)&&<div className="om-music-actions"><button type="button" disabled={!offset} onClick={()=>setOffset(offset-30)}>السابق</button><button type="button" disabled={rows.length<=30} onClick={()=>setOffset(offset+30)}>التالي</button></div>}
 </div>;
}
