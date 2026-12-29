import './shared/browserAbortSignals'
import { StrictMode, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './brand/identity.css'
import App from './App.tsx'
import {keepInitialBrandLoader} from './brand/initialBrandLoader';
import DisableDevtool from 'disable-devtool';

// 🛡️ تفعيل الحماية الشاملة لكل الموقع
// The isolated First Wish review build uses sample data. The production build
// keeps its existing policy regardless of the URL or browser storage.
const localIntegrationTest = import.meta.env.MODE==='first-wish-review'||import.meta.env.DEV &&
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
  useLayoutEffect(()=>{
    root.dataset.mounted='true';
    document.documentElement.removeAttribute('data-sales-start');
    const url=new URL(location.href);
    if(url.searchParams.has('_boot_retry')){
      url.searchParams.delete('_boot_retry');
      history.replaceState(history.state,'',url);
    }
  },[]);
  return <App/>;
}

createRoot(root).render(
  <StrictMode>
    <MountedApp/>
  </StrictMode>,
)
