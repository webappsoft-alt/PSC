import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Reanimated, {
  Easing as ReEasing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import fonts from "../assets/fonts";
import { useFontScale } from "../contexts/FontScaleContext";
import { useTheme } from "../contexts/ThemeContext";

/**
 * Rolling number (makeitanimated "Go Club daily steps counter", client Nov
 * 2026): a digit that changes slides + fades into its new value, so a count
 * that changes ("12" → "13") rolls instead of blinking. Letters
 * and symbols ($, %, ., k, M) sit still between the reels.
 *
 * Same text props as CustomText so it drops in wherever a dynamic number
 * is shown (post card counts, chart prices, balances).
 *
 * `proportional`: digits keep the font's own widths (a "1" is narrow, like
 * plain text) and each reel's width eases to its current digit — the
 * X/Robinhood price counter. Default reels are tabular (equal widths).
 * `stagger` = ms between reels (0 for values that follow a finger).
 */
const DIGITS = "0123456789";

// Digit widths per text style, measured once off-screen: each digit alone
// and after every left neighbour (digit, "." or ","). The digits are drawn
// one Text each, which loses the font's kerning — Poppins pulls a digit in
// after a "1", so without it "$218.99" showed as "$21 8.99" (Dec 2). The
// pair widths give back that kerning: kern(L, d) = W(Ld) − W(L) − W(d).
const widthCache = new Map();
const LEFT = `${DIGITS},.`;
const MEASURE = [...LEFT.split(""), ...LEFT.split("").flatMap((l) => DIGITS.split("").map((d) => l + d))];
const DigitMeasurer = ({ textStyle, onDone }) => {
  const got = useRef({});
  return (
    <View style={styles.measurer} pointerEvents="none">
      {MEASURE.map((t) => (
        <Text
          key={t}
          style={textStyle}
          onLayout={(e) => {
            got.current[t] = e.nativeEvent.layout.width;
            if (Object.keys(got.current).length === MEASURE.length) onDone(got.current);
          }}
        >
          {t}
        </Text>
      ))}
    </View>
  );
};
const kernOf = (m, left, d) => (m && left && m[left + d] != null ? m[left + d] - m[left] - m[d] : 0);

// Go Club "Daily Steps Counter" (makeitanimated, client reference), frame
// by frame from its demo video: the old digit shrinks (→ 50 %), tips back
// on X with perspective, slides up and dissolves into a motion blur while
// the new one comes up from below the same way in reverse — ~250 ms, the
// two only ever overlap small and blurred, so there is no smudge. Direction
// aware: a falling number moves down instead. (Go Club adds a Skia motion
// blur; Skia isn't in PSC, and a BlurView over the digit drew a hard edge
// across the moving glyphs — the shrink + tilt + quick fade carry it.)
const SLIDE = 0.38; // of the line height
const DUR = 260;
const EASE = ReEasing.bezier(0.22, 0.9, 0.3, 1);
const TILT = 25; // deg
const Digit = ({ digit, lineH, textStyle, delay, width, kern = 0, dir, enter }) => {
  // Reanimated (UI thread): RN Animated interpolations re-created on every
  // render froze half-way on the new architecture while scrubbing
  const p = useSharedValue(enter ? 0 : 1);
  const d = useSharedValue(dir || 1);
  const w = useSharedValue(width ?? 0);
  const cur = useRef(digit);
  const out = useRef(null); // the digit leaving, kept until its slide ends
  const animEnd = useRef(0);
  const instant = useRef(false);
  const now = Date.now();
  if (digit !== cur.current) {
    // a new value while the last one is still sliding (a finger scrubbing
    // the chart): swap at once instead of restarting — restarting every
    // frame kept each digit half faded / half slid ("cut", Dec 2). Slow
    // changes and the value where the finger rests still slide.
    if (now < animEnd.current) {
      instant.current = true;
      out.current = null;
    } else {
      instant.current = false;
      out.current = cur.current;
      animEnd.current = now + delay + DUR;
    }
    cur.current = digit;
  } else if (now >= animEnd.current) {
    out.current = null;
  }
  const mounted = useRef(false);
  useLayoutEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      // a digit that appears in a number already on screen ("9.99" →
      // "10.01") comes in with the others instead of popping in early
      if (enter) {
        d.value = dir || 1;
        animEnd.current = Date.now() + delay + DUR;
        p.value = withSequence(withTiming(0, { duration: 0 }), withDelay(delay, withTiming(1, { duration: DUR, easing: EASE })));
      }
      return;
    }
    if (instant.current) {
      p.value = 1;
      return;
    }
    d.value = dir || 1;
    p.value = withSequence(withTiming(0, { duration: 0 }), withDelay(delay, withTiming(1, { duration: DUR, easing: EASE })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [digit]);
  const firstW = useRef(true);
  useEffect(() => {
    if (width == null) return;
    if (firstW.current || instant.current) {
      firstW.current = false;
      w.value = width;
      return;
    }
    w.value = withDelay(delay, withTiming(width, { duration: DUR * 0.6, easing: EASE }));
  }, [width, w, delay]);
  const box = useAnimatedStyle(() => (width == null ? {} : { width: w.value }));
  const inStyle = useAnimatedStyle(() => {
    const q = p.value;
    return {
      opacity: Math.min(1, Math.max(0, (q - 0.25) / 0.5)),
      transform: [
        { perspective: 300 },
        { translateY: SLIDE * lineH * d.value * (1 - q) },
        { rotateX: `${-TILT * d.value * (1 - q)}deg` },
        { scale: 0.5 + 0.5 * q },
      ],
    };
  });
  const outStyle = useAnimatedStyle(() => {
    const q = p.value;
    return {
      opacity: Math.max(0, 1 - q / 0.55),
      transform: [
        { perspective: 300 },
        { translateY: -SLIDE * lineH * d.value * q },
        { rotateX: `${TILT * d.value * q}deg` },
        { scale: 1 - 0.5 * q },
      ],
    };
  });

  // no overflow clipping: with −6 % letter spacing a glyph is wider than its
  // advance, and a clipped box cut the right edge of every digit (and the
  // sliding ones top / bottom)
  return (
    <Reanimated.View style={[{ height: lineH }, box]}>
      {out.current != null ? (
        <Reanimated.Text style={[textStyle, styles.prev, { lineHeight: lineH, left: kern }, outStyle]}>{out.current}</Reanimated.Text>
      ) : null}
      <Reanimated.Text style={[textStyle, { lineHeight: lineH, marginLeft: kern }, inStyle]}>{digit}</Reanimated.Text>
    </Reanimated.View>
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
  proportional = false,
  stagger = 30,
  // 1 / −1: direction of the whole value when this number is one part of it
  // (a price drawn as "218" + ".36" must move both parts the same way)
  trend,
}) => {
  const { colors } = useTheme();
  const { isLargeTextEnabled, fontScale } = useFontScale();
  const scale = fontScale ?? (isLargeTextEnabled ? 1.25 : 1);
  const fs = fontSize * scale;
  const lh = (lineHeight ? lineHeight * scale : fs * 1.4);
  const str = value == null ? "" : String(value);
  const chars = useMemo(() => str.split(""), [str]);
  // direction of the change (number grew → digits come up from below)
  const num = Number(str.replace(/[^0-9.-]/g, ""));
  const lastNum = useRef(num);
  const dir = useRef(1);
  if (Number.isFinite(num) && num !== lastNum.current) {
    dir.current = num >= lastNum.current ? 1 : -1;
    lastNum.current = num;
  }
  const shown = useRef(false);
  useEffect(() => {
    shown.current = true;
  }, []);
  const textStyle = useMemo(
    () => ({
      fontSize: fs,
      fontFamily,
      color: color || colors.text,
      letterSpacing,
      ...(proportional ? null : { fontVariant: ["tabular-nums"] }),
      includeFontPadding: false,
    }),
    [fs, fontFamily, color, colors.text, letterSpacing, proportional],
  );
  const wKey = `k2|${fontFamily}|${fs}|${letterSpacing ?? 0}`;
  const [widths, setWidths] = useState(() => (proportional ? widthCache.get(wKey) || null : null));
  useEffect(() => {
    if (proportional) setWidths(widthCache.get(wKey) || null);
  }, [proportional, wKey]);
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
      {proportional && !widths && (
        <DigitMeasurer
          textStyle={textStyle}
          onDone={(m) => {
            widthCache.set(wKey, m);
            setWidths(m);
          }}
        />
      )}
      {chars.map((ch, i) => {
        // keyed from the right so "99.50" → "100.50" keeps its reels rolling
        const pos = chars.length - 1 - i;
        return DIGITS.includes(ch) ? (
          <Digit
            key={`d${pos}`}
            dir={trend || dir.current}
            enter={shown.current}
            digit={ch}
            lineH={lh}
            textStyle={textStyle}
            delay={i * stagger}
            width={proportional && widths ? widths[ch] + kernOf(widths, chars[i - 1], ch) : null}
            kern={proportional && widths ? kernOf(widths, chars[i - 1], ch) : 0}
          />
        ) : (
          <Text key={`s${pos}${ch}`} style={[textStyle, { lineHeight: lh }]}>
            {ch}
          </Text>
        );
      })}
    </View>
  );
};

export default memo(AnimatedNumber);

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  measurer: { position: "absolute", opacity: 0, alignItems: "flex-start" },
  prev: { position: "absolute", left: 0, top: 0 },
});
