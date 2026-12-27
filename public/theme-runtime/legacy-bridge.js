import {mountTouchHearts} from './touch-hearts.js';
import { mountThemeGallery } from './theme-gallery.js';
import { installMessageScenes } from './message-scenes.js';
import { prepareMessageStyle } from './message-runtime.js';
import { installLegacyAudio } from './legacy-audio.js';
import {giftReplayLabel} from './replay-label.js';
await window.__giftInitialized;
const query = new URLSearchParams(location.search);
const hosted = query.get('gift_hosted') === '1' && parent !== window;
const channel = query.get('gift_channel');
const theme = location.pathname.split('/')[2];
const recipient = query.get('gift_recipient') === '1';
const clock = window.__giftClock;
const effects = new AbortController();
const playButton = document.getElementById('playPauseBtn');
if (playButton && playButton.tagName !== 'BUTTON') {
  playButton.setAttribute('role', 'button'); playButton.tabIndex = 0;
  playButton.setAttribute('aria-label', 'تشغيل أو إيقاف الأغنية');
  playButton.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); playButton.click(); }
  });
}
let ready = false, disposed = false, gallery, messages, images = [], galleryAttempted = false;
const deadline = (promise, ms) => new Promise((resolve, reject) => {
  const id = clock.setTimeout(() => reject(new Error('resource-timeout')), ms);
  Promise.resolve(promise).then(resolve, reject).finally(() => clock.clearTimeout(id));
});
const send = (type, extra = {}) => {
  if (hosted && channel && !disposed) parent.postMessage({ protocol: 'oomniah-theme-v1', channel, type, ...extra }, location.origin);
};
const finalTarget = theme === 'them-1-hello-kitty' ? '#card8 .player-card' : theme === 'them-9-wenter-wendow-final' ? '#musicModal .player-card' : '#musicCard';
const song=installLegacyAudio(document.querySelector(finalTarget),clock,window.__giftGesturePlay);
function showGallery() {
  if (disposed || gallery || galleryAttempted || !window.__giftCanPlay() || !images.length) return;
  const target = document.querySelector(finalTarget);
  if (!target || target.getBoundingClientRect().width === 0 || getComputedStyle(target).visibility === 'hidden') return;
  galleryAttempted = true;
  const root = document.createElement('div'); root.className = 'theme-photo-gallery';
  target.prepend(root);
  gallery = mountThemeGallery(root, images, theme);
  if (!gallery) root.remove();
  else { target.classList.add('has-photo-gallery'); }
}
const observer = new MutationObserver(showGallery);
observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
const legacyEffects = {
  'them-1-hello-kitty': {colors:['#eb679c','#ff9bc4'],shape:'heart'},
  'them-3-mekasa': {colors:['#a83149','#d78b80'],shape:'heart'},
  'them-4-kromi': {colors:['#a360ba','#e0a6f0'],shape:'spark'},
  'them-5-stars': {colors:['#ced6ff','#dec2fe','#fff4bf'],shape:'spark'},
  'them-6-happy-birthday': {colors:['#e993cd','#f4b780','#fbdd94'],shape:'confetti'},
  'them-8-love-me1': {colors:['#f65b9d','#fba0c3'],shape:'heart'},
  'them-9-wenter-wendow-final': {colors:['#d6e6f5','#92b8cf'],shape:'ring'},
};
const effect=legacyEffects[theme];
if(effect)mountTouchHearts(document.body,{...effect,signal:effects.signal,size:[9,18],distance:[22,44]});
const bridge = {
  prime(){if(ready)song.prime();},
  cancel(){song.cancel();},
  open() {
    if (!ready || disposed) return false;
    if (!window.__giftCanPlay()) window.__giftRelease();
    song.start();
    if (recipient) window.oomniahBeginRecipientScene?.();
    showGallery();
    return true;
  },
  dispose() {
    if (disposed) return; disposed = true;effects.abort();song.dispose(); observer.disconnect(); messages?.dispose(); gallery?.dispose(); window.__giftStop?.();
    const audio = window.oomniahLegacyAudio?.(); audio?.localAudio?.pause(); audio?.ytPlayer?.destroy?.();
    document.querySelectorAll('audio,video').forEach(media => media.pause());
  },
};
window.oomniahTheme = bridge;
function restart(event) {
  if (!event.target.closest?.('.btn-restart,.theme-restart')) return;
  event.preventDefault();event.stopImmediatePropagation();
  if(hosted){send('restart');bridge.dispose();}else location.reload();
}
document.addEventListener('click',restart,true);
if(!document.querySelector('.btn-restart')) {
  const button=document.createElement('button');button.type='button';button.className='theme-restart';document.querySelector(finalTarget)?.append(button);
}
for(const button of document.querySelectorAll('button.btn-restart,button.theme-restart'))button.textContent=giftReplayLabel;
window.addEventListener('message', event => {
  if (!hosted || event.source !== parent || event.origin !== location.origin || event.data?.protocol !== 'oomniah-theme-v1' ||
    event.data.channel !== channel || event.data.type !== 'init') return;
  images = Array.isArray(event.data.images) ? event.data.images : [];
  if (!gallery) galleryAttempted = false;
  showGallery();
});
window.addEventListener('pagehide', () => bridge.dispose(), { once: true });
try {
  if (window.__giftInitError) throw new Error('scene-initialization');
  await prepareMessageStyle(document);
  messages = installMessageScenes(theme);
  window.addEventListener('pagehide', () => messages.dispose(), { once:true });
  // The bridge module is deferred: the inline scene scripts and DOM have executed already.
  const visible = [...document.images].filter(image => {
    for (let node = image; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    }
    return true;
  });
  const imagePreparation = Promise.all(visible.map(image => deadline((async () => {
    image.loading = 'eager';
    if (!image.complete) await new Promise((resolve, reject) => { image.addEventListener('load', resolve, { once: true }); image.addEventListener('error', reject, { once: true }); });
    if (!image.naturalWidth) throw new Error('essential-image');
    if (image.decode) await image.decode();
  })(), 12000)));
  const backgrounds = new Set();
  for (const element of document.querySelectorAll('body,body *')) {
    if (!element.getBoundingClientRect().width || !element.getBoundingClientRect().height) continue;
    for (const match of getComputedStyle(element).backgroundImage.matchAll(/url\(["']?(.*?)["']?\)/g)) backgrounds.add(match[1]);
  }
  const backgroundPreparation = Promise.all([...backgrounds].map(url => deadline((async () => {
    const image = new Image(); image.src = url;
    await image.decode();
  })(), 12000)));
  const fontPreparation = deadline(document.fonts?.ready ?? Promise.resolve(), 2500).catch(() => {}); // System font fallback.
  const videos = [...document.querySelectorAll('video')];
  const sceneVideo = document.getElementById(({ 'them-3-mekasa':'mainVideo','them-9-wenter-wendow-final':'bgVideo' })[theme]);
  let videoFallback = false;
  const videoPreparation = Promise.all(videos.map(async video => {
    async function prepareVideo(ms) {
      if(video.readyState>=2)return;
      const listeners=new AbortController();
      try{
        await deadline(new Promise((resolve,reject)=>{
          video.addEventListener('loadeddata',resolve,{once:true,signal:listeners.signal});
          video.addEventListener('error',reject,{once:true,signal:listeners.signal});
          video.preload='auto';video.load();
        }),ms);
      }finally{listeners.abort();}
    }
    if(video===sceneVideo&&window.__giftSceneVideo){
      const original = video.getAttribute('src');
      video.src=window.__giftSceneVideo;
      video.load();
      try{await prepareVideo(5000);return;}
      catch{
        videoFallback=true;
        if(original===null)video.removeAttribute('src');else video.src=original;
        video.load();
      }
    }
    await prepareVideo(12000);
  }));
  await Promise.all([imagePreparation, backgroundPreparation, fontPreparation, videoPreparation]);
  // Song metadata/player readiness is bounded and optional; never download a whole MP3 here.
  let audioWarning = false;
  let polling = true;
  if(!recipient)await deadline(new Promise(resolve => {
    const poll = () => {
      if (disposed || !polling) return resolve();
      const audio = window.oomniahLegacyAudio?.();
      if (!audio || !audio.hasAudio || (audio.localAudio ? audio.localAudio.readyState >= 1 : audio.isAudioLoaded)) return resolve();
      clock.setTimeout(poll, 100);
    }; poll();
  }), 5000).catch(() => { audioWarning = true; });
  polling = false;
  if (!disposed) { ready = true; send('ready', { audioWarning, videoFallback }); }
} catch { send('error'); }
send('boot');
