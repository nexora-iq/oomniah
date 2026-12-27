import {useEffect, useRef, useState} from 'react';
import {count, money} from './model';

import {useReducedMotion} from './motion';

export function CountUp({value, currency = false, suffix = ''}: {value: unknown; currency?: boolean; suffix?: string}) {
  const numeric = typeof value === 'number' && Number.isFinite(value) || typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value);
  const target = numeric ? Number(value) : null;
  const reduced = useReducedMotion();
  const previous = useRef(0);
  const element = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (target === null) return;
    const started = performance.now();
    const from = previous.current;
    let frame = 0;
    function draw(now: number) {
      const ratio = Math.min(1, (now - started) / 720);
      previous.current = from + ((target ?? from) - from) * (1 - (1 - ratio) ** 3);
      setShown(previous.current);
      if (ratio < 1) frame = requestAnimationFrame(draw);
    }
    const bounds = element.current?.getBoundingClientRect();
    if (reduced || document.hidden || from === target || Math.abs(target) > Number.MAX_SAFE_INTEGER ||
        (bounds && (bounds.top >= innerHeight || bounds.bottom <= 0))) {
      previous.current = target;
      setShown(target);
    } else {
      frame = requestAnimationFrame(draw);
    }
    return () => cancelAnimationFrame(frame);
  }, [target, reduced]);
  const format = (n: unknown) => currency ? money(n) : count(typeof n === 'string' && /^-?\d+\.\d+$/.test(n) ? Number(n) : n);
  const final = format(typeof value === 'number' && currency ? String(value) : value);
  const exact = target === null || reduced || shown === target || Math.abs(target) > Number.MAX_SAFE_INTEGER;
  const displayed = exact ? final : format(currency ? String(Math.round(shown)) : Number.isInteger(target) ? Math.round(shown) : Math.round(shown * 10) / 10);
  return <span className="adm-count" data-count-target={numeric?String(value):undefined} ref={element} aria-label={final + (numeric ? suffix : '')}>
    <span aria-hidden="true">{displayed}{numeric ? suffix : ''}</span>
  </span>;
}

