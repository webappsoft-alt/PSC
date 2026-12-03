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
const LOOP_MS = 6000;
// 21st.dev "Liquid Metal Button" (client reference, Dec 2): the chrome rim
// isn't one sheen turning — light streaks slide round it at different
// speeds, so the edge looks like flowing metal. Two extra rims, each a
// sharp white streak on transparent, turn the opposite ways over the
// Figma ring.
// Matched frame by frame to the client's recording of the 21st.dev demo:
// a ~2pt chrome rim, always whole (silver with darker bands flowing round),
// sharp white glints with a warm (amber) leading edge and a cool (blue)
// trailing edge sliding round at different speeds, and a soft drop shadow.
const CHROME = [
  { o: 0, c: "#F4F4F6" },
  { o: 0.18, c: "#9A9AA2" },
  { o: 0.34, c: "#E6E6EA" },
  { o: 0.52, c: "#55555C" },
  { o: 0.7, c: "#D2D2D8" },
  { o: 0.86, c: "#6E6E76" },
  { o: 1, c: "#F4F4F6" },
];
const STREAK = [
  { o: 0, c: "#FFFFFF", a: 0 },
  { o: 0.4, c: "#9EC5FF", a: 0 },
  { o: 0.46, c: "#9EC5FF", a: 0.9 },
  { o: 0.5, c: "#FFFFFF", a: 1 },
  { o: 0.54, c: "#FFC27A", a: 0.9 },
  { o: 0.6, c: "#FFC27A", a: 0 },
  { o: 1, c: "#FFFFFF", a: 0 },
];
const RIM = 2;
const STREAK_A_MS = 2300;
const STREAK_B_MS = 3700;

const MetalButton = ({ size = 40, onPress, disabled, children, style, accessibilityLabel = "Send" }) => {
  const spin = useRef(new Animated.Value(0)).current;
  const sa = useRef(new Animated.Value(0)).current;
  const sb = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = (v, ms) =>
      Animated.loop(Animated.timing(v, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }));
    const loops = [run(spin, LOOP_MS), run(sa, STREAK_A_MS), run(sb, STREAK_B_MS)];
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [spin, sa, sb]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["15deg", "375deg"] });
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
      {/* the ring itself is always whole: a constant white 32% 1pt stroke.
          (Alone, the shader ramp's #111111 stop vanished on the dark bar,
          so a gap travelled round the circle — client: "it looks cut") */}
      <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Circle cx={r} cy={r} r={r - RIM / 2} fill="none" stroke="rgba(255, 255, 255, 0.4)" strokeWidth={RIM} />
      </Svg>
      {/* animated outline: the metal sheen moving round the ring */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id="metalStroke" x1="0" y1="0" x2="1" y2="1">
              {CHROME.map((c) => (
                <Stop key={c.o} offset={c.o} stopColor={c.c} />
              ))}
            </LinearGradient>
          </Defs>
          <Circle cx={r} cy={r} r={r - RIM / 2} fill="none" stroke="url(#metalStroke)" strokeWidth={RIM} />
        </Svg>
      </Animated.View>
      {/* flowing highlights (liquid metal): two streaks, opposite ways */}
      {[
        { id: "metalStreakA", r: rotA, w: RIM, o: 1 },
        { id: "metalStreakB", r: rotB, w: RIM, o: 0.75 },
      ].map((k) => (
        <Animated.View key={k.id} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: k.o, transform: [{ rotate: k.r }] }]}>
          <Svg width={size} height={size}>
            <Defs>
              <LinearGradient id={k.id} x1="0" y1="0" x2="1" y2="0">
                {streak}
              </LinearGradient>
            </Defs>
            <Circle cx={r} cy={r} r={r - k.w / 2} fill="none" stroke={`url(#${k.id})`} strokeWidth={k.w} />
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
