import { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { BlurView } from "@react-native-community/blur";
import ReactNativeHapticFeedback from "react-native-haptic-feedback";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import fonts from "../../../../assets/fonts";
import TrimText from "../../../../components/TrimText";

/**
 * Long-press on my own message — Figma Chat › "Hold-on-message-options"
 * (8844:11451, text) / "Hold-on-message-image-options" (8844:11396):
 *
 *   the chat behind: #121212 64% + background blur 64
 *   the message stays where it was (sent bubble + meta / picture frame)
 *   16 under it, inset 16 from the bubble's edge, a column (gap 12):
 *     Edit — 28 r99, white, pad 0/10/0/8, gap 4: edit 14 #121212 ·
 *            "Edit" Medium 12 −2% #121212        (text messages only)
 *     Delete message — 28 r99 #EE1045, same padding: delete_forever 14
 *            white · "Delete message" Medium 12 −2% white
 *
 * Motion (client: "no jerk, smooth everywhere"): the backdrop fades in with
 * the pills (rise 8 + scale 0.92 → 1), the message gives a small press pop
 * and slides up only when the menu would not fit under it; everything runs
 * on the native driver and plays backwards on close.
 */
const { height: SCREEN_H } = Dimensions.get("window");
const PILLS_GAP = 16; // message → first pill
const PILL_H = 28;
const PILL_GAP = 12;
const INSET = 16;

// Figma vectors (Material Icons Round edit / delete_forever), 14 box
const EDIT_D = [
  "M8.25999 3.40674L1.55554 10.1112V12.4445H3.88888L10.5933 5.74007L8.25999 3.40674Z",
  "M12.2189 3.01788L10.9822 1.78121C10.6789 1.47788 10.1889 1.47788 9.88552 1.78121L9.08441 2.57454L11.4177 4.90788L12.2189 4.11454C12.5222 3.81121 12.5222 3.32121 12.2189 3.01788Z",
];
const DELETE_D =
  "M3.11109 11.2779C3.11109 11.9234 3.6322 12.4446 4.27776 12.4446H9.7222C10.3678 12.4446 10.8889 11.9234 10.8889 11.2779V4.27789H3.11109V11.2779ZM5.28887 6.65011C5.51442 6.42455 5.88776 6.42455 6.11331 6.65011L6.99998 7.53678L7.88665 6.65011C8.1122 6.42455 8.48553 6.42455 8.71109 6.65011C8.93665 6.87566 8.93665 7.249 8.71109 7.47455L7.82442 8.36122L8.71109 9.24789C8.93665 9.47344 8.93665 9.84678 8.71109 10.0723C8.48553 10.2979 8.1122 10.2979 7.88665 10.0723L6.99998 9.18566L6.11331 10.0723C5.88776 10.2979 5.51442 10.2979 5.28887 10.0723C5.06331 9.84678 5.06331 9.47344 5.28887 9.24789L6.17553 8.36122L5.28887 7.47455C5.06331 7.249 5.06331 6.87566 5.28887 6.65011ZM11.6666 2.91678C11.6666 3.23566 11.4022 3.50011 11.0833 3.50011H2.91665C2.59776 3.50011 2.33331 3.23566 2.33331 2.91678C2.33331 2.59789 2.59776 2.33344 2.91665 2.33344H4.66665L5.21887 1.78122C5.35887 1.64122 5.56109 1.55566 5.76331 1.55566H8.22887C8.43887 1.55566 8.63331 1.64122 8.78109 1.78122L9.33331 2.33344H11.0833C11.4022 2.33344 11.6666 2.59789 11.6666 2.91678Z";

const Pill = ({ label, paths, light, onPress, delay, progress }) => {
  const appear = progress.interpolate({
    inputRange: [0, 0.4 + delay, 1],
    outputRange: [0, 0, 1],
    extrapolate: "clamp",
  });
  return (
    <Animated.View
      style={{
        opacity: appear,
        transform: [
          { translateY: appear.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) },
          { scale: appear.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
        ],
      }}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={[styles.pill, { backgroundColor: light ? "#FFFFFF" : "#EE1045" }]}
      >
        <Svg width={14} height={14} viewBox="0 0 14 14">
          {paths.map((d) => (
            <Path key={d} d={d} fill={light ? "#121212" : "#FFFFFF"} />
          ))}
        </Svg>
        <TrimText
          label={label}
          fontSize={12}
          fontFamily={fonts.medium}
          letterSpacing={-0.24}
          color={light ? "#121212" : "#FFFFFF"}
        />
      </TouchableOpacity>
    </Animated.View>
  );
};

const MessageActionsOverlay = ({ target, onClose, onEdit, onDelete, renderMessage }) => {
  const insets = useSafeAreaInsets();
  const progress = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const closing = useRef(false);
  const visible = !!target;

  const rect = target?.rect || { x: 0, y: 0, width: 0, height: 0 };
  const canEdit = target?.item?.type === "text";
  const pillsH = canEdit ? PILL_H * 2 + PILL_GAP : PILL_H;
  // keep the menu on screen: lift the message only as much as needed
  const bottomLimit = SCREEN_H - Math.max(insets.bottom, 16) - 16;
  const overflow = rect.y + rect.height + PILLS_GAP + pillsH - bottomLimit;
  const topLimit = insets.top + 16;
  const lift = Math.max(0, Math.min(overflow, rect.y - topLimit));
  const isSender = target?.isSender !== false;

  useEffect(() => {
    if (!visible) return;
    closing.current = false;
    progress.setValue(0);
    pop.setValue(1);
    // WhatsApp-strength hold haptic (client, Dec 7: "ours is too weak")
    ReactNativeHapticFeedback.trigger("impactHeavy", {
      enableVibrateFallback: false,
      ignoreAndroidSystemSettings: false,
    });
    Animated.parallel([
      Animated.timing(progress, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.03, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.spring(pop, { toValue: 1, friction: 6, tension: 140, useNativeDriver: true }),
      ]),
    ]).start();
  }, [visible, progress, pop]);

  const close = (after) => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(progress, {
      toValue: 0,
      duration: 200,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      onClose?.();
      after?.();
    });
  };

  if (!visible) return null;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={() => close()}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Close menu">
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: progress }]} pointerEvents="none">
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={32} tintFree overlayColor="transparent" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(18, 18, 18, 0.64)" }]} />
        </Animated.View>
      </Pressable>

      <Animated.View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: rect.y,
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, -lift] }) },
          ],
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: rect.x,
            width: rect.width,
            transform: [{ scale: pop }],
          }}
        >
          {renderMessage?.()}
        </Animated.View>

        <View
          style={[
            styles.pills,
            { top: rect.height + PILLS_GAP },
            isSender
              ? { right: Dimensions.get("window").width - (rect.x + rect.width) + INSET, alignItems: "flex-end" }
              : { left: rect.x + INSET, alignItems: "flex-start" },
          ]}
        >
          {canEdit && (
            <Pill label="Edit" paths={EDIT_D} light progress={progress} delay={0} onPress={() => close(() => onEdit?.(target.item))} />
          )}
          <Pill
            label="Delete message"
            paths={[DELETE_D]}
            progress={progress}
            delay={canEdit ? 0.08 : 0}
            onPress={() => close(() => onDelete?.(target.item))}
          />
        </View>
      </Animated.View>
    </Modal>
  );
};

export default MessageActionsOverlay;

const styles = StyleSheet.create({
  pills: { position: "absolute", gap: PILL_GAP },
  pill: {
    height: PILL_H,
    borderRadius: 99,
    paddingLeft: 8,
    paddingRight: 10,
    gap: 4,
    flexDirection: "row",
    alignItems: "center",
  },
});
