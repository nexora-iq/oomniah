import {mountMessagePages} from './message-runtime.js';

export function createLetterReader(dialog, paper, closeButton, signal) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const listen = (element, event, action) => element.addEventListener(event, action, {signal});
  let backdropStart, backdropTap = false, pages, source;

  function closeNow() {
    if (dialog.open) dialog.close();
    if (pages && source) {
      source.restore(pages.snapshot());
      source.resume();
    }
    pages?.dispose();
    pages = undefined;
    source = undefined;
    delete dialog.dataset.closing;
    backdropStart = undefined;
    backdropTap = false;
  }

  function close() {
    if (!dialog.open || dialog.dataset.closing) return;
    if (motion.matches) { closeNow(); return; }
    dialog.dataset.closing = 'true';
    const animation = dialog.getAnimations?.().find(item => item.animationName === 'gift-reader-close');
    if (animation) void animation.finished.then(closeNow, closeNow);
    else closeNow();
  }

  listen(dialog, 'pointerdown', event => {
    backdropTap = false;
    backdropStart = event.target === dialog && event.isPrimary && event.button === 0
      ? {id: event.pointerId, x: event.clientX, y: event.clientY} : undefined;
  });
  listen(dialog, 'pointerup', event => {
    backdropTap = !!backdropStart && backdropStart.id === event.pointerId && event.target === dialog &&
      Math.hypot(event.clientX - backdropStart.x, event.clientY - backdropStart.y) < 12;
    backdropStart = undefined;
  });
  listen(dialog, 'pointercancel', () => { backdropStart = undefined; backdropTap = false; });
  listen(dialog, 'click', event => {
    if (event.target === dialog && backdropTap) close();
    backdropTap = false;
  });
  listen(dialog, 'cancel', event => { event.preventDefault(); close(); });
  listen(closeButton, 'click', close);
  signal.addEventListener('abort', closeNow, {once: true});

  listen(dialog, 'close', () => { if (!dialog.open) closeNow(); });

  return {
    open(message, pager, sender, nextLabel) {
      if (dialog.open || signal.aborted) return;

      dialog.showModal();
      source = pager;
      const position = source?.snapshot();
      source?.pause();
      const signature = dialog.querySelector('.reader-signature');
      signature.textContent = sender ? 'من: ' + sender : '';
      signature.hidden = !sender;
      pages = mountMessagePages(paper, message, {
        initialOffset: position?.offset, initialReadThrough: position?.readThrough,
        signature, nextLabel, interval: 42, maxDuration: 18000, transition: 'paper',
      });
    },
    closeNow,
  };
}
