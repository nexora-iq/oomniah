import {useCallback,useEffect,useState} from 'react';
import {Music2} from 'lucide-react';
import {Modal} from '../agent-workspace/components';
import {clock,musicEndpoint} from '../music/api';
import {TrackEditor} from '../music/MusicPicker';

type Track={id:string;name:string;artist:string;duration_ms:number;start:number};
export type CustomerTrack={track:Track;start:number};

async function request(path:string,token:string,signal:AbortSignal){
 const result=await fetch(musicEndpoint()+'/'+path,{headers:{Authorization:'Fill '+token},cache:'no-store',signal,referrerPolicy:'no-referrer'});
 if(!result.ok)throw Error('تعذّر تحميل الأغاني المتاحة للتعبئة.');
 return result;
}

export default function CustomerFillMusic({token,value,onChange}:{token:string;value?:CustomerTrack|null;onChange:(value:CustomerTrack|null)=>void}){
 const [open,setOpen]=useState(false),[tracks,setTracks]=useState<Track[]>(),[selected,setSelected]=useState<Track>();
 const [start,setStart]=useState(0),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const loadPreview=useCallback(async(track:{id:string},signal:AbortSignal)=>
  (await request('fill-track.mp3?'+new URLSearchParams({id:track.id}),token,signal)).blob(),[token]);
 useEffect(()=>{
  if(!open)return;
  const abort=new AbortController();
  setError('');setTracks(undefined);
  void request('fill-tracks',token,abort.signal).then(response=>response.json()).then(data=>{
   if(!abort.signal.aborted)setTracks(Array.isArray(data.tracks)?data.tracks:[]);
  }).catch((failure:Error)=>{if(!abort.signal.aborted)setError(failure.message);});
  return()=>abort.abort();
 },[open,retry,token]);
 return <>
  <button type="button" className="aw-button aw-secondary" aria-haspopup="dialog" onClick={()=>{setSelected(value?.track);setStart(value?.start??0);setOpen(true);}}><Music2/>{value?'تغيير الأغنية':'اختيار الأغنية'}</button>
  {value&&<p>{value.track.name} · <bdi>{clock(value.start)}</bdi></p>}
  {open&&<Modal title="اختيار الأغنية" onClose={()=>setOpen(false)}>
   {error&&<p role="alert">{error} <button type="button" onClick={()=>setRetry(value=>value+1)}>إعادة المحاولة</button></p>}
   {!tracks&&!error&&<p role="status">جارٍ تحميل القائمة…</p>}
   {tracks&&tracks.length===0&&<p>لا توجد أغنيات متاحة لهذه التعبئة.</p>}
   {!!tracks?.length&&<ul className="om-music-list">{tracks.map(track=><li key={track.id}><button type="button" aria-pressed={selected?.id===track.id}
    onClick={()=>{setSelected(track);setStart(value?.track.id===track.id?value.start:track.start);}}>
    <Music2 size={18}/><strong>{track.name}</strong><span>{track.artist} · <bdi>{clock(track.duration_ms/1000)}</bdi></span>
   </button></li>)}</ul>}
   {selected&&<TrackEditor track={selected} start={start} setStart={setStart} loadPreview={loadPreview}/>}
   <div className="aw-row-actions">
    {selected&&<button type="button" className="aw-button" onClick={()=>{onChange({track:selected,start});setOpen(false);}}>اعتماد الأغنية</button>}
    <button type="button" className="aw-button aw-secondary" onClick={()=>{onChange(null);setOpen(false);}}>متابعة دون أغنية</button>
   </div>
  </Modal>}
 </>;
}
