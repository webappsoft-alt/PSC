import { useEffect, useRef } from "react";
import { Animated, Platform, Pressable, StyleSheet } from "react-native";

import { useTheme } from "../contexts/ThemeContext";
import { COLORS } from "../utils/COLORS";

/**
 * The one toggle used across PSC, drawn to the Figma "Toggle_On/Off"
 * component (e.g. Vision 2285:2185 → instance 2285:2192):
 *
 *   track 51 × 31, radius 99, on-fill #A19375 (the plan accent)
 *   knob  27 × 27 circle, #FFFFFF, inset 2, effect "Shadows/Knob"
 *
 * It is drawn rather than the platform <Switch> because iOS 26 renders
 * UISwitch 64 × 28 with a capsule knob — 13pt wider than the Figma control
 * — and because Figma shows no on/off (AX) marks on the track.
 */
const TRACK = { w: 51, h: 31, r: 99 };
const KNOB = 27;
const INSET = (TRACK.h - KNOB) / 2; // 2
const TRAVEL = TRACK.w - KNOB - INSET * 2; // 20

const CustomSwitch = ({
  setValue,
  value,
  marginRight,
  marginLeft,
  marginBottom,
  bgColor,
  disabled,
}) => {
  const { isDark } = useTheme();
  const on = !!value;
  const onTint = bgColor || COLORS.buttonColor;
  const offTint = isDark ? "#39393D" : "#E5E5EA";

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
              outputRange: [offTint, onTint],
            }),
          },
        ]}
      >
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
    justifyContent: "center",
  },
  knob: {
    position: "absolute",
    left: 0,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: COLORS.white,
    ...Platform.select({
      ios: {
        shadowColor: "#000000",
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
    }),
  },
});
