import {useState} from 'react';
import AdminSelect from '../AdminSelect';
import {Button,Card,Empty,Modal,Status} from '../ui';
import type {SiteContent} from '../../website-cms/content';
import type {Testimonial} from '../../website-cms/editorial';
import {anonymousReviewer} from '../../website-cms/reviews';
import {LAUNCH_THEMES,launchTheme} from '../../theme-management/displayNames';
import type {Asset,Snapshot} from './api';
import {AssetView,MediaField} from './Fields';

type Props={
 content:SiteContent;change:(content:SiteContent)=>void;data:Snapshot;revision:string;
 canMedia:boolean;upload:(file:File)=>Promise<string>;
};

export function ReviewPreview({review,revision,assets}:{review:Testimonial;revision:string;assets:Asset[]}){
 return <Card className="om-site-review">
  <h2>{review.name.trim()||anonymousReviewer}</h2>
  {review.theme_slug&&<p>{launchTheme(review.theme_slug)?.name}</p>}
  <blockquote className="ap-site-text">{review.quote}</blockquote>
  {review.image&&<AssetView id={review.image} assets={assets} revision={revision}/>}
  <p>{review.archived?'مؤرشف':review.visible?'ظاهر بعد الحفظ':'مخفي'}{review.featured?' · مميّز':''}</p>
 </Card>;
}

export default function ReviewFields({content,change,data,revision,canMedia,upload}:Props){
 const rows=content.editorial?.testimonials??[];
 const [search,setSearch]=useState(''),[filter,setFilter]=useState('');
 const [selected,setSelected]=useState<number[]>([]);
 const [edit,setEdit]=useState<{index:number;value:Testimonial}>();
 const put=(testimonials:Testimonial[])=>change({...content,editorial:{...content.editorial,testimonials}});
 const shown=rows.map((v,i)=>({v,i})).filter(({v})=>
  (!search||(v.name+' '+v.quote).includes(search))&&(!filter||filter===(v.archived?'archived':v.visible?'visible':'hidden')));
 const patch=(part:Partial<Testimonial>)=>setEdit(previous=>previous&&({...previous,value:{...previous.value,...part}}));
 function bulk(action:'show'|'hide'|'archive'){
  put(rows.map((review,index)=>selected.includes(index)?{
   ...review,visible:action==='show'&&review.approved_real===true,archived:action==='archive',
  }:review));
  setSelected([]);
 }
 function move(index:number,direction:-1|1){
  const ordered=[...rows],next=index+direction;
  [ordered[index],ordered[next]]=[ordered[next],ordered[index]];
  setSelected([]);
  put(ordered);
 }
 return <>
  <div className="ap-filters">
   <label>البحث<input value={search} onChange={event=>setSearch(event.target.value)}/></label>
   <label>الحالة<AdminSelect value={filter} onChange={event=>setFilter(event.target.value)}>
    <option value="">الكل</option><option value="visible">ظاهر</option><option value="hidden">مخفي</option><option value="archived">مؤرشف</option>
   </AdminSelect></label>
   <Button disabled={rows.length>=50} onClick={()=>{
    setEdit({index:-1,value:{id:crypto.randomUUID(),name:'',quote:'',visible:false,approved_real:false,source:'manual'}});
   }}>إضافة رأي</Button>
  </div>
  <div className="ap-actions">
   <Button kind="quiet" disabled={!selected.length} onClick={()=>bulk('show')}>إظهار المحدد</Button>
   <Button kind="quiet" disabled={!selected.length} onClick={()=>bulk('hide')}>إخفاء المحدد</Button>
   <Button kind="danger" disabled={!selected.length} onClick={()=>bulk('archive')}>أرشفة المحدد</Button>
  </div>
  {shown.length===0&&<Empty/>}
  {shown.map(({v,i})=><Card className="om-site-review" key={v.id??i}>
   <div className="ap-section-heading"><h2>{v.name.trim()||anonymousReviewer}</h2>
    <Status tone={v.visible&&!v.archived?'green':'neutral'}>{v.archived?'مؤرشف':v.visible?'ظاهر':'مخفي'}</Status>
   </div>
   <p className="ap-site-text">{v.quote}</p>
   {v.featured&&<p>مميّز</p>}
   <div className="ap-actions">
    <Button kind="quiet" onClick={()=>setEdit({index:i,value:{...v}})}>تعديل الرأي</Button>
    <Button kind="quiet" disabled={i===0} onClick={()=>move(i,-1)}>تقديم</Button>
    <Button kind="quiet" disabled={i===rows.length-1} onClick={()=>move(i,1)}>تأخير</Button>
    <label className="ap-check"><input type="checkbox" checked={selected.includes(i)}
     onChange={event=>setSelected(event.target.checked?[...selected,i]:selected.filter(index=>index!==i))}/>تحديد الرأي</label>
   </div>
  </Card>)}
  {edit&&<Modal title="رأي الزبون" onClose={()=>setEdit(undefined)}>
   <form className="ap-form" onSubmit={event=>{
    event.preventDefault();
    const value={...edit.value,name:edit.value.name.trim(),quote:edit.value.quote.trim()};
    if(!value.quote)return;
    put(edit.index<0?[...rows,value]:rows.map((row,index)=>index===edit.index?value:row));
    setEdit(undefined);
   }}>
    <label>اسم العرض اختياري<input name="review_name" maxLength={100} value={edit.value.name} onChange={event=>patch({name:event.target.value})}/></label>
    <label>نص الرأي<textarea name="review_quote" required maxLength={1500} value={edit.value.quote} onChange={event=>patch({quote:event.target.value})}/></label>
    <label>ثيم الهدية<AdminSelect value={edit.value.theme_slug??''} onChange={event=>patch({theme_slug:event.target.value||undefined})}>
     <option value="">بدون ثيم</option>{Object.entries(LAUNCH_THEMES).map(([slug,theme])=><option key={slug} value={slug}>{theme.name}</option>)}
    </AdminSelect></label>
    <MediaField label="صورة المحادثة اختيارية" value={edit.value.image??''} data={data} revision={revision}
     canMedia={canMedia} upload={upload} onChange={image=>patch({image:image||undefined})}/>
    <label className="ap-check"><input type="checkbox" checked={edit.value.approved_real} onChange={event=>patch({
     approved_real:event.target.checked,...(!event.target.checked?{visible:false}:{}),
    })}/>الرأي حقيقي ويوجد تصريح بنشر النص والصورة المرفقة</label>
    <label className="ap-check"><input type="checkbox" checked={edit.value.visible} disabled={!edit.value.approved_real}
     onChange={event=>patch({visible:event.target.checked,archived:false})}/>إظهاره بعد اعتماد المؤسس</label>
    <label className="ap-check"><input type="checkbox" checked={edit.value.featured===true}
     onChange={event=>patch({featured:event.target.checked})}/>تمييز الرأي في الرئيسية</label>
    <Button type="submit">إضافة إلى التعديلات</Button>
   </form>
  </Modal>}
 </>;
}
