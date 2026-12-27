import React from 'react';
import { FaShoppingCart, FaCreditCard } from 'react-icons/fa';
import { iqd, planTerm, type Catalog } from '../../pricing/catalog';
import { dynamicPricingEnabled } from '../../pricing/feature';
import '../../pricing/pricing.css';

import {usePublicSite} from '../../website-cms/publicSite';
import type {SectionId} from '../../website-cms/content';

export default function PricingSteps({ only, catalog, loading, error, retry }: { only:SectionId;catalog: Catalog | null; loading: boolean; error: boolean; retry: () => void }) {
  const site=usePublicSite();
  const title=site.version?site.content.sections.find(s=>s.id===only)?.title:undefined;
  return (
    <>
      {/* 6. كيفية الشراء */}
      {only==='how-to-buy-section'&&<section id="how-to-buy-section" style={{ padding: '60px 5% 20px', background: '#f8fafc', borderTop: '2px solid #f1f5f9' }}>
        <h2 style={{ textAlign: 'center', fontSize: '36px', color: '#dc2626', fontWeight: '900', marginBottom: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px' }}>
          {title??'كيفية الشراء'} <FaShoppingCart style={{ color: '#dc2626' }} />
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px', maxWidth: '1200px', margin: '0 auto' }}>
          {[
            { step: '1', title: 'اختر الثيم', desc: 'تصفح قسم الثيمات واختر التصميم اللي يعبر عن مشاعرك.' },
            { step: '2', title: 'تواصل معنا', desc: 'إذا كنت تريد أن تعاملك معنا مباشرة فتواصل عبر حساباتنا الرسمية. أو إذا اشتريت عبر وكلائنا فيكون تعاملك معهم مباشرة.' },
            { step: '3', title: 'استلم هديتك', desc: 'استلم الرابط خلال نصف ساعة فقط من الدفع! (في أوقات الصيانة خلال 24 ساعة).' }
          ].map((item, index) => (
            <div key={index} style={{ textAlign: 'center', padding: '25px 15px', background: '#ffffff', borderRadius: '20px', border: '1px solid #e2e8f0' }}>
              <div style={{ width: '50px', height: '50px', background: '#dc2626', color: '#fff', fontSize: '24px', fontWeight: 'bold', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 15px' }}>{item.step}</div>
              <h3 style={{ color: '#1e293b', fontSize: '18px', marginBottom: '10px' }}>{item.title}</h3>
              <p style={{ color: '#64748b', fontSize: '14px', lineHeight: '1.6' }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </section>}

      {only==='pricing-section'&&<section id="pricing-section" style={{ padding: '30px 5% 60px', background: '#f8fafc' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <h2>{title??'الباقات والأسعار'}</h2>
          {!dynamicPricingEnabled && <p>تواصل معنا لمعرفة سعر الباقة والإضافات.</p>}
          {dynamicPricingEnabled && loading && <p role="status">جارٍ تحميل الأسعار المعتمدة…</p>}
          {dynamicPricingEnabled && error && <div role="alert"><p>تعذّر عرض الأسعار الآن.</p><button className="pricing-retry" onClick={retry}>إعادة تحميل الأسعار</button></div>}
          {catalog && <>
            {!catalog.plans.length && <p>لا تتوفر باقات حالياً.</p>}
            <div className="pricing-cards">
              {catalog.plans.map(plan => <article key={plan.code}>
                <h3>{plan.label}</h3>
                <p>{planTerm(plan)}</p>
                <strong>{iqd(plan.amount_iqd)}</strong>
                {plan.unlimited && <p>تعديل المحتوى لاحقاً · {iqd(catalog.addons.permanent_edit_iqd)} لكل تحديث كامل</p>}
              </article>)}
            </div>
            <p>تُضاف رسوم الثيم إن وُجدت، والإضافات التي تختارها.</p>
            {catalog.addons.photo_iqd !== null && catalog.addons.photo_limit > 0 && <p>الصور الإضافية · {iqd(catalog.addons.photo_iqd)} للصورة، حتى {catalog.addons.photo_limit} صورة.</p>}
            {catalog.addons.qr_iqd !== null && <p>بطاقة الإهداء مع QR · {iqd(catalog.addons.qr_iqd)}</p>}
          </>}
        </div>
      </section>}

      {only==='payment-section'&&<section id="payment-section" style={{ padding: '60px 5%', background: '#ffffff', textAlign: 'center', borderTop: '2px solid #f1f5f9' }}>
        <h2 style={{ fontSize: '32px', color: '#1e293b', fontWeight: '900', marginBottom: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '15px' }}>
          {title??'طرق الدفع المتوفرة'} <FaCreditCard style={{ color: '#1e293b' }} />
        </h2>
        <p style={{ color: '#64748b', fontSize: '16px', marginBottom: '40px' }}>ندعم أشهر وسائل الدفع في العراق عبر بيجاتنا المعتمدة وتكون طرق الدفع مختلفة من بيج الى اخر.</p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '20px', flexWrap: 'wrap' }}>
          <div style={{ padding: '15px 30px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', fontWeight: 'bold', color: '#dc2626', fontSize: '18px' }}>زين كاش</div>
          <div style={{ padding: '15px 30px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', fontWeight: 'bold', color: '#0ea5e9', fontSize: '18px' }}>ماستر كارد (Qi)</div>
          <div style={{ padding: '15px 30px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', fontWeight: 'bold', color: '#10b981', fontSize: '18px' }}>تحويل رصيد اسيا</div>
        </div>
      </section>}
    </>
  );
}
