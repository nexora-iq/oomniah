export function keepInitialBrandLoader(root: HTMLElement) {
  const layer = document.getElementById('oomnia-page-loader');
  const mark = layer?.querySelector('picture');
  if (!layer || !mark) return;
  const targetSelector = '.of-navbar .of-brand img,.aw-header .aw-logo img,.ap-brand img,.founder-mobile-toggle img';
  let finished = false;
  let frame = 0;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const observer = new MutationObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(check);
  });
  const stop = () => {
    if (finished) return;
    finished = true;
    observer.disconnect();
    cancelAnimationFrame(frame);
    document.body.dataset.brandBootDone = '';
  };
  function check() {
    if (finished || !root.dataset.mounted || root.querySelector('[data-page-loading]')) return;
    const target = Array.from(root.querySelectorAll<HTMLImageElement>(targetSelector)).find(img => {
      const bounds = img.getBoundingClientRect();
      return bounds.width && bounds.height && bounds.top >= 0 && bounds.bottom < innerHeight && bounds.left >= 0 && bounds.right <= innerWidth && getComputedStyle(img).visibility==='visible';
    });
    if (root.querySelector('[data-workspace-boot]')) return;
    if (!target || document.hidden || motion.matches || !mark?.animate || !layer) {stop(); return;}
    const from = mark.getBoundingClientRect(), to = target.getBoundingClientRect();
    layer.dataset.handoff = '';
    document.body.dataset.brandBootFlight = '';
    stop();
    const dx = to.x + to.width / 2 - from.x - from.width / 2;
    const dy = to.y + to.height / 2 - from.y - from.height / 2;
    const scale = Math.min(to.width / from.width, to.height / from.height);
    const flight = mark.animate([{transform:'none',opacity:1},{transform:`translate(${dx}px,${dy}px) scale(${scale})`,opacity:0}], {
      duration: 360, easing:'cubic-bezier(.22,1,.36,1)', fill:'forwards',
    });
    void flight.finished.catch(() => {}).then(() => {
      delete layer.dataset.handoff;
      delete document.body.dataset.brandBootFlight;
    });
  }
  observer.observe(root, {attributes:true,subtree:true,childList:true,attributeFilter:['data-mounted','data-page-loading','data-workspace-boot']});
}
