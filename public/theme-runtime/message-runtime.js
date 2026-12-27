export const launchLetterPacing=Object.freeze({interval:23,maxDuration:7200});

export function prepareMessageStyle(doc, signal) {
  const link=doc.querySelector('link[data-message-style]');
  if(!link)return Promise.resolve();
  if(link.dataset.failed)return Promise.reject(new Error('message-style'));
  if(link.sheet)return Promise.resolve();
  const win=doc.defaultView,clock=win.__giftClock??win;
  return new Promise((resolve,reject)=>{
    const cleanup=()=>{clock.clearTimeout(timer);link.removeEventListener('load',loaded);link.removeEventListener('error',failed);signal?.removeEventListener('abort',failed);};
    const loaded=()=>{cleanup();resolve();},failed=()=>{cleanup();reject(new Error('message-style'));};
    const timer=clock.setTimeout(failed,12000);
    link.addEventListener('load',loaded,{once:true});link.addEventListener('error',failed,{once:true});signal?.addEventListener('abort',failed,{once:true});
    if(signal?.aborted)failed();
  });
}

export function graphemes(text) {
  text=typeof text==='string'?text:'';
  if (typeof Intl.Segmenter === 'function') return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map(part => part.segment);
  const result = [];
  let join = false, regional = false;
  for (const char of text) {
    const point=char.codePointAt(0);
    const modifier = /[\p{Mark}\uFE0E\uFE0F]/u.test(char) || (point>=0x1f3fb&&point<=0x1f3ff);
    const flag = point>=0x1f1e6&&point<=0x1f1ff;
    if (result.length && (join || modifier || char === '\u200d' || (flag && regional))) result[result.length - 1] += char;
    else if (char === '\n' && result.at(-1) === '\r') result[result.length - 1] += char;
    else result.push(char);
    join = char === '\u200d'; regional = flag && !regional;
  }
  return result;
}

/** One animation-frame chain, append-only text; no untrusted HTML and no per-character timer. */
export function createWriter(element, text, options = {}) {
  const win = element.ownerDocument.defaultView;
  const units = options.reveal === 'word' ? (text.match(/\s*\S+\s*|\s+/gu) ?? []) : graphemes(text);
  let start = Math.min(units.length, options.start ?? 0);
  if (options.reveal === 'word') {
    start = 0;
    let through = 0;
    while (start < units.length && through < (options.startOffset ?? 0)) through += units[start++].length;
  }
  const node = element.ownerDocument.createTextNode(units.slice(0, start).join('')); element.replaceChildren(node);
  let index = start, frame, began, elapsed = 0, paused = false, disposed = false, complete = false;
  const duration = Math.min(options.maxDuration ?? 6000, (units.length - start) * (options.interval ?? 26));
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)');
  const cancel = () => { if (frame !== undefined) win.cancelAnimationFrame(frame); frame = undefined; };
  const request = () => { if(frame===undefined)frame=win.requestAnimationFrame(tick); };
  const stopClock = () => { if (began !== undefined) elapsed += win.performance.now() - began; began = undefined; cancel(); };
  function render(count) {
    count = Math.min(units.length, count);
    if (count > index) { node.appendData(units.slice(index, count).join('')); index = count; }
    if (index === units.length && !complete) { complete = true; cancel(); options.onComplete?.(); }
  }
  function tick(time) {
    frame = undefined;
    if (disposed || paused || complete || element.ownerDocument.hidden) return;
    began ??= time;
    render(start + Math.max(1, Math.floor((elapsed + time - began) / Math.max(1, duration) * (units.length - start))));
    if (!complete) request();
  }
  const handle = {
    get typing() { return !complete && !disposed; },
    finish() { if (!disposed) render(units.length); },
    pause() { if (paused || disposed || complete) return; paused = true; stopClock(); },
    resume() { if (disposed || complete || !paused) return; paused = false; if(!element.ownerDocument.hidden)request(); },
    dispose() { disposed = true; cancel(); reduced.removeEventListener('change', reduce); element.ownerDocument.removeEventListener('visibilitychange',visibility); },
  };
  function reduce() { if (reduced.matches) handle.finish(); }
  function visibility() { if(element.ownerDocument.hidden)stopClock();else if(!paused&&!complete&&!disposed)request(); }
  reduced.addEventListener('change', reduce);
  element.ownerDocument.addEventListener('visibilitychange',visibility);
  if (reduced.matches || start === units.length) handle.finish();
  else request();
  return handle;
}


const metricProperties = [
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'font-variant', 'font-synthesis',
  'font-kerning', 'font-feature-settings', 'font-variation-settings', 'text-rendering', 'line-height',
  'letter-spacing', 'word-spacing', 'text-indent', 'text-transform', 'tab-size', 'direction',
  'unicode-bidi', 'white-space', 'overflow-wrap', 'word-break',
];

function splitPages(text, offsets, fits) {
  const count = offsets.length - 1;
  if (!count) return [{start: 0, end: 0}];
  const words = typeof Intl.Segmenter === 'function'
    ? new Set(Array.from(new Intl.Segmenter(undefined, {granularity: 'word'}).segment(text),
        ({index, segment}) => index + segment.length))
    : null;
  const pages = [];
  let start = 0;
  while (start < count) {
    const fitsTo = end => fits(text.slice(offsets[start], offsets[end]));
    let low = start, high = Math.min(count, start + 32);
    while (fitsTo(high)) {
      low = high;
      if (high === count) break;
      high = Math.min(count, start + (high - start) * 2);
    }
    while (low + 1 < high) {
      const middle = Math.floor((low + high) / 2);
      if (fitsTo(middle)) low = middle;
      else high = middle;
    }
    let end = Math.max(start + 1, low);
    if (end < count) {
      const floor = start + Math.ceil((end - start) * .55);
      for (let boundary = end; boundary >= floor; boundary--) {
        const unit = text.slice(offsets[boundary - 1], offsets[boundary]);
        if (words?.has(offsets[boundary]) || /[\s.!؟،؛。]/u.test(unit)) {
          end = boundary;
          break;
        }
      }
    }
    pages.push({start, end});
    start = end;
  }
  return pages;
}

function pageNavigation(element, options) {
  const doc = element.ownerDocument;
  const nav = doc.createElement('nav');
  nav.className = 'gift-message-nav';
  nav.dir = 'rtl';
  nav.setAttribute('aria-label', 'صفحات الرسالة');
  function button(label, direction) {
    const node = doc.createElement('button');
    node.type = 'button';
    node.className = 'gift-message-' + direction;
    node.textContent = label;
    return node;
  }
  const previous = button('السابقة', 'previous');
  const next = button(options.nextLabel ?? 'تابع القراءة', 'next');
  const indicator = doc.createElement('span');
  indicator.dir = 'ltr';
  indicator.className = 'gift-message-count';
  indicator.setAttribute('aria-live', 'polite');
  nav.append(previous, indicator, next);
  element.after(nav);
  return {nav, previous, next, indicator};
}

/** The theme supplies a bounded text box and keeps its own scene and audio state. */
export function mountMessagePages(element, text, options = {}) {
  text = typeof text === 'string' ? text : '';
  const doc = element.ownerDocument, win = doc.defaultView;
  const lifetime = new AbortController(), {signal} = lifetime;
  const offsets = [0];
  for (const unit of graphemes(text)) offsets.push(offsets.at(-1) + unit.length);
  const {nav, previous, next, indicator} = pageNavigation(element, options);
  const actions = (options.actions ?? []).filter(Boolean);
  const signature = options.signature;
  const probe = doc.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.className = 'gift-message-probe';
  element.getRootNode().querySelector('body')?.append(probe);
  if (!probe.isConnected) element.getRootNode().append(probe);
  const probeStyle = probe.style;
  Object.assign(probeStyle, {
    position: 'fixed', inset: '0 auto auto -200vw', height: 'auto', margin: '0', padding: '0',
    border: '0', boxSizing: 'content-box', visibility: 'hidden', pointerEvents: 'none',
    transition: 'none', animation: 'none',
  });

  element.classList.add('gift-message-text');
  if (!element.hasAttribute('dir')) element.dir = 'auto';
  if (!element.hasAttribute('tabindex')) element.tabIndex = 0;
  element.setAttribute('aria-label', 'رسالة الهدية');
  element.textContent = '';
  let pages = [], pageIndex = 0, readThrough = options.initialReadThrough ?? 0, writer, frame, key, completedOnce = false;
  let renderedNode = element.firstChild;
  let paused = false, waiting = Boolean(options.wait), skip = false, lastTurn = -Infinity;
  const shown = new Map();
  const originalVisibility = new Map(actions.map(action => [action, action.style.visibility]));
  const signatureVisibility = signature?.style.visibility;

  function update(complete) {
    const final = pages.length > 0 && pageIndex === pages.length - 1;
    element.dataset.typing = complete ? 'complete' : 'writing';
    element.dataset.page = String(pageIndex + 1);
    element.dataset.pages = String(pages.length);
    nav.dataset.single = String(pages.length <= 1);
    previous.disabled = pageIndex === 0;
    next.disabled = !complete || final;
    next.style.visibility = complete && !final ? '' : 'hidden';
    indicator.textContent = (pageIndex + 1) + ' / ' + pages.length;
    indicator.setAttribute('aria-label', 'الصفحة ' + (pageIndex + 1) + ' من ' + pages.length);
    if (signature) signature.style.visibility = final && complete ? signatureVisibility : 'hidden';
    for (const action of actions) {
      action.style.visibility = final && complete ? originalVisibility.get(action) : 'hidden';
    }
    options.onStateChange?.(final && complete);
    if (final && complete) {
      options.onComplete?.();
      if (!completedOnce) {
        completedOnce = true;
        options.onFirstComplete?.();
      }
    }
  }
  function cursor() {
    const page = pages[pageIndex];
    if (!page) return options.initialOffset ?? 0;
    return offsets[page.start] + (element.textContent?.length ?? 0);
  }
  function saveProgress() {
    const page = pages[pageIndex];
    if (!page) return;
    const offset = cursor();
    shown.set(offsets[page.start], offset);
    if (offsets[page.start] <= readThrough) readThrough = Math.max(readThrough, offset);
  }
  function render(changing) {
    writer?.dispose();
    writer = undefined;
    const page = pages[pageIndex];
    const start = offsets[page.start], end = offsets[page.end];
    const value = text.slice(start, end);
    if (changing && !win.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      element.getAnimations?.().filter(animation => animation.id === 'gift-message-page').forEach(animation => animation.cancel());
      const frames = options.transition === 'paper'
        ? [{opacity: .28, transform: 'perspective(700px) rotateY(6deg) translateX(4px)'}, {opacity: 1, transform: 'none'}]
        : [{opacity: .25, filter: 'blur(2px)'}, {opacity: 1, filter: 'none'}];
      element.animate?.(frames, {duration: 240, easing: 'ease-out', id: 'gift-message-page'});
    }
    const known = Math.max(readThrough, shown.get(start) ?? 0);
    if (known >= end || skip) {
      skip = false;
      element.textContent = value;
      renderedNode = element.firstChild;
      saveProgress();
      update(true);
      return;
    }
    update(false);
    let initial = 0;
    while (page.start + initial < page.end && offsets[page.start + initial] < known) initial++;
    writer = createWriter(element, value, {...options, start: initial, startOffset: offsets[page.start + initial] - start, onComplete() {
      saveProgress();
      update(true);
    }});
    renderedNode = element.firstChild;
    if (paused) writer.pause();
  }
  function measure() {
    frame = undefined;
    if (waiting || paused || signal.aborted || !element.isConnected) return;
    const computed = win.getComputedStyle(element);
    const number = name => Number.parseFloat(computed.getPropertyValue(name)) || 0;
    const innerWidth = number('width') - number('border-left-width') - number('border-right-width');
    const width = innerWidth - number('padding-left') - number('padding-right');
    const availableHeight = () => element.clientHeight - number('padding-top') - number('padding-bottom');
    const height = availableHeight();
    if (width <= 0 || height <= 0) return;
    const metrics = metricProperties.map(name => [name, computed.getPropertyValue(name)]);
    const nextKey = JSON.stringify([width, height, metrics, doc.fonts?.status]);
    if (nextKey === key) return;
    const old = pages[pageIndex];
    const offset = old ? cursor() : (options.initialOffset ?? 0);
    // A fully displayed page can be remeasured as soon as its controls appear.
    // Keep that page's beginning visible so its earlier lines remain reachable.
    const anchor = old && offset >= offsets[old.end] ? offsets[old.start] :
      old && offset > offsets[old.start] ? offset - 1 : offset;
    saveProgress();
    for (const [name, value] of metrics) probeStyle.setProperty(name, value);
    probeStyle.width = width + 'px';
    const fits = (candidate, room) => {
      // An explicit newline leaves a final empty line. The marker exists only in the measuring box.
      probe.textContent = /[\r\n]$/u.test(candidate) ? candidate + '\u200b' : candidate;
      return probe.getBoundingClientRect().height <= room + .05;
    };
    nav.dataset.single = 'true';
    const single = fits(text, availableHeight());
    nav.dataset.single = String(single);
    const pageHeight = availableHeight();
    key = JSON.stringify([width, pageHeight, metrics, doc.fonts?.status]);
    pages = single ? [{start: 0, end: offsets.length - 1}] : splitPages(text, offsets, candidate => fits(candidate, pageHeight));
    probe.textContent = '';
    const index = pages.findIndex(page => offsets[page.end] > anchor);
    pageIndex = index < 0 ? pages.length - 1 : index;
    render(false);
  }
  function queue() {
    if (frame === undefined && !signal.aborted) frame = win.requestAnimationFrame(measure);
  }
  function turn(change) {
    if (!pages.length || (change > 0 && writer?.typing)) return;
    const target = pageIndex + change;
    if (target < 0 || target >= pages.length) return;
    saveProgress();
    pageIndex = target;
    render(true);
    if (nav.contains(nav.getRootNode().activeElement)) element.focus({preventScroll: true});
  }
  function activate(event, direction) {
    const time = win.performance.now();
    if (event.isTrusted && time - lastTurn < 240) return;
    lastTurn = time;
    turn(direction);
  }
  previous.addEventListener('click', event => activate(event, -1), {signal});
  next.addEventListener('click', event => activate(event, 1), {signal});
  const handle = {
    get typing() { return !pages.length || Boolean(writer?.typing); },
    current: () => nav.isConnected && element.firstChild === renderedNode,
    get offset() { return offsets[pages[pageIndex]?.start] ?? (options.initialOffset ?? 0); },
    snapshot() {
      saveProgress();
      return {offset: Math.max(handle.offset, cursor() - 1), readThrough};
    },
    restore(position) {
      if (signal.aborted || !pages.length) return;
      const index = pages.findIndex(page => offsets[page.end] > position.offset);
      pageIndex = index < 0 ? pages.length - 1 : index;
      readThrough = Math.max(readThrough, position.readThrough);
      render(false);
    },
    start() { waiting = false; queue(); },
    finish() {
      if (waiting || !pages.length) { skip = true; handle.start(); }
      else writer?.finish();
    },
    pause() { paused = true; writer?.pause(); },
    resume() { paused = false; writer?.resume(); queue(); },
    dispose() {
      lifetime.abort();
      observer.disconnect();
      writer?.dispose();
      if (frame !== undefined) win.cancelAnimationFrame(frame);
      if (signature) signature.style.visibility = signatureVisibility;
      for (const action of actions) action.style.visibility = originalVisibility.get(action);
      nav.remove();
      probe.remove();
    },
  };
  const reveal = event => {
    if ((!event.key || event.key === 'Enter' || event.key === ' ') && handle.typing) {
      event.preventDefault();
      event.stopPropagation();
      handle.finish();
    }
  };
  element.addEventListener('click', reveal, {signal});
  element.addEventListener('keydown', reveal, {signal});
  const observer = new win.ResizeObserver(queue);
  observer.observe(element);
  win.addEventListener('resize', queue, {signal, passive:true});
  const fontChanged = () => { key = undefined; queue(); };
  doc.fonts?.addEventListener('loadingdone', fontChanged, {signal});
  void doc.fonts?.ready.then(fontChanged);
  update(false);
  queue();
  return handle;
}

const mounted = new WeakMap();

export function mountTypedMessage(element, text, options = {}) {
  const previous = mounted.get(element);
  if (previous?.text === text && previous.current()) return previous;
  previous?.dispose();
  element.classList.add('ux-message');
  element.setAttribute('role', 'region');
  const actions = options.actions ?? [];
  for (const action of actions) {
    action.style.display = action.hidden ? '' : 'block';
    action.classList.add('show');
    action.disabled = false;
  }
  const pager = mountMessagePages(element, text, {
    ...options,
    onComplete: undefined,
    onFirstComplete: options.onComplete,
  });
  const record = {
    text, get typing() { return pager.typing; },
    current: pager.current,
    finish: () => pager.finish(), pause: () => pager.pause(), resume: () => pager.resume(),
    dispose() { pager.dispose(); mounted.delete(element); },
  };
  mounted.set(element, record);
  return record;
}
