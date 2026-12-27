import DateField from '../admin-experience/DateField';
import type {ChangeEvent} from 'react';
import {baghdadInput,eventTimestamp,type Details} from './api';

export default function DetailsFields({value,onChange,compact=false}:{value:Details;onChange:(value:Details)=>void;compact?:boolean}){
  const field=(key:keyof Details)=>(event:ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>onChange({...value,[key]:event.target.value});
  return <div className="oi-fields">
    <label>اسم العريس<input name="groom" required maxLength={240} value={value.groom} onChange={field('groom')} dir="auto"/></label>
    <label>اسم العروس<input name="bride" required maxLength={240} value={value.bride} onChange={field('bride')} dir="auto"/></label>
    <label>موعد العرس بتوقيت بغداد<DateField name="event_at" type="datetime-local" required value={baghdadInput(value.event_at)} onChange={e=>onChange({...value,event_at:eventTimestamp(e.target.value)})}/></label>
    <label>اسم القاعة<input name="venue" required maxLength={240} value={value.venue} onChange={field('venue')}/></label>
    {!compact&&<>
      <label>عائلة العريس <small>اختياري</small><input maxLength={240} value={value.groom_family} onChange={field('groom_family')}/></label>
      <label>عائلة العروس <small>اختياري</small><input maxLength={240} value={value.bride_family} onChange={field('bride_family')}/></label>
      <label className="oi-wide">عبارة الدعوة<textarea maxLength={2000} rows={3} value={value.invitation} onChange={field('invitation')}/></label>
      <label className="oi-wide">الترحيب<textarea maxLength={2000} rows={3} value={value.welcome} onChange={field('welcome')}/></label>
      <label>عنوان المكان<input maxLength={240} value={value.address} onChange={field('address')}/></label>
      <label>رابط الخرائط<input type="url" maxLength={2048} value={value.map_url} onChange={field('map_url')} dir="ltr"/></label>
      <label>الأغنية <small>رابط YouTube أو MP3 من تخزين أمنية</small><input type="url" maxLength={2048} value={value.song_url} onChange={field('song_url')} dir="ltr"/></label>
      <label>ثانية بدء الأغنية<input type="number" min={0} max={86400} step={1} value={value.song_start} onChange={e=>onChange({...value,song_start:Number(e.target.value)})}/></label>
      <label className="oi-check"><input type="checkbox" checked={value.countdown} onChange={e=>onChange({...value,countdown:e.target.checked})}/> إظهار العد التنازلي</label>
    </>}
  </div>;
}

