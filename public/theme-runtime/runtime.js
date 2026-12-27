// Small browser-only runtime. No database writes, access activation, or URL signing.
export const PROTOCOL = 'oomniah-gift-v1';

export function bounded(operation, milliseconds, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => finish(reject, new Error('cancelled'));
    const timer = setTimeout(() => finish(reject, new Error('timeout')), milliseconds);
    const finish = (callback, value) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      callback(value);
    };
    if (signal?.aborted) { abort(); return; }
    signal?.addEventListener('abort', abort, { once: true });
    Promise.resolve(operation).then(value => finish(resolve, value), error => finish(reject, error));
  });
}

export function parseAudio(raw, base = location.href) {
  if (!raw?.trim()) return { kind: 'none' };
  try {
    const url = new URL(raw, base);
    const local = new URL(base);
    if (url.protocol === 'blob:' && url.origin === local.origin && url.hash === '#preview.mp3')
      return { kind: 'mp3', url: url.href };
    if (url.username || url.password || (url.protocol !== 'https:' &&
      !(url.protocol === 'http:' && url.origin === local.origin))) return { kind: 'invalid' };
    const host = url.hostname.toLowerCase();
    const youtube = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com',
      'youtube-nocookie.com', 'www.youtube-nocookie.com'];
    if (host === 'youtu.be' || youtube.includes(host)) {
      const parts = url.pathname.split('/').filter(Boolean);
      const id = host === 'youtu.be' ? parts[0] : url.searchParams.get('v') ||
        (['embed', 'shorts', 'live', 'v'].includes(parts[0]) ? parts[1] : '');
      return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? { kind: 'youtube', id } : { kind: 'invalid' };
    }
    if (/\.mp3$/i.test(url.pathname) || (/\.supabase\.co$/i.test(host) &&
      url.pathname.startsWith('/storage/v1/object/'))) return { kind: 'mp3', url: url.href };
  } catch { /* Invalid URLs are not fetched. */ }
  return { kind: 'invalid' };
}

export async function prepareImages(root, signal, timeout = 12000) {
  const images = [...root.querySelectorAll('img[data-gift-essential]')];
  await Promise.all(images.map(async image => {
    image.loading = 'eager';
    const url = new URL(image.currentSrc || image.src, location.href);
    if (url.origin !== location.origin) throw new Error('untrusted-image');
    let cancel = () => {};
    const loaded = new Promise((resolve, reject) => {
      const complete = () => { cleanup(); if (image.naturalWidth) resolve(); else reject(new Error('image')); };
      const failed = () => { cleanup(); reject(new Error('image')); };
      const cleanup = () => { image.removeEventListener('load', complete); image.removeEventListener('error', failed); };
      cancel = cleanup;
      if (image.complete) complete();
      else { image.addEventListener('load', complete); image.addEventListener('error', failed); }
    });
    try {
      await bounded(loaded, timeout, signal);
      if (image.decode) await bounded(image.decode(), timeout, signal);
    } finally { cancel(); }
  }));
}

export async function prepareFonts(doc, signal, timeout = 2500) {
  // A font timeout uses the system fallback; it must not trap the recipient.
  if (doc.fonts?.ready) await bounded(doc.fonts.ready, timeout, signal).catch(() => {});
}

let youtubeAPI;
function loadYouTube(signal, timeout) {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!youtubeAPI) {
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    const previous = window.onYouTubeIframeAPIReady;
    let ready;
    const loading = new Promise((resolve, reject) => {
      ready = () => { if (typeof previous === 'function') previous(); resolve(window.YT); };
      window.onYouTubeIframeAPIReady = ready;
      script.onerror = () => reject(new Error('youtube-api'));
    });
    document.head.appendChild(script);
    youtubeAPI = bounded(loading, timeout, signal).finally(() => {
      script.onerror = null;
      if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous;
    }).catch(error => { script.remove(); youtubeAPI = undefined; throw error; });
  }
  return youtubeAPI;
}

export function createAudioController(raw, start, onState = () => {}, options = {}) {
  const source = parseAudio(raw);
  const offset = Number.isFinite(Number(start)) ? Math.max(0, Number(start)) : 0;
  const lifetime = new AbortController();
  const timeout = options.timeout ?? 8000;
  let audio, player, preparation, playPending, playbackTimer, disposed = false;
  let state = source.kind === 'none' ? 'none' : 'preparing';
  let hasPlayed = false, prepareAttempts = 0, primed = false, entryConfirmed = false, resumeSecond, waitingToStart = false;
  const setState = next => { if (!disposed) { state = next; onState(next); } };
  const fail = () => { clearTimeout(playbackTimer); playPending = false; waitingToStart=false; setState('unavailable'); };
  const current = () => audio?.currentTime ?? player?.getCurrentTime?.() ?? 0;
  const duration = () => audio?.duration || player?.getDuration?.() || 0;
  const seek = seconds => {
    const length = duration();
    const value = Math.max(0, Math.min(Number(seconds) || 0, length > 0 ? Math.max(0, length - .1) : Infinity));
    try { if (audio) audio.currentTime = value; else player?.seekTo(value, true); } catch { /* Not seekable yet. */ }
  };

  function prepare() {
    if (preparation) return preparation;
    preparation = (async () => {
      if (source.kind === 'none') return;
      if (source.kind === 'invalid') { fail(); return; }
      prepareAttempts++;
      setState('preparing');
      try {
        if (source.kind === 'mp3') {
          if (!audio) {
            audio = document.createElement('audio');
            audio.preload = 'metadata';
            audio.referrerPolicy = 'no-referrer';
            audio.src = source.url;
            const events = { signal: lifetime.signal };
            audio.addEventListener('playing', () => { hasPlayed=true;clearTimeout(playbackTimer); setState('playing'); }, events);
            audio.addEventListener('loadedmetadata',()=>{if(playPending&&!hasPlayed)seek(offset);},events);
            audio.addEventListener('pause', () => { if (state === 'playing') setState('paused'); }, events);
            audio.addEventListener('error',()=>{if(hasPlayed&&Number.isFinite(audio.currentTime))resumeSecond=audio.currentTime;fail();},events);
            audio.addEventListener('ended', () => { setState('paused'); seek(offset); play(); }, events);
          }
          if (audio.readyState < 1 || audio.error) {
            let cleanup;
            const ready = new Promise((resolve, reject) => {
              const done = () => resolve();
              const error = () => reject(new Error('audio'));
              cleanup = () => { audio.removeEventListener('loadedmetadata', done); audio.removeEventListener('error', error); };
              audio.addEventListener('loadedmetadata', done, { once: true });
              audio.addEventListener('error', error, { once: true });
              if (prepareAttempts > 1 && !primed) audio.load();
            });
            try { await bounded(ready, timeout, lifetime.signal); } finally { cleanup(); }
          }
        } else {
          await loadYouTube(lifetime.signal, timeout);
          if (disposed) return;
          player?.destroy();
          const container = options.youtubeContainer ?? document.getElementById('youtube-container');
          if (!container) throw new Error('youtube-container');
          const previous = options.youtubeContainer ? container.querySelector('#gift-youtube-player') : document.getElementById('gift-youtube-player');
          previous?.remove();
          const target = document.createElement('iframe');
          target.id = 'gift-youtube-player';
          target.title='أغنية الهدية';
          target.width='200';target.height='200';
          target.allow='autoplay; encrypted-media';
          target.referrerPolicy='origin';
          const embed=new URL('https://www.youtube.com/embed/'+source.id);
          embed.search=new URLSearchParams({enablejsapi:'1',autoplay:'0',controls:'0',playsinline:'1',start:String(offset),origin:location.origin});
          target.src=embed.href;
          container.appendChild(target);
          await bounded(new Promise((resolve, reject) => {
            player = new window.YT.Player(target, {
              width: 200, height: 200, videoId: source.id,
              playerVars: { autoplay: 0, controls: 0, playsinline: 1, start: offset, origin: location.origin },
              events: {
                onReady: resolve,
                onError: () => { fail(); reject(new Error('youtube-player')); },
                onAutoplayBlocked: () => { clearTimeout(playbackTimer); playPending = false; setState('blocked'); },
                onStateChange: event => {
                  if (event.data === 1) {
                    if(primed&&!entryConfirmed){player?.pauseVideo();seek(offset);return;}
                    hasPlayed=true;clearTimeout(playbackTimer); playPending = false; setState('playing');
                  }
                  else if (event.data === 2 && state === 'playing') setState('paused');
                  else if (event.data === 0 && hasPlayed) { setState('paused'); seek(offset); play(); }
                },
              },
            });
          }), timeout, lifetime.signal);
        }
        if(state!=='playing')setState('ready');
        if(waitingToStart&&!disposed){waitingToStart=false;play();}
      } catch { fail(); }
    })();
    return preparation;
  }

  async function prepareForEntry() {
    await prepare();
    if (!disposed && audio && state === 'unavailable') {
      preparation = undefined;
      await prepare();
    }
  }

  // Called synchronously by the actual open/retry gesture. Never await before play().
  function play() {
    if (disposed || source.kind === 'none' || state === 'playing' || playPending) return;
    if(audio&&(audio.error||state==='unavailable')){audio.load();setState('ready');}
    if (state !== 'ready' && state !== 'paused' && state !== 'blocked') {
      waitingToStart=true;
      if(state!=='preparing')preparation=undefined;
      void prepare(); // Keep the in-flight player and recover on its ready event.
      return;
    }
    if (resumeSecond!==undefined&&audio){const resume=resumeSecond;resumeSecond=undefined;audio.addEventListener('loadedmetadata',()=>seek(resume),{once:true,signal:lifetime.signal});seek(resume);}
    else if (!hasPlayed) seek(offset);
    playPending = true;
    clearTimeout(playbackTimer);
    playbackTimer = setTimeout(() => { playPending = false; setState('blocked'); }, timeout);
    try {
      if (audio) {
        Promise.resolve(audio.play()).then(() => {
          hasPlayed=true;
          playPending = false;
          clearTimeout(playbackTimer);
          setState('playing');
        }, error => { playPending = false; clearTimeout(playbackTimer); setState(['NotAllowedError','Error'].includes(error?.name)?'blocked':'unavailable'); });
      } else player.playVideo(); // YouTube success is confirmed by onStateChange, not its return value.
    } catch { playPending = false; clearTimeout(playbackTimer); setState('blocked'); }
  }

  return {
    prepare, prepareForEntry, play, seek, current, duration,
    prime() {
      if (disposed || source.kind === 'none') return;
      if (!audio) {
        if(player&&state==='ready'){
          primed=true;entryConfirmed=false;
          try{player.mute();seek(offset);player.playVideo();}catch{/* The approved recovery interaction remains available. */}
        }
        return;
      }
      primed = true; entryConfirmed = false;
      audio.muted = true;
      if(audio.readyState>=1)seek(offset);
      try {
        void audio.play().then(() => {
          if(!primed||disposed)return;
          if(!entryConfirmed){audio.pause();seek(offset);hasPlayed=false;}
        },()=>{});
      } catch { /* The next genuine scene interaction can recover audio. */ }
    },
    confirm() {
      entryConfirmed = true;
      if(audio)audio.muted=false;else if(primed)player?.unMute?.();
      hasPlayed=false;seek(offset);
      if(state==='playing')setState('paused');
      play();
    },
    cancel() {
      primed=false;entryConfirmed=false;waitingToStart=false;
      if(audio){audio.pause();audio.muted=false;seek(offset);setState(audio.readyState>=1?'ready':'preparing');}
      else if(player){player.pauseVideo();player.unMute?.();seek(offset);setState('ready');}
      hasPlayed=false;
    },
    setVolume(percent) {
      const volume = Math.max(0, Math.min(100, Number(percent) || 0));
      if (audio) audio.volume = volume / 100;
      try { player?.setVolume?.(volume); } catch { /* The embed may be unavailable. */ }
    },
    get state() { return state; },
    toggle() { if (state === 'playing') { if (audio) audio.pause(); else player?.pauseVideo(); } else play(); },
    dispose() {
      disposed = true;
      lifetime.abort();
      clearTimeout(playbackTimer);
      if (audio) { audio.pause(); audio.removeAttribute('src'); audio.load(); }
      player?.destroy();
      audio = player = undefined;
    },
  };
}

export function giftAudioRecovery(root, signal) {
  const stage = root.querySelector('main');
  const button = stage.ownerDocument.createElement('button');
  button.type = 'button';
  button.hidden = true;
  button.textContent = 'تشغيل الأغنية';
  button.style.cssText = 'position:absolute;z-index:30;inset:auto max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) auto;padding:8px 13px;border:1px solid #fff9;border-radius:20px;background:#1a1725e8;color:#fff;font:inherit;font-size:13px;cursor:pointer';
  stage.append(button);
  return {
    update(state) { button.hidden = state !== 'blocked' && state !== 'unavailable'; },
    bind(player) {
      button.addEventListener('click', event => { event.stopPropagation(); player.play(); }, {signal});
    },
  };
}
