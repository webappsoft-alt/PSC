import { useEffect, useRef } from "react";
import { Animated, Pressable, StyleSheet } from "react-native";

import { COLORS } from "../utils/COLORS";

/**
 * The one toggle used across PSC, drawn to the Figma "Toggle - Switch"
 * component set (7409:3170 Off / 7409:3174 On):
 *
 *   track 64 × 28, radius 100, padding 2
 *     on  #A19375 (every app instance overrides the kit green)
 *     off rgba(60,60,67,0.30)
 *   knob  39 × 24 capsule, #FFFFFF, no effect
 *   AX label (accessibility on/off mark, 21 × 10 frame, y 9):
 *     on  1 × 10 white bar at x 12
 *     off 10 × 10 ring, 1pt #B3B3B3 inside stroke, at x 46.5
 */
const TRACK = { w: 64, h: 28, r: 100 };
const KNOB = { w: 39, h: 24 };
const INSET = 2;
const TRAVEL = TRACK.w - KNOB.w - INSET * 2; // 21
const OFF_TINT = "rgba(60,60,67,0.30)";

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

  const pos = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(pos, {
      toValue: on ? 1 : 0,
      duration: 200,
      useNativeDriver: false, // the track colour animates with the knob
    }).start();
  }, [on, pos]);

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on, disabled: !!disabled }}
      disabled={disabled}
      hitSlop={8}
      onPress={() => setValue && setValue(!on)}
      style={{ marginLeft, marginRight, marginBottom, opacity: disabled ? 0.5 : 1 }}
    >
      <Animated.View
        style={[
          styles.track,
          {
            backgroundColor: pos.interpolate({
              inputRange: [0, 1],
              outputRange: [OFF_TINT, onTint],
            }),
          },
        ]}
      >
        <Animated.View style={[styles.onMark, { opacity: pos }]} />
        <Animated.View
          style={[
            styles.offMark,
            {
              opacity: pos.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 0],
              }),
            },
          ]}
        />
        <Animated.View
          style={[
            styles.knob,
            {
              transform: [
                {
                  translateX: pos.interpolate({
                    inputRange: [0, 1],
                    outputRange: [INSET, INSET + TRAVEL],
                  }),
                },
              ],
            },
          ]}
        />
      </Animated.View>
    </Pressable>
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
