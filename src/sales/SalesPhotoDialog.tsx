import {useEffect, useRef, useState, type PointerEvent} from 'react';
import {Check, GripVertical, ImagePlus, Trash2} from 'lucide-react';
import {Button, Modal} from '../admin-experience/ui';
import {money} from '../agent-workspace/format';
import type {DirectPhoto} from '../operations/DirectPhotos';

export type DraftPhoto = DirectPhoto & {file?: File};
type Props = {media: {photos: DirectPhoto[];progress:number;apply:(next:DraftPhoto[])=>Promise<void>}; limit: number; unit?: number; purpose?:'preview'; onClose: () => void};

export default function SalesPhotoDialog({media, limit, unit, purpose, onClose}: Props) {
  const [pictures, setPictures] = useState<DraftPhoto[]>(media.photos);
  const [preview, setPreview] = useState<DraftPhoto>();
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');
  const [dropIndex,setDropIndex]=useState<number>();
  const [dragPhoto,setDragPhoto]=useState('');
  const urls = useRef<string[]>([]);
  const lock = useRef(false);
  const drag = useRef<{photo: string; pointer: number} | undefined>(undefined);
  useEffect(() => () => urls.current.forEach(URL.revokeObjectURL), []);

  function add(files: File[]) {
    if (!files.length || lock.current) return;
    if (files.length + pictures.length > limit) {setError('تجاوزت عدد الصور المسموح.'); return;}
    if (files.some(file => !['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setError('اختر صور JPEG أو PNG بحجم يصل إلى 5 ميغابايت للصورة.'); return;
    }
    setError('');
    setPictures(pictures.concat(files.map(file => {
      const preview = URL.createObjectURL(file);
      urls.current.push(preview);
      return {id: crypto.randomUUID(), file, preview, name: file.name};
    })));
  }

  function move(id: string, to: number) {
    setPictures(current => {
      const from = current.findIndex(photo => photo.id === id);
      if (from < 0 || to < 0 || to >= current.length || from === to) return current;
      const next = [...current];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  }

  function targetAt(event:PointerEvent){
    const target=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-photo-index]');
    return target?Number(target.dataset.photoIndex):undefined;
  }
  function endDrag(event:PointerEvent,commit:boolean) {
    if(drag.current?.pointer!==event.pointerId)return;
    const index=commit?targetAt(event):undefined;
    if(index!==undefined)move(drag.current.photo,index);
    drag.current=undefined;setDropIndex(undefined);setDragPhoto('');
  }

  async function apply() {
    if (lock.current) return;
    lock.current = true; setApplying(true); setError('');
    try {await media.apply(pictures); onClose();}
    catch (failure) {setError((failure as Error).message);}
    finally {lock.current = false; setApplying(false);}
  }

  return <>
    <Modal title={purpose==='preview'?'صور المعاينة — 5 صور':'صور الهدية'} wide center className="om-photo-dialog" onClose={onClose} closeDisabled={applying}
      footer={() => <div className="om-photo-footer">{unit===undefined?<div><strong>{pictures.length} من {limit}</strong>{purpose!=='preview'&&<small>تظهر رسوم الإضافات في مراجعة التعديل</small>}</div>:<div><small>تكلفة الصور</small><strong>{money(pictures.length * unit)}</strong></div>}<Button busy={applying} onClick={() => void apply()}><Check size={18}/>{unit===undefined?'اعتماد ترتيب الصور':'إضافة الصور'}</Button></div>}>
      <label className="om-photo-drop" onDragOver={event => event.preventDefault()} onDrop={event => {event.preventDefault(); add(Array.from(event.dataTransfer.files));}}>
        <ImagePlus size={27}/><strong>{purpose==='preview'?'اختر صوراً مخصصة للعرض العام':'اختر صور الهدية'}</strong><small>JPEG أو PNG · حتى 5 ميغابايت للصورة</small>
        <span className="om-photo-picker-label" aria-hidden="true">اختيار الصور</span><input aria-label="اختيار الصور" type="file" accept="image/jpeg,image/png" multiple disabled={applying || pictures.length >= limit} onChange={event => {add(Array.from(event.target.files ?? [])); event.target.value = '';}}/>
      </label>
      <header className="om-photo-list-header"><strong>ترتيب الصور</strong><span>{pictures.length} من {limit} صورة</span></header>
      {applying && <progress aria-label="تقدّم رفع الصور" max={100} value={media.progress}/>}
      {error && <p role="alert">{error}</p>}
      <ol className="om-photo-list">
        {pictures.map((photo, index) => <li key={photo.id} data-photo-index={index} data-photo-over={dropIndex===index}>
          <button type="button" className="om-photo-preview" onClick={() => setPreview(photo)} disabled={applying}><img src={photo.preview} alt={'عرض الصورة ' + (index + 1)}/><b>{index + 1}</b></button>
          <span>{photo.name}</span>
          <button type="button" aria-label="حذف الصورة" disabled={applying} onClick={() => setPictures(current => current.filter(value => value.id !== photo.id))}><Trash2 size={17}/></button>
          <button type="button" className="om-photo-grip" aria-label="اسحب للترتيب أو استخدم سهم أعلى وأسفل" aria-pressed={dragPhoto===photo.id} disabled={applying}
            onPointerDown={event => {if(!event.isPrimary||event.button!==0)return;drag.current={photo:photo.id,pointer:event.pointerId};setDragPhoto(photo.id);setDropIndex(index);event.currentTarget.setPointerCapture(event.pointerId);}}
            onPointerMove={event=>{if(drag.current?.pointer===event.pointerId)setDropIndex(targetAt(event));}}
            onPointerUp={event=>endDrag(event,true)} onLostPointerCapture={event=>endDrag(event,false)} onPointerCancel={event=>endDrag(event,false)}
            onKeyDown={event => {if (['ArrowDown', 'ArrowUp'].includes(event.key)) {event.preventDefault(); move(photo.id, index + (event.key === 'ArrowDown' ? 1 : -1));}}}><GripVertical size={19}/></button>
        </li>)}
      </ol>
    </Modal>
    {preview && <Modal title="عرض الصورة" center onClose={() => setPreview(undefined)}><img className="om-photo-full" src={preview.preview} alt={preview.name}/></Modal>}
  </>;
}
