import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Dimensions, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import fonts from "../assets/fonts";
import CustomText from "./CustomText";
import Icons from "./Icons";
import PscLoader from "./PscLoader";

/**
 * Upload status as a "morph island" (client, Dec 2026 — the 21st.dev
 * morph-island: a dynamic-island style pill that morphs between idle,
 * uploading and done; one state drives it).
 *  · idle    — a small black capsule drops in under the status bar
 *  · uploading — it springs open into a row: PSC star loader · message ·
 *    a thin progress track with a sweeping segment
 *  · done    — it springs to a short "check · message" pill, holds, then
 *    shrinks back to the capsule and lifts away.
 * Imperative API kept: show(message) / hide(); new: done(message).
 */
const { width: SW } = Dimensions.get("window");
const SPRING = { damping: 18, stiffness: 190, mass: 0.9 };
const IDLE = { w: 112, h: 34 };
const OPEN = { w: Math.min(SW - 24, 340), h: 58 };
const DONE = { w: Math.min(SW - 24, 260), h: 44 };
const HOLD_MS = 1400;

const UploadProgress = forwardRef((props, ref) => {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState(null); // null | "uploading" | "done"
  const [message, setMessage] = useState("");
  const timers = useRef([]);

  const y = useSharedValue(-120);
  const w = useSharedValue(IDLE.w);
  const h = useSharedValue(IDLE.h);
  const content = useSharedValue(0);
  const sweep = useSharedValue(0);

  // always under the status bar: on Dynamic Island phones it used to open at
  // 11pt, and the system clock / icons drew over the pill ("Uploading" on top
  // of the time — simulator check, Dec 3)
  const top = insets.top + 6;

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => clear, []);

  const unmount = useCallback(() => setPhase(null), []);

  const morph = (size) => {
    w.value = withSpring(size.w, SPRING);
    h.value = withSpring(size.h, SPRING);
  };

  const leave = useCallback(() => {
    clear();
    content.value = withTiming(0, { duration: 120 });
    w.value = withDelay(100, withSpring(IDLE.w, SPRING));
    h.value = withDelay(100, withSpring(IDLE.h, SPRING));
    y.value = withDelay(380, withTiming(-120, { duration: 260, easing: Easing.in(Easing.cubic) }, (f) => f && runOnJS(unmount)()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unmount]);

  const show = useCallback(
    (msg) => {
      clear();
      setMessage(msg || "Uploading...");
      setPhase("uploading");
      // drop in as the small capsule, then open up
      w.value = IDLE.w;
      h.value = IDLE.h;
      content.value = 0;
      y.value = withSpring(top, SPRING);
      later(() => {
        morph(OPEN);
        content.value = withDelay(140, withTiming(1, { duration: 200 }));
      }, 220);
      sweep.value = 0;
      sweep.value = withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.cubic) }), -1, false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [top],
  );

  const done = useCallback(
    (msg) => {
      clear();
      cancelAnimation(sweep);
      content.value = withSequence(withTiming(0, { duration: 110 }), withTiming(1, { duration: 200 }));
      later(() => {
        setMessage(msg || "Uploaded");
        setPhase("done");
        morph(DONE);
      }, 110);
      later(leave, 110 + HOLD_MS);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [leave],
  );

  const hide = useCallback(() => {
    cancelAnimation(sweep);
    leave();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leave]);

  useImperativeHandle(ref, () => ({ show, hide, done }), [show, hide, done]);

  const island = useAnimatedStyle(() => ({
    width: w.value,
    height: h.value,
    borderRadius: h.value / 2,
    transform: [{ translateY: y.value }],
  }));
  const inner = useAnimatedStyle(() => ({
    opacity: content.value,
    transform: [{ scale: 0.92 + 0.08 * content.value }],
  }));
  const bar = useAnimatedStyle(() => {
    const track = OPEN.w - 32;
    return { transform: [{ translateX: -track * 0.4 + track * 1.4 * sweep.value }] };
  });

  if (!phase) return null;

  return (
    <View pointerEvents="none" style={styles.host}>
      <Animated.View style={[styles.island, island]}>
        <Animated.View style={[styles.inner, inner]}>
          {phase === "uploading" ? (
            <View style={styles.col}>
              <View style={styles.row}>
                <PscLoader size={18} />
                <CustomText
                  label={message}
                  fontSize={13}
                  fontFamily={fonts.medium}
                  color="#FFFFFF"
                  numberOfLines={1}
                  containerStyle={styles.flex}
                />
              </View>
              <View style={styles.track}>
                <Animated.View style={[styles.sweep, bar]} />
              </View>
            </View>
          ) : (
            <View style={[styles.row, styles.center]}>
              <View style={styles.check}>
                <Icons family="MaterialSymbolsRounded" name="check" size={14} color="#121212" />
              </View>
              <CustomText label={message} fontSize={13} fontFamily={fonts.medium} color="#FFFFFF" numberOfLines={1} />
            </View>
          )}
        </Animated.View>
      </Animated.View>
    </View>
  );
});

export default UploadProgress;

const styles = StyleSheet.create({
  host: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 9998, alignItems: "center" },
  island: {
    backgroundColor: "#000000",
    overflow: "hidden",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 10,
  },
  inner: { paddingHorizontal: 16 },
  col: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  center: { justifyContent: "center" },
  flex: { flex: 1 },
  track: { height: 3, borderRadius: 2, backgroundColor: "rgba(255, 255, 255, 0.12)", overflow: "hidden" },
  sweep: { width: "40%", height: 3, borderRadius: 2, backgroundColor: "#FFFFFF" },
  check: { width: 18, height: 18, borderRadius: 9, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
});
