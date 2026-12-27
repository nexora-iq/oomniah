import AdminSelect from '../admin-experience/AdminSelect';
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../supabase';
import { SECURITY_RPC_V1 } from '../security/client';
const logoImg='/brand/v1/wordmark-red.svg'; // 🖼️ الشعار

export default function VIPSetup() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [pageId, setPageId] = useState('');
  const [allowedFeatures, setAllowedFeatures] = useState<any>({});

  const [message, setMessage] = useState('');
  const [fontFamily, setFontFamily] = useState('Tajawal');
  const [bgType, setBgType] = useState('color');
  const [bgColor, setBgColor] = useState('#f8fafc');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [youtubeStartTime, setYoutubeStartTime] = useState(0);
  const [hideFooter, setHideFooter] = useState(false); // 🆕 لحفظ خيار الأدمن

  useEffect(() => {
    const fetchPageData = async () => {
      if (!token) { setError('الرابط غير صالح.'); setLoading(false); return; }

      const { data, error } = SECURITY_RPC_V1
        ? await supabase.rpc('oomniah_vip_editor_v1', { p_token: token })
        : await supabase.from('user_pages').select('id,content,allowed_features').eq('access_token', token).single();

      if (error || !data) {
        setError(SECURITY_RPC_V1 ? 'يلزم تسجيل الدخول بحساب مالك الصفحة أو حساب مفوّض لتعديلها.' : 'الرابط غير موجود.');
      } else {
        setPageId(data.id);
        setAllowedFeatures(data.allowed_features || { font: false, background: false, youtube: false });
        
        if (data.content && Object.keys(data.content).length > 0) {
          setMessage(data.content.message || '');
          setFontFamily(data.content.fontFamily || 'Tajawal');
          setBgType(data.content.background?.type || 'color');
          setBgColor(data.content.background?.value || '#f8fafc');
          setYoutubeUrl(data.content.youtube?.url || '');
          setYoutubeStartTime(data.content.youtube?.startTime || 0);
          setHideFooter(data.content.hideFooter || false); // الاحتفاظ بقيمة الأدمن
        }
      }
      setLoading(false);
    };
    fetchPageData();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSuccess(false);

    const newContent = {
      message,
      fontFamily: allowedFeatures.font ? fontFamily : 'Tajawal',
      background: { type: bgType, value: bgColor },
      youtube: allowedFeatures.youtube ? { url: youtubeUrl, startTime: Number(youtubeStartTime) } : null,
      hideFooter: hideFooter // تمريره كما هو
    };

    const { error } = SECURITY_RPC_V1
      ? await supabase.rpc('oomniah_save_vip_v1', { p_token: token, p_content: newContent })
      : await supabase.from('user_pages').update({ content: newContent }).eq('access_token', token);

    if (error) setError('حدث خطأ أثناء الحفظ.');
    else setSuccess(true);
    setSaving(false);
  };

  if (loading) return <div style={{ textAlign: 'center', padding: '50px', direction: 'rtl', fontFamily: 'Tajawal' }}>جاري التحميل...</div>;
  if (error) return <div style={{ textAlign: 'center', padding: '50px', color: '#dc2626', direction: 'rtl', fontFamily: 'Tajawal', fontWeight: 'bold' }}>{error}</div>;

  const finalLink = `${window.location.origin}/vip/${pageId}`;

  return (
    <div style={{ padding: '40px 20px', maxWidth: '600px', margin: '0 auto', direction: 'rtl', fontFamily: 'Tajawal, sans-serif' }}>
      <div style={{ textAlign: 'center', marginBottom: '30px' }}>
        <img src={logoImg} alt="أمنية" style={{ width: '60px', height: '60px', marginBottom: '10px' }} />
        <h2 style={{ color: '#0f172a', margin: '0 0 10px 0', fontSize: '28px' }}>لوحة التحكم بصفحتك ✨</h2>
        <p style={{ color: '#64748b', fontSize: '15px' }}>عدل رسالتك وتصميمك وشاهد التغييرات فوراً على الرابط الخاص بك.</p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        <div style={{ background: '#fff', padding: '25px', borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '10px', color: '#1e293b', fontSize: '18px' }}>العبارة المحورية:</label>
          <textarea required value={message} onChange={(e) => setMessage(e.target.value)} style={{ width: '100%', padding: '15px', borderRadius: '12px', border: '2px solid #e2e8f0', minHeight: '120px', boxSizing: 'border-box', fontFamily: fontFamily, fontSize: '18px', outline: 'none' }} placeholder="اكتب رسالتك الجميلة هنا..." />
        </div>

        <div style={{ background: '#fff', padding: '25px', borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>
          <h3 style={{ margin: '0 0 15px 0', color: '#1e293b' }}>🎨 التصميم والألوان</h3>
          
          {allowedFeatures.font && (
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '8px', color: '#475569', fontWeight: 'bold' }}>نوع الخط المزخرف:</label>
              <AdminSelect value={fontFamily} onChange={(e) => setFontFamily(e.target.value)} style={{ width: '100%', padding: '12px', borderRadius: '10px', border: '2px solid #e2e8f0', outline: 'none', fontSize: '16px' }}>
                <option value="Tajawal">تجوال (عصري)</option>
                <option value="'Aref Ruqaa', serif">رقعة (كلاسيكي)</option>
                <option value="'Cairo', sans-serif">كايرو (عريض)</option>
                <option value="'Amiri', serif">أميري (رسمي)</option>
                <option value="'Reem Kufi', sans-serif">كوفي (هندسي)</option>
              </AdminSelect>
            </div>
          )}

          <div>
            <label style={{ display: 'block', marginBottom: '8px', color: '#475569', fontWeight: 'bold' }}>تخصيص الخلفية:</label>
            {allowedFeatures.background && (
              <div style={{ display: 'flex', gap: '10px', marginBottom: '15px', background: '#f8fafc', padding: '10px', borderRadius: '10px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', fontWeight: 'bold', fontSize:'14px' }}>
                  <input type="radio" name="bgType" value="color" checked={bgType === 'color'} onChange={() => { setBgType('color'); setBgColor('#f8fafc'); }} /> لون ثابت
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', fontWeight: 'bold', fontSize:'14px', color: '#ea580c' }}>
                  <input type="radio" name="bgType" value="static_gradient" checked={bgType === 'static_gradient'} onChange={() => { setBgType('static_gradient'); setBgColor('linear-gradient(to bottom, #000000 0%, #450000 50%, #8b0000 100%)'); }} /> تدرجات ثابتة
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer', fontWeight: 'bold', fontSize:'14px', color: '#dc2626' }}>
                  <input type="radio" name="bgType" value="animated_color" checked={bgType === 'animated_color'} onChange={() => { setBgType('animated_color'); setBgColor('sky'); }} /> ألوان متحركة
                </label>
              </div>
            )}

            {bgType === 'color' && (
              <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} style={{ width: '100%', height: '50px', borderRadius: '10px', border: 'none', cursor: 'pointer' }} />
            )}
            
            {/* 🆕 التدرجات الثابتة (النار الداكنة وغيرها) */}
            {bgType === 'static_gradient' && (
              <AdminSelect value={bgColor} onChange={(e) => setBgColor(e.target.value)} style={{ width: '100%', padding: '12px', borderRadius: '10px', border: '2px solid #e2e8f0', fontSize: '16px' }}>
                <option value="linear-gradient(to bottom, #000000 0%, #3b0000 50%, #8b0000 100%)">نار داكنة (أسود إلى أحمر) 🔥</option>
                <option value="linear-gradient(to bottom, #0f172a 0%, #334155 100%)">رمادي داكن كلاسيكي 🌑</option>
                <option value="linear-gradient(to bottom, #1e3a8a 0%, #3b82f6 100%)">أزرق محيطي 🌊</option>
                <option value="linear-gradient(to bottom, #fdfbfb 0%, #ebedee 100%)">أبيض ملكي 🤍</option>
              </AdminSelect>
            )}

            {bgType === 'animated_color' && (
              <AdminSelect value={bgColor} onChange={(e) => setBgColor(e.target.value)} style={{ width: '100%', padding: '12px', borderRadius: '10px', border: '2px solid #e2e8f0', fontSize: '16px' }}>
                <option value="sky">سماء صافية ☁️</option>
                <option value="calm_fire">نار هادئة 🔥</option>
                <option value="strong_fire">جحيم (نار قوية مظلمة) ☄️</option>
                <option value="linear-gradient(to right, #43e97b 0%, #38f9d7 100%)">أخضر نيون 🟢</option>
                <option value="linear-gradient(to top, #30cfd0 0%, #330867 100%)">ليلة بنفسجية 🌌</option>
              </AdminSelect>
            )}
          </div>
        </div>

        {allowedFeatures.youtube && (
          <div style={{ background: '#fff1f2', padding: '25px', borderRadius: '16px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)', border: '1px solid #ffe4e6' }}>
            <h3 style={{ margin: '0 0 15px 0', color: '#be123c' }}>🎵 الموسيقى بالخلفية</h3>
            <div style={{ marginBottom: '15px' }}>
              <input type="url" value={youtubeUrl} onChange={(e) => setYoutubeUrl(e.target.value)} placeholder="ضع رابط فيديو اليوتيوب هنا..." style={{ width: '100%', padding: '15px', borderRadius: '10px', border: '2px solid #fda4af', boxSizing: 'border-box', direction: 'ltr' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '14px', color: '#9f1239', marginBottom: '5px', fontWeight: 'bold' }}>ثانية البدء (تخطي المقدمة)</label>
              <input type="number" min="0" value={youtubeStartTime} onChange={(e) => setYoutubeStartTime(Number(e.target.value))} style={{ width: '100%', maxWidth: '150px', padding: '12px', borderRadius: '10px', border: '2px solid #fda4af', boxSizing: 'border-box' }} />
            </div>
          </div>
        )}

        <button type="submit" disabled={saving} style={{ background: '#10b981', color: '#fff', padding: '18px', borderRadius: '16px', border: 'none', fontWeight: '900', fontSize: '20px', cursor: saving ? 'not-allowed' : 'pointer', boxShadow: '0 10px 20px rgba(16, 185, 129, 0.3)' }}>
          {saving ? 'جاري الحفظ...' : 'حفظ ونشر التحديثات 🚀'}
        </button>
      </form>

      {success && (
        <div style={{ marginTop: '30px', background: '#f0fdf4', padding: '25px', borderRadius: '16px', border: '2px dashed #22c55e', textAlign: 'center' }}>
          <h3 style={{ color: '#15803d', margin: '0 0 10px 0', fontSize: '22px' }}>تم الحفظ بنجاح! 🎉</h3>
          <p style={{ color: '#166534', marginBottom: '20px' }}>شارك هذا الرابط مع من تحب:</p>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input type="text" readOnly value={finalLink} style={{ flexGrow: 1, padding: '15px', borderRadius: '10px', border: '1px solid #86efac', direction: 'ltr', background: '#ffffff', color: '#0f172a', outline: 'none', fontWeight: 'bold' }} onClick={(e) => (e.target as HTMLInputElement).select()} />
            <button onClick={() => { navigator.clipboard.writeText(finalLink); alert("تم النسخ!"); }} style={{ background: '#10b981', color: '#fff', border: 'none', borderRadius: '10px', padding: '15px 25px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px' }}>نسخ</button>
          </div>
          <a href={finalLink} target="_blank" rel="noreferrer" style={{ display: 'inline-block', marginTop: '20px', color: '#fff', background: '#3b82f6', padding: '12px 24px', borderRadius: '10px', textDecoration: 'none', fontWeight: 'bold', boxShadow: '0 4px 12px rgba(59, 130, 246, 0.3)' }}>
            معاينة الصفحة 👁️
          </a>
        </div>
      )}
    </div>
  );
}
