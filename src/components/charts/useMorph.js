import { useEffect, useRef, useState } from "react";

/**
 * Eases an array of numbers from what is on screen to `target` (client: the
 * range change "as on X" — a line morphs into the next range's line).
 *
 * Plain React state on requestAnimationFrame, used inside a small memo'd
 * chart component: SVG paths driven by Reanimated animatedProps fell back
 * to their first frame (flat blocks) whenever the chart re-rendered on the
 * new architecture (scrub, label measure — Dec 2), a rendered `d` can't.
 * `target` must be a new array only when the data changes (useMemo).
 */
const ease = (p) => 1 - (1 - p) ** 3; // ease-out cubic

export default function useMorph(target, duration = 650) {
  const [cur, setCur] = useState(target);
  const curRef = useRef(target);
  const raf = useRef(null);
  useEffect(() => {
    const from = curRef.current;
    if (!from || !target || from.length !== target.length || from === target) {
      curRef.current = target;
      setCur(target);
      return undefined;
    }
    const t0 = Date.now();
    const step = () => {
      const p = Math.min(1, (Date.now() - t0) / duration);
      const e = ease(p);
      const v = target.map((y, i) => from[i] + (y - from[i]) * e);
      curRef.current = v;
      setCur(v);
      if (p < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [target, duration]);
  return cur;
}
