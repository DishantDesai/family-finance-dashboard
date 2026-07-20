import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";

/**
 * Animates a numeric value from 0 to `target` with an ease-out cubic curve.
 * Respects `prefers-reduced-motion` by snapping straight to the target.
 */
export function useCountUp(target: number, duration = 900): number {
  const [value, setValue] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) {
      setValue(target);
      return;
    }
    if (!Number.isFinite(target) || target === 0) {
      setValue(target || 0);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(target * eased);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduce]);

  return value;
}
