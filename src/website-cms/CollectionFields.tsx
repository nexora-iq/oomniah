import {ChevronDown,ChevronUp} from 'lucide-react';
import AdminSelect from '../admin-experience/AdminSelect';
import type {ReactNode} from 'react';
import {collectionPalettes,collectionPatterns,type Collection,type CollectionPalette,type Group,type CollectionPattern} from './collections';
import type {EditorialAsset} from './EditorialFields';

export type InventoryTheme={id:string;name:string;slug:string;available:boolean};
type EditableAsset=EditorialAsset;

function step<T>(rows:T[],index:number,delta:number){
 const next=[...rows];
 [next[index],next[index+delta]]=[next[index+delta],next[index]];
 return next;
}
function Order({index,count,move,label}:{index:number;count:number;move:(by:number)=>void;label:string}){
 return <div className="cms-order"><button type="button" disabled={!index} onClick={()=>move(-1)} aria-label={'تقديم '+label} title="تقديم"><ChevronUp size={18}/></button>
  <button type="button" disabled={index+1>=count} onClick={()=>move(1)} aria-label={'تأخير '+label} title="تأخير"><ChevronDown size={18}/></button></div>;
}
function ThemePicker({ids,themes,onChange}:{ids:string[];themes:InventoryTheme[];onChange:(ids:string[])=>void}){
 const choices=themes.filter(theme=>!ids.includes(theme.id)),lookup=new Map(themes.map(theme=>[theme.id,theme]));
 return <div className="cms-theme-picking">
  <label>إضافة ثيم من الكتالوج<AdminSelect value="" disabled={ids.length>=30||!choices.length} onChange={e=>{if(e.target.value)onChange([...ids,e.target.value]);}}>
   <option value="">اختر ثيماً</option>{choices.map(theme=><option key={theme.id} value={theme.id}>{theme.name}{!theme.available?' · غير متاح للجمهور':''}</option>)}
  </AdminSelect></label>
  <ol>{ids.map((id,index)=><li key={id}>{lookup.get(id)?.name??'ثيم غير موجود'}{!lookup.get(id)?.available&&<small> · غير متاح للجمهور</small>}
   <Order label={lookup.get(id)?.name??'الثيم'} index={index} count={ids.length} move={by=>onChange(step(ids,index,by))}/>
   <button type="button" onClick={()=>onChange(ids.filter(value=>value!==id))}>إزالة الربط</button>
  </li>)}</ol>
 </div>;
}
function GroupFields({row,patch,slugLocked,children}:{row:Group;patch:(value:Partial<Group>)=>void;slugLocked:boolean;children?:ReactNode}){
 return <>
  <div className="ap-fields"><label>المسار المختصر<input value={row.slug} readOnly={slugLocked} dir="ltr" maxLength={56} onChange={e=>patch({slug:e.target.value})}/></label>
  <label>الاسم<input value={row.title} maxLength={120} onChange={e=>patch({title:e.target.value})}/></label></div>
  <label>الوصف<textarea value={row.description} maxLength={800} onChange={e=>patch({description:e.target.value})}/></label>
  <label>النمط البصري<AdminSelect value={row.pattern} onChange={e=>patch({pattern:e.target.value as CollectionPattern})}>
   {Object.entries(collectionPatterns).map(([value,label])=><option key={value} value={value}>{label}</option>)}
  </AdminSelect></label>
  <label className="ap-check"><input type="checkbox" checked={row.visible} onChange={e=>patch({visible:e.target.checked})}/> ظاهر عند توفر ثيم مناسب بعد النشر</label>
  {children}
 </>;
}
const newGroup=(prefix:string,pattern:CollectionPattern):Group=>({slug:prefix+'-'+crypto.randomUUID().slice(0,8),title:'',description:'',pattern,visible:false,themes:[]});
export default function CollectionFields({collections,previous,themes,assets,onChange}:{collections:Collection[];previous:Collection[];themes:InventoryTheme[];assets:EditableAsset[];onChange:(rows:Collection[])=>void}){
 const images=assets.filter(asset=>!asset.mime||asset.mime==='image/png');
 return <section className="cms-collections" aria-label="إدارة مجموعات المناسبات">
  <h2>مجموعات المناسبات</h2><p>يظهر القسم بعد النشر عندما يضم ثيماً ظاهراً ومتاحاً للإصدار. في المعاينة يمكنك فتح المجموعات المخفية والفارغة.</p>
  {collections.map((collection,index)=>{
   const prior=previous.find(row=>row.slug===collection.slug);
   const patch=(value:Partial<Collection>)=>onChange(collections.map((row,i)=>i===index?{...row,...value}:row));
   return <details className="cms-row" key={index} data-editor-collection={collection.slug}>
    <summary>{collection.title||'مجموعة جديدة'}<small>{collection.visible?"ظاهرة":"مخفية"} · {collection.themes.length} ثيم · {collection.groups.length} نوع</small></summary>
    <GroupFields row={collection} patch={patch} slugLocked={!!prior}/>
    <label>الألوان<AdminSelect value={collection.palette} onChange={e=>patch({palette:e.target.value as CollectionPalette})}>
      {Object.entries(collectionPalettes).map(([value,label])=><option key={value} value={value}>{label}</option>)}
    </AdminSelect></label>
    <label>الغلاف<AdminSelect value={collection.image} onChange={e=>patch({image:e.target.value})}><option value="">غلاف النمط</option>
      {images.map(asset=><option key={asset.id} value={asset.id}>{asset.label}</option>)}
    </AdminSelect></label>
    <label>النص البديل للغلاف<input value={collection.alt} maxLength={180} onChange={e=>patch({alt:e.target.value})}/></label>
    <label>نص زر التواصل<input value={collection.cta} maxLength={80} onChange={e=>patch({cta:e.target.value})}/></label>
    <Order index={index} count={collections.length} move={by=>onChange(step(collections,index,by))} label={collection.title||'المجموعة'}/>
    <h3>ترتيب الثيمات الرئيسية</h3><ThemePicker ids={collection.themes} themes={themes} onChange={ids=>patch({themes:ids})}/>
    <h3>أنواع المناسبة</h3>
    {collection.groups.map((group,i)=><details className="cms-row" key={i} data-editor-group={group.slug}>
     <summary>{group.title||'نوع جديد'}<small>{group.visible?"ظاهر":"مخفي"} · {group.themes.length} ثيم</small></summary>
     <GroupFields row={group} slugLocked={!!prior?.groups.some(row=>row.slug===group.slug)}
      patch={value=>patch({groups:collection.groups.map((row,j)=>j===i?{...row,...value}:row)})}/>
     <label>ألوان النوع<AdminSelect value={group.palette??''} onChange={e=>patch({groups:collection.groups.map((row,j)=>j===i?{...row,palette:(e.target.value||undefined) as CollectionPalette|undefined}:row)})}>
      <option value="">ألوان المجموعة</option>{Object.entries(collectionPalettes).map(([value,label])=><option key={value} value={value}>{label}</option>)}
     </AdminSelect></label>
     <Order index={i} count={collection.groups.length} move={by=>patch({groups:step(collection.groups,i,by)})} label={group.title||'النوع'}/>
     <ThemePicker ids={group.themes} themes={themes} onChange={ids=>patch({groups:collection.groups.map((row,j)=>j===i?{...row,themes:ids}:row)})}/>
    </details>)}
    <button type="button" disabled={collection.groups.length>=8} onClick={()=>patch({groups:[...collection.groups,newGroup('kind',collection.pattern)]})}>إضافة نوع فرعي</button>
   </details>;
  })}
  <button type="button" disabled={collections.length>=12} onClick={()=>onChange([...collections,{...newGroup('occasion','surprise'),palette:'original',image:'',alt:'',cta:'',groups:[]}])}>إضافة مجموعة</button>
 </section>;
}
