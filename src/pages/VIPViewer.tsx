import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../supabase';
import { FaHeart, FaInstagram, FaMagic, FaGlobe } from 'react-icons/fa';
import logoImg from '../assets/oomniah-logo.png';

const getYouTubeId = (url: string) => {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
};

export default function VIPViewer() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pageData, setPageData] = useState<any>(null);
  const [isOpened, setIsOpened] = useState(false);

  useEffect(() => {
    const fetchPage = async () => {
      try {
      const { data, error: fetchError } = await supabase.from('user_pages').select('content, status').eq('id', id).single();
if (fetchError || !data) throw new Error('الصفحة غير موجودة');
        if (data.status !== 'active') throw new Error('هذه الصفحة غير مفعلة حالياً');
        setPageData(data.content);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    if (id) fetchPage();
  }, [id]);

  if (loading) return <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#fff', fontFamily: 'Tajawal' }}>جاري التحميل...</div>;
  if (error) return <div style={{ height: '100vh', display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#fff', color: '#ef4444', fontFamily: 'Tajawal', fontWeight: 'bold' }}>{error}</div>;

  const { message, fontFamily, background, youtube, hideFooter } = pageData;
  const videoId = getYouTubeId(youtube?.url);
  const isAnimatedBg = background?.type === 'animated_color';
  const isStaticGradient = background?.type === 'static_gradient';
  const bgValue = background?.value;

  const isStrongFire = isAnimatedBg && bgValue === 'strong_fire';
  const isDarkStaticFire = isStaticGradient && bgValue.includes('#8b0000'); 

  if (!isOpened) {
    return (
      <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', background: '#ffffff', fontFamily: 'Tajawal' }}>
        <style>{`
          @keyframes pulseHeart {
            0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.4); }
            70% { transform: scale(1.15); box-shadow: 0 0 0 20px rgba(220, 38, 38, 0); }
            100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(220, 38, 38, 0); }
          }
        `}</style>
        <button 
          onClick={() => setIsOpened(true)}
          style={{ background: '#dc2626', color: '#fff', border: 'none', width: '100px', height: '100px', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', cursor: 'pointer', animation: 'pulseHeart 1.5s infinite' }}
        >
          <FaHeart size={40} />
        </button>
        <p style={{ marginTop: '20px', color: '#64748b', fontWeight: 'bold', fontSize: '18px' }}>اضغط لفتح الرسالة</p>
      </div>
    );
  }

  // 🎨 ضبط الخلفيات
  let backgroundStyle = { backgroundColor: bgValue || '#f8fafc' };
  let animationCSS = '';

  if (isStaticGradient) {
    backgroundStyle = { background: bgValue } as any;
  } else if (isAnimatedBg) {
    if (bgValue === 'sky') backgroundStyle = { background: 'linear-gradient(120deg, #a1c4fd 0%, #c2e9fb 100%)', backgroundSize: '400% 400%', animation: 'gradAnim 10s ease infinite' } as any;
    else if (bgValue === 'calm_fire') backgroundStyle = { background: 'linear-gradient(45deg, #ff0844 0%, #ffb199 100%)', backgroundSize: '400% 400%', animation: 'gradAnim 6s ease infinite' } as any;
    else if (bgValue === 'strong_fire') {
      backgroundStyle = { background: 'linear-gradient(0deg, #000000 0%, #450000 40%, #ff4500 100%)', backgroundSize: '100% 400%', animation: 'fireAnim 3s ease infinite alternate' } as any;
      animationCSS = `@keyframes fireAnim { 0% { background-position: 0% 100%; } 100% { background-position: 0% 0%; } }`;
    }
    else backgroundStyle = { background: bgValue, backgroundSize: '400% 400%', animation: 'gradAnim 10s ease infinite' } as any;
    
    animationCSS += ` @keyframes gradAnim { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }`;
  }

  const isDarkTheme = isStrongFire || isDarkStaticFire;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', direction: 'rtl', ...backgroundStyle, overflowX: 'hidden' }}>
      <style>{animationCSS}</style>
      <style>{`
        @keyframes floatText {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
          100% { transform: translateY(0px); }
        }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>

      {videoId && (
        <iframe width="0" height="0" src={`https://www.youtube.com/embed/${videoId}?autoplay=1&controls=0&showinfo=0&autohide=1&loop=1&playlist=${videoId}&start=${youtube?.startTime || 0}`} title="Background Music" frameBorder="0" allow="autoplay" style={{ display: 'none' }} />
      )}

      <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '20px', animation: 'fadeIn 2s ease-out forwards' }}>
        <p style={{
          fontFamily: fontFamily,
          fontSize: '32px',
          lineHeight: '1.8',
          color: isStrongFire ? '#ffebd6' : isDarkStaticFire ? '#fecaca' : '#ffffff', 
          margin: 0,
          whiteSpace: 'pre-wrap',
          textAlign: 'center',
          animation: 'floatText 4s ease-in-out infinite',
          textShadow: isStrongFire || isDarkStaticFire
            ? '0 0 10px #ff4500, 0 0 20px #ff0000, 0 5px 15px #000000' 
            : '0px 10px 20px rgba(0,0,0,0.8), 0px 0px 10px rgba(255,255,255,0.3)', 
          maxWidth: '800px',
          fontWeight: 'bold'
        }}>
          {message}
        </p>
      </div>

      {/* 🆕 الفوتر باللون الرصاصي الأنيق */}
      {!hideFooter && (
        <div style={{ 
          background: isDarkTheme ? 'rgba(0,0,0,0.8)' : 'rgba(238, 242, 246, 0.95)', // 🎨 رصاصي فاتح للثيم العادي
          backdropFilter: 'blur(8px)', 
          borderTop: isDarkTheme ? '1px solid rgba(220, 38, 38, 0.3)' : '1px solid #cbd5e1', // خط رصاصي أطوخ
          padding: '10px 15px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px'
        }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <img src={logoImg} alt="أمنية" style={{ width: '22px', height: '22px', objectFit: 'contain' }} />
            <p style={{ margin: 0, color: isDarkTheme ? '#fb923c' : '#334155', fontSize: '13px', fontWeight: 'bold' }}>
              تم بواسطة منصة أمنية للمواقع ✨
            </p>
          </div>
          
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <a href="/create-message" style={{ display: 'flex', alignItems: 'center', gap: '5px', background: '#dc2626', color: '#fff', textDecoration: 'none', padding: '6px 12px', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', boxShadow: '0 2px 4px rgba(220,38,38,0.2)' }}>
              <FaMagic /> انشئ عبارتك مجاناً
            </a>
            {/* 🎨 خلفية الأزرار صارت بيضاء حتى تبرز فوك الرصاصي */}
            <a href="https://www.instagram.com/oomnia.1/" target="_blank" rel="noreferrer" style={{ display: 'flex', alignItems: 'center', gap: '5px', background: isDarkTheme ? 'rgba(255,255,255,0.1)' : '#ffffff', color: isDarkTheme ? '#fca5a5' : '#dc2626', textDecoration: 'none', padding: '6px 12px', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', border: isDarkTheme ? '1px solid rgba(220,38,38,0.3)' : '1px solid #fecaca', boxShadow: isDarkTheme ? 'none' : '0 2px 4px rgba(0,0,0,0.02)' }}>
              <FaInstagram /> انستغرام
            </a>
            <a href="/" style={{ display: 'flex', alignItems: 'center', gap: '5px', background: isDarkTheme ? 'rgba(255,255,255,0.1)' : '#ffffff', color: isDarkTheme ? '#cbd5e1' : '#334155', textDecoration: 'none', padding: '6px 12px', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', border: isDarkTheme ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0', boxShadow: isDarkTheme ? 'none' : '0 2px 4px rgba(0,0,0,0.02)' }}>
              <FaGlobe /> الموقع
            </a>
          </div>
          
          <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: isDarkTheme ? '#94a3b8' : '#64748b', fontWeight: 'bold' }}>
            جميع الحقوق محفوظة منصة أمنية 2026 &copy;
          </p>
        </div>
      )}

    </div>
  );
}