import {useCallback,useEffect,useState} from 'react';
import {Music2} from 'lucide-react';
import {Modal} from '../agent-workspace/components';
import {clock} from '../music/api';
import {TrackEditor} from '../music/MusicPicker';
import {fillMusicRequest,loadFillTrack} from './protocol';

type Track={id:string;name:string;artist:string;duration_ms:number;start:number};
export type CustomerTrack={id:string;start:number;name?:string};

export default function CustomerFillMusic({token,value,onChange,disabled=false}:{token:string;value?:CustomerTrack|null;onChange:(value:CustomerTrack|null)=>void;disabled?:boolean}){
 const [open,setOpen]=useState(false),[tracks,setTracks]=useState<Track[]>(),[selected,setSelected]=useState<Track>();
 const [start,setStart]=useState(0),[error,setError]=useState(''),[retry,setRetry]=useState(0),[query,setQuery]=useState(''),[playable,setPlayable]=useState(false);
 const loadPreview=useCallback((track:{id:string},signal:AbortSignal)=>loadFillTrack(token,track.id,signal),[token]);
 const previousId=value?.id,previousStart=value?.start??0;
 useEffect(()=>{
  if(!open)return;
  const abort=new AbortController();
  setError('');setTracks(undefined);
  void fillMusicRequest('fill-tracks',token,abort.signal).then(response=>{
   if(!response.ok)throw Error('تعذّر تحميل الأغاني المتاحة للتعبئة.');
   return response.json();
  }).then(data=>{
   if(abort.signal.aborted)return;
   const available:Track[]=Array.isArray(data.tracks)?data.tracks:[];
   setTracks(available);
   setSelected(available.find(track=>track.id===previousId));
   setStart(previousStart);
  }).catch(()=>{if(!abort.signal.aborted)setError('تعذّر تحميل الأغاني المتاحة للتعبئة. أعد المحاولة.');});
  return()=>abort.abort();
 },[open,retry,token,previousId,previousStart]);
 const search=query.trim().toLocaleLowerCase();
 const filtered=tracks?.filter(track=>[track.name,track.artist].some(label=>label?.toLocaleLowerCase().includes(search)));
 function close(){setOpen(false);setSelected(undefined);setPlayable(false);}
 return <>
  <button type="button" className="aw-button aw-secondary" aria-haspopup="dialog" aria-expanded={open} disabled={disabled}
   onClick={()=>{setQuery('');setPlayable(false);setOpen(true);}}><Music2/>{value?'تغيير الأغنية':'اختيار الأغنية'}</button>
  {value&&<p>{value.name??'الأغنية المحفوظة'} · <bdi>{clock(value.start)}</bdi></p>}
  {open&&<Modal title="اختيار الأغنية" onClose={close}>
   {error&&<p role="alert">{error} <button type="button" onClick={()=>setRetry(value=>value+1)}>إعادة المحاولة</button></p>}
   {!tracks&&!error&&<p role="status">جارٍ تحميل القائمة…</p>}
   {tracks&&tracks.length===0&&<p>لا توجد أغنيات متاحة لهذه التعبئة.</p>}
   {!!tracks?.length&&<label className="aw-fill-music-search">البحث عن أغنية<input type="search" value={query} maxLength={100} onChange={event=>setQuery(event.target.value)} placeholder="اسم الأغنية أو الفنان"/></label>}
   {!!tracks?.length&&!filtered?.length&&<p role="status">لا توجد نتائج مطابقة.</p>}
   {!!filtered?.length&&<ul className="om-music-list aw-fill-music-list">{filtered.map(track=><li key={track.id}><button type="button" aria-pressed={selected?.id===track.id}
    onClick={()=>{if(selected?.id===track.id)return;setPlayable(false);setSelected(track);setStart(previousId===track.id?previousStart:track.start);}}>
    <Music2 size={18}/><strong>{track.name}</strong><span>{track.artist} · <bdi>{clock(track.duration_ms/1000)}</bdi></span>
   </button></li>)}</ul>}
   {selected&&<TrackEditor key={selected.id} track={selected} start={start} setStart={setStart} loadPreview={loadPreview} onReady={setPlayable}/>}
   <div className="aw-row-actions aw-fill-music-actions">
    {selected&&<button type="button" className="aw-button" disabled={!playable}
     onClick={()=>{onChange({id:selected.id,name:selected.name,start});close();}}>اعتماد الأغنية</button>}
    <button type="button" className="aw-button aw-secondary" onClick={close}>الرجوع للتعبئة</button>
    {(value||!!tracks?.length)&&<button type="button" className="aw-text-button" onClick={()=>{onChange(null);close();}}>متابعة دون أغنية</button>}
   </div>
  </Modal>}
 </>;
}
