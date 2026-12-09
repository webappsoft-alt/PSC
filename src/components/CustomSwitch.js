import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { COLORS } from "../utils/COLORS";

/**
 * THE toggle of PSC — every switch in the app renders this component (also
 * through CustomToggle). Figma "Toggle - Switch" (7409:3170 Off / 7409:3174 On):
 *
 *   track 64 × 28, radius 100, padding 2
 *     on  #A19375 (every app instance overrides the kit green)
 *     off rgba(60,60,67,0.30)
 *   knob  39 × 24 capsule, #FFFFFF, no effect
 *   AX label (21 × 10 frame, y 9):
 *     on  1 × 10 white bar at x 12
 *     off 10 × 10 ring, 1pt #B3B3B3 inside stroke, at x 46.5
 *
 * Behaves like the native iOS switch (client, Dec 3–4: "toggle animation on
 * all, in the main component by default"):
 *  - tap anywhere on it → the knob springs across, the track colour follows
 *  - drag the knob → it follows the finger; on release it settles on the
 *    nearer side (and toggles if that side changed)
 *  - while the finger is down the knob stretches, and it always returns to
 *    its normal width on release / cancel — it can never stay half-way
 *
 * Gestures run on react-native-gesture-handler + Reanimated (UI thread): the
 * old Pressable lost taps inside scroll views (a 1pt move counted as a
 * scroll) and stayed in its pressed, stretched look while held. Its own
 * GestureHandlerRootView makes it work inside RN Modals / sheets too.
 */
const TRACK = { w: 64, h: 28, r: 100 };
const KNOB = { w: 39, h: 24 };
const INSET = 2;
const TRAVEL = TRACK.w - KNOB.w - INSET * 2; // 21
const STRETCH = 6; // knob grows this much while pressed (iOS)
const OFF_TINT = "rgba(60,60,67,0.30)";
const SPRING = { damping: 20, stiffness: 300, mass: 0.7 };

const CustomSwitch = ({
  setValue,
  value,
  marginRight,
  marginLeft,
  marginBottom,
  bgColor,
  disabled,
}) => {
  const on = !!value;
  const onTint = bgColor || COLORS.buttonColor;

  // 0 = off … 1 = on; drives the knob, the track colour and the AX marks
  const pos = useSharedValue(on ? 1 : 0);
  const press = useSharedValue(0);
  const dragStart = useSharedValue(0);

  const onRef = useRef(on);
  onRef.current = on;
  const setValueRef = useRef(setValue);
  setValueRef.current = setValue;

  // value changed by the parent (or confirmed after a tap / drag)
  useEffect(() => {
    pos.value = withSpring(on ? 1 : 0, SPRING);
  }, [on]); // eslint-disable-line react-hooks/exhaustive-deps

  // called on the JS thread with the side the gesture settled on
  const commit = (next) => {
    if (next !== onRef.current) setValueRef.current?.(next);
    // a parent that refuses the change: settle back on its value
    setTimeout(() => {
      if (onRef.current !== next) pos.value = withSpring(onRef.current ? 1 : 0, SPRING);
    }, 60);
  };

  const pressIn = () => {
    "worklet";
    press.value = withTiming(1, { duration: 110 });
  };
  const pressOut = () => {
    "worklet";
    press.value = withTiming(0, { duration: 160 });
  };

  const tap = Gesture.Tap()
    .enabled(!disabled)
    .hitSlop(8)
    .maxDuration(60000)
    .maxDistance(12)
    .onBegin(pressIn)
    .onEnd((_e, success) => {
      if (!success) return;
      const next = pos.value < 0.5;
      pos.value = withSpring(next ? 1 : 0, SPRING);
      runOnJS(commit)(next);
    })
    .onFinalize(pressOut);

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .hitSlop(8)
    // horizontal drags only: a vertical move scrolls the list instead
    .activeOffsetX([-4, 4])
    .failOffsetY([-10, 10])
    .onBegin(() => {
      pressIn();
      dragStart.value = pos.value;
    })
    .onUpdate((e) => {
      pos.value = Math.min(1, Math.max(0, dragStart.value + e.translationX / TRAVEL));
    })
    .onEnd(() => {
      const next = pos.value >= 0.5;
      pos.value = withSpring(next ? 1 : 0, SPRING);
      runOnJS(commit)(next);
    })
    .onFinalize(pressOut);

  const gesture = Gesture.Race(pan, tap);

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(pos.value, [0, 1], [OFF_TINT, onTint]),
  }));
  const onMarkStyle = useAnimatedStyle(() => ({ opacity: pos.value }));
  const offMarkStyle = useAnimatedStyle(() => ({ opacity: 1 - pos.value }));
  const knobStyle = useAnimatedStyle(() => {
    const grow = press.value * STRETCH;
    // the stretch grows towards the middle, as on iOS
    const x = interpolate(pos.value, [0, 1], [INSET, INSET + TRAVEL - grow]);
    return { width: KNOB.w + grow, transform: [{ translateX: x }] };
  });

  return (
    <GestureHandlerRootView style={{ marginLeft, marginRight, marginBottom }}>
      <GestureDetector gesture={gesture}>
        <View
          accessible
          accessibilityRole="switch"
          accessibilityState={{ checked: on, disabled: !!disabled }}
          accessibilityActions={[{ name: "activate" }]}
          onAccessibilityAction={() => !disabled && setValue?.(!on)}
          style={{ opacity: disabled ? 0.5 : 1 }}
        >
          <Animated.View style={[styles.track, trackStyle]}>
            <Animated.View style={[styles.onMark, onMarkStyle]} />
            <Animated.View style={[styles.offMark, offMarkStyle]} />
            <Animated.View style={[styles.knob, knobStyle]} />
          </Animated.View>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
};

export default CustomSwitch;

const styles = StyleSheet.create({
  track: {
    width: TRACK.w,
    height: TRACK.h,
    borderRadius: TRACK.r,
  },
  onMark: {
    position: "absolute",
    left: 12,
    top: 9,
    width: 1,
    height: 10,
    backgroundColor: COLORS.white,
  },
  offMark: {
    position: "absolute",
    left: 46.5,
    top: 9,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: "#B3B3B3",
  },
  knob: {
    position: "absolute",
    left: 0,
    top: INSET,
    width: KNOB.w,
    height: KNOB.h,
    borderRadius: 100,
    backgroundColor: COLORS.white,
  },
});
