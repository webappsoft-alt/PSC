import { memo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, {
  ClipPath,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

/**
 * Figma "Glass" effect (iOS 26 glass) — the one used on every PSC back /
 * close button, search bar, chat input and glass chip:
 *   frost 4 · refraction 80% · depth 20 · dispersion 50% · light −45° @ 80%
 *
 * Pure SVG (no native glass API) so it looks the same on iOS and Android.
 * Values were measured from the Figma render of Close-Big-Button 8770:10224
 * and Bar-de-recherche 8276:9617 (4× export, #121212 backdrop, white 4% fill):
 *  • specular rim, 2/3 pt, white, brightest on its outer pixel and on the
 *    light diagonal (top-left), fading to nothing at the perpendicular
 *    diagonal (top-right / bottom-left) — see RIM_* below
 *  • depth band (refraction), 20pt deep: the top / left edges darken by
 *    black 29% and the bottom / right edges lift by white 3%, both easing
 *    out quadratically to 0 at 20pt (or the middle of the shape)
 * Checked by rendering this exact SVG next to the Figma export: every
 * sampled pixel within ±2 levels inside, rim band averages equal.
 * The frost (background blur 4) and the fill are drawn by GlassSurface.
 */

// Rim, measured per device pixel on the Figma 3× export of the chat footer
// (8714:10824) and matched on the iPhone 15 simulator: the light is
// brightest on the OUTER pixel and fades inward —
//   top / left edge:      outer 0.36 · next 0.24   (2 px = 2/3 pt)
//   bottom / right edge:  outer 0.24 · next 0.17
//   top-left diagonal:    outer 0.49
// a(p) = outer-pixel alpha for edge normal p (projection on the light):
//   0.49·p^1.28 on the light side, 0.33·|p|^1.28 on the far side; the
// inner pixel carries 0.67 × a.
const RIM_TOP = 0.49;
const RIM_BOTTOM = 0.33;
const RIM_GAMMA = 1.28;
const RIM_INNER = 0.67;
const DEPTH = 20;
const SHADE_DARK = 0.29; // black, top / left edge (Figma 3×: 14 → 10)
const SHADE_LIGHT = 0.03; // white, bottom / right edge (Figma 3×: 14 → 21)
const OFFSETS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const DEPTH_STEPS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];

// p = projection of the edge normal on the light direction (−45°, from the
// top-left): +1 top-left, 0 top-right / bottom-left, −1 bottom-right
export const rimAlpha = (p) =>
  p >= 0 ? RIM_TOP * Math.pow(p, RIM_GAMMA) : RIM_BOTTOM * Math.pow(-p, RIM_GAMMA);

const r3 = (n) => Math.round(n * 1000) / 1000;

// rounded-rect outline path, inset by `i`
const roundedRect = (w, h, r, i = 0) => {
  const x0 = i;
  const y0 = i;
  const x1 = w - i;
  const y1 = h - i;
  const rr = Math.max(0, r - i);
  return [
    `M${r3(x0 + rr)} ${r3(y0)}`,
    `H${r3(x1 - rr)}`,
    `A${r3(rr)} ${r3(rr)} 0 0 1 ${r3(x1)} ${r3(y0 + rr)}`,
    `V${r3(y1 - rr)}`,
    `A${r3(rr)} ${r3(rr)} 0 0 1 ${r3(x1 - rr)} ${r3(y1)}`,
    `H${r3(x0 + rr)}`,
    `A${r3(rr)} ${r3(rr)} 0 0 1 ${r3(x0)} ${r3(y1 - rr)}`,
    `V${r3(y0 + rr)}`,
    `A${r3(rr)} ${r3(rr)} 0 0 1 ${r3(x0 + rr)} ${r3(y0)}`,
    "Z",
  ].join(" ");
};

// one depth band (top→bottom or left→right) as gradient stops over `len`
const depthStops = (len, keyPrefix) => {
  const d = Math.min(DEPTH, len / 2);
  const stops = [];
  DEPTH_STEPS.forEach((t, i) => {
    const k = (1 - t) * (1 - t);
    stops.push(
      <Stop key={`${keyPrefix}a${i}`} offset={r3((t * d) / len)} stopColor="#000000" stopOpacity={r3(SHADE_DARK * k)} />,
    );
  });
  [...DEPTH_STEPS].reverse().forEach((t, i) => {
    const k = (1 - t) * (1 - t);
    stops.push(
      <Stop key={`${keyPrefix}b${i}`} offset={r3((len - t * d) / len)} stopColor="#FFFFFF" stopOpacity={r3(SHADE_LIGHT * k)} />,
    );
  });
  return stops;
};

let uid = 0;

const GlassShape = memo(({ width: w, height: h, borderRadius, rim, depth }) => {
  const [id] = useState(() => `g${++uid}`);
  const r = Math.max(0, Math.min(borderRadius, w / 2, h / 2));
  const s2 = Math.SQRT1_2;
  const shape = roundedRect(w, h, r);
  // two concentric strokes: the inner 2/3 pt band carries x = 0.67·a, the
  // outer 1/3 pt band tops it up so the outer pixel reaches a
  const innerA = (p) => RIM_INNER * rimAlpha(p);
  const outerA = (p) => {
    const a = rimAlpha(p);
    const x = RIM_INNER * a;
    return x >= 1 ? 0 : Math.max(0, 1 - (1 - a) / (1 - x));
  };
  const passes = [
    { key: "i", sw: 2 / 3, alpha: innerA },
    { key: "o", sw: 1 / 3, alpha: outerA },
  ].map((ps) => {
    const c = ps.sw / 2; // stroke centre line, inside the shape
    const rr = Math.max(0, r - c);
    return {
      ...ps,
      c,
      rr,
      corners: [
        { cx: r, cy: r, d: `M${r3(c)} ${r3(r)} A${r3(rr)} ${r3(rr)} 0 0 1 ${r3(r)} ${r3(c)}` },
        { cx: w - r, cy: r, d: `M${r3(w - r)} ${r3(c)} A${r3(rr)} ${r3(rr)} 0 0 1 ${r3(w - c)} ${r3(r)}` },
        { cx: w - r, cy: h - r, d: `M${r3(w - c)} ${r3(h - r)} A${r3(rr)} ${r3(rr)} 0 0 1 ${r3(w - r)} ${r3(h - c)}` },
        { cx: r, cy: h - r, d: `M${r3(r)} ${r3(h - c)} A${r3(rr)} ${r3(rr)} 0 0 1 ${r3(c)} ${r3(h - r)}` },
      ],
    };
  });

  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Defs>
        <ClipPath id={`${id}clip`}>
          <Path d={shape} />
        </ClipPath>
        {depth ? (
          <>
            <LinearGradient id={`${id}v`} x1="0" y1="0" x2="0" y2={h} gradientUnits="userSpaceOnUse">
              {depthStops(h, "v")}
            </LinearGradient>
            <LinearGradient id={`${id}h`} x1="0" y1="0" x2={w} y2="0" gradientUnits="userSpaceOnUse">
              {depthStops(w, "h")}
            </LinearGradient>
          </>
        ) : null}
        {rim
          ? passes.map((ps) =>
              ps.rr > 0
                ? ps.corners.map((k, i) => (
                    <LinearGradient
                      key={`${ps.key}${i}`}
                      id={`${id}${ps.key}${i}`}
                      x1={r3(k.cx - ps.rr * s2)}
                      y1={r3(k.cy - ps.rr * s2)}
                      x2={r3(k.cx + ps.rr * s2)}
                      y2={r3(k.cy + ps.rr * s2)}
                      gradientUnits="userSpaceOnUse"
                    >
                      {OFFSETS.map((o) => (
                        <Stop key={o} offset={o} stopColor="#FFFFFF" stopOpacity={r3(ps.alpha(1 - 2 * o))} />
                      ))}
                    </LinearGradient>
                  ))
                : null,
            )
          : null}
      </Defs>
      {depth ? (
        <G clipPath={`url(#${id}clip)`}>
          <Rect x="0" y="0" width={w} height={h} fill={`url(#${id}v)`} />
          <Rect x="0" y="0" width={w} height={h} fill={`url(#${id}h)`} />
        </G>
      ) : null}
      {rim
        ? passes.map((ps) => {
            const { c, sw, key } = ps;
            const eA = r3(ps.alpha(s2)); // top / left edges
            const eB = r3(ps.alpha(-s2)); // bottom / right edges
            return (
              <G key={key} strokeWidth={sw} fill="none">
                {w - 2 * r > 0.01 ? (
                  <>
                    <Line x1={r} y1={c} x2={w - r} y2={c} stroke="#FFFFFF" strokeOpacity={eA} />
                    <Line x1={r} y1={h - c} x2={w - r} y2={h - c} stroke="#FFFFFF" strokeOpacity={eB} />
                  </>
                ) : null}
                {h - 2 * r > 0.01 ? (
                  <>
                    <Line x1={c} y1={r} x2={c} y2={h - r} stroke="#FFFFFF" strokeOpacity={eA} />
                    <Line x1={w - c} y1={r} x2={w - c} y2={h - r} stroke="#FFFFFF" strokeOpacity={eB} />
                  </>
                ) : null}
                {ps.rr > 0 ? ps.corners.map((k, i) => <Path key={i} d={k.d} stroke={`url(#${id}${key}${i})`} />) : null}
              </G>
            );
          })
        : null}
    </Svg>
  );
});

/**
 * Absolute overlay: drop it inside any rounded container (after its fill).
 * Pass `width` / `height` when known to skip the layout pass.
 */
const GlassEffect = ({ borderRadius = 100, width, height, rim = true, depth = true }) => {
  const [size, setSize] = useState(null);
  const w = width || size?.w;
  const h = height || size?.h;
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={
        width && height
          ? undefined
          : (e) => {
              const { width: lw, height: lh } = e.nativeEvent.layout;
              if (!size || Math.abs(size.w - lw) > 0.5 || Math.abs(size.h - lh) > 0.5) setSize({ w: lw, h: lh });
            }
      }
    >
      {w > 0 && h > 0 ? <GlassShape width={w} height={h} borderRadius={borderRadius} rim={rim} depth={depth} /> : null}
    </View>
  );
};

export default GlassEffect;
