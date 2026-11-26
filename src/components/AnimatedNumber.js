import { memo, useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import fonts from "../assets/fonts";
import { useFontScale } from "../contexts/FontScaleContext";
import { useTheme } from "../contexts/ThemeContext";

/**
 * Rolling number (makeitanimated "Go Club daily steps counter", client Nov
 * 2026): every digit is a vertical reel 0–9 that springs to its new value,
 * so a count that changes ("12" → "13") rolls instead of blinking. Letters
 * and symbols ($, %, ., k, M) sit still between the reels.
 *
 * Same text props as CustomText so it drops in wherever a dynamic number
 * is shown (post card counts, chart prices, balances).
 */
const DIGITS = "0123456789";

const Reel = ({ digit, lineH, textStyle, delay }) => {
  const idx = DIGITS.indexOf(digit);
  const y = useRef(new Animated.Value(-idx * lineH)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      y.setValue(-idx * lineH);
      return;
    }
    Animated.spring(y, {
      toValue: -idx * lineH,
      delay,
      useNativeDriver: true,
      stiffness: 180,
      damping: 20,
      mass: 0.9,
    }).start();
  }, [idx, lineH, y, delay]);
  return (
    <View style={{ height: lineH, overflow: "hidden" }}>
      <Animated.View style={{ transform: [{ translateY: y }] }}>
        {DIGITS.split("").map((d) => (
          <Text key={d} style={[textStyle, { height: lineH, lineHeight: lineH }]}>
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
};

const AnimatedNumber = ({
  value,
  fontSize = 14,
  fontFamily = fonts.regular,
  color,
  letterSpacing,
  textAlign,
  containerStyle,
  lineHeight,
}) => {
  const { colors } = useTheme();
  const { isLargeTextEnabled, fontScale } = useFontScale();
  const scale = fontScale ?? (isLargeTextEnabled ? 1.25 : 1);
  const fs = fontSize * scale;
  const lh = (lineHeight ? lineHeight * scale : fs * 1.4);
  const str = value == null ? "" : String(value);
  const chars = useMemo(() => str.split(""), [str]);
  const textStyle = useMemo(
    () => ({
      fontSize: fs,
      fontFamily,
      color: color || colors.text,
      letterSpacing,
      fontVariant: ["tabular-nums"],
      includeFontPadding: false,
    }),
    [fs, fontFamily, color, colors.text, letterSpacing],
  );
  // a digit changing further left is the bigger change — it rolls first
  return (
    <View
      style={[
        styles.row,
        textAlign === "center" && { justifyContent: "center" },
        textAlign === "right" && { justifyContent: "flex-end" },
        containerStyle,
      ]}
    >
      {chars.map((ch, i) =>
        DIGITS.includes(ch) ? (
          <Reel key={`${i}-${chars.length}`} digit={ch} lineH={lh} textStyle={textStyle} delay={i * 30} />
        ) : (
          <Text key={`${i}-${chars.length}-${ch}`} style={[textStyle, { lineHeight: lh }]}>
            {ch}
          </Text>
        ),
      )}
    </View>
  );
};

export default memo(AnimatedNumber);

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
});
