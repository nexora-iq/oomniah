import DateField from '../admin-experience/DateField';
import ActionMenu from '../admin-experience/ActionMenu';
import {Button,Status} from '../admin-experience/ui';
import AdminSelect from '../admin-experience/AdminSelect';
import {useState} from 'react';
import {defaultPortal,draftLegal,guideSeed,type Chapter,type Editorial,type LegalDocument,type Partner,type SiteAd} from './editorial';

export type EditorialAsset={id:string;label:string;mime?:string};
const baghdadTime=(date:Date)=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Baghdad',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date).replace(' ','T');
const dateInput=(value:string)=>Number.isFinite(Date.parse(value))?baghdadTime(new Date(value)):'';
function utc(value:string){const time=Date.parse(value+':00+03:00');return Number.isFinite(time)?new Date(time).toISOString():'';}
function order<T>(items:T[],i:number,offset:number){const next=[...items];[next[i],next[i+offset]]=[next[i+offset],next[i]];return next;}
export default function EditorialFields({value,assets,change,independentSections,only}:{value:Editorial;assets:EditorialAsset[];independentSections?:boolean;only?:'guide'|'partners'|'ads'|'legal';change:(data:Editorial)=>void}){
 const [chosenPanel,setPanel]=useState<'guide'|'partners'|'ads'|'legal'>('guide');
 const panel=only??chosenPanel;
 const guide=value.guide??guideSeed,partners=value.partners??[],ads=value.ads??[],portal=value.portal??defaultPortal;
 const patch=<T extends {id:string}>(items:T[],id:string,next:Partial<T>)=>items.map(item=>item.id===id?{...item,...next}:item);
 const remove=<T extends {id:string}>(items:T[],id:string,write:(list:T[])=>void)=>{write(items.filter(x=>x.id!==id));};
 const setGuide=(guide:Chapter[])=>change({...value,guide});
 const setPartners=(partners:Partner[])=>change({...value,partners});
 const setAds=(ads:SiteAd[])=>change({...value,ads});
 const media=(id:string,kind:string,update:(id:string)=>void)=><AdminSelect value={id} onChange={e=>update(e.target.value)}><option value="">اختر من المكتبة</option>{assets.filter(a=>(a.mime??'image/png')===kind).map(a=><option value={a.id} key={a.id}>{a.label}</option>)}</AdminSelect>;
 const legalKeys=['agentTerms','agentPrivacy'] as const;
 return <section aria-label="محتوى الوكلاء والإعلانات والشراكات">
  {!only&&<nav aria-label="محتوى الموقع الإضافي">{([['guide','بوابة ودليل الوكيل'],['partners','البراندات'],['legal','وثائق الوكلاء']] as const).map(([key,label])=><button type="button" key={key} aria-pressed={panel===key} onClick={()=>setPanel(key)}>{label}</button>)}</nav>}
  {panel==='guide'&&<>
   <h2>بوابة الوكلاء العامة</h2><label>العنوان<input value={portal.title} maxLength={200} onChange={e=>change({...value,portal:{...portal,title:e.target.value}})}/></label>
   <label>الوصف<textarea maxLength={2500} value={portal.description} onChange={e=>change({...value,portal:{...portal,description:e.target.value}})}/></label>
   <label><input type="checkbox" checked={portal.visible} onChange={e=>change({...value,portal:{...portal,visible:e.target.checked}})}/> عرض بوابة الوكلاء</label>
   <h2>دليل الوكيل</h2>{guide.map((c,i)=><details className="cms-row" key={c.id}><summary>{c.title||'فصل جديد'}</summary>
    <label>عنوان الفصل<input value={c.title} maxLength={200} onChange={e=>setGuide(patch(guide,c.id,{title:e.target.value}))}/></label>
    <label>الشرح<textarea value={c.body} maxLength={8000} onChange={e=>setGuide(patch(guide,c.id,{body:e.target.value}))}/></label>
    <label>لقطة الشاشة{media(c.image,'image/png',image=>setGuide(patch(guide,c.id,{image})))}</label>
    <label><input type="checkbox" checked={c.visible} onChange={e=>setGuide(patch(guide,c.id,{visible:e.target.checked}))}/> ظاهر</label>
    <button type="button" disabled={!i} onClick={()=>setGuide(order(guide,i,-1))}>تقديم الفصل</button><button type="button" disabled={i===guide.length-1} onClick={()=>setGuide(order(guide,i,1))}>تأخير الفصل</button>
    <button type="button" onClick={()=>remove(guide,c.id,setGuide)}>حذف الفصل</button>
   </details>)}
   <button type="button" disabled={guide.length>=30} onClick={()=>setGuide([...guide,{id:crypto.randomUUID(),title:'',body:'',image:'',visible:true}])}>إضافة فصل</button>
  </>}
  {panel==='partners'&&<><h2>براندات الموقع</h2>{!independentSections&&<label><input type="checkbox" checked={value.partnersVisible!==false} onChange={e=>change({...value,partnersVisible:e.target.checked})}/> عرض قسم البراندات بعد النشر</label>}{partners.map((p,i)=><details className="cms-row" key={p.id}><summary>{p.name||'براند جديد'} <Status tone={p.visible?"green":"neutral"}>{p.visible?"ظاهر":"مخفي"}</Status></summary>
   <label>اسم البراند<input value={p.name} maxLength={120} onChange={e=>setPartners(patch(partners,p.id,{name:e.target.value}))}/></label>
   <label>الموقع الرسمي<input type="url" dir="ltr" value={p.href} onChange={e=>setPartners(patch(partners,p.id,{href:e.target.value}))}/></label>
   <label>الوصف<textarea value={p.description} maxLength={500} onChange={e=>setPartners(patch(partners,p.id,{description:e.target.value}))}/></label>
   <label>الشعار{media(p.image,'image/png',image=>setPartners(patch(partners,p.id,{image})))}</label>
   <label className="ap-check"><input type="checkbox" checked={p.visible} onChange={e=>setPartners(patch(partners,p.id,{visible:e.target.checked}))}/> معتمد للعرض بعد النشر</label>
   <ActionMenu label={'ترتيب '+(p.name||'البراند')}>
    <Button kind="quiet" disabled={!i} onClick={()=>setPartners(order(partners,i,-1))}>تقديم البراند</Button>
    <Button kind="quiet" disabled={i===partners.length-1} onClick={()=>setPartners(order(partners,i,1))}>تأخير البراند</Button>
    <Button kind="danger" onClick={()=>remove(partners,p.id,setPartners)}>إزالة من القائمة</Button>
   </ActionMenu>
  </details>)}
  <Button disabled={partners.length>=30} onClick={()=>setPartners([...partners,{id:crypto.randomUUID(),name:'',href:'',description:'',image:'',visible:false}])}>إضافة براند</Button></>}
  {panel==='ads'&&<><h2>إعلانات الموقع الرسمي</h2>{ads.map(a=>{
   const update=(data:Partial<SiteAd>)=>setAds(patch(ads,a.id,data));
   const state=a.state==='published'&&Date.parse(a.ends)<=Date.now()?'منتهي':({draft:'مسودة',published:'معتمد للعرض حسب الجدول',stopped:'متوقف'})[a.state];
   return <details className="cms-row" key={a.id}><summary>{a.title||'إعلان جديد'} · {state}</summary>
    <label>العنوان الداخلي<input maxLength={150} value={a.title} onChange={e=>update({title:e.target.value})}/></label>
    <label>العنوان المعروض<input maxLength={150} value={a.heading??a.title} onChange={e=>update({heading:e.target.value})}/></label>
    <label>نص الإعلان<textarea maxLength={1500} value={a.body??''} onChange={e=>update({body:e.target.value})}/></label>
    <label>نص الزر<input maxLength={60} value={a.button??''} onChange={e=>update({button:e.target.value})}/></label>
    <label>نوع الإعلان<AdminSelect value={a.type} onChange={e=>update({type:e.target.value as SiteAd['type'],href:e.target.value==='internal'?'/contact':''})}><option value="internal">داخلي</option><option value="external">خارجي</option></AdminSelect></label>
    <label>موضع العرض<AdminSelect value={a.placement} onChange={e=>update({placement:e.target.value as SiteAd['placement']})}><option value="home">الرئيسية</option><option value="catalog">الكتالوج</option></AdminSelect></label>
    <label>نوع الوسائط<AdminSelect value={a.media} onChange={e=>update({media:e.target.value as SiteAd['media'],asset:''})}><option value="image">صورة</option><option value="video">فيديو</option></AdminSelect></label>
    <label>ملف الوسائط{media(a.asset,a.media==='image'?'image/png':'video/mp4',asset=>update({asset}))}</label>
    <label>وصف الوسائط<input value={a.alt} maxLength={180} onChange={e=>update({alt:e.target.value})}/></label>
    <label>رابط الإعلان<input dir="ltr" value={a.href} maxLength={1000} onChange={e=>update({href:e.target.value})}/></label>
    <label>الأولوية<input type="number" min={0} max={99} value={a.priority} onChange={e=>update({priority:Number(e.target.value)})}/></label>
    <label>البداية بتوقيت بغداد<DateField type="datetime-local" value={dateInput(a.starts)} onChange={e=>update({starts:utc(e.target.value)})}/></label>
    <label>النهاية بتوقيت بغداد<DateField type="datetime-local" value={dateInput(a.ends)} onChange={e=>update({ends:utc(e.target.value)})}/></label>
    <label>الحالة<AdminSelect value={a.state} onChange={e=>update({state:e.target.value as SiteAd['state']})}><option value="draft">مسودة</option><option value="published">اعتماد العرض</option><option value="stopped">إيقاف</option></AdminSelect></label>
    <label><input type="checkbox" checked={a.visible} onChange={e=>update({visible:e.target.checked})}/> ظاهر بعد النشر</label><button type="button" onClick={()=>remove(ads,a.id,setAds)}>حذف الإعلان</button>
   </details>;
  })}
  <button type="button" disabled={ads.length>=24} onClick={()=>setAds([...ads,{id:crypto.randomUUID(),title:'',type:'internal',media:'image',asset:'',alt:'',href:'/contact',placement:'home',priority:50,starts:new Date().toISOString(),ends:new Date(Date.now()+86400000).toISOString(),state:'draft',visible:false}])}>إضافة إعلان</button></>}
  {panel==='legal'&&<><p>تُنشر الوثيقة المعتمدة فقط، ويجب أن يطابق رقمها النسخة المعتمدة في عقد التسجيل.</p>{legalKeys.map((key,i)=>{
   const doc=value[key]??draftLegal(i===0?'terms':'privacy');
   const update=(data:Partial<LegalDocument>)=>change({...value,[key]:{...doc,...data}});
   return <details className="cms-row" key={key}><summary>{doc.title} · {doc.approved?'معتمدة للنشر':'مسودة للمراجعة'}</summary>
    <label>العنوان<input value={doc.title} maxLength={200} onChange={e=>update({title:e.target.value})}/></label>
    <label>الوصف<textarea value={doc.description} maxLength={2500} onChange={e=>update({description:e.target.value})}/></label>
    <label>رقم النسخة<input value={doc.version} maxLength={80} onChange={e=>update({version:e.target.value})}/></label>
    <label>تاريخ الاعتماد<DateField type="date" value={doc.date} onChange={e=>update({date:e.target.value})}/></label>
    {doc.blocks.map((b,j)=><div key={j}><label>البند<input value={b.title} maxLength={200} onChange={e=>update({blocks:doc.blocks.map((x,k)=>k===j?{...x,title:e.target.value}:x)})}/></label>
     <label>النص<textarea value={b.body} maxLength={8000} onChange={e=>update({blocks:doc.blocks.map((x,k)=>k===j?{...x,body:e.target.value}:x)})}/></label>
     <button type="button" onClick={()=>{update({blocks:doc.blocks.filter((_,k)=>k!==j)});}}>حذف البند</button></div>)}
    <button type="button" disabled={doc.blocks.length>=30} onClick={()=>update({blocks:[...doc.blocks,{title:'',body:''}]})}>إضافة بند</button>
    <label><input type="checkbox" checked={doc.approved} onChange={e=>update({approved:e.target.checked})}/> النسخة معتمدة من المالك</label>
   </details>;
  })}</>}
 </section>;
}
