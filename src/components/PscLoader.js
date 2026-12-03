import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { G, Path } from "react-native-svg";

/**
 * PSC loader (Figma Social Feed › Home-Feed 7331:1408, "Group 1000005268"
 * 8844:9819; client, Dec 2026: "our PSC icon but outline only … the outline
 * showing white on a clockwise animation"):
 *  · 32 × 32 PSC star outline, stroke 2.13 inside, white 8 % (Star 5)
 *  · half of the outline in white (Star 6: white 0–49 %, transparent from
 *    50 %) travelling clockwise around the star.
 *
 * Why a film strip: animating the SVG dash offset (animatedProps) froze or
 * jumped on Fabric every time the screen re-rendered (e.g. while the feed
 * loads — client: "the clockwise animation is stucking"). Now every step of
 * the loop is drawn once, side by side in one SVG, and a plain UI-thread
 * translate moves the strip under a 32pt window. Re-renders can't touch it.
 */
const STAR =
  "M16 0C16 0 16.883 8.24 20.321 11.679C23.76 15.117 32 16 32 16C32 16 23.76 16.883 20.321 20.321C16.883 23.76 16 32 16 32C16 32 15.117 23.76 11.679 20.321C8.24 16.883 0 16 0 16C0 16 8.24 15.117 11.679 11.679C15.117 8.24 16 0 16 0Z";
const LEN = 101.13; // measured length of STAR
const SW = 2.133; // Figma stroke, inside
const FRAMES = 48; // ~44 steps a second at 1.1 s a loop
const K = (32 - SW) / 32; // "inside" stroke: the star scaled into the inner box
const T = SW / 2;
// the white half fades out towards its tail (Figma gradient 0–49 %)
const TAIL = [
  { len: 0.5, o: 0.35 },
  { len: 0.36, o: 0.6 },
  { len: 0.22, o: 1 },
];

// all frames, drawn once
const Strip = memo(({ size, color }) => (
  <Svg width={size * FRAMES} height={size} viewBox={`0 0 ${32 * FRAMES} 32`}>
    {Array.from({ length: FRAMES }, (_, f) => {
      const head = (f / FRAMES) * LEN; // distance travelled clockwise
      return (
        <G key={f} transform={`translate(${32 * f + T} ${T}) scale(${K})`}>
          {TAIL.map((s) => (
            <Path
              key={s.len}
              d={STAR}
              fill="none"
              stroke={color}
              strokeOpacity={s.o}
              strokeWidth={SW / K}
              strokeLinejoin="miter"
              strokeDasharray={[s.len * LEN, LEN - s.len * LEN]}
              // the dash ends at `head`
              strokeDashoffset={s.len * LEN - head}
            />
          ))}
        </G>
      );
    })}
  </Svg>
));

const PscLoader = ({ size = 32, color = "#FFFFFF", duration = 1100, style }) => {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = 0;
    p.value = withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(p);
  }, [p, duration]);
  const strip = useAnimatedStyle(() => ({
    transform: [{ translateX: -size * Math.min(FRAMES - 1, Math.floor(p.value * FRAMES)) }],
  }));
  return (
    <View
      style={[{ width: size, height: size }, styles.clip, style]}
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
    >
      <Svg width={size} height={size} viewBox="0 0 32 32" style={StyleSheet.absoluteFill}>
        <Path
          d={STAR}
          transform={`translate(${T} ${T}) scale(${K})`}
          fill="none"
          stroke={color}
          strokeOpacity={0.08}
          strokeWidth={SW / K}
          strokeLinejoin="miter"
        />
      </Svg>
      <Animated.View style={[styles.strip, { width: size * FRAMES, height: size }, strip]}>
        <Strip size={size} color={color} />
      </Animated.View>
    </View>
  );
};

export default memo(PscLoader);

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
  strip: { position: "absolute", left: 0, top: 0 },
});
