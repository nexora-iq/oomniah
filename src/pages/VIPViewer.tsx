import {OfficialContactLink} from "../website-cms/SocialLinks";
import {useEffect,useRef,useState} from 'react';
import RecipientOpening from '../theme-runtime/RecipientOpening';
import {useRecipientHost} from '../theme-runtime/recipientHost';
import {loadPublicModule} from '../theme-runtime/publicModules';
import { useParams } from 'react-router-dom';
import { supabase } from '../supabase';
import { SECURITY_RPC_V1 } from '../security/client';
import { FaInstagram, FaMagic, FaGlobe } from 'react-icons/fa';
import WebsiteStatus,{type WebsiteIssue} from './oomniah/WebsiteStatus';
const logoImg='/brand/v1/wordmark-red.svg';

const getYouTubeId = (url: string) => {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
};

export default function VIPViewer() {
  const { id } = useParams();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<WebsiteIssue>();
  const [attempt,setAttempt]=useState(0);
  const [pageData, setPageData] = useState<any>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(undefined);
    const fetchPage = async () => {
      try {
      const { data, error: fetchError } = SECURITY_RPC_V1
        ? await supabase.rpc('oomniah_read_vip_v1', { p_id: id })
        : await supabase.from('user_pages').select('content, status').eq('id', id).single();
      if (fetchError && fetchError.code!=='PGRST116') throw new Error('VIP_READ');
        if (!data) {if(alive)setError('missing');return;}
        if (data.status !== 'active') {if(alive)setError('blocked');return;}
        if (alive) setPageData(data.content);
      } catch {
        if (alive) setError('load');
      } finally {
        if (alive) setLoading(false);
      }
    };
    if (id) void fetchPage();
    return () => {alive = false;};
  }, [id,attempt]);

  if (loading) return <RecipientOpening/>;
  if (error || !pageData) return <WebsiteStatus issue={error??'missing'} retry={error==='load'?()=>setAttempt(value=>value+1):undefined}/>;
  return <VipReception key={id} pageData={pageData}/>;
}

function VipReception({pageData}: {pageData:any}) {
  const songHost = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  // User pages are validated above and carry no first-open duration.
  const entry = useRecipientHost({recipient:'',gender:'',activate:async()=>{}});
  const {attempt,portFor} = entry;
  const { message, fontFamily, background, youtube, hideFooter } = pageData;
  const videoId = getYouTubeId(youtube?.url);
  const isAnimatedBg = background?.type === 'animated_color';
  const isStaticGradient = background?.type === 'static_gradient';
  const bgValue = background?.value;

  const isStrongFire = isAnimatedBg && bgValue === 'strong_fire';
  const isDarkStaticFire = isStaticGradient && bgValue.includes('#8b0000'); 

  useEffect(() => {
    const abort = new AbortController();
    const port = portFor(abort.signal);
    let dispose: (() => void) | undefined;
    void (async () => {
      if (videoId) {
        const media = await loadPublicModule('/theme-runtime/runtime.js');
        if (abort.signal.aborted) return;
        const controller = media.createAudioController('https://www.youtube.com/watch?v='+videoId,
          Number(youtube?.startTime)||0, () => {}, {youtubeContainer:songHost.current});
        dispose = () => controller.dispose();
        port?.attachAudio(controller);
      }
      port?.ready(undefined, () => scene.current?.focus({preventScroll:true}));
    })().catch(() => port?.fail('audio'));
    return () => {abort.abort();dispose?.();};
  }, [attempt,portFor,videoId,youtube?.startTime]);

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

  const gated = entry.phase !== 'open', revealing = entry.phase === 'revealing';
  return <>
    <div ref={songHost} style={{position:'fixed',width:1,height:1,overflow:'hidden',opacity:0,pointerEvents:'none'}} aria-hidden="true"/>
    <RecipientOpening phase={entry.phase} progress={entry.progress} error={entry.error} onOpen={entry.open} onRetry={entry.retry} onReveal={entry.reveal}/>
    {(!gated || revealing) && <div ref={scene} tabIndex={-1} inert={gated} aria-hidden={gated || undefined} style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', direction: 'rtl', ...backgroundStyle, overflowX: 'hidden' }}>
      <style>{animationCSS}</style>
      <style>{`
        @keyframes floatText {
          0% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
          100% { transform: translateY(0px); }
        }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>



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
            <OfficialContactLink style={{ display: 'flex', alignItems: 'center', gap: '5px', background: isDarkTheme ? 'rgba(255,255,255,0.1)' : '#ffffff', color: isDarkTheme ? '#fca5a5' : '#dc2626', textDecoration: 'none', padding: '6px 12px', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', border: isDarkTheme ? '1px solid rgba(220,38,38,0.3)' : '1px solid #fecaca', boxShadow: isDarkTheme ? 'none' : '0 2px 4px rgba(0,0,0,0.02)' }}>
              <FaInstagram /> تواصل معنا
            </OfficialContactLink>
            <a href="/" style={{ display: 'flex', alignItems: 'center', gap: '5px', background: isDarkTheme ? 'rgba(255,255,255,0.1)' : '#ffffff', color: isDarkTheme ? '#cbd5e1' : '#334155', textDecoration: 'none', padding: '6px 12px', borderRadius: '8px', fontWeight: 'bold', fontSize: '12px', border: isDarkTheme ? '1px solid rgba(255,255,255,0.1)' : '1px solid #e2e8f0', boxShadow: isDarkTheme ? 'none' : '0 2px 4px rgba(0,0,0,0.02)' }}>
              <FaGlobe /> الموقع
            </a>
          </div>
          
          <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: isDarkTheme ? '#94a3b8' : '#64748b', fontWeight: 'bold' }}>
            جميع الحقوق محفوظة منصة أمنية 2026 &copy;
          </p>
        </div>
      )}

    </div>}
  </>;
}
