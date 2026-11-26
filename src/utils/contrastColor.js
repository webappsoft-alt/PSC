/**
 * WCAG contrast helpers — used to pick accent colours taken from an image
 * (palette) so they still read against the surface they sit on
 * (client: "the color should be dynamic and respecting contrast ratio").
 */
const clamp01 = (v) => Math.min(1, Math.max(0, v));

export const parseColor = (input) => {
  if (!input || typeof input !== "string") return null;
  const s = input.trim();
  let m = s.match(/^#([0-9a-f]{3,4})$/i);
  if (m) {
    const h = m[1];
    return {
      r: parseInt(h[0] + h[0], 16),
      g: parseInt(h[1] + h[1], 16),
      b: parseInt(h[2] + h[2], 16),
    };
  }
  m = s.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (m) {
    const h = m[1];
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }
  m = s.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
  if (m) return { r: +m[1], g: +m[2], b: +m[3] };
  return null;
};

const toHex = ({ r, g, b }) =>
  "#" +
  [r, g, b]
    .map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0"))
    .join("");

const channel = (c) => {
  const v = c / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

export const relativeLuminance = (rgb) =>
  0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);

export const contrastRatio = (a, b) => {
  const ca = typeof a === "string" ? parseColor(a) : a;
  const cb = typeof b === "string" ? parseColor(b) : b;
  if (!ca || !cb) return 1;
  const la = relativeLuminance(ca);
  const lb = relativeLuminance(cb);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
};

const mix = (c, target, t) => ({
  r: c.r + (target.r - c.r) * t,
  g: c.g + (target.g - c.g) * t,
  b: c.b + (target.b - c.b) * t,
});

/**
 * Returns `color` nudged towards white (on a dark surface) or black (on a
 * light one) until it reaches `minRatio` against `background` (3:1 is the
 * WCAG minimum for UI components / graphics). Falls back to `fallback`
 * when the input can't be parsed.
 */
export const ensureContrast = (color, background, minRatio = 3, fallback = "#FFFFFF") => {
  const c = parseColor(color);
  const bg = parseColor(background);
  if (!c || !bg) return fallback;
  if (contrastRatio(c, bg) >= minRatio) return toHex(c);
  const darkSurface = relativeLuminance(bg) < 0.5;
  const target = darkSurface ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 };
  // walk towards the target in 5% steps, keep the first step that passes
  for (let t = 0.05; t <= 1; t += 0.05) {
    const candidate = mix(c, target, clamp01(t));
    if (contrastRatio(candidate, bg) >= minRatio) return toHex(candidate);
  }
  return toHex(target);
};
