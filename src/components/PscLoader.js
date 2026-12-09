import LottieView from "lottie-react-native";
import { memo, useEffect, useMemo, useRef } from "react";
import { StyleSheet, View } from "react-native";

/**
 * PSC loader — the PSC star outline (Figma Home-Feed › Refresh-section,
 * "Group 1000005268" 8844:9819: 32 × 32, stroke 2.13 inside).
 *
 * Behaves like X's logo (client reference recording):
 *  · "idle"  — the dimmed outline (while you pull)
 *  · "trace" — a white line draws itself round the outline, eases, holds a
 *              beat, and starts again until the work is done
 *  · "full"  — the outline fully drawn (the moment a refresh completes)
 *
 * The whole thing is one Lottie built here from the star path: the dim
 * outline and the trace (trim-path end 0 → 100 %) are two layers of the same
 * composition. lottie-ios renders it with Core Animation, i.e. off the app's
 * threads: it keeps running smoothly while JS or the UI thread are busy
 * re-rendering a screen (the client saw the old JS / Reanimated trace stop
 * mid-way and jump). Round joins + caps: the star's sharp tips with miter
 * joins made one corner stick out.
 */
// Figma star path (M16 0 C16 0 16.883 8.24 20.321 11.679 … Z), as cubic
// segments [p0, c1, c2, p1] in the 32 × 32 box
const SW = 2.133; // Figma stroke, inside
const K = (32 - SW) / 32; // "inside" stroke: the star scaled into the inner box
const T = SW / 2;

const SEGMENTS = [
  [[16, 0], [16, 0], [16.883, 8.24], [20.321, 11.679]],
  [[20.321, 11.679], [23.76, 15.117], [32, 16], [32, 16]],
  [[32, 16], [32, 16], [23.76, 16.883], [20.321, 20.321]],
  [[20.321, 20.321], [16.883, 23.76], [16, 32], [16, 32]],
  [[16, 32], [16, 32], [15.117, 23.76], [11.679, 20.321]],
  [[11.679, 20.321], [8.24, 16.883], [0, 16], [0, 16]],
  [[0, 16], [0, 16], [8.24, 15.117], [11.679, 11.679]],
  [[11.679, 11.679], [15.117, 8.24], [16, 0], [16, 0]],
];
const inner = ([x, y]) => [T + K * x, T + K * y];

const FPS = 60;
const DRAW = 54; // 0.9 s draw
const END = 65; // + 0.18 s hold, then loop

const rgb01 = (color) => {
  const hex = String(color || "#FFFFFF").replace("#", "");
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).concat(1);
  }
  const m = String(color).match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b] = m[1].split(",").map((v) => parseFloat(v));
    return [r / 255, g / 255, b / 255, 1];
  }
  return [1, 1, 1, 1];
};

// Lottie JSON: the dim outline + the trace drawing itself round it (trim-path
// end 0 → 100 %), both in ONE composition. They used to be two renderers
// (an SVG outline under a Lottie trace): the two strokes never sat on the
// same pixels, so the star looked doubled / overlapping (client, PIN screen).
const loaderAnimation = (color, baseOpacity) => {
  const v = [];
  const i = [];
  const o = [];
  SEGMENTS.forEach(([p0, c1], n) => {
    const P0 = inner(p0);
    const C1 = inner(c1);
    const prevC2 = inner(SEGMENTS[(n + SEGMENTS.length - 1) % SEGMENTS.length][2]);
    v.push(P0);
    o.push([C1[0] - P0[0], C1[1] - P0[1]]);
    i.push([prevC2[0] - P0[0], prevC2[1] - P0[1]]);
  });
  const transform = {
    ty: "tr",
    p: { a: 0, k: [0, 0] },
    a: { a: 0, k: [0, 0] },
    s: { a: 0, k: [100, 100] },
    r: { a: 0, k: 0 },
    o: { a: 0, k: 100 },
  };
  const path = { ty: "sh", nm: "path", ks: { a: 0, k: { c: true, v, i, o } } };
  const stroke = (opacity) => ({
    ty: "st",
    nm: "stroke",
    c: { a: 0, k: rgb01(color) },
    o: { a: 0, k: opacity },
    w: { a: 0, k: SW },
    lc: 2,
    lj: 2,
  });
  const layer = (ind, nm, shapes) => ({
    ddd: 0,
    ind,
    ty: 4,
    nm,
    sr: 1,
    ks: {
      o: { a: 0, k: 100 },
      r: { a: 0, k: 0 },
      p: { a: 0, k: [0, 0, 0] },
      a: { a: 0, k: [0, 0, 0] },
      s: { a: 0, k: [100, 100, 100] },
    },
    ao: 0,
    shapes: [{ ty: "gr", nm, it: shapes }],
    ip: 0,
    op: END,
    st: 0,
    bm: 0,
  });
  return {
    v: "5.7.4",
    fr: FPS,
    ip: 0,
    op: END,
    w: 32,
    h: 32,
    nm: "psc-loader",
    ddd: 0,
    assets: [],
    layers: [
      // drawn on top: the trace
      layer(1, "trace", [
        path,
        stroke(100),
        {
          ty: "tm",
          nm: "trim",
          s: { a: 0, k: 0 },
          e: {
            a: 1,
            k: [
              { t: 0, s: [0], o: { x: [0.45], y: [0] }, i: { x: [0.55], y: [1] } },
              { t: DRAW, s: [100], h: 1 },
              { t: END, s: [100] },
            ],
          },
          o: { a: 0, k: 0 },
          m: 1,
        },
        transform,
      ]),
      // underneath: the dim outline
      layer(2, "base", [path, stroke(Math.round(baseOpacity * 100)), transform]),
    ],
  };
};

const cache = new Map();
const loaderFor = (color, baseOpacity) => {
  const key = `${color}|${baseOpacity}`;
  if (!cache.has(key)) cache.set(key, loaderAnimation(color, baseOpacity));
  return cache.get(key);
};

// progress at which the trace is complete ("full")
const FULL_PROGRESS = DRAW / END;

const PscLoader = ({ size = 32, color = "#FFFFFF", mode = "trace", baseOpacity = 0.32, style, testID }) => {
  const ref = useRef(null);
  const source = useMemo(() => loaderFor(color, baseOpacity), [color, baseOpacity]);
  // one Lottie view, three modes: idle = frame 0 (outline only), full = the
  // trace complete, trace = looping. Driven by commands (play / pause /
  // reset) so switching modes never mounts or unmounts a renderer — the
  // outline and the trace stay on exactly the same pixels throughout.
  useEffect(() => {
    const view = ref.current;
    if (!view) return;
    if (mode === "trace") view.play();
    else if (mode === "full") view.pause();
    else view.reset();
  }, [mode, source]);
  return (
    <View
      testID={testID}
      style={[{ width: size, height: size }, style]}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
    >
      <LottieView
        ref={ref}
        source={source}
        autoPlay={mode === "trace"}
        loop
        progress={mode === "full" ? FULL_PROGRESS : 0}
        renderMode="AUTOMATIC"
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};

export default memo(PscLoader);
