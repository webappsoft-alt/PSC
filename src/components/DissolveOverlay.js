import { memo, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  Extrapolation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

/**
 * "Agent scan" dissolve (21st.dev agent-scan-carousel: only the line + pixel
 * effect; earlier "token reduction" reference) (client reference, Nov/Dec 2026), used when a
 * post is deleted: a glowing band sweeps across the card from left to right;
 * behind it the card is gone (covered by the screen background) and turns
 * into a cloud of small particles that lift off, drift and die out; ahead of
 * it the card is still intact.
 *
 * Reanimated, UI thread (Dec 3): the old RN-Animated native-driver version
 * mounted ~190 views and started its animation in the same commit; on Fabric
 * the native driver didn't pick it up until some other update reached the
 * screen, so the card sat untouched for 8–10 s after "Delete post" (client).
 * A Reanimated shared value starts on the UI thread the moment it's set.
 * Place it absolutely over the element.
 */
const COLS = 16;
const ROWS = 12;
const COUNT = COLS * ROWS;
const BAND = 40; // glow around the scan line
const LINE = 2; // the scan line itself (21st.dev agent-scan: a hard bright line)
const PX = 3; // pixel grid
const SWEEP = 0.78; // share of the animation the band takes to cross

const rand = (min, max) => min + Math.random() * (max - min);
const hexA = (hex, a) => {
  const h = String(hex || "#FFFFFF").replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/(.)/g, "$1$1") : h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};
const CLAMP = Extrapolation.CLAMP;

// one pixel: appears when the band reaches it, sheds up/right, dies out
const Particle = memo(({ p, progress, color }) => {
  const style = useAnimatedStyle(() => {
    const t = progress.value;
    const mid = (p.start + p.end) / 2;
    return {
      opacity: interpolate(t, [0, p.start, mid, p.end, 1], [0, 1, 0.55, 0, 0], CLAMP),
      transform: [
        { translateX: interpolate(t, [0, p.start, p.end, 1], [0, 0, p.dx, p.dx], CLAMP) },
        { translateY: interpolate(t, [0, p.start, p.end, 1], [0, 0, p.dy, p.dy], CLAMP) },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.particle,
        { left: p.x, top: p.y, width: p.size, height: p.size, backgroundColor: color },
        style,
      ]}
    />
  );
});

const DissolveOverlay = ({
  active,
  width,
  height,
  color = "#D6FF4F",
  // what shows where the card was (the screen behind the card)
  coverColor = "#121212",
  duration = 1300,
  onDone,
  style,
}) => {
  const progress = useSharedValue(0);

  // particle i leaves when the band reaches its x
  const particles = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const fx = (col + rand(0.1, 0.9)) / COLS;
        const start = Math.min(0.95, fx * SWEEP + rand(0, 0.04));
        // square pixels snapped to a grid, shed to the right and upwards
        const snap = (v) => Math.round(v / PX) * PX;
        return {
          x: snap(fx * (width || 1)),
          y: snap(((row + rand(0.1, 0.9)) / ROWS) * (height || 1)),
          dx: snap(rand(0, 72)),
          dy: snap(rand(-60, 12)),
          size: PX * (Math.random() < 0.3 ? 2 : 1),
          start,
          end: Math.min(1, start + rand(0.18, 0.32)),
        };
      }),
    [width, height],
  );

  const ready = !!(active && width && height);
  useEffect(() => {
    if (!ready) return undefined;
    progress.value = 0;
    progress.value = withTiming(1, { duration, easing: Easing.linear }, (finished) => {
      if (finished && onDone) runOnJS(onDone)();
    });
    return () => cancelAnimation(progress);
  }, [ready, duration, onDone, progress]);

  const cover = useAnimatedStyle(() => ({
    // the cover's right edge follows the band centre
    transform: [{ translateX: interpolate(progress.value, [0, SWEEP, 1], [-(width || 0), 0, 0], CLAMP) }],
  }));
  const band = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.04, SWEEP, 1], [0, 1, 1, 0], CLAMP),
    // band centre crosses from the left edge to the right edge over SWEEP
    transform: [
      {
        translateX: interpolate(
          progress.value,
          [0, SWEEP, 1],
          [-BAND / 2, (width || 0) - BAND / 2, (width || 0) + BAND],
          CLAMP,
        ),
      },
    ],
  }));

  if (!ready) return null;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, style]}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: coverColor }, cover]} />
      {particles.map((p, i) => (
        <Particle key={i} p={p} progress={progress} color={color} />
      ))}
      <Animated.View style={[styles.band, { width: BAND }, band]}>
        <LinearGradient
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          colors={[hexA(color, 0), hexA(color, 0.35), hexA(color, 0)]}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.line, { left: (BAND - LINE) / 2, width: LINE, backgroundColor: color, shadowColor: color }]} />
      </Animated.View>
    </View>
  );
};

export default memo(DissolveOverlay);

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  particle: { position: "absolute" },
  band: { position: "absolute", top: 0, bottom: 0, left: 0 },
  line: { position: "absolute", top: 0, bottom: 0, shadowOpacity: 1, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
});
