import { StrictMode, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './brand/identity.css'
import App from './App.tsx'
import {keepInitialBrandLoader} from './brand/initialBrandLoader';
import DisableDevtool from 'disable-devtool';

// 🛡️ تفعيل الحماية الشاملة لكل الموقع
// Explicit local integration mode only. Production builds ALWAYS install protection;
// neither URL parameters nor browser storage can enable this exception.
const localIntegrationTest = import.meta.env.DEV &&
  import.meta.env.VITE_LOCAL_INTEGRATION_TEST === '1' &&
  ['127.0.0.1', 'localhost', '[::1]'].includes(window.location.hostname);

if (!localIntegrationTest) DisableDevtool({
  ondevtoolopen: () => {
    // بمجرد فتح الانسبكت، يمسح الشاشة ويحوله لصفحة فارغة فوراً
    document.body.innerHTML = '';
    window.location.replace('about:blank');
  },
});

const root = document.getElementById('root')!;
keepInitialBrandLoader(root);
function MountedApp(){
  useLayoutEffect(()=>{root.dataset.mounted='true';},[]);
  return <App/>;
}

createRoot(root).render(
  <StrictMode>
    <MountedApp/>
  </StrictMode>,
)
