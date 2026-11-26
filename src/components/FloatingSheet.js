import { BlurView } from "@react-native-community/blur";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Reanimated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import fonts from "../assets/fonts";
import { useTheme } from "../contexts/ThemeContext";
import { COLORS } from "../utils/COLORS";
import CustomText from "./CustomText";
import GlobalToast from "./GlobalToast";
import { GlassSurface } from "./GlassBackButton";
import { HEADER_ICON_OPACITY, splitAlpha } from "./HeaderIconButton";
import Icons from "./Icons";
import UserBadge from "./UserBadge";

/**
 * Floating bottom sheet — port of Viral's ProfileFloatingBottomSheet:
 * blurred dimmed backdrop (fade), card slides up.
 * Figma "Filters-Sorting" inspect: outer 351 hug, r32, pad 4, fill white 16%,
 * 1px inside stroke white 16%, background blur; inner fill #121212, r28,
 * pad 12, vertical gap 20. Title SemiBold 24 −0.5, subtitle Regular 14 @64%,
 * 32px close circle.
 */
const SCREEN_HEIGHT = Dimensions.get("window").height;

const FloatingSheet = ({
  visible,
  onDismiss,
  title,
  subtitle,
  children,
  // Figma: "Repost-options" / "What Do You Want To Do?" use a 16pt title
  // (SemiBold 16 / 120% / −2%) instead of the 24pt filter-sheet title.
  titleSize = "lg",
  // Custom header node (e.g. user row); replaces the title/close row.
  header,
  // Inner column gap (Figma: filters 20, repost 32, post-more-options 16)
  gap = 20,
  // Inner padding override (Figma repost: L12 T16 R12 B24)
  innerStyle,
  // Optional node drawn over the backdrop, outside the card (e.g. the
  // matching "Secured" pill at the top of the screen)
  overlay,
  // Chat sheets (Figma Chat page): close icon 16 @64% instead of 18 white
  closeIconSize,
  closeIconColor,
  // pull-up below the subtitle (default −10). Exact Figma conversion for a
  // cap-trimmed 14pt subtitle is −0.35 × 14 = −4.9 (Jobs sheets)
  subtitleTrim = -10,
  // called once the sheet (and its blurred backdrop) is fully gone — open
  // the next screen from here, not from the button press, or the fading
  // backdrop stays layered over the new screen
  onClosed,
  // multi-step sheets (e.g. Job filters → Contract Types): changing the key
  // springs the card to the new step's height and fades the step in, like
  // the client's Pinterest reference — one card that adapts, never re-opens
  stepKey,
}) => {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [modalVisible, setModalVisible] = useState(visible);
  const slide = useRef(new Animated.Value(visible ? 0 : SCREEN_HEIGHT)).current;
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;

  // step morph: animated card height + content fade/slide
  const morph = stepKey !== undefined;
  const [measured, setMeasured] = useState(false);
  const cardH = useSharedValue(0);
  const stepIn = useSharedValue(1);
  const firstStep = useRef(true);
  const onInnerLayout = useCallback(
    (e) => {
      if (!morph) return;
      const h = e.nativeEvent.layout.height;
      if (!measured) {
        cardH.value = h;
        setMeasured(true);
      } else {
        cardH.value = withSpring(h, { damping: 26, stiffness: 240, mass: 0.9 });
      }
    },
    [morph, measured, cardH],
  );
  useLayoutEffect(() => {
    if (!morph) return;
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    stepIn.value = 0;
    stepIn.value = withTiming(1, { duration: 260 });
  }, [stepKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // every opening measures afresh
  useEffect(() => {
    if (!visible) {
      setMeasured(false);
      firstStep.current = true;
    }
  }, [visible]);
  const cardStyle = useAnimatedStyle(() => ({ height: cardH.value }));
  const stepStyle = useAnimatedStyle(() => ({
    opacity: stepIn.value,
    transform: [{ translateY: (1 - stepIn.value) * 8 }],
  }));

  useEffect(() => {
    if (visible) {
      setModalVisible(true);
      slide.setValue(SCREEN_HEIGHT);
      Animated.spring(slide, {
        toValue: 0,
        useNativeDriver: true,
        damping: 25,
        stiffness: 200,
      }).start();
      return;
    }
    Animated.timing(slide, {
      toValue: SCREEN_HEIGHT,
      duration: 250,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setModalVisible(false);
        // iOS reports the end through Modal.onDismiss
        if (Platform.OS !== "ios") onClosedRef.current?.();
      }
    });
  }, [visible, slide]);

  return (
    <Modal
      visible={modalVisible}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={onDismiss}
      onDismiss={() => onClosedRef.current?.()}
    >
      <View style={styles.root}>
        <BlurView
          style={StyleSheet.absoluteFill}
          blurType="dark"
          blurAmount={8}
          reducedTransparencyFallbackColor="rgba(0,0,0,0.6)"
        />
        <View style={styles.dim} pointerEvents="none" />
        {overlay}
        {/* sheets with inputs (e.g. Shows › New Show) rise above the keyboard */}
        <TouchableWithoutFeedback onPress={onDismiss}>
          <KeyboardAvoidingView
            style={styles.overlay}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <Animated.View
                style={[
                  styles.wrapper,
                  {
                    marginBottom: Math.max(insets.bottom, 16) + 16,
                    transform: [{ translateY: slide }],
                  },
                ]}
              >
                <View style={styles.glass}>
                  <BlurView
                    style={StyleSheet.absoluteFill}
                    blurType="dark"
                    blurAmount={6}
                    reducedTransparencyFallbackColor="#2A2A2A"
                  />
                  <Reanimated.View
                    style={
                      morph && measured ? [styles.morphCard, cardStyle] : null
                    }
                  >
                    <View
                      onLayout={morph ? onInnerLayout : undefined}
                      style={[
                        styles.inner,
                        { backgroundColor: colors.background, gap },
                        innerStyle,
                        morph && measured && styles.morphInner,
                      ]}
                    >
                      <StepWrap morph={morph} gap={gap} style={stepStyle}>
                        {/* Figma text boxes are tight (subtitle box 10pt), so the
                        20pt gap reads as subtitle-centre → next-centre 30pt.
                        RN line boxes are taller; pull the next block up. */}
                        {header ? (
                          header
                        ) : (
                          <View
                            style={{
                              marginBottom: subtitle ? subtitleTrim : 0,
                            }}
                          >
                            <View
                              style={[
                                styles.header,
                                // Figma repost/share header: pad L16 (inner is 12)
                                titleSize === "sm" && { paddingLeft: 4 },
                              ]}
                            >
                              <CustomText
                                label={title}
                                // Figma: SemiBold 24 / 120% / −2% (lg)
                                // Figma: SemiBold 16 / 120% / −2% (sm)
                                fontSize={titleSize === "sm" ? 16 : 24}
                                letterSpacing={
                                  titleSize === "sm" ? -0.32 : -0.48
                                }
                                fontFamily={fonts.semiBold}
                                color={colors.text}
                              />
                              <SheetCloseButton
                                onPress={onDismiss}
                                size={closeIconSize}
                                color={closeIconColor}
                              />
                            </View>
                            {subtitle ? (
                              <CustomText
                                label={subtitle}
                                // Figma: Medium 14 / −0.5px @64%
                                fontSize={14}
                                letterSpacing={-0.5}
                                fontFamily={fonts.medium}
                                color={COLORS.gray64}
                              />
                            ) : null}
                          </View>
                        )}
                        {children}
                      </StepWrap>
                    </View>
                  </Reanimated.View>
                </View>
              </Animated.View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
        {/* toasts fired while the sheet is open render in the modal's own
            window, above the blur, instead of behind it */}
        <GlobalToast />
      </View>
    </Modal>
  );
};

/** Step-morph sheets wrap their content to fade it; others render as before. */
const StepWrap = ({ morph, gap, style, children }) =>
  morph ? (
    <Reanimated.View style={[{ gap }, style]}>{children}</Reanimated.View>
  ) : (
    <>{children}</>
  );

/** Figma sheet footer: Reset All (white 4%) + Confirm (white), h48 r100. */
export const SheetActions = ({
  onReset,
  onConfirm,
  confirmLabel = "Confirm",
  resetLabel = "Reset All",
}) => {
  const { colors } = useTheme();
  return (
    <View style={styles.actions}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onReset}
        style={[styles.actionBtn, { backgroundColor: colors.surfaceAlt }]}
      >
        <CustomText
          label={resetLabel}
          fontSize={16}
          fontFamily={fonts.medium}
          color={colors.text}
        />
      </TouchableOpacity>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onConfirm}
        style={[styles.actionBtn, { backgroundColor: COLORS.white }]}
      >
        <CustomText
          label={confirmLabel}
          fontSize={16}
          fontFamily={fonts.medium}
          color="#121212"
        />
      </TouchableOpacity>
    </View>
  );
};

/** Figma section label, e.g. "SORTING BY", "SPONSORS". */
export const SheetSectionLabel = ({ label }) => (
  <CustomText
    label={label}
    fontSize={14}
    // full 20pt line box (Poppins ascenders clip in a 14pt box); the
    // spacing around it is trimmed instead
    letterSpacing={-0.5}
    fontFamily={fonts.medium}
    color={COLORS.gray64}
    marginBottom={7}
  />
);

/** Figma: 32px translucent circle with a 18px icon (close / more / person_add). */
export const SheetIconButton = ({
  name,
  onPress,
  family = "MaterialSymbolsRounded",
  size = 18,
  color,
}) => {
  const { colors, isDark } = useTheme();
  // "muted" = Figma Chat sheets: icon @64%
  const iconColor =
    color === "muted"
      ? isDark
        ? "rgba(255, 255, 255, 0.64)"
        : "rgba(18, 18, 18, 0.64)"
      : color;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={[styles.close, { backgroundColor: colors.surfaceAlt }]}
    >
      <Icons
        family={family}
        name={name}
        size={size}
        color={iconColor || colors.text}
      />
    </TouchableOpacity>
  );
};

/**
 * Sheet close (Figma Close-Small-Button: 32 glass circle, `close` @64%): idle glyph at
 * its Figma strength (64%, or the alpha of `color`), pure white / ink while
 * pressed — same rule as the back button.
 */
export const SheetCloseButton = ({ onPress, size, color }) => {
  const { colors, isDark } = useTheme();
  const [pressed, setPressed] = useState(false);
  const base = color && color !== "muted" ? color : isDark ? "#FFFFFF" : "#121212";
  const { color: glyph, alpha } = splitAlpha(base);
  const idle = alpha != null ? alpha : HEADER_ICON_OPACITY.inactive;
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel="Close"
      style={styles.close}
    >
      {/* Figma Close-Small-Button: 32, white 4% + GLASS */}
      <GlassSurface />
      <View style={{ opacity: pressed ? 1 : idle }}>
        <Icons family="MaterialSymbolsRounded" name="close" size={size || 18} color={glyph} />
      </View>
    </Pressable>
  );
};

/**
 * Figma "Post-more-options" / "Post-creator-summary" header: 32 avatar · gap 8 ·
 * Display Name (Medium 14 / −0.5%) + badge / username (Regular 12 @48%) · right buttons.
 */
export const SheetUserHeader = ({
  avatar,
  profileColor,
  displayName,
  username,
  role,
  user,
  onPressUser,
  right,
}) => {
  const { colors } = useTheme();
  const Wrapper = onPressUser ? TouchableOpacity : View;
  return (
    <View style={[styles.header, styles.userHeader]}>
      <Wrapper activeOpacity={0.7} onPress={onPressUser} style={styles.userRow}>
        {avatar ? (
          <Image source={{ uri: avatar }} style={styles.avatar} />
        ) : (
          <View
            style={[
              styles.avatar,
              { backgroundColor: profileColor || colors.surfaceAlt },
            ]}
          />
        )}
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <CustomText
              label={displayName}
              fontSize={14}
              letterSpacing={-0.07}
              fontFamily={fonts.medium}
              color={colors.text}
              numberOfLines={1}
            />
            <UserBadge user={user} size={16} mutedColor={COLORS.gray48} />
          </View>
          <CustomText
            label={username}
            fontSize={12}
            color={COLORS.gray48}
            numberOfLines={1}
          />
        </View>
      </Wrapper>
      <View style={styles.headerRight}>{right}</View>
    </View>
  );
};

/**
 * Figma option row: 48 tall, r12, pad L8 R4, gap 8 — 40 circle (white 4%) with
 * a 24 icon · title Medium 14 / −0.5% · subtitle Regular 14 / −0.5% @64% ·
 * right: chevron_right / radio circle (24, stroke 48%).
 */
export const SheetOptionRow = ({
  icon,
  iconFamily = "MaterialSymbolsRounded",
  title,
  subtitle,
  onPress,
  danger = false,
  trailing = "chevron", // "chevron" | "radio" | "none"
  selected = false,
  disabled = false,
  // Figma "More-options" uses 64% icons; "Post-more-options" uses white
  iconColor,
}) => {
  const { colors } = useTheme();
  const tint = danger ? COLORS.red1 : iconColor || colors.text;
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      disabled={disabled}
      style={[styles.optionRow, disabled && { opacity: 0.5 }]}
    >
      <View
        style={[
          styles.optionIcon,
          {
            backgroundColor: danger
              ? "rgba(238, 16, 69, 0.16)"
              : colors.surfaceAlt,
          },
        ]}
      >
        <Icons family={iconFamily} name={icon} size={20} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <CustomText
          label={title}
          fontSize={14}
          letterSpacing={-0.07}
          fontFamily={fonts.medium}
          color={colors.text}
          numberOfLines={1}
        />
        {subtitle ? (
          <CustomText
            label={subtitle}
            fontSize={14}
            letterSpacing={-0.07}
            color={COLORS.gray64}
            numberOfLines={1}
            // Figma: title/subtitle centres sit 16 apart (tight boxes)
            marginTop={-2}
          />
        ) : null}
      </View>
      {trailing === "chevron" ? (
        <Icons
          family="MaterialSymbolsRounded"
          name="chevron_right"
          size={24}
          color={COLORS.gray64}
        />
      ) : null}
      {trailing === "radio" ? (
        <View style={styles.radioBox}>
          <View
            style={[
              styles.radio,
              { borderColor: selected ? COLORS.white : COLORS.gray48 },
            ]}
          >
            {selected ? <View style={styles.radioDot} /> : null}
          </View>
        </View>
      ) : null}
    </TouchableOpacity>
  );
};

/** Figma: full-width white Confirm button, h48 r100, Medium 16. */
export const SheetPrimaryButton = ({
  label = "Confirm",
  onPress,
  disabled,
}) => (
  <TouchableOpacity
    activeOpacity={0.8}
    onPress={onPress}
    disabled={disabled}
    style={[
      styles.actionBtn,
      { backgroundColor: COLORS.white, opacity: disabled ? 0.5 : 1 },
    ]}
  >
    <CustomText
      label={label}
      fontSize={16}
      fontFamily={fonts.medium}
      color="#121212"
    />
  </TouchableOpacity>
);

export default FloatingSheet;

const styles = StyleSheet.create({
  root: { flex: 1 },
  dim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
  },
  overlay: { flex: 1, justifyContent: "flex-end" },
  wrapper: { marginHorizontal: 12, borderRadius: 32, overflow: "hidden" },
  glass: {
    padding: 4,
    borderRadius: 32,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    overflow: "hidden",
  },
  // step morph: the card's height animates; the content is laid out
  // absolutely inside it so its natural height can be measured
  morphCard: { overflow: "hidden", borderRadius: 28 },
  morphInner: { position: "absolute", top: 0, left: 0, right: 0 },
  inner: {
    borderRadius: 28,
    overflow: "hidden",
    padding: 12,
    gap: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  // Figma: user header row is 32 tall (avatar); text column overflows it
  userHeader: { height: 32 },
  close: {
    width: 32,
    height: 32,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  actions: {
    flexDirection: "row",
    gap: 4,
  },
  userRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  avatar: { width: 32, height: 32, borderRadius: 100 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 4 },
  optionRow: {
    height: 48,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 8,
    paddingRight: 4,
  },
  optionIcon: {
    width: 40,
    height: 40,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  // Figma: 24 box with a 20 ring (2px stroke @48%)
  radioBox: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.white,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
});
