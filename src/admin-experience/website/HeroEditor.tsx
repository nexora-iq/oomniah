import {useEffect,useRef,useState} from 'react';
import {Eye} from 'lucide-react';
import WhiteHero from '../../pages/oomniah/WhiteHero';
import '../../pages/oomniah/white-website.css';
import '../../pages/oomniah/white-home-final.css';
import '../../pages/oomniah/website-palette.css';
import '../../pages/oomniah/website-appearance-final.css';
import '../../pages/oomniah/website-experience-02.css';
import AppearanceMotion from '../../pages/oomniah/AppearanceMotion';
import {websiteAppearances,type WebsiteAppearance} from '../../website-cms/appearance';
import {defaultHero,heroDestinations,seasonalHeroScene,type HeroConfig,type HeroDestination,type WebsiteAtmosphere} from '../../website-cms/hero';
import {notifyWebsitePublication} from '../../website-cms/publicSite';
import {Button,Card,ErrorState,Loading,Modal} from '../ui';
import AdminSelect from '../AdminSelect';
import {call} from './api';

type Snapshot={revision:string;config:HeroConfig|null};
type AtmosphereSnapshot={revision:string;value:WebsiteAtmosphere|null};
const labels={title:'العنوان',description:'الوصف',primary:'الزر الأول',secondary:'الزر الثاني'} as const;
const limits={title:100,description:230,primary:36,secondary:36};
const fields=Object.keys(labels) as (keyof typeof labels)[];

function HeroForm({appearance}:{appearance:WebsiteAppearance}){
 const [saved,setSaved]=useState<Snapshot>(),[draft,setDraft]=useState<HeroConfig>(defaultHero);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[attempt,retry]=useState(0);
 const [busy,setBusy]=useState(false),[preview,setPreview]=useState(false);
 const locked=useRef(false);
 const defaultGreeting=seasonalHeroScene(appearance)?.greeting??'';
 const [atmosphere,setAtmosphere]=useState<WebsiteAtmosphere>({motion:true,greeting:defaultGreeting});
 const [atmosphereSaved,setAtmosphereSaved]=useState<AtmosphereSnapshot>();
 const [atmosphereFailed,setAtmosphereFailed]=useState(false);
 useEffect(()=>{
  const request=new AbortController();setAtmosphereFailed(false);
  void call<AtmosphereSnapshot>('oomniah_website_atmosphere_v1',{p_appearance:appearance},request.signal).then(result=>{
   if(request.signal.aborted)return;
   setAtmosphereSaved(result);setAtmosphere(result.value??{motion:true,greeting:defaultGreeting});
  }).catch(()=>{if(!request.signal.aborted)setAtmosphereFailed(true);});
  return()=>request.abort();
 },[appearance,attempt,defaultGreeting]);
 async function saveAtmosphere(restore=false){
  if(!atmosphereSaved||locked.current)return;
  locked.current=true;setBusy(true);setError('');setNotice('');
  try{
   const next=await call<AtmosphereSnapshot>('oomniah_website_atmosphere_v1',{p_appearance:appearance,p_expected:atmosphereSaved.revision,p_value:restore?null:atmosphere});
   setAtmosphereSaved(next);setAtmosphere(next.value??{motion:true,greeting:defaultGreeting});
   setNotice(restore?'استُعيدت الحركة والتهنئة الافتراضيتان.':'حُفظت حركة المظهر والتهنئة.');notifyWebsitePublication();
  }catch(failure){setError((failure as Error).message);}
  finally{locked.current=false;setBusy(false);}
 }
 useEffect(()=>{
  const request=new AbortController();
  setError('');
  void call<Snapshot>('oomniah_website_hero_v1',{p_appearance:appearance},request.signal).then(result=>{
   if(request.signal.aborted)return;
   setSaved(result);setDraft(result.config??defaultHero);
  }).catch((failure:Error)=>{if(!request.signal.aborted)setError(failure.message);});
  return()=>request.abort();
 },[appearance,attempt]);
 const changed=fields.some(key=>{
  const before=(saved?.config??defaultHero)[key],after=draft[key];
  return before.visible!==after.visible||before.text!==after.text||
   ('destination' in before&&'destination' in after&&before.destination!==after.destination);
 })||draft.scene.visible!==(saved?.config??defaultHero).scene.visible;
 const atmosphereBefore=atmosphereSaved?.value??{motion:true,greeting:defaultGreeting};
 const atmosphereChanged=atmosphere.motion!==atmosphereBefore.motion||atmosphere.greeting!==atmosphereBefore.greeting;
 const valid=fields.every(key=>!draft[key].visible||draft[key].text.trim());
 function update<T extends keyof HeroConfig>(key:T,change:Partial<HeroConfig[T]>){
  setDraft(previous=>({...previous,[key]:{...previous[key],...change}}));
 }
 async function save(action:'publish'|'restore'){
  if(!saved||locked.current)return;
  locked.current=true;setBusy(true);setError('');setNotice('');
  try{
   const next=await call<Snapshot>('oomniah_website_hero_v1',{p_appearance:appearance,p_action:action,
    p_expected:saved.revision,p_value:action==='publish'?draft:null});
   setSaved(next);setDraft(next.config??defaultHero);
   setNotice(action==='publish'?'نُشرت واجهة هذا المظهر.':'استُعيدت واجهة هذا المظهر الافتراضية.');
   notifyWebsitePublication();
  }catch(failure){setError((failure as Error).message);}
  finally{locked.current=false;setBusy(false);}
 }
 if(!saved)return error?<ErrorState message={error} retry={()=>retry(previous=>previous+1)}/>:<Loading/>;
 return <>
  {error&&<div role="alert" className="om-hero-feedback"><p>{error}</p><Button kind="quiet" onClick={()=>retry(previous=>previous+1)}>إعادة تحميل النسخة المحفوظة</Button></div>}
  {notice&&<p role="status">{notice}</p>}
  <fieldset className="om-hero-editor-fields" disabled={busy}>
   {fields.map(key=>{
    const item=draft[key];
    return <div key={key} className="om-hero-editor-field">
     <label className="ap-check"><input type="checkbox" checked={item.visible}
      onChange={event=>update(key,{visible:event.target.checked})}/> إظهار {labels[key]}</label>
     <label>{labels[key]}
      {key==='description'?<textarea rows={2} maxLength={limits[key]} value={item.text} onChange={event=>update(key,{text:event.target.value})}/>:
       <input type="text" maxLength={limits[key]} value={item.text} onChange={event=>update(key,{text:event.target.value})}/>}
     </label>
     {(key==='primary'||key==='secondary')&&<label>وجهة {labels[key]}
      <AdminSelect value={draft[key].destination} onChange={event=>update(key,{destination:event.target.value as HeroDestination})}>
       {Object.entries(heroDestinations).map(([value,entry])=><option key={value} value={value}>{entry.label}</option>)}
      </AdminSelect>
     </label>}
    </div>;
   })}
   <div className="om-hero-editor-field om-hero-editor-scene">
    <label className="ap-check"><input type="checkbox" checked={draft.scene.visible}
     onChange={event=>update('scene',{visible:event.target.checked})}/> إظهار المشهد السينمائي</label>
    <p>{seasonalHeroScene(appearance)?'المشهد الموسمي المعتمد · '+seasonalHeroScene(appearance)?.greeting:'صندوق الهدية والساتان الأحمر'}</p>
   </div>
  </fieldset>
  <fieldset className="om-hero-editor-fields" disabled={busy}>
   <label className="ap-check"><input type="checkbox" checked={atmosphere.motion} onChange={event=>setAtmosphere(previous=>({...previous,motion:event.target.checked}))}/> مؤثرات المظهر</label>
   {!!defaultGreeting&&<label>التهنئة الموسمية<input value={atmosphere.greeting} maxLength={70} onChange={event=>setAtmosphere(previous=>({...previous,greeting:event.target.value}))}/></label>}
   {atmosphereFailed&&<p className="ap-note">الحركة والتهنئة متاحتان في المعاينة. الحفظ غير متاح في البيئة الحالية.</p>}
   {!!atmosphereSaved&&<div className="om-hero-editor-actions">
    <Button disabled={busy||!atmosphereChanged} onClick={()=>void saveAtmosphere()}>حفظ الحركة والتهنئة</Button>
    <Button kind="quiet" disabled={busy||!atmosphereSaved.value} onClick={()=>void saveAtmosphere(true)}>استعادة حركة المظهر والتهنئة</Button>
   </div>}
  </fieldset>
  <div className="om-hero-editor-actions">
   <Button kind="quiet" disabled={busy} onClick={()=>setPreview(true)}><Eye size={17}/> معاينة الواجهة</Button>
   <Button disabled={!changed||!valid||busy} busy={busy} onClick={()=>void save('publish')}>حفظ ونشر محلياً</Button>
   <Button kind="quiet" disabled={!saved.config||busy} onClick={()=>void save('restore')}>استعادة الافتراضي</Button>
  </div>
  {preview&&<Modal title={'معاينة واجهة الموقع · '+websiteAppearances[appearance]} wide onClose={()=>setPreview(false)}>
   <div className="of-site of-brand-site of-cinematic om-hero-preview" data-public-appearance data-website-theme={appearance} dir="rtl">
    <AppearanceMotion appearance={appearance} enabled={atmosphere.motion}/>
    <WhiteHero config={draft} appearance={appearance} seasonGreeting={atmosphere.greeting} preview onTry={()=>{}}/>
   </div>
  </Modal>}
 </>;
}

export default function HeroEditor({active}:{active:WebsiteAppearance}){
 const [appearance,setAppearance]=useState(active);
 return <Card className="om-hero-editor">
  <h2>الواجهة الرئيسية</h2>
  <p>تُحفظ إعدادات العنوان والوصف والأزرار والمشهد للمظهر المحدد.</p>
  <label>المظهر<AdminSelect value={appearance} onChange={event=>setAppearance(event.target.value as WebsiteAppearance)}>
   {Object.entries(websiteAppearances).map(([value,label])=><option key={value} value={value}>{label}</option>)}
  </AdminSelect></label>
  <HeroForm key={appearance} appearance={appearance}/>
 </Card>;
}
