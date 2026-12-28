import {lazy,Suspense} from 'react';
import {Link} from 'react-router-dom';
import {CheckCircle2,Copy,Share2} from 'lucide-react';
import BrandLogo from '../brand/BrandLogo';
import SocialLinks from '../website-cms/SocialLinks';
import {durationNames,type Receipt} from './protocol';

const DeliveryQr=lazy(()=>import('../qr/QrEditor').then(module=>({default:module.DeliveryQr})));
type Props={href:string;receipt:Receipt;note:string;busy:boolean;copy:()=>void;share:()=>void};

export default function GiftDelivery({href,receipt,note,busy,copy,share}:Props){
 const duration=receipt.duration_type&&durationNames[receipt.duration_type];
 const validity=receipt.unlimited?'دائمية':receipt.expires_at
  ?new Intl.DateTimeFormat('ar-IQ',{dateStyle:'long',timeZone:'Asia/Baghdad'}).format(new Date(receipt.expires_at))
  :duration&&`${duration} من أول فتح للهدية`;
 return <main className="aw-preview aw-customer-fill" dir="rtl" data-testid="admin08-gift-delivery">
  <div className="aw-customer-container">
   <header className="aw-customer-heading">
    <BrandLogo alt="أمنية"/>
    <span className="aw-result-icon" data-tone="green"><CheckCircle2 aria-hidden="true"/></span>
    <h1>هديتك صارت جاهزة! ❤️</h1>
    <p>هسه تگدر تشارك هديتك ويا الشخص اللي تحبه.</p>
   </header>
   <section className="aw-card aw-fill-result">
    <label>رابط الهدية<input readOnly dir="ltr" value={href} onFocus={event=>event.currentTarget.select()}/></label>
    <div className="aw-row-actions">
     <button className="aw-button" disabled={busy} type="button" onClick={copy}><Copy/>نسخ رابط الهدية</button>
     <button className="aw-button aw-secondary" disabled={busy} type="button" onClick={share}><Share2/>مشاركة الهدية</button>
    </div>
    {note&&<p role="status">{note}</p>}
    {receipt.plan_label&&<p><strong>الباقة</strong> {receipt.plan_label}</p>}
    {validity&&<p><strong>الصلاحية</strong> {validity}</p>}
    {receipt.qr_design&&<Suspense fallback={<p role="status">جارٍ تجهيز الباركود…</p>}>
     <DeliveryQr value={href} design={receipt.qr_design}/>
    </Suspense>}
   </section>
   <footer className="aw-card"><p><strong>من أمنية إلى ذكرى</strong></p><SocialLinks/>
    <Link className="aw-button aw-secondary" to="/contact">الدعم الفني</Link>
    <Link className="aw-button aw-secondary" to="/">الموقع الرسمي</Link>
   </footer>
  </div>
 </main>;
}
