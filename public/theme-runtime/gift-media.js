import { createAudioController, parseAudio } from './runtime.js';

const mounted = new WeakMap();
export function orderedImages(images, base) {
  const ids = new Set();
  return images.map((image, index) => {
    if (!image.id || ids.has(image.id) || !Number.isSafeInteger(image.order) || image.order < 0) throw new Error('Invalid image id/order');
    ids.add(image.id);
    const url = new URL(image.url, base);
    const origin = new URL(base).origin;
    const localDraft = url.protocol === 'blob:' && url.origin === origin && url.hash === '#preview.png';
    if (url.username || url.password || (!localDraft && url.protocol !== 'https:' && !(url.protocol === 'http:' && url.origin === origin))) throw new Error('Unsafe image URL');
    return { ...image, url: url.href, index };
  }).sort((a, b) => a.order - b.order || a.index - b.index);
}
export function imageWindow(length, index) {
  if (!length) return [];
  return [...new Set([index, (index + 1) % length, (index + length - 1) % length])];
}
export function songKey(song, base) {
  if (!song) return '';
  const parsed = parseAudio(song.url, base);
  if (!['mp3', 'youtube'].includes(song.kind) || parsed.kind !== song.kind ||
    !Number.isFinite(song.startSeconds ?? 0) || (song.startSeconds ?? 0) < 0) throw new Error('Invalid song source');
  return JSON.stringify([song.kind, song.url, song.startSeconds ?? 0]);
}

/** One ending per theme document. Borrow the existing audio controller when integrating. */
export function mountGiftMedia(root, initialData, initialOptions = {}) {
  const doc = root.ownerDocument, win = doc.defaultView;
  if (mounted.has(doc)) throw new Error('Dispose the existing media ending before mounting another');
  const lifetime = new win.AbortController();
  const on = (target, event, callback, options = {}) => target.addEventListener(event, callback, { ...options, signal: lifetime.signal });
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)');
  let data, options, section, carousel, stage, navigation, counter, imageStatus, autoButton;
  let card, playButton, seekBar, audioStatus, youtubeTarget, controller, borrowed = false;
  let images = [], imageKey = '', audioKey = '', index = 0, disposed = false, autoTimer, ticker;
  let paused = false, hover = false, focused = false, dragging = false, ready = false, cooldown = 0, pointerX = 0;
  let renderVersion = 0, carouselLifetime;
  const element = (tag, className, text) => {
    const el = doc.createElement(tag); if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const button = (label, action) => {
    const el = element('button', '', label); el.type = 'button'; on(el, 'click', action); return el;
  };
  function schedule() {
    clearTimeout(autoTimer);
    if (disposed || options.autoAdvance === false || !ready || images.length < 2 || paused || hover || focused || dragging || doc.hidden || reduced.matches) return;
    const interval = Math.max(1000, options.autoAdvanceMs ?? 5000);
    autoTimer = setTimeout(() => {
      if (Date.now() < cooldown) { schedule(); return; }
      move(1, false);
    }, interval);
  }
  function interact() { cooldown = Date.now() + Math.max(1000, options.interactionPauseMs ?? 5000); schedule(); }
  function move(delta, manual = true) {
    if (!images.length) return;
    index = (index + delta + images.length) % images.length;
    if (manual) interact();
    renderImages();
  }
  function renderImages() {
    clearTimeout(autoTimer); ready = false;
    const version = ++renderVersion;
    const picture = images[index];
    stage.replaceChildren();
    counter.textContent = `${index + 1} / ${images.length}`;
    imageStatus.textContent = 'جارٍ تحميل الصورة…';
    // Only the current and neighbouring URLs are attached to image elements.
    for (const position of imageWindow(images.length, index)) {
      const image = element('img');
      image.alt = images[position].alt || `صورة الهدية ${position + 1}`;
      image.decoding = 'async'; image.referrerPolicy = 'no-referrer';
      image.hidden = position !== index;
      image.loading = position === index ? 'eager' : 'lazy';
      if (position === index) {
        const complete = () => {
          if (disposed || version !== renderVersion) return;
          ready = true; imageStatus.textContent = ''; schedule();
        };
        image.onload = complete;
        image.onerror = () => {
          if (disposed || version !== renderVersion) return;
          ready = false; clearTimeout(autoTimer);
          imageStatus.replaceChildren(element('span', '', 'تعذّر تحميل الصورة. '), button('إعادة المحاولة', renderImages));
        };
      }
      image.src = images[position].url;
      stage.appendChild(image);
    }
    navigation.hidden = images.length < 2;
    options.onImageChange?.(index,images.length);
    stage.setAttribute('aria-label', picture.alt || `صورة الهدية ${index + 1}`);
  }
  function makeCarousel() {
    carouselLifetime = new win.AbortController();
    const onCarousel = (target, event, callback) => target.addEventListener(event, callback, { signal: carouselLifetime.signal });
    carousel = element('div', 'gift-media__carousel');
    stage = element('div', 'gift-media__stage'); stage.tabIndex = 0;
    stage.setAttribute('role', 'group'); stage.setAttribute('aria-roledescription', 'عارض صور');
    imageStatus = element('div', 'gift-media__status'); imageStatus.setAttribute('role', 'status');
    counter = element('span'); counter.setAttribute('aria-live', 'polite');
    autoButton = button('إيقاف التحريك التلقائي', () => {
      paused = !paused; autoButton.textContent = paused ? 'تشغيل التحريك التلقائي' : 'إيقاف التحريك التلقائي'; schedule();
    });
    autoButton.hidden=options.autoAdvance===false;
    navigation = element('div', 'gift-media__navigation');
    navigation.append(button('السابق', () => move(-1)), counter, button('التالي', () => move(1)), autoButton);
    carousel.append(stage, imageStatus, navigation); section.prepend(carousel);
    onCarousel(carousel, 'pointerenter', event => { if (event.pointerType === 'mouse') { hover = true; schedule(); } });
    onCarousel(carousel, 'pointerleave', () => { hover = false; schedule(); });
    onCarousel(carousel, 'focusin', () => { focused = true; schedule(); });
    onCarousel(carousel, 'focusout', event => { focused = !!carousel?.contains(event.relatedTarget); interact(); });
    onCarousel(stage, 'pointerdown', event => {
      if (event.button !== 0 || !event.isPrimary) return;
      dragging = true; pointerX = event.clientX; stage.setPointerCapture(event.pointerId); schedule();
    });
    onCarousel(stage, 'pointerup', event => {
      if (!dragging) return;
      dragging = false;
      const distance = event.clientX - pointerX;
      if (Math.abs(distance) >= 40) move(distance < 0 ? 1 : -1);
      interact();
    });
    onCarousel(stage, 'pointercancel', () => { dragging = false; interact(); });
    onCarousel(stage, 'dragstart', event => event.preventDefault());
    onCarousel(stage, 'keydown', event => {
      if (['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); move(event.key === 'ArrowLeft' ? 1 : -1); }
    });
  }
  function releaseCarousel() {
    clearTimeout(autoTimer); carouselLifetime?.abort(); carousel?.remove(); carousel = undefined;
    hover = focused = dragging = ready = false; renderVersion++;
  }
  function releaseAudio() {
    clearInterval(ticker);
    if (controller && !borrowed) controller.dispose();
    controller = undefined; youtubeTarget?.remove(); youtubeTarget = undefined; card?.remove(); card = undefined;
  }
  function refreshAudio() {
    if (!controller || disposed) return;
    playButton.disabled = controller.state === 'preparing';
    playButton.textContent = controller.state === 'playing' ? 'إيقاف مؤقت' : 'تشغيل الأغنية';
    audioStatus.textContent = ['blocked', 'unavailable'].includes(controller.state) ? 'لم يبدأ الصوت. اضغط لإعادة المحاولة.' :
      controller.state === 'preparing' ? 'جارٍ تجهيز الصوت…' : '';
    const duration = controller.duration();
    seekBar.disabled = !Number.isFinite(duration) || duration <= 0;
    if (!seekBar.disabled && doc.activeElement !== seekBar) seekBar.value = String(controller.current() / duration * 100);
  }
  function makeAudio(song) {
    const binding = options.audio;
    if (!binding) throw new Error('Specify borrowed or owned audio explicitly');
    borrowed = binding.mode === 'borrowed';
    card = element('div', 'gift-media__audio');
    card.appendChild(element('h2', '', song.title || 'أغنيتنا'));
    section.appendChild(card);
    if (borrowed) controller = binding.controller;
    else {
      if (song.kind === 'youtube') {
        if (doc.getElementById('youtube-container')) throw new Error('Borrow the existing YouTube controller');
        youtubeTarget = element('div', 'gift-media__youtube'); youtubeTarget.id = 'youtube-container'; card.appendChild(youtubeTarget);
      }
      controller = createAudioController(song.url, song.startSeconds ?? 0, () => refreshAudio());
    }
    playButton = button('تشغيل الأغنية', () => { controller.toggle(); refreshAudio(); });
    const controls = element('div', 'gift-media__audio-controls');
    controls.append(button('−10 ثوانٍ', () => controller.seek(controller.current() - 10)), playButton,
      button('+10 ثوانٍ', () => controller.seek(controller.current() + 10)));
    seekBar = element('input'); seekBar.type = 'range'; seekBar.min = '0'; seekBar.max = '100'; seekBar.step = '.1';
    seekBar.setAttribute('aria-label', 'موضع الأغنية');
    on(seekBar, 'input', () => { const duration = controller.duration(); if (Number.isFinite(duration)) controller.seek(Number(seekBar.value) / 100 * duration); });
    audioStatus = element('div', 'gift-media__status'); audioStatus.setAttribute('role', 'status');
    card.append(controls, seekBar, audioStatus);
    // The theme owns preparation/activation for a borrowed controller.
    if (!borrowed) void controller.prepare();
    ticker = setInterval(refreshAudio, 500); refreshAudio();
  }
  function update(nextData, nextOptions = options) {
    if (disposed) return;
    const ordered = orderedImages(nextData.images, win.location.href);
    const nextAudioKey = songKey(nextData.song, win.location.href);
    const nextImageKey = JSON.stringify(ordered);
    if (nextData.song && !nextOptions.audio) throw new Error('Specify audio ownership');
    if (nextData.song && nextOptions.audio.mode !== 'owned' && nextOptions.audio.mode !== 'borrowed') throw new Error('Invalid audio ownership');
    const bindingChanged = options?.audio?.mode !== nextOptions.audio?.mode ||
      (nextOptions.audio?.mode === 'borrowed' && controller !== nextOptions.audio.controller);
    data = nextData; options = nextOptions; images = ordered;
    if (!images.length && !data.song) {
      releaseCarousel(); releaseAudio(); root.replaceChildren();
      section = carousel = undefined; imageKey = audioKey = ''; return;
    }
    if (!section) { section = element('section', 'gift-media'); section.setAttribute('aria-label', 'صور وأغنية الهدية'); root.replaceChildren(section); }
    for (const [key, variable] of Object.entries({ accent: 'accent', background: 'background', foreground: 'foreground', radius: 'radius', fontFamily: 'font' })) {
      if (options.theme?.[key]) section.style.setProperty(`--gm-${variable}`, options.theme[key]);
      else section.style.removeProperty(`--gm-${variable}`);
    }
    if (imageKey !== nextImageKey) {
      const previous = carousel?.querySelector('img:not([hidden])')?.src;
      index = Math.max(0, images.findIndex(image => image.url === previous));
      if (images.length) { if (!carousel) makeCarousel(); renderImages(); }
      else releaseCarousel();
      imageKey = nextImageKey;
    }
    if (nextAudioKey !== audioKey || bindingChanged) {
      releaseAudio();
      if (data.song) makeAudio(data.song);
      audioKey = nextAudioKey;
    } else if (card) card.querySelector('h2').textContent = data.song.title || 'أغنيتنا';
    schedule();
  }
  const handle = { update, dispose() {
    if (disposed) return;
    disposed = true; lifetime.abort(); releaseCarousel(); releaseAudio(); root.replaceChildren();
    if (mounted.get(doc) === handle) mounted.delete(doc);
  } };
  mounted.set(doc, handle);
  if (!doc.querySelector('link[data-gift-media-style]')) {
    const css = element('link'); css.rel = 'stylesheet'; css.href = '/theme-runtime/gift-media.css'; css.dataset.giftMediaStyle = 'true'; doc.head.appendChild(css);
  }
  on(doc, 'visibilitychange', schedule);
  on(reduced, 'change', schedule);
  try { update(initialData, initialOptions); } catch (error) { handle.dispose(); throw error; }
  return handle;
}
