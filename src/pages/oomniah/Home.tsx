import React, { useState, useEffect } from 'react';
import { supabase } from '../../supabase';
import { Link } from 'react-router-dom';
import { FaMagic, FaCrown, FaGift, FaArrowLeft } from 'react-icons/fa';

// 🌟 استيراد الأقسام المقسمة (Components)
import StoryAds from './StoryAds';
import HeroFeatures from './HeroFeatures';
import ThemesSection from './ThemesSection'; 
import PricingSteps from './PricingSteps';
import VerifiedPagesSection from './VerifiedPagesSection';
import FAQContact from './FAQContact';

// الذاكرة المؤقتة (Memory Cache) للسرعة
let memoryThemesCache: any[] | null = null;
let memorySettingsCache: string | null = null;
let memoryPagesCache: any[] | null = null;

export default function Home() {
  const [themes, setThemes] = useState<any[]>([]);
  const [verifiedPages, setVerifiedPages] = useState<any[]>([]);
  const [marqueeText, setMarqueeText] = useState('');
  const [isLoadingThemes, setIsLoadingThemes] = useState(true);

  // جلب البيانات من قاعدة البيانات دفعة واحدة
  useEffect(() => {
    const fetchData = async () => {
      try {
        // جلب الثيمات
        if (memoryThemesCache) {
          setThemes(memoryThemesCache);
        } else {
          const { data } = await supabase.from('themes').select('*').eq('status', 'active').order('created_at', { ascending: false });
          if (data) { setThemes(data); memoryThemesCache = data; }
        }
        setIsLoadingThemes(false);

        // جلب البيجات المعتمدة
        if (memoryPagesCache) {
          setVerifiedPages(memoryPagesCache);
        } else {
          const { data } = await supabase.from('verified_pages').select('*').order('created_at', { ascending: false });
          if (data) { setVerifiedPages(data); memoryPagesCache = data; }
        }

        // جلب الشريط المتحرك
        if (memorySettingsCache !== null) {
          setMarqueeText(memorySettingsCache);
        } else {
          const { data } = await supabase.from('settings').select('marquee_text_ar').eq('id', 1).single();
          if (data?.marquee_text_ar) { setMarqueeText(data.marquee_text_ar); memorySettingsCache = data.marquee_text_ar; }
        }
      } catch (err) {
        console.error("خطأ في جلب البيانات:", err);
      }
    };
    fetchData();
  }, []);

  return (
    <div style={{ fontFamily: 'Tajawal, sans-serif', direction: 'rtl', background: '#ffffff', minHeight: '100vh', paddingTop: '80px', userSelect: 'none', overflowX: 'hidden' }}>
      
      {/* الشريط المتحرك (Marquee) */}
      {marqueeText && (
        <div style={{ background: 'rgba(255, 255, 255, 0.85)', padding: '10px 0', borderBottom: '1px solid #fee2e2', overflow: 'hidden', whiteSpace: 'nowrap' }}>
          <div style={{ display: 'inline-block', animation: 'scrollText 20s linear infinite', color: '#ef4444', fontWeight: 'bold', fontSize: '16px' }}>
            {marqueeText}
          </div>
        </div>
      )}

      {/* الأقسام الأساسية للموقع */}
      <HeroFeatures />
      
      <div id="story-ads-section" style={{ padding: '0 5%', marginBottom: '40px' }}>
        <StoryAds />
      </div>

      {/* 🚀 قسم خدمة إنشاء الصفحات (المجانية والمدفوعة) الجديد */}
      <section style={{ padding: '60px 20px', background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', borderTop: '1px solid #e2e8f0', borderBottom: '1px solid #e2e8f0', marginBottom: '40px' }}>
        <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: '40px' }}>
            <span style={{ background: '#fecaca', color: '#dc2626', padding: '6px 16px', borderRadius: '20px', fontWeight: 'bold', fontSize: '14px', marginBottom: '15px', display: 'inline-block' }}>
              خدمة جديدة ✨
            </span>
            <h2 style={{ color: '#0f172a', fontSize: '32px', fontWeight: '900', margin: '0 0 15px 0' }}>
              عبر عن مشاعرك بصفحة <span style={{ color: '#dc2626' }}>مخصصة!</span>
            </h2>
            <p style={{ color: '#64748b', fontSize: '16px', maxWidth: '600px', margin: '0 auto' }}>
              منصة أمنية تقدم لك ميزة إنشاء صفحات إهداء وتهنئة. اختر باقتك المجانية أو الـ VIP، أضف رسالتك، ألوانك، وموسيقاك المفضلة وشاركها فوراً.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '30px' }}>
            
            {/* بطاقة المجاني */}
            <div style={{ background: '#ffffff', padding: '30px', borderRadius: '24px', border: '1px solid #e2e8f0', textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.03)' }}>
              <div style={{ background: '#e2e8f0', width: '60px', height: '60px', borderRadius: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 20px auto', color: '#475569' }}>
                <FaGift size={26} />
              </div>
              <h3 style={{ fontSize: '22px', fontWeight: '900', color: '#0f172a', marginBottom: '10px' }}>الباقة المجانية</h3>
              <p style={{ color: '#475569', lineHeight: '1.6', marginBottom: '25px', fontSize: '15px' }}>
                رسالة سريعة ومباشرة مع اختيار لون ثابت للخلفية. مثالية للتهاني اليومية والسريعة.
              </p>
              <Link to="/create-message" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#f1f5f9', color: '#3b82f6', padding: '12px 24px', borderRadius: '12px', fontWeight: 'bold', textDecoration: 'none', transition: 'background 0.2s' }} onMouseOver={(e) => e.currentTarget.style.background = '#e2e8f0'} onMouseOut={(e) => e.currentTarget.style.background = '#f1f5f9'}>
                أنشئ رسالة مجانية <FaMagic />
              </Link>
            </div>

            {/* بطاقة הVIP */}
            <div style={{ background: '#fff1f2', padding: '30px', borderRadius: '24px', border: '2px solid #fecaca', textAlign: 'center', position: 'relative', boxShadow: '0 15px 35px rgba(220, 38, 38, 0.1)' }}>
              <div style={{ position: 'absolute', top: 0, left: '50%', transform: 'translate(-50%, -50%)', background: '#dc2626', color: '#fff', padding: '6px 16px', borderRadius: '20px', fontWeight: 'bold', fontSize: '13px' }}>
                الأكثر تميزاً 💎
              </div>
              <div style={{ background: '#fecaca', width: '60px', height: '60px', borderRadius: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 20px auto', color: '#dc2626' }}>
                <FaCrown size={26} />
              </div>
              <h3 style={{ fontSize: '22px', fontWeight: '900', color: '#be123c', marginBottom: '10px' }}>باقة الـ VIP</h3>
              <p style={{ color: '#9f1239', lineHeight: '1.6', marginBottom: '25px', fontSize: '15px' }}>
                خلفيات نارية ومتحركة، موسيقى يوتيوب، وخطوط مزخرفة مع رابط دائم للتعديل متى ما شئت.
              </p>
              <Link to="/create-message" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#dc2626', color: '#fff', padding: '12px 24px', borderRadius: '12px', fontWeight: 'bold', textDecoration: 'none', transition: 'transform 0.2s', boxShadow: '0 4px 15px rgba(220, 38, 38, 0.3)' }} onMouseOver={(e) => e.currentTarget.style.transform = 'translateY(-2px)'} onMouseOut={(e) => e.currentTarget.style.transform = 'translateY(0)'}>
                اكتشف ميزات الـ VIP <FaArrowLeft />
              </Link>
            </div>

          </div>
        </div>
      </section>

      <ThemesSection themes={themes} isLoading={isLoadingThemes} />
      
      <PricingSteps />
      
      <VerifiedPagesSection verifiedPages={verifiedPages} />
      
      <FAQContact />

      <style>{`
        @keyframes scrollText { 0% { transform: translateX(100%); } 100% { transform: translateX(-100%); } }
        details > summary::-webkit-details-marker { display: none; }
      `}</style>
    </div>
  );
}