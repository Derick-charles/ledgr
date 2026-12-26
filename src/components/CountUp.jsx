import { useEffect, useRef, useState } from 'react';

const still = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// A number that counts up to its value when it appears, and eases to a new
// value when it changes. `format` turns the in-between numbers into text.
export default function CountUp({ value, format = (v) => String(Math.round(v)), duration = 650 }) {
  const target = Number.isFinite(value) ? value : 0;
  const [shown, setShown] = useState(still() ? target : 0);
  const from = useRef(still() ? target : 0);
  useEffect(() => {
    if (still() || from.current === target) { setShown(target); from.current = target; return undefined; }
    const start = performance.now(), a = from.current;
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = a + (target - a) * eased;
      from.current = v; setShown(v);
      if (t < 1) raf = requestAnimationFrame(tick); else { from.current = target; setShown(target); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return <>{format(shown)}</>;
}
