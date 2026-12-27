import {useEffect,useRef,useState} from 'react';
import {Check,Music2} from 'lucide-react';
import MusicPicker from '../../music/MusicPicker';
import {musicInput, type MusicSelection} from '../../music/api';
import {notifyWebsitePublication} from '../../website-cms/publicSite';
import {heroMedia,seasonalHeroScene} from '../../website-cms/hero';
import {websiteAppearances,type WebsiteAppearance} from '../../website-cms/appearance';
import {Button,Card,ErrorState,Loading} from '../ui';
import AdminSelect from '../AdminSelect';
import {call} from './api';
import HeroEditor from './HeroEditor';
import './appearanceWorkspace.css';

type Config={appearance:WebsiteAppearance;revision:string;enabled:boolean;default:MusicSelection|null;overrides:Partial<Record<WebsiteAppearance,MusicSelection>>};
const appearances=Object.entries(websiteAppearances) as [WebsiteAppearance,string][];
export default function AppearanceWorkspace(){
 const [config,setConfig]=useState<Config>(),[error,setError]=useState(''),[notice,setNotice]=useState(''),[attempt,retry]=useState(0),[busy,setBusy]=useState(false);
 const [appearance,setAppearance]=useState<WebsiteAppearance>('white'),[enabled,setEnabled]=useState(false);
 const [override,setOverride]=useState<MusicSelection>();
 const locked=useRef(false);
 useEffect(()=>{
  const request=new AbortController();
  setError('');
  void call<Config>('oomniah_website_presentation_v1',{},request.signal).then(result=>{
   if(request.signal.aborted)return;
   setConfig(result);setEnabled(result.enabled);
   setAppearance(result.appearance);setOverride(result.overrides[result.appearance]);
  }).catch((failure:Error)=>{if(!request.signal.aborted)setError(failure.message);});
  return()=>request.abort();
 },[attempt]);
 async function save(p_action:string,p_input:Record<string,unknown>,message:string){
  if(locked.current||!config)return;
  locked.current=true;setBusy(true);setError('');setNotice('');
  try{
   const next=await call<Config>('oomniah_website_presentation_v1',{p_action,p_input,p_expected:config.revision});
   setConfig(next);
   if(p_action==='default')setEnabled(next.enabled);
   if(p_action==='override')setOverride(next.overrides[appearance]);
   notifyWebsitePublication();setNotice(message);
  }catch(failure){setError((failure as Error).message);}finally{locked.current=false;setBusy(false);}
 }
 if(!config)return error?<ErrorState message={error} retry={()=>retry(n=>n+1)}/>:<Loading/>;
 return <section className="om-appearance-admin" dir="rtl">
  <header><h1>مظهر الموقع</h1><p>المظهر النشط لجميع زوار الموقع هو <strong>{websiteAppearances[config.appearance]}</strong>.</p></header>
  {notice&&<p role="status">{notice}</p>}
  {error&&<ErrorState message={error} retry={()=>retry(n=>n+1)}/>}
  <div className="om-appearance-grid">{appearances.map(([value,label])=><Card key={value} className="om-appearance-card">
   <div className="om-appearance-thumbnail of-site of-cinematic" data-public-appearance data-website-theme={value} aria-hidden="true">
    <img src={seasonalHeroScene(value)?.media.small??heroMedia('poster').small} alt="" loading="lazy" decoding="async"/>
   </div>
   <h2>{label}</h2>
   {config.appearance===value?<span className="ap-status"><Check size={16}/>المظهر النشط</span>:
    <Button disabled={busy} onClick={()=>void save('activate',{appearance:value},'تم تفعيل '+label+' لجميع الزوار.')}>تفعيل {label}</Button>}
  </Card>)}</div>
  <HeroEditor key={config.appearance} active={config.appearance}/>
  <div className="om-appearance-audio">
   <Card>
    <h2><Music2 size={20}/> موسيقى الموقع</h2>
    <label>المظهر<AdminSelect disabled={busy} value={appearance} onChange={event=>{
     const theme=event.target.value as WebsiteAppearance;setAppearance(theme);setOverride(config.overrides[theme]);
    }}>{appearances.map(([value,label])=><option key={value} value={value}>{label}</option>)}</AdminSelect></label>
    {!override&&<p className="ap-muted">{config.default?'عند ترك الاختيار فارغاً يستخدم المظهر الأغنية المشتركة المحفوظة.':'لا توجد أغنية لهذا المظهر دون اختيار.'}</p>}
    <fieldset disabled={busy}><MusicPicker key={appearance} value={override} onChange={setOverride} trackOnly/></fieldset>
    <Button disabled={busy||override?.track.id===config.overrides[appearance]?.track.id&&override?.start===config.overrides[appearance]?.start}
     onClick={()=>void save('override',{appearance,...musicInput(override)},'حُفظت موسيقى المظهر.')}>حفظ أغنية المظهر</Button>
   </Card>
   <Card>
    <h2>تشغيل الموسيقى للزوار</h2>
    <label className="ap-check"><input type="checkbox" checked={enabled} onChange={event=>setEnabled(event.target.checked)}/>تفعيل موسيقى الموقع</label>
    <Button kind="quiet" disabled={busy||enabled===config.enabled}
     onClick={()=>void save('default',{enabled,...musicInput(config.default??undefined)},'حُفظ وضع تشغيل الموسيقى.')}>حفظ حالة التشغيل</Button>
   </Card>
  </div>
 </section>;
}
