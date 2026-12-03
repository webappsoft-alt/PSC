import { memo, useEffect, useMemo } from "react";
import { Dimensions, StyleSheet } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";

/**
 * "Old TV station" screen background for No Connection (client, Dec 2026:
 * "a screen with this gif, similar to an old tv station, but with our PSC
 * star"). The client's GIF is a rainbow moiré; it is drawn here instead of
 * shipped as a video: two sets of thin concentric rings — one grey, one in
 * shifting hues — drift past each other, and their interference makes the
 * moving moiré. A faint flicker sells the CRT feel. All motion runs on the
 * UI thread (two transformed layers), nothing re-renders.
 */
const { width: W, height: H } = Dimensions.get("window");
const R = Math.hypot(W, H); // rings reach every corner wherever the centre drifts
const STEP = 5;
const COUNT = Math.ceil(R / STEP);

const Rings = memo(({ hue }) => {
  const rings = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => ({
        r: (i + 1) * STEP,
        c: hue ? `hsl(${(i * 23) % 360}, 90%, 60%)` : "#9A9A9A",
      })),
    [hue],
  );
  return (
    <Svg width={R * 2} height={R * 2}>
      {rings.map((g) => (
        <Circle key={g.r} cx={R} cy={R} r={g.r} fill="none" stroke={g.c} strokeWidth={1.6} />
      ))}
    </Svg>
  );
});

const TvStaticBackground = ({ opacity = 0.32 }) => {
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  const flick = useSharedValue(1);
  useEffect(() => {
    const ease = Easing.inOut(Easing.sin);
    a.value = withRepeat(withTiming(1, { duration: 7000, easing: ease }), -1, true);
    b.value = withRepeat(withTiming(1, { duration: 9500, easing: ease }), -1, true);
    flick.value = withRepeat(
      withSequence(
        withTiming(0.82, { duration: 70 }),
        withTiming(1, { duration: 90 }),
        withTiming(0.9, { duration: 1400 }),
        withTiming(1, { duration: 900 }),
      ),
      -1,
      false,
    );
    return () => {
      cancelAnimation(a);
      cancelAnimation(b);
      cancelAnimation(flick);
    };
  }, [a, b, flick]);

  const grey = useAnimatedStyle(() => ({
    transform: [{ translateX: -R + W * (0.35 + 0.3 * a.value) }, { translateY: -R + H * (0.3 + 0.25 * b.value) }],
  }));
  const hue = useAnimatedStyle(() => ({
    transform: [{ translateX: -R + W * (0.65 - 0.3 * b.value) }, { translateY: -R + H * (0.7 - 0.3 * a.value) }],
  }));
  const wrap = useAnimatedStyle(() => ({ opacity: opacity * flick.value }));

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, wrap]}>
      <Animated.View style={[styles.layer, grey]}>
        <Rings />
      </Animated.View>
      <Animated.View style={[styles.layer, styles.hue, hue]}>
        <Rings hue />
      </Animated.View>
    </Animated.View>
  );
};

export default memo(TvStaticBackground);

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  layer: { position: "absolute", left: 0, top: 0, width: R * 2, height: R * 2 },
  hue: { opacity: 0.85 },
});
