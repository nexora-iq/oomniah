import {storyLifetime} from '/theme-runtime/story-lifetime.js';
import {aimPull, minimumDraw, pointOnLine, sealImpact} from './trajectory.js';
import {drawCat} from './pixel-cat.js';

const svgNamespace = 'http://www.w3.org/2000/svg';
const degrees = angle => angle * 180 / Math.PI;
const drift = (from, to, ratio) => from + (to - from) * ratio;

export function mountBow(tree, {onGesture, onLaunch, onHit, hint, miss}) {
  const lifetime = storyLifetime(), work = storyLifetime();
  const on = lifetime.listen.bind(lifetime), $ = id => tree.getElementById(id);
  const gift = $('arrow-gift'), stage = $('stage'), grip = $('grip'), seal = $('seal');
  const bow = $('bow'), arrow = $('arrow-drawing'), trail = $('flight-trail');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let phase = 'idle', pointer, start, layout, pull, misses = 0, active = true, blinkTimer;

  function measure() {
    const box = stage.getBoundingClientRect(), goal = seal.getBoundingClientRect();
    const scale = Math.max(.66, Math.min(1.45, box.height / 410));
    return {
      w: box.width, h: box.height, scale,
      anchor: {x: box.width / 2, y: box.height - Math.min(87, Math.max(50, box.height * .23))},
      seal: {x: goal.left + goal.width / 2 - box.left, y: goal.top + goal.height / 2 - box.top},
    };
  }
  function shot(next) {
    phase = next;
    gift.dataset.shot = next;
    $('send').disabled = ['fly','hit'].includes(next);
  }
  function moveArrow(point, angle) {
    arrow.setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${degrees(angle)}) scale(${layout.scale})`);
  }
  function draw({angle, length}, positionArrow = true) {
    const flex = length / layout.scale;
    const ends = 5 + flex * .035, arc = 28 + flex * .15;
    bow.setAttribute('transform', `translate(${layout.anchor.x} ${layout.anchor.y}) rotate(${degrees(angle)}) scale(${layout.scale})`);
    const shape = `M${ends} -58 Q${arc} -41 ${arc - 8} 0 Q${arc} 41 ${ends} 58`;
    $('bow-edge').setAttribute('d', shape);
    $('bow-wood').setAttribute('d', shape);
    $('string').setAttribute('d', `M${ends} -58 L${6 - flex} 0 ${ends} 58`);
    if (positionArrow) moveArrow(pointOnLine(layout.anchor, angle, 56 * layout.scale - length), angle);
  }
  function releasePointer() {
    const id = pointer;
    pointer = undefined;
    if (id !== undefined && grip.hasPointerCapture(id)) grip.releasePointerCapture(id);
  }
  function idle() {
    shot('idle');
    trail.replaceChildren();
    arrow.removeAttribute('opacity');
    layout = measure();
    const {anchor} = layout;
    grip.style.left = anchor.x + 'px';
    grip.style.top = anchor.y + 'px';
    draw(aimPull(anchor, anchor, anchor, layout.seal));
  }
  function cancelDraw() {
    if (phase !== 'draw') return;
    releasePointer();
    idle();
  }
  function springBack() {
    const released = pull;
    cancelDraw();
    if (motion.matches || released.length === 0) return;
    const begun = performance.now();
    function settle(now) {
      if (!active || phase !== 'idle') return;
      const progress = Math.min(1,(now - begun) / 135);
      draw({...released,length:released.length * (1 - progress) ** 2});
      if (progress < 1) work.frame(settle);
      else idle();
    }
    work.frame(settle);
  }
  function blink() {
    work.cancel(blinkTimer);
    if (!active || document.hidden || phase === 'hit' || motion.matches) return;
    blinkTimer = work.later(() => {
      if (!active || phase === 'hit' || document.hidden) return;
      drawCat($('aim-cat'), 'blink');
      work.later(() => { if (phase !== 'hit') drawCat($('aim-cat')); }, 140);
      blink();
    }, 2500 + Math.random() * 1800);
  }
  function scatter(point) {
    if (motion.matches || document.hidden) return;
    const colors = ['#ba4c52','#da7078','#de5170','#e597a3'];
    for (let i = 0; i < 14; i++) {
      const particle = document.createElementNS(svgNamespace, 'rect');
      const size = i % 3 === 0 ? 7 : 4;
      const angle = i * 2 * Math.PI / 14, distance = 32 + Math.random() * 62;
      particle.setAttribute('x', point.x);
      particle.setAttribute('y', point.y);
      particle.setAttribute('width', size);
      particle.setAttribute('height', size);
      particle.setAttribute('fill', colors[i % colors.length]);
      trail.append(particle);
      const end = pointOnLine({x:0,y:0}, angle, distance);
      particle.animate([{opacity:1}, {opacity:0, transform:`translate(${end.x}px,${end.y}px)`}], {duration:640,easing:'ease-out',fill:'forwards'});
    }
  }
  function fire({angle, length}) {
    if (!active || !['idle','draw'].includes(phase)) return;
    releasePointer();
    const {anchor,scale,w,h} = layout;
    const origin = pointOnLine(anchor, angle, 56 * scale - length);
    const impact = sealImpact(origin, angle, layout.seal, Math.min(w * .21, 37 + misses * 8));
    const destination = impact ?? pointOnLine(origin, angle, Math.hypot(w,h) + 60);
    const distance = Math.hypot(origin.x - destination.x, origin.y - destination.y);
    const duration = motion.matches ? 105 : Math.min(690, Math.max(260, distance / (.69 + length / 140)));
    const begun = performance.now();
    shot('fly');
    $('hint').textContent = hint;
    draw({angle,length:0}, false);
    if (!motion.matches) bow.animate([{opacity:.76},{opacity:1}], {duration:180});
    function frame(now) {
      if (phase !== 'fly') return;
      const progress = Math.min(1, (now - begun) / duration);
      const curve = impact ? Math.min(1, progress * .82 + progress ** 3 * .18) : progress;
      const tip = {x:drift(origin.x,destination.x,curve),y:drift(origin.y,destination.y,progress)};
      moveArrow(tip, angle);
      if (!motion.matches && progress < 1 && !document.hidden) {
        const dot = document.createElementNS(svgNamespace,'rect');
        const tail = pointOnLine(tip, angle, -63 * scale);
        dot.setAttribute('x', tail.x); dot.setAttribute('y', tail.y);
        dot.setAttribute('width', '4'); dot.setAttribute('height', '4');
        dot.setAttribute('fill', '#e27688');
        trail.append(dot);
        while (trail.childElementCount > 11) trail.firstChild.remove();
        [...trail.children].forEach((node,index)=>node.style.opacity=String(.66 * ((index+1)/trail.childElementCount)));
      }
      if (progress < 1) { work.frame(frame); return; }
      trail.replaceChildren();
      arrow.setAttribute('opacity','0');
      if (impact) {
        shot('hit');
        drawCat($('aim-cat'),'happy');
        scatter(impact);
        work.later(onHit,motion.matches ? 80 : 790);
      } else {
        misses++;
        $('hint').textContent = miss;
        drawCat($('aim-cat'),'blink');
        work.later(() => {idle();drawCat($('aim-cat'));}, motion.matches ? 0 : 150);
      }
    }
    work.frame(frame);
  }

  on(grip,'pointerdown',event=>{
    if (!active || phase !== 'idle' || !event.isPrimary || event.button !== 0) return;
    onGesture(event);
    shot('draw');
    layout = measure();
    pointer = event.pointerId;
    start = {x:event.clientX,y:event.clientY};
    pull = aimPull(start,start,layout.anchor,layout.seal);
    grip.setPointerCapture(pointer);
  });
  on(grip,'pointermove',event=>{
    if (pointer !== event.pointerId || phase !== 'draw') return;
    pull = aimPull(start,{x:event.clientX,y:event.clientY},layout.anchor,layout.seal);
    draw(pull);
  });
  on(grip,'pointerup',event=>{
    if (pointer !== event.pointerId || phase !== 'draw') return;
    onGesture(event);
    pull = aimPull(start,{x:event.clientX,y:event.clientY},layout.anchor,layout.seal);
    if (pull.length >= minimumDraw) { onLaunch(event);fire(pull); }
    else springBack();
  });
  for (const type of ['pointercancel','lostpointercapture']) on(grip,type,event=>{
    if (pointer === event.pointerId) cancelDraw();
  });
  on($('send'),'click',event=>{
    if (!active || phase !== 'idle') return;
    onGesture(event);
    onLaunch(event);
    shot('draw');
    layout = measure();
    const {anchor,seal:target} = layout;
    fire({angle:Math.atan2(target.y-anchor.y,target.x-anchor.x),length:35});
  });

  const resize = () => {
    if (!active) return;
    if (phase === 'draw' || phase === 'fly') {
      releasePointer();work.clear();idle();drawCat($('aim-cat'));blink();
    } else if (phase === 'idle') idle();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  on(window,'resize',resize);
  on(motion,'change',()=>{ if(active && phase !== 'hit'){ drawCat($('aim-cat'));blink(); } });
  on(document,'visibilitychange',()=>{
    if (!active) return;
    if (document.hidden && phase !== 'hit') {
      releasePointer();work.clear();idle();drawCat($('aim-cat'));
    }
    if (!document.hidden) blink();
  });

  return {
    begin() { active = true; misses = 0; $('hint').textContent = hint; idle(); drawCat($('aim-cat')); blink(); },
    stop() { active = false; releasePointer(); work.clear(); trail.replaceChildren(); },
    dispose() { active = false; releasePointer(); observer.disconnect(); work.dispose(); lifetime.dispose(); },
  };
}
