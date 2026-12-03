import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Dimensions, Platform, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import fonts from "../assets/fonts";
import { Images } from "../assets/images";
import { COLORS } from "../utils/COLORS";
import CustomText from "./CustomText";
import Blur from "./Blur";
import Icons from "./Icons";
import { registerToastHost } from "../utils/ToastMessage";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// Stacked alerts (client: "up to 3 alerts" like the 21st.dev Geist toast,
// and "not show all over the screen and not block clicking outside"):
// · at most 3 alive; the newest is in front, older ones peek out behind it
//   (each 10pt lower, 5 % smaller, content hidden) — tap the stack to fan
//   it out, it folds back after a few seconds
// · the same message again refreshes the one shown instead of adding a
//   copy (a failed feed load used to drop a "Network error" per request)
// · only the pills take touches; the rows around them pass taps through
const MAX = 3;
const PEEK = 10;
const GAP = 8;
const LIFE = 5000;
const SPRING = { damping: 18, stiffness: 220, mass: 0.8 };

const GlobalToast = forwardRef((props, ref) => {
  const [toasts, setToasts] = useState([]);
  const [expanded, setExpanded] = useState(false);
  const heights = useRef({});
  const [, bump] = useState(0);
  const collapseT = useRef(null);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((msg, toastType = "success") => {
    setToasts((prev) => {
      const same = prev.find((t) => t.message === msg && t.type === toastType);
      if (same) {
        // bring it to the front and restart its timer
        return [...prev.filter((t) => t !== same), { ...same, seq: Date.now() }];
      }
      const id = Date.now() + Math.random();
      return [...prev, { id, message: msg, type: toastType, seq: Date.now() }].slice(-MAX);
    });
  }, []);

  useImperativeHandle(ref, () => ({ show }), [show]);
  // innermost mounted host wins (a host inside an open Modal)
  useEffect(() => registerToastHost({ show }), [show]);
  useEffect(() => {
    if (!toasts.length) setExpanded(false);
  }, [toasts.length]);

  const toggle = useCallback(() => {
    if (collapseT.current) clearTimeout(collapseT.current);
    setExpanded((e) => {
      if (!e) collapseT.current = setTimeout(() => setExpanded(false), 4000);
      return !e;
    });
  }, []);

  const n = toasts.length;
  return (
    <View style={styles.toastContainer} pointerEvents="box-none">
      {toasts.map((toast, i) => {
        const depth = n - 1 - i; // 0 = newest, in front
        let offset = 0;
        if (expanded) for (let k = n - 1; k > i; k--) offset += (heights.current[toasts[k].id] || 36) + GAP;
        else offset = depth * PEEK;
        return (
          <ToastItem
            key={toast.id}
            toast={toast}
            depth={depth}
            offset={offset}
            expanded={expanded}
            onPress={n > 1 ? toggle : undefined}
            onHeight={(h) => {
              if (heights.current[toast.id] !== h) {
                heights.current[toast.id] = h;
                bump((x) => x + 1);
              }
            }}
            onHide={() => removeToast(toast.id)}
          />
        );
      })}
    </View>
  );
});

// client: a toast must not cover the header (title / back / actions) — it
// drops in just below the standard header row (40pt controls under the
// status bar) instead of on top of it
const TOAST_TOP = 64;

const ToastItem = ({ toast, depth, offset, expanded, onPress, onHeight, onHide }) => {
  const insets = useSafeAreaInsets();
  const base = insets.top + TOAST_TOP;
  const translateY = useSharedValue(-150);
  const drag = useSharedValue(0);
  const scale = useSharedValue(1);
  const fade = useSharedValue(1);
  const content = useSharedValue(1);
  const hideTimeout = useRef(null);
  // one line = pill; when a message wraps, a pill becomes a blob, so use a card
  const [multiline, setMultiline] = useState(false);
  const radius = multiline ? 18 : 96;

  const hide = useCallback(() => {
    translateY.value = withSpring(-150, SPRING);
    onHide();
  }, [onHide, translateY]);

  const startHideTimeout = useCallback(() => {
    if (hideTimeout.current) clearTimeout(hideTimeout.current);
    hideTimeout.current = setTimeout(hide, LIFE);
  }, [hide]);

  // a refreshed duplicate restarts its life
  useEffect(() => {
    startHideTimeout();
    return () => {
      if (hideTimeout.current) clearTimeout(hideTimeout.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast.seq]);

  useEffect(() => {
    translateY.value = withSpring(base + offset, SPRING);
    const behind = !expanded && depth > 0;
    scale.value = withSpring(behind ? 1 - 0.05 * depth : 1, SPRING);
    fade.value = withSpring(behind ? 1 - 0.15 * depth : 1, SPRING);
    content.value = withSpring(behind ? 0 : 1, SPRING);
  }, [base, offset, depth, expanded, translateY, scale, fade, content]);

  const panGesture = Gesture.Pan()
    .onBegin(() => {
      if (hideTimeout.current) runOnJS(clearTimeout)(hideTimeout.current);
    })
    .onUpdate((event) => {
      drag.value = event.translationY > 20 ? 20 + (event.translationY - 20) * 0.2 : event.translationY;
    })
    .onEnd((event) => {
      if (event.translationY < -20 || event.velocityY < -500) {
        drag.value = withSpring(-200, SPRING);
        runOnJS(hide)();
      } else {
        drag.value = withSpring(0, SPRING);
        runOnJS(startHideTimeout)();
      }
    });
  const tap = Gesture.Tap().onEnd((_e, ok) => {
    if (ok && onPress) runOnJS(onPress)();
  });
  const gesture = Gesture.Exclusive(panGesture, tap);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [{ translateY: translateY.value + drag.value }, { scale: scale.value }],
  }));
  const contentStyle = useAnimatedStyle(() => ({ opacity: content.value }));

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.toastRow, { zIndex: 10 - depth, elevation: 10 - depth }, animatedStyle]}
    >
      <GestureDetector gesture={gesture}>
        <View
          style={[styles.cardInner, { borderRadius: radius }, multiline && styles.cardMulti]}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            setMultiline(h > 40);
            onHeight(Math.round(h));
          }}
        >
          <Blur borderRadius={radius} style={{ position: "absolute" }} />
          <Animated.View style={[styles.textContainer, contentStyle]}>
            <View style={styles.icon}>
              <View style={styles.iconDot} />
              {/* Material Symbols glyphs sit low in RN's line box — same
                  centring as the shared GlassBackButton (box 1.2× size,
                  lifted 0.1× size) so the tick lines up with the text */}
              <Icons
                family="MaterialSymbolsRoundedFilled"
                name={toast.type == "error" ? "cancel" : "check_circle"}
                size={16}
                color={toast.type == "error" ? COLORS.red1 : "#23B672"}
                style={styles.iconGlyph}
              />
            </View>
            <CustomText
              label={toast.message}
              fontSize={13}
              letterSpacing={-0.2}
              fontFamily={fonts.medium}
              color={COLORS.white}
              // client: alerts are never two-liners — one line; server-side
              // messages that are still too long end in an ellipsis
              numberOfLines={1}
              ellipsizeMode="tail"
              containerStyle={styles.message}
            />
          </Animated.View>
        </View>
      </GestureDetector>
    </Animated.View>
  );
};

export default GlobalToast;

const styles = StyleSheet.create({
  // one row per toast: full width so the pill centres, but box-none — taps
  // beside the pill reach the screen
  toastRow: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  toastContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 9999,
    alignItems: "center",
    justifyContent: "center",
  },
  cardInner: {
    maxWidth: SCREEN_WIDTH - 40,
    minWidth: 100,
    backgroundColor: COLORS.white16,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 8,
    paddingRight: 12,
    paddingVertical: 8,
    borderRadius: 96,
    gap: 4,
    overflow: "hidden",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  textContainer: {
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 1,
  },
  cardMulti: {
    paddingLeft: 12,
    paddingRight: 16,
    paddingVertical: 10,
  },
  message: { flexShrink: 1 },
  icon: {
    width: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  iconGlyph: {
    position: "absolute",
    left: 0,
    top: -1.6,
    width: 16,
    height: 19.2,
    lineHeight: 19.2,
    textAlign: "center",
  },
  iconDot: {
    position: "absolute",
    width: 9,
    height: 9,
    borderRadius: 100,
    backgroundColor: "#fff",
  },
});
