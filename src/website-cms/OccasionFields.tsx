import {ChevronDown,ChevronUp} from 'lucide-react';
import type {OccasionPreference} from './editorial';
import {occasionLabel,occasionOptions} from './occasions';

export default function OccasionFields({keys,preferences,onChange}:{keys:string[];preferences?:OccasionPreference[];onChange:(rows:OccasionPreference[])=>void}){
 const rows=occasionOptions(keys,preferences);
 function move(index:number,direction:number){
  const next=rows.slice();
  [next[index],next[index+direction]]=[next[index+direction],next[index]];
  onChange(next);
 }
 return <section aria-label="تصنيفات المناسبات" className="cms-occasions">
  <h2>تصنيفات المناسبات</h2>
  <p>تُستمد التصنيفات من الثيمات. يظهر التصنيف للزائر عندما يكون مرئياً وله ثيم منشور ومتاح للإصدار.</p>
  {!rows.length&&<p>لا توجد تصنيفات مسجلة في الثيمات بعد.</p>}
  <ol>{rows.map((row,i)=><li key={row.key}>
   <label className="ap-check"><input type="checkbox" checked={row.visible} onChange={e=>onChange(rows.map(item=>item.key===row.key?{...item,visible:e.target.checked}:item))}/>{occasionLabel(row.key)}</label>
   <button type="button" disabled={!i} onClick={()=>move(i,-1)} aria-label={'تقديم '+occasionLabel(row.key)} title="تقديم"><ChevronUp size={18}/></button>
   <button type="button" disabled={i===rows.length-1} onClick={()=>move(i,1)} aria-label={'تأخير '+occasionLabel(row.key)} title="تأخير"><ChevronDown size={18}/></button>
  </li>)}</ol>
 </section>;
}
