import MaskedView from "@react-native-masked-view/masked-view";
import { memo, useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";

/**
 * Halftone flow background (client, Dec 2026: the 21st.dev "Halftone Shader
 * Hero" — liquid marbling printed through a halftone dot screen — as the
 * topic background, "without the other elements and random colors").
 * No WebGL / Skia in PSC, so: a few large soft colour blobs drift and swirl
 * (UI-thread transforms), seen only through a fixed screen of dots
 * (MaskedView). The colours are picked from `seed` (e.g. the topic id), so
 * each topic keeps its own palette.
 */
const DOT = 6; // screen pitch
const R = 1.9; // dot radius

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const paletteFor = (seed) => {
  const base = hash(String(seed || "psc")) % 360;
  return [0, 47, 151, 223].map((d, i) => `hsl(${(base + d) % 360}, ${78 - i * 6}%, ${58 + (i % 2) * 6}%)`);
};

const Blob = ({ color, size, from, to, duration, w, h }) => {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(t);
  }, [t, duration]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (from[0] + (to[0] - from[0]) * t.value) * w - size / 2 },
      { translateY: (from[1] + (to[1] - from[1]) * t.value) * h - size / 2 },
      { scale: 0.85 + 0.3 * t.value },
    ],
  }));
  const id = `hb${color.replace(/[^0-9]/g, "")}`;
  return (
    <Animated.View style={[styles.blob, { width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={1} />
            <Stop offset="0.55" stopColor={color} stopOpacity={0.55} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
};

const HalftoneFlow = ({ seed, style, opacity = 1 }) => {
  const [box, setBox] = useState(null);
  const colors = useMemo(() => paletteFor(seed), [seed]);
  const blobs = useMemo(
    () => [
      { from: [0.1, 0.2], to: [0.7, 0.6], d: 9000 },
      { from: [0.9, 0.3], to: [0.25, 0.85], d: 11000 },
      { from: [0.5, 0.95], to: [0.85, 0.1], d: 13000 },
      { from: [0.2, 0.7], to: [0.6, 0.15], d: 10000 },
    ],
    [],
  );
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { opacity }, style]}
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
    >
      {box ? (
        <MaskedView
          style={StyleSheet.absoluteFill}
          maskElement={
            <Svg width={box.w} height={box.h}>
              <Defs>
                <Pattern id="halftone" width={DOT} height={DOT} patternUnits="userSpaceOnUse">
                  <Circle cx={DOT / 2} cy={DOT / 2} r={R} fill="#000" />
                </Pattern>
              </Defs>
              <Rect x={0} y={0} width={box.w} height={box.h} fill="url(#halftone)" />
            </Svg>
          }
        >
          <View style={[StyleSheet.absoluteFill, styles.ink]}>
            {blobs.map((b, i) => (
              <Blob
                key={i}
                color={colors[i]}
                size={Math.max(box.w, box.h) * 0.9}
                from={b.from}
                to={b.to}
                duration={b.d}
                w={box.w}
                h={box.h}
              />
            ))}
          </View>
        </MaskedView>
      ) : null}
    </View>
  );
};

export default memo(HalftoneFlow);

const styles = StyleSheet.create({
  ink: { backgroundColor: "#1A1A1A", overflow: "hidden" },
  blob: { position: "absolute", left: 0, top: 0 },
});
