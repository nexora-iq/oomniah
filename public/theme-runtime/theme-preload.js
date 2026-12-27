// Runs before legacy theme scripts. Keep their original timers dormant until the recipient opens.
(() => {
  const query = new URLSearchParams(location.search);
  const hosted = parent !== window && query.get('gift_hosted') === '1';
  window.__giftCanPlay = () => !hosted || document.documentElement.dataset.themeOpened === 'true';
  const native = {
    setTimeout: window.setTimeout.bind(window), clearTimeout: window.clearTimeout.bind(window),
    setInterval: window.setInterval.bind(window), clearInterval: window.clearInterval.bind(window),
    requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
  };
  window.__giftClock = native;
  // Gift text travels through the validated bridge, never through an oversized iframe URL.
  window.__giftParams = new URLSearchParams(location.search);
  let inputReady = !hosted, initialized = false, resolveInit;
  window.__giftInitialized = new Promise(resolve => { resolveInit = resolve; });
  const initializeScenes = () => {
    if (initialized || !inputReady || document.readyState === 'loading') return;
    initialized = true;
    const failure = () => { window.__giftInitError = true; };
    window.addEventListener('error', failure);
    for (const source of document.querySelectorAll('script[type="application/x-oomniah-scene"]')) {
      const script = document.createElement('script'); script.textContent = source.textContent;
      if (source.nonce) script.nonce = source.nonce;
      source.after(script);
    }
    window.removeEventListener('error', failure); resolveInit();
  };
  const boot = () => {
    if (hosted) parent.postMessage({ protocol:'oomniah-theme-v1',channel:query.get('gift_channel'),type:'boot' },location.origin);
    initializeScenes();
  };
  window.addEventListener('message', event => {
    if (!hosted || initialized || event.source !== parent || event.origin !== location.origin || event.data?.protocol !== 'oomniah-theme-v1' ||
      event.data.channel !== query.get('gift_channel') || event.data.type !== 'init') return;
    for (const [key,value] of Object.entries(event.data.gift ?? {})) if (typeof value === 'string') window.__giftParams.set(key,value);
    if(typeof event.data.video==='string')window.__giftSceneVideo=event.data.video;
    inputReady = true; initializeScenes();
  });
  document.addEventListener('readystatechange', boot);
  boot();
  if (!hosted) return;
  document.documentElement.dataset.themeOpened = 'false';
  const pending = new Map(); let next = -1;
  for (const [start, stop] of [['setTimeout', 'clearTimeout'], ['setInterval', 'clearInterval'], ['requestAnimationFrame', 'cancelAnimationFrame']]) {
    window[start] = (callback, ...args) => {
      if (window.__giftCanPlay()) return native[start](callback, ...args);
      const id = next--; pending.set(id, { start, stop, callback, args }); return id;
    };
    window[stop] = id => {
      const entry = pending.get(id);
      if (entry) { if (entry.real !== undefined) native[entry.stop](entry.real); pending.delete(id); }
      else native[stop](id);
    };
  }
  // Hosted elements can autoplay without calling the JavaScript play method.
  const resumeVideo = new Set();
  const holdVideo = () => {
    for (const media of document.querySelectorAll('audio[autoplay],video[autoplay]')) {
      if (media.tagName === 'VIDEO') resumeVideo.add(media);
      media.autoplay = false;
      media.pause();
    }
  };
  const observer = new MutationObserver(holdVideo);
  observer.observe(document.documentElement, {subtree:true, childList:true});
  window.__giftRelease = () => {
    observer.disconnect();holdVideo();
    document.documentElement.dataset.themeOpened = 'true';
    for (const video of resumeVideo) void video.play().catch(()=>{});
    resumeVideo.clear();
    for (const [id, entry] of pending) {
      entry.real = native[entry.start]((...values) => {
        if (entry.start !== 'setInterval') pending.delete(id);
        if (typeof entry.callback === 'function') entry.callback(...values);
      }, ...entry.args);
    }
  };
  window.__giftStop = () => {
    observer.disconnect();resumeVideo.clear();
    document.documentElement.dataset.themeOpened = 'false';
    for (const entry of pending.values()) if (entry.real !== undefined) native[entry.stop](entry.real);
    pending.clear();
  };
  let notice;
  const clearNotice = () => { notice?.remove(); document.documentElement.removeAttribute('data-ux-audio-warning'); };
  window.__giftAudioRetry = retry => {
    if (!window.__giftCanPlay()) return;
    notice?.remove(); notice = document.createElement('div'); notice.id = 'legacy-media-retry';
    document.documentElement.setAttribute('data-ux-audio-warning','');
    notice.setAttribute('role', 'status');
    notice.style.cssText = 'position:fixed;bottom:12px;left:12px;right:12px;z-index:9999999;padding:12px;background:#fff;color:#9f234b;border:1px solid #efb2c3;border-radius:16px;text-align:center;font:14px system-ui;';
    const message = document.createElement('span'); message.textContent = 'تعذّر بدء الصوت. ';
    const button = document.createElement('button'); button.type = 'button'; button.textContent = 'تشغيل الصوت';
    button.onclick = () => { clearNotice(); retry(); };
    const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='متابعة دون صوت';dismiss.onclick=clearNotice;
    notice.append(message, button,dismiss); document.body.append(notice);
  };
  const play = HTMLMediaElement.prototype.play;
  window.__giftGesturePlay=play;
  HTMLMediaElement.prototype.play = function () {
    if (!window.__giftCanPlay()) return Promise.reject(new DOMException('Open the gift first', 'NotAllowedError'));
    const attempt = play.call(this);
    attempt?.then(clearNotice, () => window.__giftAudioRetry(() => { void this.play(); }));
    return attempt;
  };
  const style = document.createElement('style');
  style.textContent = 'html[data-theme-opened="false"] *,html[data-theme-opened="false"] *::before,html[data-theme-opened="false"] *::after{animation-play-state:paused!important}';
  document.head.append(style);
})();
