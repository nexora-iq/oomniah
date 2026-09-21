import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabase';
import logoImg from '../../assets/oomniah-logo.png';

export default function VIPLinkGenerator() {
  const [loading, setLoading] = useState(false);
  const [generatedLink, setGeneratedLink] = useState('');
  
  // خيارات إنشاء الرابط
  const [isFree, setIsFree] = useState(false);
  const [hideFooter, setHideFooter] = useState(false);
  const [features, setFeatures] = useState({ font: true, background: true, youtube: true });

  // 📊 الإحصائيات والإعدادات
  const [stats, setStats] = useState({ totalPages: 0, freePages: 0, vipPages: 0 });
  const [settings, setSettings] = useState({ enabled: true, message: '' });
  
  // 🗂️ سجل الروابط
  const [allPages, setAllPages] = useState<any[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const toggleFeature = (key: keyof typeof features) => {
    setFeatures({ ...features, [key]: !features[key] });
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const fetchAdminData = async () => {
    setLoadingData(true);
    
    // 1. جلب إحصائيات الروابط
    const { count: total } = await supabase.from('user_pages').select('*', { count: 'exact', head: true });
    const { count: free } = await supabase.from('user_pages').select('*', { count: 'exact', head: true }).eq('is_premium', false);
    const { count: vip } = await supabase.from('user_pages').select('*', { count: 'exact', head: true }).eq('is_premium', true);
    setStats({ totalPages: total || 0, freePages: free || 0, vipPages: vip || 0 });

    // 2. جلب إعدادات المنصة
    const { data: settingsData } = await supabase.from('platform_settings').select('*').eq('id', 1).single();
    if (settingsData) {
      setSettings({ enabled: settingsData.free_links_enabled, message: settingsData.disabled_message });
    }

    // 3. جلب كل الروابط (أحدث شيء بالبداية)
    const { data: pagesData } = await supabase.from('user_pages').select('*').order('created_at', { ascending: false });
    if (pagesData) setAllPages(pagesData);

    setLoadingData(false);
  };

  // 🔴 إيقاف أو تفعيل خدمة المجاني للكل
  const toggleFreeLinksService = async () => {
    const newStatus = !settings.enabled;
    const { error } = await supabase.from('platform_settings').update({ free_links_enabled: newStatus, disabled_message: settings.message }).eq('id', 1);
    if (!error) {
      setSettings({ ...settings, enabled: newStatus });
      alert('تم تحديث حالة الروابط المجانية للزوار بنجاح!');
    }
  };

  // 🔴 إيقاف أو تفعيل رابط محدد
  const togglePageStatus = async (pageId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'disabled' : 'active';
    const { error } = await supabase.from('user_pages').update({ status: newStatus }).eq('id', pageId);
    
    if (!error) {
      // تحديث القائمة محلياً بدون إعادة تحميل الصفحة
      setAllPages(allPages.map(page => page.id === pageId ? { ...page, status: newStatus } : page));
    } else {
      alert("حدث خطأ أثناء تغيير حالة الرابط.");
    }
  };

  // 🛠️ توليد رابط جديد للزبون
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
            content: { message: '', fontFamily: 'Tajawal', background: { type: 'color', value: '#f8fafc' }, youtube: { url: '', startTime: 0 }, hideFooter: hideFooter }
          }
        ]);

      if (pageError) throw pageError;

      const editLink = `${window.location.origin}/vip-setup?token=${accessToken}`;
      setGeneratedLink(editLink);
      
      // تحديث الجدول فوراً بعد إنشاء الرابط
      fetchAdminData();

    } catch (error: any) {
      alert("حدث خطأ أثناء توليد الرابط: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // دالة لتنسيق التاريخ والوقت
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('ar-IQ', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div style={{ background: '#ffffff', padding: '24px', borderRadius: '16px', border: '1px solid #e2e8f0', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', direction: 'rtl', fontFamily: 'Tajawal' }}>
      
      {/* 📊 القسم الأول: الإحصائيات والتحكم بالخدمة المجانية */}
      {!loadingData && (
        <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '12px', marginBottom: '25px', border: '1px solid #cbd5e1' }}>
          <h4 style={{ margin: '0 0 15px 0', color: '#0f172a', fontSize: '18px' }}>📊 إحصائيات المنصة والتحكم العام</h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '15px', marginBottom: '20px' }}>
            <div style={{ background: '#fff', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
              <span style={{ fontSize: '14px', color: '#64748b', display: 'block', fontWeight: 'bold' }}>إجمالي الروابط</span>
              <strong style={{ fontSize: '24px', color: '#0f172a' }}>{stats.totalPages}</strong>
            </div>
            <div style={{ background: '#fff', padding: '15px', borderRadius: '8px', border: '1px solid #fecaca', textAlign: 'center' }}>
              <span style={{ fontSize: '14px', color: '#dc2626', display: 'block', fontWeight: 'bold' }}>روابط الـ VIP</span>
              <strong style={{ fontSize: '24px', color: '#dc2626' }}>{stats.vipPages}</strong>
            </div>
            <div style={{ background: '#fff', padding: '15px', borderRadius: '8px', border: '1px solid #bbf7d0', textAlign: 'center' }}>
              <span style={{ fontSize: '14px', color: '#166534', display: 'block', fontWeight: 'bold' }}>الروابط المجانية</span>
              <strong style={{ fontSize: '24px', color: '#15803d' }}>{stats.freePages}</strong>
            </div>
          </div>

          <div style={{ background: '#fff', padding: '15px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <label style={{ display: 'block', fontSize: '14px', fontWeight: 'bold', marginBottom: '10px', color: '#334155' }}>رسالة التوقف للزوار (عند إيقاف المجاني):</label>
            <input 
              type="text" value={settings.message} onChange={(e) => setSettings({ ...settings, message: e.target.value })}
              style={{ width: '100%', padding: '12px', borderRadius: '6px', border: '1px solid #cbd5e1', marginBottom: '15px', boxSizing: 'border-box', outline: 'none' }}
            />
            <button onClick={toggleFreeLinksService} style={{ background: settings.enabled ? '#dc2626' : '#10b981', color: '#fff', border: 'none', padding: '12px 15px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer', width: '100%', fontSize: '16px' }}>
              {settings.enabled ? 'إيقاف الإنشاء المجاني للزوار 🛑' : 'تفعيل الإنشاء المجاني ✅'}
            </button>
          </div>
        </div>
      )}

      <hr style={{ border: 'none', borderTop: '2px dashed #e2e8f0', margin: '30px 0' }} />

      {/* 💎 القسم الثاني: إنشاء رابط VIP جديد */}
      <div style={{ marginBottom: '40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
          <img src={logoImg} alt="أمنية" style={{ width: '40px', height: '40px', objectFit: 'contain' }} />
          <h3 style={{ color: '#0f172a', margin: 0, fontSize: '22px', fontWeight: '900' }}>إنشاء رابط VIP جديد للزبون</h3>
        </div>
        
        <div style={{ background: '#f1f5f9', padding: '20px', borderRadius: '12px', marginBottom: '20px', border: '1px solid #cbd5e1' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', paddingBottom: '15px', borderBottom: '1px solid #e2e8f0' }}>
            <div>
              <strong style={{ display: 'block', color: '#0f172a' }}>سعر الرابط:</strong>
              <span style={{ color: isFree ? '#22c55e' : '#dc2626', fontWeight: 'bold' }}>{isFree ? 'مجاني (للسوبر أدمن)' : '25,000 د.ع'}</span>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', background: isFree ? '#dcfce7' : '#e2e8f0', padding: '8px 12px', borderRadius: '8px' }}>
              <input type="checkbox" checked={isFree} onChange={() => setIsFree(!isFree)} style={{ width: '18px', height: '18px' }} />
              جعل الرابط مجاني
            </label>
          </div>

          <strong style={{ display: 'block', marginBottom: '10px', color: '#0f172a' }}>الميزات والصلاحيات للزبون:</strong>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', color: '#334155', fontWeight: 'bold' }}><input type="checkbox" checked={features.font} onChange={() => toggleFeature('font')} style={{ width: '18px', height: '18px' }} /> تغيير الخطوط (الخط المزخرف)</label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', color: '#334155', fontWeight: 'bold' }}><input type="checkbox" checked={features.background} onChange={() => toggleFeature('background')} style={{ width: '18px', height: '18px' }} /> الخلفيات المتطورة (تدرجات ونار)</label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', color: '#334155', fontWeight: 'bold' }}><input type="checkbox" checked={features.youtube} onChange={() => toggleFeature('youtube')} style={{ width: '18px', height: '18px' }} /> إضافة موسيقى يوتيوب</label>
            <div style={{ borderTop: '1px dashed #cbd5e1', margin: '5px 0' }}></div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', color: '#be123c', fontWeight: '900' }}><input type="checkbox" checked={hideFooter} onChange={() => setHideFooter(!hideFooter)} style={{ width: '18px', height: '18px' }} /> إخفاء حقوق أمنية (الفوتر)</label>
          </div>
        </div>
        
        <button onClick={generateVIPPage} disabled={loading} style={{ background: '#dc2626', color: '#fff', padding: '14px 24px', borderRadius: '10px', border: 'none', fontWeight: 'bold', cursor: loading ? 'not-allowed' : 'pointer', fontSize: '18px', width: '100%', opacity: loading ? 0.7 : 1, transition: 'all 0.3s' }}>
          {loading ? 'جاري التوليد...' : 'توليد الرابط'}
        </button>

        {generatedLink && (
          <div style={{ marginTop: '25px', background: '#f0fdf4', padding: '20px', borderRadius: '12px', border: '2px dashed #22c55e' }}>
            <p style={{ color: '#15803d', fontWeight: 'bold', margin: '0 0 12px 0', fontSize: '18px' }}>✅ تم التوليد بنجاح!</p>
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <input type="text" readOnly value={generatedLink} style={{ flexGrow: 1, padding: '15px', borderRadius: '8px', border: '1px solid #86efac', direction: 'ltr', background: '#ffffff', color: '#0f172a', outline: 'none', fontWeight: 'bold' }} onClick={(e) => (e.target as HTMLInputElement).select()} />
              <button onClick={() => { navigator.clipboard.writeText(generatedLink); alert("تم نسخ الرابط!"); }} style={{ background: '#22c55e', color: '#fff', border: 'none', borderRadius: '8px', padding: '15px 25px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px' }}>نسخ</button>
            </div>
          </div>
        )}
      </div>

      <hr style={{ border: 'none', borderTop: '2px dashed #e2e8f0', margin: '30px 0' }} />

      {/* 🗂️ القسم الثالث: سجل إدارة الروابط */}
      <div>
        <h3 style={{ color: '#0f172a', margin: '0 0 20px 0', fontSize: '20px', fontWeight: '900' }}>🗂️ سجل الروابط (أحدث الروابط أولاً)</h3>
        
        {loadingData ? (
          <p style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>جاري تحميل الروابط...</p>
        ) : (
          <div style={{ overflowX: 'auto', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'right' }}>
              <thead style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                <tr>
                  <th style={{ padding: '12px', color: '#334155', fontWeight: 'bold' }}>تاريخ الإنشاء</th>
                  <th style={{ padding: '12px', color: '#334155', fontWeight: 'bold' }}>النوع</th>
                  <th style={{ padding: '12px', color: '#334155', fontWeight: 'bold' }}>الحالة</th>
                  <th style={{ padding: '12px', color: '#334155', fontWeight: 'bold', textAlign: 'center' }}>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {allPages.map((page) => (
                  <tr key={page.id} style={{ borderBottom: '1px solid #f1f5f9', background: page.status === 'active' ? '#fff' : '#fef2f2' }}>
                    <td style={{ padding: '12px', color: '#475569', fontSize: '14px' }} dir="ltr">{formatDate(page.created_at)}</td>
                    <td style={{ padding: '12px' }}>
                      {page.is_premium ? (
                        <span style={{ background: '#fecaca', color: '#dc2626', padding: '4px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold' }}>VIP</span>
                      ) : (
                        <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '4px 10px', borderRadius: '20px', fontSize: '12px', fontWeight: 'bold' }}>مجاني</span>
                      )}
                    </td>
                    <td style={{ padding: '12px' }}>
                      <span style={{ color: page.status === 'active' ? '#16a34a' : '#dc2626', fontWeight: 'bold', fontSize: '13px' }}>
                        {page.status === 'active' ? 'نشط' : 'متوقف'}
                      </span>
                    </td>
                    <td style={{ padding: '12px', display: 'flex', gap: '8px', justifyContent: 'center' }}>
                      {/* زر فتح الرابط */}
                      <a href={`/vip/${page.id}`} target="_blank" rel="noreferrer" style={{ background: '#f1f5f9', color: '#3b82f6', textDecoration: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '13px', fontWeight: 'bold', border: '1px solid #cbd5e1' }}>
                        فتح 👁️
                      </a>
                      
                      {/* زر الإيقاف والتشغيل */}
                      <button onClick={() => togglePageStatus(page.id, page.status)} style={{ background: page.status === 'active' ? '#dc2626' : '#10b981', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '6px', fontSize: '13px', fontWeight: 'bold', cursor: 'pointer' }}>
                        {page.status === 'active' ? 'إيقاف 🛑' : 'تفعيل ✅'}
                      </button>
                    </td>
                  </tr>
                ))}
                {allPages.length === 0 && (
                  <tr><td colSpan={4} style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>لا توجد روابط حالياً.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}