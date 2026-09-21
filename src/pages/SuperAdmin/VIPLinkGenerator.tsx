import React, { useState } from 'react';
import { supabase } from '../../supabase';
import logoImg from '../../assets/oomniah-logo.png'; // 🖼️ استدعاء الشعار

export default function VIPLinkGenerator() {
  const [loading, setLoading] = useState(false);
  const [generatedLink, setGeneratedLink] = useState('');
  
  // خيارات الرابط
  const [isFree, setIsFree] = useState(false);
  const [hideFooter, setHideFooter] = useState(false); // 🆕 خيار إخفاء الفوتر
  const [features, setFeatures] = useState({
    font: true,       
    background: true, 
    youtube: true     
  });

  const toggleFeature = (key: keyof typeof features) => {
    setFeatures({ ...features, [key]: !features[key] });
  };

  const generateVIPPage = async () => {
    setLoading(true);
    setGeneratedLink('');

    try {
      const randomString = Math.random().toString(36).substring(2, 12);
      const accessToken = `VIP_${randomString}`;
      const linkPrice = isFree ? 0 : 25000;

      const { error: pageError } = await supabase
        .from('user_pages')
        .insert([
          { 
            access_token: accessToken,
            is_premium: !isFree,
            price: linkPrice,
            allowed_features: features,
            page_type: 'vip_message',
            content: {
              message: '',
              fontFamily: 'Tajawal', 
              background: { type: 'color', value: '#f8fafc' }, 
              youtube: { url: '', startTime: 0 },
              hideFooter: hideFooter // 🆕 تمرير خيار إخفاء الفوتر
            }
          }
        ]);

      if (pageError) throw pageError;

      const editLink = `${window.location.origin}/vip-setup?token=${accessToken}`;
      setGeneratedLink(editLink);

    } catch (error: any) {
      alert("حدث خطأ أثناء توليد الرابط: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ background: '#ffffff', padding: '24px', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', direction: 'rtl', fontFamily: 'Tajawal' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
        <img src={logoImg} alt="أمنية" style={{ width: '40px', height: '40px', objectFit: 'contain' }} />
        <h3 style={{ color: '#0f172a', margin: 0, fontSize: '20px' }}>💎 إنشاء رابط VIP جديد</h3>
      </div>
      <p style={{ color: '#64748b', fontSize: '15px', marginBottom: '20px', lineHeight: '1.6' }}>
        قم بتحديد الميزات والسعر قبل توليد الرابط للزبون.
      </p>

      <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '12px', marginBottom: '20px', border: '1px solid #cbd5e1' }}>
        
        {/* السعر */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '15px', paddingBottom: '15px', borderBottom: '1px solid #e2e8f0' }}>
          <div>
            <strong style={{ display: 'block', color: '#0f172a' }}>سعر الرابط:</strong>
            <span style={{ color: isFree ? '#22c55e' : '#dc2626', fontWeight: 'bold' }}>
              {isFree ? 'مجاني (للسوبر أدمن)' : '25,000 د.ع'}
            </span>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', background: isFree ? '#dcfce7' : '#e2e8f0', padding: '8px 12px', borderRadius: '8px' }}>
            <input type="checkbox" checked={isFree} onChange={() => setIsFree(!isFree)} style={{ width: '18px', height: '18px' }} />
            جعل الرابط مجاني
          </label>
        </div>

        {/* الميزات */}
        <strong style={{ display: 'block', marginBottom: '10px', color: '#0f172a' }}>الميزات والصلاحيات:</strong>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', color: '#334155' }}>
            <input type="checkbox" checked={features.font} onChange={() => toggleFeature('font')} style={{ width: '16px', height: '16px' }} />
            تغيير الخطوط (الخط المزخرف)
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', color: '#334155' }}>
            <input type="checkbox" checked={features.background} onChange={() => toggleFeature('background')} style={{ width: '16px', height: '16px' }} />
            الخلفيات المتطورة (صور وتدرجات)
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', color: '#334155' }}>
            <input type="checkbox" checked={features.youtube} onChange={() => toggleFeature('youtube')} style={{ width: '16px', height: '16px' }} />
            إضافة موسيقى يوتيوب
          </label>
          {/* 🆕 خيار إخفاء الفوتر */}
          <div style={{ borderTop: '1px dashed #cbd5e1', margin: '10px 0' }}></div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', color: '#be123c', fontWeight: 'bold' }}>
            <input type="checkbox" checked={hideFooter} onChange={() => setHideFooter(!hideFooter)} style={{ width: '16px', height: '16px' }} />
            إخفاء حقوق أمنية (الفوتر) من الصفحة النهائية للزبون
          </label>
        </div>
      </div>
      
      <button 
        onClick={generateVIPPage} 
        disabled={loading}
        style={{ background: '#dc2626', color: '#fff', padding: '12px 24px', borderRadius: '10px', border: 'none', fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer', fontSize: '16px', width: '100%', opacity: loading ? 0.7 : 1, transition: 'all 0.3s' }}
      >
        {loading ? 'جاري التوليد...' : 'توليد الرابط'}
      </button>

      {generatedLink && (
        <div style={{ marginTop: '25px', background: '#f0fdf4', padding: '16px', borderRadius: '12px', border: '1px dashed #22c55e' }}>
          <p style={{ color: '#15803d', fontWeight: 'bold', margin: '0 0 12px 0' }}>✅ تم التوليد بنجاح!</p>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input type="text" readOnly value={generatedLink} style={{ flexGrow: 1, padding: '12px', borderRadius: '8px', border: '1px solid #86efac', direction: 'ltr', background: '#ffffff', color: '#0f172a', outline: 'none' }} onClick={(e) => (e.target as HTMLInputElement).select()} />
            <button onClick={() => { navigator.clipboard.writeText(generatedLink); alert("تم نسخ الرابط!"); }} style={{ background: '#22c55e', color: '#fff', border: 'none', borderRadius: '8px', padding: '12px 20px', cursor: 'pointer', fontWeight: 'bold' }}>نسخ</button>
          </div>
        </div>
      )}
    </div>
  );
}