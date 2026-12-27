import {mountTouchHearts} from '/theme-runtime/touch-hearts.js';
import { PROTOCOL, prepareImages, prepareFonts, createAudioController, parseAudio } from '/theme-runtime/runtime.js';
import { orderedImages } from '/theme-runtime/gift-media.js';
import { mountThemeGallery } from '/theme-runtime/theme-gallery.js';
import { mountTypedMessage, prepareMessageStyle } from '/theme-runtime/message-runtime.js';
import {giftReplayLabel} from '/theme-runtime/replay-label.js';
document.documentElement.dataset.uxTheme = 'them-2-kitty-box';

document.getElementById('gift-module-fallback')?.remove();
for(const button of document.querySelectorAll('button.btn-restart'))button.textContent=giftReplayLabel;

const params = new URLSearchParams(location.search);
const channel = params.get('channel');
const hosted = params.get('hosted') === '1' && parent !== window && !!channel;
const lifetime = new AbortController();
const timers = new Set();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let initialized = false, ready = false, started = false, opened = false, disposed = false;
let audio, tracker, gate, startOffset = 0;
let mediaData = { images: [], song: null }, ending, messageSettled = false;
let giftMessage = '', messageWriter;
let audioDismissed = false;
const byId = id => document.getElementById(id);
const later = (callback, delay) => {
  const timer = setTimeout(() => { timers.delete(timer); if (!disposed) callback(); }, reducedMotion.matches ? 0 : delay);
  timers.add(timer);
  return timer;
};
const listen = (target, name, callback, options = {}) => target.addEventListener(name, callback, { ...options, signal: lifetime.signal });
const send = (type, extra = {}) => {
  if (hosted && !disposed) parent.postMessage({ protocol: PROTOCOL, channel, type, ...extra }, location.origin);
};
listen(document,'click',event=>{
  if(!event.target.closest?.('.btn-restart'))return;
  event.preventDefault();event.stopImmediatePropagation();
  if(hosted){send('restart');dispose();}else location.reload();
},{capture:true});

function mountGate() {
  gate = document.createElement('section');
  gate.className = 'gift-opening';
  // Constant markup only. Gift text is never passed to an HTML parser.
  gate.innerHTML = '<div class="gift-opening__card"><img class="gift-opening__logo" src="/brand/v1/wordmark-red.png" alt="أمنية" width="88" height="88"><div class="gift-opening__activity" aria-hidden="true"></div><div role="status" aria-live="polite"><h1>نجهّز هديتك بكل حب</h1><p>نجهّز الصور والصوت…</p></div><button disabled>افتح هديتك</button></div>';
  document.body.appendChild(gate);
  listen(gate.querySelector('button'), 'click', () => ready ? open() : location.reload());
}

const audioNotice = document.createElement('div');
audioNotice.className = 'gift-audio-retry';
audioNotice.style.display = 'none';
audioNotice.innerHTML = '<span role="status" aria-live="polite"></span><button>تشغيل الصوت</button>';
document.body.appendChild(audioNotice);
listen(audioNotice.querySelector('button'), 'click', () => audio?.play());
const dismissAudio=document.createElement('button');dismissAudio.type='button';dismissAudio.textContent='متابعة دون صوت';
listen(dismissAudio,'click',()=>{audioDismissed=true;audioNotice.style.display='none';document.documentElement.removeAttribute('data-ux-audio-warning');});
audioNotice.append(dismissAudio);

function onAudioState(state) {
  if (disposed) return;
  byId('playPauseBtn').textContent = state === 'playing' ? '⏸' : '▶';
  byId('playPauseBtn').setAttribute('aria-label', state === 'playing' ? 'إيقاف الصوت مؤقتاً' : 'تشغيل الصوت');
  clearInterval(tracker); tracker = undefined;
  if (state === 'playing') tracker = setInterval(updateProgress, 500);
  const needsTap = started && ['blocked', 'unavailable', 'preparing', 'ready'].includes(state);
  if(state==='playing')audioDismissed=false;
  audioNotice.style.display = needsTap && !audioDismissed ? 'flex' : 'none';
  document.documentElement.toggleAttribute('data-ux-audio-warning',needsTap && !audioDismissed);
  audioNotice.querySelector('span').textContent = state === 'preparing' ? 'جارٍ تجهيز الصوت…' :
    state === 'ready' ? 'الصوت جاهز. اضغط لتشغيله.' : 'لم يبدأ الصوت. يمكنك المحاولة أو متابعة الهدية.';
  audioNotice.querySelector('button').disabled = state === 'preparing';
}

async function initialize(input) {
  if (initialized || disposed || !input || typeof input !== 'object') return;
  initialized = true;
  const text = (value, fallback = '') => typeof value === 'string' ? value : fallback;
  const sender = text(input.sender, 'اسم المرسل');
  const recipient = text(input.recipient, 'اسم المستلم');
  const sent = input.gender === 'male' || input.gender === 'ذكر' ? 'أرسل إليكَ' : 'أرسل إليكِ';
  byId('hintText').textContent = `${sent} ${sender} رسالة 🎀\nانقر على الصندوق لفتحها`;
  byId('hintText').style.whiteSpace = 'pre-line';
  byId('renderTo').textContent = `${recipient} ✨`;
  byId('renderMessage').after(byId('renderFrom'));
  byId('renderFrom').textContent = `من: ${sender} 💙`;
  byId('renderMessage').textContent = text(input.message, 'رسالتك ستظهر هنا ✨');
  giftMessage = byId('renderMessage').textContent;
  startOffset = Number.isFinite(Number(input.start)) ? Math.max(0, Number(input.start)) : 0;
  audio = createAudioController(text(input.song), startOffset, onAudioState);
  // Optional host-provided media only: no schema assumption, URL fetch or expiry write.
  const ids = new Set();
  const images = (Array.isArray(input.images) ? input.images : []).flatMap(image => {
    try {
      const [safe] = orderedImages([image], location.href);
      if (ids.has(safe.id)) return [];
      ids.add(safe.id); return [safe];
    } catch { return []; } // A bad optional image must not prevent an old gift opening.
  });
  const source = parseAudio(text(input.song));
  mediaData = { images, song: ['mp3', 'youtube'].includes(source.kind) ?
    { kind: source.kind, url: input.song, startSeconds: startOffset } : null };
  const hasMedia = images.length > 0 || !!mediaData.song;
  byId('nextMediaButton').hidden = !hasMedia;
  byId('messageRestart').hidden = hasMedia;
  if (images.length) byId('nextMediaButton').textContent = mediaData.song ? 'صورنا وأغنيتنا 🎀' : 'شاهد ذكرياتنا 📸';
  try {
    await Promise.all([
      prepareMessageStyle(document,lifetime.signal),
      prepareImages(document, lifetime.signal), prepareFonts(document, lifetime.signal), audio.prepare(),
    ]);
    if (disposed) return;
    ready = true;
    send('ready', { audioWarning: audio.state === 'unavailable' });
    if (gate) {
      gate.querySelector('h1').textContent = 'هديتك جاهزة';
      gate.querySelector('p').textContent = audio.state === 'unavailable' ? 'يمكنك فتح الهدية وإعادة محاولة الصوت لاحقاً.' : 'لحظة جميلة بانتظارك';
      gate.querySelector('.gift-opening__activity').remove();
      gate.querySelector('button').disabled = false;
    }
  } catch {
    if (disposed) return;
    send('error');
    if (gate) {
      gate.querySelector('h1').textContent = 'تعذّر تحميل الهدية';
      gate.querySelector('p').textContent = 'تعذّر تحميل صورة أساسية. تحقق من الاتصال ثم أعد المحاولة.';
      gate.querySelector('button').textContent = 'إعادة المحاولة';
      gate.querySelector('button').disabled = false;
    }
  }
}

function open() {
  if (!ready || disposed) return false;
  if (started) return true;
  started = true;
  // No async hop before this call: use the original click activation for MP3/YouTube.
  if(params.get('gift_recipient')==='1')audio.confirm();else audio.play();
  document.documentElement.dataset.giftState = 'opened';
  gate?.remove();
  onAudioState(audio.state);
  createFallingBows();
  return true;
}

function createFallingBows() {
  if (reducedMotion.matches) return;
  const symbols = ['🎀', '💝', '💕'];
  for (let i = 0; i < 22; i++) {
    const bow = document.createElement('div');
    bow.className = 'falling-bow';
    bow.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    bow.style.left = `${Math.random() * 100}vw`;
    bow.style.animationDelay = `${Math.random() * 8}s`;
    bow.style.animationDuration = `${Math.random() * 4 + 4}s`;
    bow.style.fontSize = `${Math.random() * .4 + .8}rem`;
    byId('fallingBowsContainer').appendChild(bow);
  }
}

mountTouchHearts(document.body,{signal:lifetime.signal,colors:['#ea6898','#fa9bb9'],size:[10,19]});

function openGiftBox() {
  if (!started || opened) return;
  opened = true;
  // Music already started at the opening gate. Do not seek/restart it here.
  byId('hintText').style.opacity = '0';
  byId('boxContainer').classList.add('shake');
  later(() => {
    byId('boxContainer').classList.remove('shake');
    byId('boxLid').classList.add('lid-fly-away');
    later(() => {
      byId('mainBox').classList.add('box-explode');
      triggerMegaBowExplosion();
      later(() => {
        byId('giftScene').style.display = 'none';
        byId('messageCard').classList.add('show');
        byId('renderMessage').textContent='';
        if (reducedMotion.matches) settleMessage();
      }, 800);
    }, 400);
  }, 600);
}

function showMusicCard() {
  if (!started || !messageSettled || messageWriter?.typing || ending || (!mediaData.images.length && !mediaData.song)) return;
  ending = mountThemeGallery(byId('kittyMediaEnding'), mediaData.images, 'them-2-kitty-box');
  byId('legacyMusicControls').hidden = !mediaData.song;
  byId('messageCard').classList.remove('show'); byId('messageCard').style.display = 'none';
  byId('musicCard').classList.add('show');
}

function settleMessage() {
  messageSettled = true;
  messageWriter ??= mountTypedMessage(byId('renderMessage'),giftMessage,{actions:[byId('nextMediaButton'),byId('messageRestart')],signature:byId('renderFrom'),transition:'paper',onComplete(){byId('nextMediaButton').disabled=!messageSettled;}});
  byId('nextMediaButton').disabled = !!messageWriter.typing;
}
listen(byId('messageCard'), 'animationend', event => {
  if (event.target === byId('messageCard') && event.animationName === 'dropFromTop') settleMessage();
});
listen(reducedMotion, 'change', () => {
  if (reducedMotion.matches && byId('messageCard').classList.contains('show')) settleMessage();
});

function triggerMegaBowExplosion() {
  if (reducedMotion.matches) return;
  const fragment = document.createDocumentFragment();
  const symbols = ['🎀', '🔴', '💝', '💕'];
  const total = innerWidth < 600 ? 100 : 180;
  for (let i = 0; i < total; i++) {
    const el = document.createElement('div');
    el.className = 'burst-bow'; el.textContent = symbols[i % symbols.length];
    const angle = Math.random() * Math.PI * 2;
    const distance = Math.random() * Math.max(innerWidth, innerHeight) * 1.2;
    el.style.setProperty('--tx', `${Math.cos(angle) * distance}px`);
    el.style.setProperty('--ty', `${Math.sin(angle) * distance}px`);
    el.style.setProperty('--scale', (Math.random() * 3.5 + 2).toFixed(2));
    el.style.setProperty('--rot', `${Math.floor(Math.random() * 1080 - 540)}deg`);
    el.style.animationDelay = `${Math.random() * .15}s`;
    fragment.appendChild(el);
  }
  byId('explosionContainer').appendChild(fragment);
  later(() => byId('explosionContainer').replaceChildren(), 2500);
}

const progressBar = byId('progressBar');
const progressCurrent = byId('progressCurrent');
let dragging = false;
const formatTime = seconds => {
  const value = Math.max(0, Math.floor(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
};
function updateProgress() {
  if (!audio || dragging) return;
  const start = startOffset;
  const duration = audio.duration();
  if (!Number.isFinite(duration) || duration <= start) return;
  const elapsed = Math.max(0, audio.current() - start);
  progressCurrent.style.width = `${Math.min(100, elapsed / (duration - start) * 100)}%`;
  progressBar.setAttribute('aria-valuenow', String(Math.round(elapsed / (duration - start) * 100)));
  byId('currentTime').textContent = formatTime(elapsed);
  byId('durationTime').textContent = formatTime(duration - start);
}
function seekAudio(seconds) { if (started) { audio?.seek(audio.current() + seconds); updateProgress(); } }
function drag(event) {
  const rect = progressBar.getBoundingClientRect();
  const fraction = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  progressCurrent.style.width = `${fraction * 100}%`;
  return fraction;
}
listen(progressBar, 'pointerdown', event => {
  if (!started) return;
  dragging = true; progressBar.setPointerCapture(event.pointerId); drag(event);
  byId('progressKnob').classList.add('dragging');
});
listen(progressBar, 'pointermove', event => { if (dragging) drag(event); });
listen(progressBar, 'pointerup', event => {
  if (!dragging) return;
  const duration = audio.duration();
  const start = startOffset;
  if (Number.isFinite(duration) && duration > start) { audio.seek(start + drag(event) * (duration - start)); audio.play(); }
  dragging = false; byId('progressKnob').classList.remove('dragging'); updateProgress();
});
listen(progressBar, 'pointercancel', () => { dragging = false; byId('progressKnob').classList.remove('dragging'); });
listen(progressBar, 'keydown', event => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); seekAudio(event.key === 'ArrowRight' ? 10 : -10); }
});
listen(byId('playPauseBtn'), 'click', () => { if (started) audio?.toggle(); });
listen(document, 'contextmenu', event => event.preventDefault());

function dispose() {
  if (disposed) return;
  disposed = true; lifetime.abort(); messageWriter?.dispose(); ending?.dispose(); audio?.dispose();
  clearInterval(tracker); timers.forEach(clearTimeout); timers.clear();
}
listen(window, 'pagehide', event => {
  dispose();
  // A cached standalone document cannot reuse disposed media on Back/Forward.
  // The hosted version is refreshed by its React host instead.
  if (event.persisted && !hosted) window.addEventListener('pageshow', restore => {
    if (restore.persisted) location.reload();
  }, { once: true });
});
Object.assign(window, { openGiftBox, showMusicCard, seekAudio, oomniahGift: { open, dispose, prime:()=>audio?.prime(), cancel:()=>audio?.cancel() } });

if (hosted) {
  listen(window, 'message', event => {
    if (event.source !== parent || event.origin !== location.origin || event.data?.protocol !== PROTOCOL ||
      event.data.channel !== channel || event.data.type !== 'init') return;
    void initialize(event.data.gift);
  });
  send('boot');
} else {
  mountGate();
  const song = params.get('yt_clean') || params.get('yt') || '';
  let start = Number(params.get('start'));
  if (!start) { try { start = Number(new URL(song).searchParams.get('start')) || 0; } catch { start = 0; } }
  void initialize({ sender: params.get('sender') ?? 'اسم المرسل', recipient: params.get('recipient') ?? 'اسم المستلم',
    message: params.get('message') ?? 'رسالتك ستظهر هنا ✨', gender: params.get('gender'), song, start });
}
