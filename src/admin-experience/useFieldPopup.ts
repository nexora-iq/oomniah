import {useLayoutEffect,type RefObject} from 'react';

export const pickerPopover = typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function'
  ? 'manual' as const : undefined;

export function useFieldPopup(open:boolean, panel:RefObject<HTMLElement|null>, trigger:RefObject<HTMLElement|null>, {
  minWidth = 0, maxWidth = Infinity, maxHeight = Infinity,
}: {minWidth?:number;maxWidth?:number;maxHeight?:number} = {}) {
  useLayoutEffect(() => {
    const popup = panel.current, button = trigger.current;
    if (!open || !popup || !button) return;
    if (pickerPopover && !popup.matches(':popover-open')) popup.showPopover();
    let frame = 0;
    function position() {
      if (!popup || !button) return;
      const bounds = button.getBoundingClientRect();
      const visual = window.visualViewport;
      const left = visual?.offsetLeft ?? 0, top = visual?.offsetTop ?? 0;
      const width = visual?.width ?? window.innerWidth, height = visual?.height ?? window.innerHeight;
      const above = Math.max(0, bounds.top - top - 12);
      const below = Math.max(0, top + height - bounds.bottom - 12);
      const paneWidth = Math.min(maxWidth, Math.max(minWidth,bounds.width), width - 16);
      const rtl = window.getComputedStyle(button).direction === 'rtl';
      const desiredLeft = rtl ? bounds.right - paneWidth : bounds.left;
      popup.style.setProperty('--picker-left', Math.max(left + 8, Math.min(desiredLeft, left + width - paneWidth - 8)) + 'px');
      popup.style.setProperty('--picker-width', paneWidth + 'px');
      const preferred = Math.min(popup.scrollHeight + 2, maxHeight);
      const opensAbove = below < preferred && above > below;
      const room = opensAbove ? above : below;
      const scrollArea = Math.min(maxHeight, Math.max(85, room));
      const proposed = opensAbove ? bounds.top - 6 - Math.min(preferred,scrollArea) : bounds.bottom + 6;
      popup.style.setProperty('--picker-height', scrollArea + 'px');
      popup.style.setProperty('--picker-top', Math.max(top + 6, Math.min(proposed,top + height - 90)) + 'px');
    }
    function queue() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(position);
    }
    position();
    const observer = new ResizeObserver(queue);
    observer.observe(popup);
    window.addEventListener('resize',queue);
    document.addEventListener('scroll',queue,true);
    window.visualViewport?.addEventListener('resize',queue);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize',queue);
      document.removeEventListener('scroll',queue,true);
      window.visualViewport?.removeEventListener('resize',queue);
    };
  },[open,panel,trigger,minWidth,maxWidth,maxHeight]);
}
