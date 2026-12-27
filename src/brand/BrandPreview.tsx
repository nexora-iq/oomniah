import {useState} from 'react';
import BrandLogo from './BrandLogo';

const surfaces=[['أبيض','#FFFFFF','red'],['أحمر','#D71932','white'],['فحمي','#171717','white']] as const;

export default function BrandPreview(){
 const [replay,setReplay]=useState(0);
 return <main className="brand-review" dir="rtl">
  <h1>هوية أمنية</h1>
  <div className="brand-review-samples">
   {surfaces.map(([label,background,tone])=><section key={label} style={{background,color:tone==='white'?'#fff':'#171717'}}>
    <h2>{label}</h2><BrandLogo tone={tone} width={280} height={64}/>
    <BrandLogo kind="mark" tone={tone} width={128} height={68}/>
   </section>)}
  </div>
  <section className="brand-review-motion">
   <h2>حركة الشعار</h2>
   <div>{(['red','white'] as const).map(tone=><div key={tone} data-tone={tone}>
    <BrandLogo kind="mark" tone={tone} draw replay={replay} width={210} height={112}/>
   </div>)}</div>
   <button type="button" onClick={()=>setReplay(value=>value+1)}>إعادة الحركة</button>
  </section>
 </main>;
}
