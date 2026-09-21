import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../supabase';

export default function SetupPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  
  const [pageData, setPageData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // حقول الإدخال (كمثال لصفحة الرسالة البسيطة)
  const [messageTitle, setMessageTitle] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [bgColor, setBgColor] = useState('#f8fafc');

  useEffect(() => {
    const fetchPageData = async () => {
      if (!token) {
        setError('الرابط غير صالح أو مفقود.');
        setLoading(false);
        return;
      }

      // البحث عن الرابط في القاعدة
      const { data, error } = await supabase
        .from('user_pages')
        .select('*')
        .eq('setup_token', token)
        .single();

      if (error || !data) {
        setError('هذا الرابط غير موجود.');
      } else if (data.status === 'active') {
        setError('عذراً، تم استخدام هذا الرابط مسبقاً وإنشاء الصفحة.');
      } else {
        setPageData(data); // الرابط صالح وينتظر الإعداد
      }
      setLoading(false);
    };

    fetchPageData();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const newContent = {
      title: messageTitle,
      body: messageBody,
      backgroundColor: bgColor
    };

    // تحديث القاعدة: تحويل الحالة إلى active وحفظ البيانات
    const { error } = await supabase
      .from('user_pages')
      .update({ 
        status: 'active', 
        content: newContent 
      })
      .eq('setup_token', token);

    if (error) {
      setError('حدث خطأ أثناء الحفظ. حاول مرة أخرى.');
      setLoading(false);
    } else {
      setSuccess(true);
      setLoading(false);
    }
  };

  if (loading) return <div style={{ textAlign: 'center', padding: '50px', direction: 'rtl' }}>جاري التحميل...</div>;
  if (error) return <div style={{ textAlign: 'center', padding: '50px', color: 'red', direction: 'rtl' }}>{error}</div>;

  // شاشة النجاح بعد النشر
  if (success) {
    return (
      <div style={{ textAlign: 'center', padding: '50px', direction: 'rtl', fontFamily: 'Tajawal, sans-serif' }}>
        <h2 style={{ color: '#22c55e' }}>تم إنشاء صفحتك بنجاح! 🎉</h2>
        <p>رابط صفحتك للمشاركة:</p>
        <a href={`/p/${pageData.id}`} style={{ fontWeight: 'bold', color: '#3b82f6' }}>
          {window.location.origin}/p/{pageData.id}
        </a>
        
        <div style={{ marginTop: '30px', padding: '20px', background: '#fffbeb', border: '1px solid #f59e0b', borderRadius: '12px' }}>
          <p style={{ color: '#d97706', fontWeight: 'bold' }}>⚠️ احتفظ بهذا الرابط السري للتعديل في المستقبل:</p>
          <p style={{ fontSize: '14px', wordBreak: 'break-all' }}>
            {window.location.origin}/edit?token={pageData.edit_token}
          </p>
        </div>
      </div>
    );
  }

  // واجهة الإعداد للزبون
  return (
    <div style={{ padding: '40px 20px', maxWidth: '500px', margin: '0 auto', direction: 'rtl', fontFamily: 'Tajawal, sans-serif' }}>
      <h2>أهلاً بك! جهز صفحتك هسة 🚀</h2>
      <p style={{ color: '#64748b', marginBottom: '30px' }}>
        نوع الصفحة: {pageData.page_type === 'message' ? 'رسالة مخصصة' : pageData.page_type}
        {pageData.is_premium && <span style={{ background: '#fef08a', padding: '2px 8px', borderRadius: '8px', marginRight: '10px' }}>👑 Premium</span>}
      </p>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
        
        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>عنوان الرسالة المحورية:</label>
          <input 
            required 
            value={messageTitle} 
            onChange={(e) => setMessageTitle(e.target.value)} 
            style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', boxSizing: 'border-box' }}
            placeholder="مثال: كل عام وأنت بخير"
          />
        </div>

        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>النص التفصيلي:</label>
          <textarea 
            required 
            value={messageBody} 
            onChange={(e) => setMessageBody(e.target.value)} 
            style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #cbd5e1', minHeight: '100px', boxSizing: 'border-box' }}
            placeholder="اكتب رسالتك هنا..."
          />
        </div>

        <div>
          <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '5px' }}>لون الخلفية (النسخة المجانية مسموح لون ثابت فقط):</label>
          <input 
            type="color" 
            value={bgColor} 
            onChange={(e) => setBgColor(e.target.value)} 
            style={{ width: '100%', height: '50px', borderRadius: '8px', border: 'none', cursor: 'pointer' }}
          />
        </div>

        <button type="submit" style={{ background: '#dc2626', color: '#fff', padding: '15px', borderRadius: '12px', border: 'none', fontWeight: 'bold', fontSize: '16px', marginTop: '10px', cursor: 'pointer' }}>
          نشر الصفحة وتوليد الرابط ✨
        </button>
      </form>
    </div>
  );
}