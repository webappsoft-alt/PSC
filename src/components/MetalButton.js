import { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";

/**
 * Figma chat "send" circle (Inbox_General-Default 2212:6826, "Frame 1332"
 * 8647:5955) — the button that appears once the input has text:
 *   fill   = "Liquid Metal" shader @ 32%
 *   stroke = the same shader, 1pt inside, 100%
 *   shader metalRamp: #FFFFFF 0 · #CFCFCF 33% · #111111 67% · #F5F5F5 100%,
 *   angle 15°, animated (the metal flows round the outline)
 * Drawn with SVG gradients (iOS + Android); the ramp turns slowly so the
 * outline keeps moving like the Figma shader.
 */
const RAMP = [
  { o: 0, c: "#FFFFFF" },
  { o: 0.33, c: "#CFCFCF" },
  { o: 0.67, c: "#111111" },
  { o: 1, c: "#F5F5F5" },
];
const LOOP_MS = 6000;

const MetalButton = ({ size = 40, onPress, disabled, children, style, accessibilityLabel = "Send" }) => {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(spin, { toValue: 1, duration: LOOP_MS, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [spin]);
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["15deg", "375deg"] });
  const r = size / 2;
  const stops = RAMP.map((s) => <Stop key={s.o} offset={s.o} stopColor={s.c} />);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.btn, { width: size, height: size, opacity: pressed ? 0.85 : 1 }, style]}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
        <Svg width={size} height={size}>
          <Defs>
            <LinearGradient id="metal" x1="0" y1="0" x2="1" y2="0">
              {stops}
            </LinearGradient>
          </Defs>
          <Circle cx={r} cy={r} r={r} fill="url(#metal)" fillOpacity={0.32} />
          <Circle cx={r} cy={r} r={r - 0.5} fill="none" stroke="url(#metal)" strokeWidth={1} />
        </Svg>
      </Animated.View>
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
    overflow: "hidden",
  },
  icon: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
});
