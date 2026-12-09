import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";

/**
 * Figma chat "send" circle (Inbox_General-Default 2212:6826, "Frame 1332"
 * 8647:5955) — the button that appears once the input has text:
 *   fill   = "Liquid Metal" shader @ 32%
 *   stroke = the same shader, 1pt inside, 100%
 *   shader metalRamp: #FFFFFF 0 · #CFCFCF 33% · #111111 67% · #F5F5F5 100%,
 *   angle 15°
 * Client (Nov 27): only the OUTLINE is animated — the 32% fill stays still
 * at 15°, the 1pt stroke's ramp turns slowly round the circle.
 * Drawn with SVG gradients (iOS + Android).
 */
const RAMP = [
  { o: 0, c: "#FFFFFF" },
  { o: 0.33, c: "#CFCFCF" },
  { o: 0.67, c: "#111111" },
  { o: 1, c: "#F5F5F5" },
];
// Client references (Dec 7 / Dec 9 — QClay "send" button and Google "AI
// Mode", studied frame by frame): the rim is a thin DARK chrome ring, lit
// from the upper left — one broad soft silver highlight that stays put —
// and small prismatic glints (cool blue → white → warm amber) drift round
// it slowly. It is not a bright silver ring turning: the earlier rotating
// chrome bands made the whole outline glow ("glow is not correct").
const RIM = 1.5;
// the still ring: bright at the upper-left, dark at the lower-right
const CHROME = [
  { o: 0, c: "#ECECF0" },
  { o: 0.22, c: "#B8B8C0" },
  { o: 0.5, c: "#5A5A62" },
  { o: 0.78, c: "#34343A" },
  { o: 1, c: "#2A2A30" },
];
// thin, sharp glint with a cool / warm fringe
const STREAK = [
  { o: 0, c: "#FFFFFF", a: 0 },
  { o: 0.44, c: "#8FBBFF", a: 0 },
  { o: 0.47, c: "#8FBBFF", a: 0.9 },
  { o: 0.5, c: "#FFFFFF", a: 1 },
  { o: 0.53, c: "#FFB869", a: 0.9 },
  { o: 0.56, c: "#FFB869", a: 0 },
  { o: 1, c: "#FFFFFF", a: 0 },
];
// client (Dec 7, Dec 9): slower — one lap takes well over ten seconds
const STREAK_A_MS = 12000;
const STREAK_B_MS = 19000;

const MetalButton = ({ size = 40, onPress, disabled, children, style, accessibilityLabel = "Send" }) => {
  const sa = useRef(new Animated.Value(0)).current;
  const sb = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = (v, ms) =>
      Animated.loop(
        Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true, isInteraction: false }),
      );
    const loops = [run(sa, STREAK_A_MS), run(sb, STREAK_B_MS)];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [sa, sb]);
  const rotA = sa.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });
  const rotB = sb.interpolate({ inputRange: [0, 1], outputRange: ["200deg", "-160deg"] });
  const streak = STREAK.map((s) => <Stop key={s.o} offset={s.o} stopColor={s.c} stopOpacity={s.a} />);
  const r = size / 2;
  const stops = RAMP.map((s) => <Stop key={s.o} offset={s.o} stopColor={s.c} />);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.btn,
        { width: size, height: size, opacity: disabled ? 0.48 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {/* still fill: the shader ramp at 15° (cos/sin 15° on the unit box) */}
      <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="metalFill" x1="0.017" y1="0.371" x2="0.983" y2="0.629">
            {stops}
          </LinearGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill="url(#metalFill)" fillOpacity={0.32} />
      </Svg>
      {/* the rim: dark chrome, lit from the upper left (still) */}
      <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="metalRim" x1="0.1" y1="0" x2="0.9" y2="1">
            {CHROME.map((c) => (
              <Stop key={c.o} offset={c.o} stopColor={c.c} />
            ))}
          </LinearGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r - RIM / 2} fill="none" stroke="url(#metalRim)" strokeWidth={RIM} />
      </Svg>
      {/* prismatic glints drifting round the rim, opposite ways */}
      {[
        { id: "metalStreakA", r: rotA, o: 1 },
        { id: "metalStreakB", r: rotB, o: 0.7 },
      ].map((k) => (
        <Animated.View key={k.id} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: k.o, transform: [{ rotate: k.r }] }]}>
          <Svg width={size} height={size}>
            <Defs>
              <LinearGradient id={k.id} x1="0" y1="0" x2="1" y2="0">
                {streak}
              </LinearGradient>
            </Defs>
            <Circle cx={r} cy={r} r={r - RIM / 2} fill="none" stroke={`url(#${k.id})`} strokeWidth={RIM} />
          </Svg>
        </Animated.View>
      ))}
      <View pointerEvents="none" style={styles.icon}>
        {children}
      </View>
    </Pressable>
  );
};

export default MetalButton;

const styles = StyleSheet.create({
  btn: {
    borderRadius: 100,
    // no clip: the fill is already a circle, and clipping shaved the
    // rotating ring's anti-aliased edge
    overflow: "visible",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 6,
  },
  icon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
});
