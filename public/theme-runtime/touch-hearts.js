const defaultColors = ['#f65b9d', '#ff94ba', '#e5304f', '#f34b61'];

const maxBursts = 8;
const between = (min, max) => min + Math.random() * (max - min);

export function mountTouchHearts(stage, {signal, colors = defaultColors, size = [18, 30], distance = [26, 61], duration = 1700, shape = 'heart', pressFeedback = true, accepts, keyboard, reducedGlow, edge} = {}) {
  if (signal?.aborted) return;
  const tree = stage.getRootNode();
  const touchArea = tree.host ?? stage;
  const overlay = tree.host ? tree : stage;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const bursts = new Map();

  function remove(burst) {
    clearTimeout(bursts.get(burst));
    bursts.delete(burst);
    burst.remove();
  }

  function clear() {
    for (const burst of bursts.keys()) remove(burst);
  }

  function emit(event, x, y, keyboardInput=false) {
    if (stage.ownerDocument.hidden || (motion.matches && !reducedGlow) || accepts?.(event) === false) return;
    if (bursts.size === maxBursts) remove(bursts.keys().next().value);

    // A native dialog paints above the stage. Keep its hearts in the same layer.
    const surface = event.composedPath().find(node => node instanceof HTMLDialogElement && node.open) ?? overlay;
    const button = event.composedPath().find(node => node instanceof HTMLButtonElement && !node.disabled);
    if(pressFeedback&&!motion.matches)button?.animate?.([{scale:1},{scale:.94,offset:.4},{scale:1}],{duration:210,easing:'ease-out'});
    const atEdge=edge&&event.composedPath().some(node=>node instanceof Element&&node.matches('.reading,.album,.ending,.end-screen,.gift-media__carousel,.gift-message-text,#message'));
    const quiet=motion.matches||atEdge;
    if(atEdge){
      const {left,right}=stage.getBoundingClientRect();
      x=x<(left+right)/2?left+9:right-9;
    }
    const burst = stage.ownerDocument.createElement('span');
    burst.className = 'gift-touch-hearts';
    burst.dataset.shape=shape;
    burst.setAttribute('aria-hidden', 'true');
    if(quiet)burst.dataset.quiet='';
    if(motion.matches)burst.dataset.reduced='';
    burst.style.left = x + 'px';
    burst.style.top = y + 'px';
    const lifespan=motion.matches?420:duration;
    burst.style.setProperty('--heart-duration', lifespan + 'ms');

    const count = keyboardInput&&quiet?1:Math.floor(between(1, 5));
    const direction = between(0, 2 * Math.PI);
    for (let i = 0; i < count; i++) {
      const heart = stage.ownerDocument.createElement('span');
      const angle = direction + i * 2 * Math.PI / count + between(-.25, .25);
      const length = quiet?between(3,8):between(...distance);
      heart.style.color = colors[Math.floor(Math.random() * colors.length)];
      heart.style.fontSize = between(...size) + 'px';
      heart.style.setProperty('--heart-x', Math.cos(angle) * length + 'px');
      heart.style.setProperty('--heart-y', Math.sin(angle) * length + 'px');
      burst.append(heart);
    }
    surface.append(burst);
    bursts.set(burst, setTimeout(() => remove(burst), lifespan + 48));
  }

  function onPress(event) {
    if(event.isPrimary&&event.button===0)emit(event,event.clientX,event.clientY);
  }
  function onClick(event) {
    if(!event.isTrusted||event.detail!==0)return;
    const button=event.composedPath().find(node=>node instanceof HTMLButtonElement&&!node.disabled);
    if(!button)return;
    const box=button.getBoundingClientRect();
    emit(event,box.left+box.width/2,box.top+box.height/2,true);
  }
  touchArea.addEventListener('pointerdown', onPress, {capture: true, passive: true, signal});
  if(keyboard)touchArea.addEventListener('click', onClick, {capture:true,passive:true,signal});
  stage.ownerDocument.addEventListener('visibilitychange',clear,{signal});
  motion.addEventListener('change', clear, {signal});
  signal?.addEventListener('abort', clear, {once: true});
  function dispose() {
    touchArea.removeEventListener('pointerdown', onPress, true);
    touchArea.removeEventListener('click', onClick, true);
    stage.ownerDocument.removeEventListener('visibilitychange',clear);
    motion.removeEventListener('change', clear);
    signal?.removeEventListener('abort', clear);
    clear();
  }
  return Object.assign(dispose, {clear});
}
