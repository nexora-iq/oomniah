import {recipientSiteOrigin} from '../routing/production';
import AdminSelect from '../admin-experience/AdminSelect';
import {useEffect,useRef,useState} from 'react';
import {QRCodeSVG} from 'qrcode.react';
import {CheckCircle2,Download,RefreshCw,Save,Heart} from 'lucide-react';
import {supabase} from '../supabase';
import {defaultQrDesign,qrContrast,qrPalette,qrPreviewValue,qrDesignKey,unreadableQr,type QrDesign} from './design';
import {qrLogo,qrMatrix,renderQrSvg,verifyQrImage} from './render';
import {isShortGiftToken} from '../issuance/giftToken';
import './qr.css';

type Model={can_customize?:boolean;design:QrDesign;version:number;path:string};
async function readQr(gift:string,revision:string){const r=await supabase.rpc('oomniah_gift_qr_read_v1',{p_gift:gift,p_revision:revision}).abortSignal(AbortSignal.timeout(12000));if(r.error||!r.data)throw Object.assign(Error('تخصيص الباركود غير متاح لهذه الهدية أو لصلاحيات حسابك.'),{code:r.error?.message});return r.data as Model;}
function useRenderedQr(value:string,design:QrDesign,active=true){
 const reference=useRef<SVGSVGElement>(null),[result,setResult]=useState<{svg:string;png:Blob;fingerprint:string}>(),[error,setError]=useState('');
 const fingerprint=JSON.stringify([value,qrDesignKey(design)]);
 useEffect(()=>{if(!active)return;let live=true;setError('');const timer=setTimeout(()=>{void(async()=>{try{if(qrContrast(design)<4.5)throw Error(unreadableQr);const matrix=qrMatrix(reference.current!),svg=renderQrSvg(matrix,design,design.center==='logo'?await qrLogo():'');const files=await verifyQrImage(svg,value);if(live)setResult({...files,fingerprint});}catch(e){if(live){setResult(undefined);setError((e as Error).message);}}})();},140);return()=>{live=false;clearTimeout(timer);};},[active,fingerprint]);
 const ready=active&&result?.fingerprint===fingerprint?result:undefined;
 const [image,setImage]=useState('');useEffect(()=>{if(!ready){setImage('');return;}const url=URL.createObjectURL(new Blob([ready.svg],{type:'image/svg+xml'}));setImage(url);return()=>URL.revokeObjectURL(url);},[ready?.svg]);
 return {ready,error,image,reference:active?<span hidden aria-hidden="true"><QRCodeSVG ref={reference} value={value} level="H" marginSize={4} size={256}/></span>:null};
}
export function DeliveryQr({value,design}:{value:string;design:QrDesign}){
 const render=useRenderedQr(value,design);
 return <div className="om-qr-preview">{render.reference}{render.image
  ?<img src={render.image} alt="الباركود المعتمد للهدية"/>
  :<span role="status">{render.error?'تعذّر عرض الباركود. رابط الهدية جاهز للمشاركة.':'جارٍ تجهيز الباركود…'}</span>}</div>;
}
function download(blob:Blob,extension:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='oomniah-gift-qr-'+new Date().toISOString().replace('T','_').replace(/[:.]/g,'-').replace('Z','')+'.'+extension;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function QrEditor({gift,revision='',design=defaultQrDesign,onSaved,onClose}:{gift?:string;revision?:string;design?:QrDesign;onSaved?:(design:QrDesign)=>void;onClose:()=>void}){
 const [model,setModel]=useState<Model>(),[draft,setDraft]=useState<QrDesign>(design),[loading,setLoading]=useState(!!gift),[error,setError]=useState(''),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false),attempt=useRef<{id:string;design:string}|undefined>(undefined),lock=useRef(false);
 useEffect(()=>{if(!gift)return;let live=true;void readQr(gift,revision).then(m=>{if(live){setModel(m);setDraft(m.design);}}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[gift,revision]);
 const value=gift&&model?new URL(model.path,recipientSiteOrigin(location.origin)).href:qrPreviewValue,render=useRenderedQr(value,draft),valid=!!render.ready&&(!gift||!!model)&&!loading;
 const change=<K extends keyof QrDesign>(key:K,value:QrDesign[K])=>{setDraft(d=>({...d,[key]:value}));setSaved(false);setError('');};
 async function save(){if(!valid||model?.can_customize===false||lock.current)return;lock.current=true;setBusy(true);setError('');try{if(gift&&model){const encoded=qrDesignKey(draft),id=attempt.current?.design===encoded?attempt.current.id:crypto.randomUUID();attempt.current={id,design:encoded};const r=await supabase.rpc('oomniah_gift_qr_save_v1',{p_gift:gift,p_revision:revision,p_design:draft,p_expected:model.version,p_request:id}).abortSignal(AbortSignal.timeout(20000));if(r.error){if(r.error.message==='QR_VERSION_CHANGED')throw Error('تغير التصميم في نافذة أخرى. أغلق المحرر وافتحه مجدداً.');throw Error('تعذر حفظ التصميم. حاول مجدداً دون تغيير الاختيارات.');}setModel(r.data);attempt.current=undefined;setSaved(true);onSaved?.(draft);}else{onSaved?.(draft);onClose();}}catch(e){setError((e as Error).message);}finally{lock.current=false;setBusy(false);}}
 if(loading)return <p role="status">جارٍ تحميل تصميم الباركود…</p>;
 if(gift&&!model)return <p className="aw-alert" role="alert">{error}</p>;
 return <div className="om-qr-editor" data-testid="qr-editor">{render.reference}<div className="om-qr-preview">{render.image?<img src={render.image} alt="معاينة تصميم باركود الهدية"/>:<div className="om-qr-placeholder" role="status">{render.error?'عدّل التصميم للمتابعة':'جارٍ تجهيز الباركود وفحص قراءته…'}</div>}{!gift&&<p className="aw-note">معاينة للتصميم فقط — ليست رابط هدية حقيقية، ولا يمكن تنزيلها.</p>}{render.ready&&<p className="om-qr-verified"><CheckCircle2/>تم التحقق من قراءة الباركود</p>}</div>
 <fieldset className="om-qr-options" disabled={busy}>
 {model?.can_customize===false?<p>يمكنك عرض الباركود وتنزيله. تعديل التصميم يتطلب صلاحية مستقلة.</p>:<>
 <label>الشكل العام<AdminSelect aria-label="الشكل العام" value={draft.frame} onChange={e=>change('frame',e.target.value as QrDesign['frame'])}><option value="heart">قلب</option><option value="circle">دائري</option><option value="square">مربع</option><option value="soft">مستطيل</option></AdminSelect></label>
 <div className="aw-fields"><label>وحدات الباركود<AdminSelect aria-label="وحدات الباركود" value={draft.modules} onChange={e=>change('modules',e.target.value as QrDesign['modules'])}><option value="square">مربعات</option><option value="dots">نقاط دائرية</option><option value="rounded">مربعات بحواف مستديرة</option></AdminSelect></label><label>علامات تحديد الموقع<AdminSelect aria-label="علامات تحديد الموقع" value={draft.eyes} onChange={e=>change('eyes',e.target.value as QrDesign['eyes'])}><option value="square">مربعة</option><option value="rounded">مستديرة</option><option value="circle">دائرية</option></AdminSelect></label></div>
 <label>لون الباركود</label><div className="om-qr-palette">{qrPalette.map(([label,color])=><button type="button" key={color} aria-label={label} aria-pressed={draft.foreground===color} title={label} style={{background:color}} onClick={()=>change('foreground',color)}/>)}</div><div className="aw-fields"><label>لون مخصص<input aria-label="لون الباركود المخصص" type="color" value={draft.foreground} onChange={e=>change('foreground',e.target.value)}/></label><label>لون الخلفية<input aria-label="لون الخلفية" type="color" value={draft.background} onChange={e=>change('background',e.target.value)}/></label></div>
 <label>العنصر المركزي<AdminSelect aria-label="العنصر المركزي" value={draft.center} onChange={e=>change('center',e.target.value as QrDesign['center'])}><option value="none">بدون عنصر مركزي</option><option value="heart">قلب</option><option value="logo">شعار أمنية الحالي</option></AdminSelect></label>
 {!gift&&<><label>الإطار<AdminSelect value={draft.border??'none'} onChange={e=>change('border',e.target.value as QrDesign['border'])}><option value="none">بدون إطار</option><option value="soft">ناعم</option><option value="gold">ذهبي</option><option value="ribbon">شريط</option></AdminSelect></label>
 <label>عبارة مخصصة<input value={draft.caption??''} maxLength={45} onChange={event=>change('caption',event.target.value)}/></label>
 <label><input type="checkbox" checked={!!draft.transparent} onChange={event=>change('transparent',event.target.checked)}/> خلفية شفافة خارج منطقة القراءة</label></>}
 {(render.error||error)&&<p className="aw-alert" role="alert">{error||render.error}</p>}{saved&&<p role="status" className="aw-feedback">تم حفظ تصميم الباركود.</p>}
 <div className="om-qr-actions"><button type="button" className="aw-button aw-secondary" onClick={()=>{setDraft({...defaultQrDesign});setSaved(false);}}><RefreshCw/>استعادة التصميم الافتراضي</button><button type="button" className="aw-button" disabled={!valid||busy} onClick={()=>void save()}><Save/>{busy?'جارٍ الحفظ…':'حفظ التصميم'}</button></div>
 </>}
 {gift&&<div className="om-qr-actions"><button type="button" className="aw-button aw-secondary" disabled={!valid||busy||!!model&&qrDesignKey(draft)!==qrDesignKey(model.design)} onClick={()=>render.ready&&download(render.ready.png,'png')}><Download/>تنزيل PNG</button><button type="button" className="aw-button aw-secondary" disabled={!valid||busy||!!model&&qrDesignKey(draft)!==qrDesignKey(model.design)} onClick={()=>render.ready&&download(new Blob([render.ready.svg],{type:'image/svg+xml'}),'svg')}><Download/>تنزيل SVG</button></div>}
 </fieldset></div>;
}
export function GiftQr({gift,revision,onEdit,hideWhenNotEntitled=false,token}:{gift:string;revision:string;onEdit:()=>void;hideWhenNotEntitled?:boolean;token?:string}){
 if(isShortGiftToken(token))return <StoredGiftQr gift={gift} revision={revision} hideWhenNotEntitled={hideWhenNotEntitled}/>;
 return <LegacyGiftQr gift={gift} revision={revision} onEdit={onEdit} hideWhenNotEntitled={hideWhenNotEntitled}/>;
}
function LegacyGiftQr({gift,revision,onEdit,hideWhenNotEntitled=false}:{gift:string;revision:string;onEdit:()=>void;hideWhenNotEntitled?:boolean}){
 const [model,setModel]=useState<Model>(),[error,setError]=useState(''),[notEntitled,setNotEntitled]=useState(false);useEffect(()=>{let live=true;void readQr(gift,revision).then(m=>{if(live)setModel(m);}).catch(e=>{if(live){if(e.code==='QR_NOT_ENTITLED')setNotEntitled(true);else setError(e.message);}});return()=>{live=false;};},[gift,revision]);const r=useRenderedQr(model?new URL(model.path,recipientSiteOrigin(location.origin)).href:qrPreviewValue,model?.design??defaultQrDesign);
 if(hideWhenNotEntitled&&notEntitled)return null;
 const failure=notEntitled?'تخصيص الباركود غير متاح لهذه الهدية أو لصلاحيات حسابك.':error;
 return <div className="aw-qr om-qr-card">{r.reference}{failure?<p role="alert">{failure}</p>:model&&r.image?<img src={r.image} alt="باركود الهدية"/>:<p role="status">جارٍ تجهيز الباركود…</p>}{r.error&&<p role="alert">{r.error}</p>}<div className="om-qr-actions"><button type="button" className="aw-button" disabled={!model||!r.ready} onClick={()=>r.ready&&download(r.ready.png,'png')}><Download/>تنزيل الباركود</button><button type="button" className="aw-button aw-secondary" disabled={!model} onClick={onEdit}><Heart/>{model?.can_customize===false?'عرض الباركود':'تخصيص الباركود'}</button></div></div>;
}

export function StoredGiftQr({gift,revision,persist=false,onReady,hideWhenNotEntitled=false}:{gift:string;revision:string;persist?:boolean;onReady?:()=>void;hideWhenNotEntitled?:boolean}){
 const [record,setRecord]=useState<{path:string;design:QrDesign;png:string|null}>();
 const [asset,setAsset]=useState<{blob:Blob;url:string}>(),[error,setError]=useState(''),[retry,setRetry]=useState(0),[notEntitled,setNotEntitled]=useState(false);
 const rendered=useRenderedQr(record?new URL(record.path,recipientSiteOrigin(location.origin)).href:qrPreviewValue,record?.design??defaultQrDesign,!!record&&!record.png&&persist);
 useEffect(()=>{
  let live=true;setRecord(undefined);setError('');
  void supabase.rpc('oomniah_gift_qr_image_v1',{p_gift:gift,p_revision:revision}).abortSignal(AbortSignal.timeout(12000)).then(({data,error})=>{
   if(!live)return;if(error||!data){if(error?.message==='QR_NOT_ENTITLED')setNotEntitled(true);setError('تعذّر تحميل أصل الباركود.');return;}setRecord(data);
  });return()=>{live=false;};
 },[gift,revision,retry]);
 useEffect(()=>{
  if(!record||record.png||!persist||!rendered.ready)return;
  let live=true;
  const file=rendered.ready.png,reader=new FileReader();
  reader.onload=()=>{if(!live)return;void supabase.rpc('oomniah_gift_qr_image_v1',{p_gift:gift,p_revision:revision,p_png:String(reader.result).split(',')[1]}).abortSignal(AbortSignal.timeout(15000)).then(({data,error})=>{
   if(!live)return;if(error||!data?.png){setError('تعذّر حفظ أصل الباركود.');return;}setRecord(data);
  });};reader.onerror=()=>{if(live)setError('تعذّر تجهيز ملف الباركود.');};reader.readAsDataURL(file);
  return()=>{live=false;};
 },[gift,revision,record,persist,rendered.ready]);
 useEffect(()=>{
  if(!record?.png){setAsset(undefined);return;}
  const blob=new Blob([Uint8Array.from(atob(record.png),char=>char.charCodeAt(0))],{type:'image/png'});
  const url=URL.createObjectURL(blob);setAsset({blob,url});
  return()=>URL.revokeObjectURL(url);
 },[record?.png]);
 useEffect(()=>{if(asset)onReady?.();},[asset,onReady]);
 if(hideWhenNotEntitled&&(notEntitled||!asset))return null;
 return <div className="om-qr-preview">{rendered.reference}{asset?<><img src={asset.url} alt="الباركود المحفوظ للهدية"/><button type="button" className="aw-button aw-secondary" onClick={()=>download(asset.blob,'png')}><Download size={18}/> تنزيل الباركود</button></>:
  error||rendered.error?<p role="alert">{error||rendered.error} <button type="button" onClick={()=>setRetry(value=>value+1)}>إعادة المحاولة</button></p>:<p role="status">{record&&!persist?'لا يوجد أصل باركود محفوظ لهذه الهدية.':'جارٍ التحقق من الباركود وحفظه…'}</p>}</div>;
}
