/**
 * Spinner colour for a button background (client, Nov 30): pick white or
 * #121212 from what is actually behind the spinner, so it is visible on a
 * gold / white button (dark spinner) and on a disabled grey or dark /
 * translucent button (white spinner).
 */
const parse = (c) => {
  if (!c || typeof c !== "string") return null;
  const s = c.trim().toLowerCase();
  if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  let m = /^#([0-9a-f]{3})$/.exec(s);
  if (m) {
    const [r, g, b] = m[1].split("").map((x) => parseInt(x + x, 16));
    return { r, g, b, a: 1 };
  }
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s);
  if (m) {
    return {
      r: parseInt(m[1].slice(0, 2), 16),
      g: parseInt(m[1].slice(2, 4), 16),
      b: parseInt(m[1].slice(4, 6), 16),
      a: m[2] ? parseInt(m[2], 16) / 255 : 1,
    };
  }
  m = /^rgba?\(([^)]+)\)$/.exec(s);
  if (m) {
    const [r, g, b, a = 1] = m[1].split(",").map((x) => parseFloat(x));
    return { r, g, b, a };
  }
  if (s === "white") return { r: 255, g: 255, b: 255, a: 1 };
  if (s === "black") return { r: 0, g: 0, b: 0, a: 1 };
  return null;
};

/**
 * @param {string} background - the button fill
 * @param {boolean} [isDark=true] - screen theme (a translucent fill shows
 *   the screen behind it)
 */
export const indicatorColorFor = (background, isDark = true) => {
  const c = parse(background);
  const screen = isDark ? 18 : 255; // #121212 / white page
  if (!c) return isDark ? "#FFFFFF" : "#121212";
  const mix = (v) => v * c.a + screen * (1 - c.a);
  const r = mix(c.r);
  const g = mix(c.g);
  const b = mix(c.b);
  // relative luminance (sRGB approximation)
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return lum > 0.5 ? "#121212" : "#FFFFFF";
};

export default indicatorColorFor;
