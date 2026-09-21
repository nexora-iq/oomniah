import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabase';
import { FaCrown, FaCheckCircle, FaRocket, FaInstagram, FaCopy, FaExternalLinkAlt, FaLock } from 'react-icons/fa';
import logoImg from '../../assets/oomniah-logo.png';

export default function CreateMessage() {
  const [loading, setLoading] = useState(false);
  const [successLink, setSuccessLink] = useState('');
  
  // 🛡️ حالات الحماية
  const [serviceStatus, setServiceStatus] = useState({ enabled: true, msg: '', loading: true });
  const [hasCreatedBefore, setHasCreatedBefore] = useState(false);

  // حقول المجاني
  const [message, setMessage] = useState('');
  const [bgColor, setBgColor] = useState('#0f172a'); 

  useEffect(() => {
    // 1. فحص حالة الخدمة من القاعدة
    const checkServiceStatus = async () => {
      const { data } = await supabase.from('platform_settings').select('*').eq('id', 1).single();
      if (data) {
        setServiceStatus({ enabled: data.free_links_enabled, msg: data.disabled_message, loading: false });
      } else {
        setServiceStatus(prev => ({ ...prev, loading: false }));
      }
    };

    // 2. فحص بصمة الجهاز
    const checkDevice = () => {
      const isCreated = localStorage.getItem('_oomniah_free_created');
      if (isCreated) setHasCreatedBefore(true);
    };

    checkServiceStatus();
    checkDevice();
  }, []);

  const handleCreateFree = async (e: React.FormEvent) => {
    e.preventDefault();

    if (hasCreatedBefore) {
      alert('عذراً! لقد قمت بإنشاء رابط مجاني مسبقاً من هذا الجهاز. يرجى ترقية حسابك إلى VIP لإنشاء المزيد.');
      return;
    }

    setLoading(true);
    
    try {
      const randomString = Math.random().toString(36).substring(2, 15);
      const fakeToken = `FREE_${randomString}`;

      const { data, error } = await supabase
        .from('user_pages')
        .insert([{ 
          access_token: fakeToken,
          is_premium: false,
          price: 0,
          allowed_features: { font: false, background: false, youtube: false },
          page_type: 'vip_message',
          content: { message: message, fontFamily: 'Tajawal', background: { type: 'color', value: bgColor }, youtube: null, hideFooter: false }
        }])
        .select()
        .single();

      if (error) throw error;

      // 🛡️ حفظ البصمة بالجهاز بعد النجاح
      localStorage.setItem('_oomniah_free_created', 'true');
      setHasCreatedBefore(true);

      const finalLink = `${window.location.origin}/vip/${data.id}`;
      setSuccessLink(finalLink);
      
    } catch (err: any) {
      alert('حدث خطأ أثناء الإنشاء: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh', padding: '40px 20px', fontFamily: 'Tajawal, sans-serif', direction: 'rtl' }}>
      
      <div style={{ textAlign: 'center', marginBottom: '50px', animation: 'fadeInDown 0.8s ease' }}>
        <img src={logoImg} alt="أمنية" style={{ width: '80px', height: '80px', marginBottom: '15px' }} />
        <h1 style={{ color: '#0f172a', fontSize: '36px', fontWeight: '900', margin: '0 0 10px 0' }}>انشئ صفحة عبارتك الخاصة ✨</h1>
        <p style={{ color: '#64748b', fontSize: '18px', maxWidth: '600px', margin: '0 auto' }}>
          عبر عن مشاعرك بطريقة مبتكرة، اختر الباقة التي تناسبك وشارك الرابط مع من تحب في ثوانٍ.
        </p>
      </div>

      <div style={{ maxWidth: '1000px', margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '30px' }}>
        
        {/* الكارد المدفوع (VIP) - يبقى كما هو */}
        <div style={{ background: '#ffffff', borderRadius: '24px', padding: '40px 30px', boxShadow: '0 20px 40px rgba(220, 38, 38, 0.1)', border: '2px solid #fecaca', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: '20px', left: '-30px', background: '#dc2626', color: '#fff', padding: '5px 40px', transform: 'rotate(-45deg)', fontWeight: 'bold', fontSize: '14px', boxShadow: '0 4px 10px rgba(0,0,0,0.2)' }}>
            الأكثر طلباً
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '20px' }}>
            <div style={{ background: '#fef2f2', color: '#dc2626', width: '60px', height: '60px', borderRadius: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <FaCrown size={30} />
            </div>
            <div>
              <h2 style={{ margin: 0, color: '#0f172a', fontSize: '28px', fontWeight: '900' }}>باقة الـ VIP 💎</h2>
              <p style={{ margin: 0, color: '#dc2626', fontWeight: 'bold', fontSize: '20px' }}>25,000 د.ع</p>
            </div>
          </div>
          <p style={{ color: '#475569', lineHeight: '1.6', marginBottom: '25px' }}>
            لوحة تحكم خاصة بك لتعديل رسالتك وتصميمك في أي وقت بدون تغيير الرابط النهائي!
          </p>
          <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 30px 0', display: 'flex', flexDirection: 'column', gap: '15px' }}>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#1e293b', fontWeight: 'bold' }}><FaCheckCircle color="#22c55e" size={20} /> ألوان نارية ومتحركة للخلفية</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#1e293b', fontWeight: 'bold' }}><FaCheckCircle color="#22c55e" size={20} /> تشغيل أغنية يوتيوب تلقائياً بالخلفية</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#1e293b', fontWeight: 'bold' }}><FaCheckCircle color="#22c55e" size={20} /> خطوط عربية مزخرفة واحترافية</li>
            <li style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#1e293b', fontWeight: 'bold' }}><FaCheckCircle color="#22c55e" size={20} /> إمكانية إخفاء حقوق أمنية (الفوتر)</li>
          </ul>
          <a href="https://www.instagram.com/oomnia.1/" target="_blank" rel="noreferrer" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '10px', background: '#dc2626', color: '#fff', textDecoration: 'none', padding: '16px', borderRadius: '16px', fontWeight: '900', fontSize: '18px', boxShadow: '0 10px 20px rgba(220, 38, 38, 0.3)' }}>
            <FaInstagram size={22} /> اطلب رابطك الآن من الانستغرام
          </a>
        </div>

        {/* الكارد المجاني */}
        <div style={{ background: '#ffffff', borderRadius: '24px', padding: '40px 30px', boxShadow: '0 10px 30px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '25px' }}>
            <div style={{ background: '#f1f5f9', color: '#3b82f6', width: '60px', height: '60px', borderRadius: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <FaRocket size={30} />
            </div>
            <div>
              <h2 style={{ margin: 0, color: '#0f172a', fontSize: '28px', fontWeight: '900' }}>الباقة المجانية</h2>
              <p style={{ margin: 0, color: '#64748b', fontWeight: 'bold', fontSize: '18px' }}>سريعة ومباشرة</p>
            </div>
          </div>

          {serviceStatus.loading ? (
            <div style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>جاري التحقق من الخدمة...</div>
          ) : !serviceStatus.enabled ? (
            // 🛑 واجهة الإغلاق من السوبر أدمن
            <div style={{ background: '#fef2f2', padding: '30px 20px', borderRadius: '16px', border: '1px solid #fecaca', textAlign: 'center' }}>
              <FaLock size={40} color="#dc2626" style={{ marginBottom: '15px' }} />
              <h3 style={{ color: '#991b1b', margin: '0 0 10px 0' }}>الخدمة متوقفة مؤقتاً</h3>
              <p style={{ color: '#dc2626', fontWeight: 'bold', margin: 0, lineHeight: '1.6' }}>{serviceStatus.msg}</p>
            </div>
          ) : hasCreatedBefore && !successLink ? (
            // 🛑 واجهة منع التكرار
            <div style={{ background: '#fffbeb', padding: '30px 20px', borderRadius: '16px', border: '1px solid #fde68a', textAlign: 'center' }}>
              <h3 style={{ color: '#b45309', margin: '0 0 10px 0' }}>لقد استخدمت رصيدك المجاني!</h3>
              <p style={{ color: '#92400e', fontWeight: 'bold', margin: 0, lineHeight: '1.6' }}>
                يُسمح برابط مجاني واحد . اطلب باقة VIP الآن لإنشاء المزيد من الروابط وتخصيصها.
              </p>
            </div>
          ) : successLink ? (
            // واجهة النجاح
            <div style={{ background: '#f0fdf4', padding: '20px', borderRadius: '16px', border: '2px dashed #22c55e', textAlign: 'center', animation: 'fadeIn 0.5s ease' }}>
              <h3 style={{ color: '#15803d', margin: '0 0 10px 0' }}>🎉 تم التوليد بنجاح!</h3>
              <p style={{ color: '#166534', marginBottom: '15px', fontSize: '14px' }}>انسخ الرابط وشاركه مع من تحب:</p>
              <input type="text" readOnly value={successLink} style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #86efac', direction: 'ltr', background: '#fff', marginBottom: '10px', outline: 'none' }} onClick={(e) => (e.target as HTMLInputElement).select()} />
              <div style={{ display: 'flex', gap: '10px' }}>
                <button onClick={() => { navigator.clipboard.writeText(successLink); alert("تم النسخ!"); }} style={{ flex: 1, background: '#22c55e', color: '#fff', border: 'none', borderRadius: '8px', padding: '12px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}><FaCopy /> نسخ</button>
                <a href={successLink} target="_blank" rel="noreferrer" style={{ flex: 1, background: '#3b82f6', color: '#fff', textDecoration: 'none', borderRadius: '8px', padding: '12px', fontWeight: 'bold', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}><FaExternalLinkAlt /> معاينة</a>
              </div>
            </div>
          ) : (
            // واجهة الإنشاء العادية
            <form onSubmit={handleCreateFree} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div>
                <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '8px', color: '#1e293b' }}>اكتب رسالتك:</label>
                <textarea required value={message} onChange={(e) => setMessage(e.target.value)} style={{ width: '100%', padding: '15px', borderRadius: '12px', border: '2px solid #e2e8f0', minHeight: '100px', boxSizing: 'border-box', fontFamily: 'Tajawal', outline: 'none', resize: 'none' }} placeholder="رسالة من القلب..." />
              </div>
              <div>
                <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '8px', color: '#1e293b' }}>لون الخلفية:</label>
                <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} style={{ width: '100%', height: '50px', borderRadius: '12px', border: 'none', cursor: 'pointer', padding: '0', background: 'none' }} />
              </div>
              <button type="submit" disabled={loading} style={{ background: '#0f172a', color: '#fff', padding: '16px', borderRadius: '12px', border: 'none', fontWeight: 'bold', fontSize: '18px', cursor: loading ? 'not-allowed' : 'pointer', marginTop: '10px' }}>
                {loading ? 'جاري الإنشاء...' : 'إنشاء الرابط مجاناً 🚀'}
              </button>
              <p style={{ textAlign: 'center', color: '#94a3b8', fontSize: '13px', margin: '5px 0 0 0' }}>*يُسمح بإنشاء رابط مجاني واحد لكل جهاز.</p>
            </form>
          )}
        </div>

      </div>
    </div>
  );
}