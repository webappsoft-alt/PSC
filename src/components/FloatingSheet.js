import { BlurView } from "@react-native-community/blur";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  Dimensions,
  Image,
  Modal,
  Platform,
  StyleSheet,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Reanimated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
// The sheet rides on the keyboard by transform, on the UI thread, in the
// same frame as the keyboard. A KeyboardAvoidingView re-laid the modal out
// on every frame (padding), and the blurred sheet lagged behind the keyboard
// (simulator check, Dec 12: the keyboard was gone, the sheet still half up)
import { KeyboardStickyView } from "react-native-keyboard-controller";
import fonts from "../assets/fonts";
import { useTheme } from "../contexts/ThemeContext";
import { COLORS } from "../utils/COLORS";
import CustomText from "./CustomText";
import GlobalToast from "./GlobalToast";
import GlassBackButton from "./GlassBackButton";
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
  // −0.35 × 14: the exact Figma trim for the 14pt subtitle, so the gap under
  // it is the Figma 20 (client, Dec 4: the space above the tabs was smaller
  // than the space below them — the old −10 over-trimmed)
  subtitleTrim = -4.9,
  // called once the sheet (and its blurred backdrop) is fully gone — open
  // the next screen from here, not from the button press, or the fading
  // backdrop stays layered over the new screen
  onClosed,
  // multi-step sheets (e.g. Job filters → Contract Types): changing the key
  // springs the card to the new step's height and fades the step in, like
  // the client's Pinterest reference — one card that adapts, never re-opens
  stepKey,
  // Client (Dec 3): "all modals use transform, not instant" — whenever the
  // content's height changes (tab switch, step, list filtering) the card
  // springs to the new height instead of jumping. On for every sheet; pass
  // false only for a sheet that must lay out without the measured wrapper.
  animateHeight = true,
}) => {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [modalVisible, setModalVisible] = useState(visible);
  // Card slide (client, Dec 4: opening "shows, hides, then shows again"
  // with a jerk). Cause: the slide was RN Animated with the native driver,
  // started in the same commit that mounts the Modal's views — on Fabric
  // that animation doesn't run until a later update, so the card painted at
  // its resting place, vanished (jump to off-screen) and popped back without
  // sliding. Now it is a Reanimated value on the UI thread that starts
  // off-screen and only springs up once the Modal is actually on screen
  // (onShow), so every opening is one smooth slide.
  const slide = useSharedValue(SCREEN_HEIGHT);
  const slideStarted = useRef(false);
  const startSlide = useCallback(() => {
    if (slideStarted.current) return;
    slideStarted.current = true;
    slide.value = withSpring(0, { damping: 28, stiffness: 260, mass: 0.9 });
  }, [slide]);
  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slide.value }],
  }));
  const onClosedRef = useRef(onClosed);
  onClosedRef.current = onClosed;

  // step morph: animated card height + content fade/slide
  const morph = animateHeight !== false || stepKey !== undefined;
  // Card height: one Reanimated style that stays on the card for its whole
  // life. Until the first measure it leaves the height to the content; then
  // it follows `cardH`. (Before, a plain `height` was also set on the card —
  // every re-render reset the animated height to it, so on a step change the
  // card JUMPED instead of gliding; client recording, Dec 4.)
  const measured = useSharedValue(false);
  const cardH = useSharedValue(0);
  const onInnerLayout = useCallback(
    (e) => {
      if (!morph) return;
      const h = e.nativeEvent.layout.height;
      if (!measured.value) {
        cardH.value = h;
        measured.value = true;
      } else {
        // Pinterest "Modal Alert" reference: the card starts adapting on the
        // same frame as the content and eases out to the new height in
        // ~0.25 s, no bounce
        cardH.value = withTiming(h, { duration: 260, easing: Easing.out(Easing.cubic) });
      }
    },
    [morph, measured, cardH],
  );

  /*
   * Step change (client, Dec 4 — match the Pinterest "Modal Alert"
   * reference exactly): the card is ONE surface. On the tap the previous
   * step (frozen) and the new step are both on the card, pinned to the top,
   * and crossfade (out ~0.13 s / in ~0.18 s); the card eases to the new
   * height in ~0.26 s starting on the same frame. No slide, scale or delay.
   */
  // every opening measures afresh
  useEffect(() => {
    if (!visible) measured.value = false;
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps
  // one step's content: the title row (or custom header) + children
  const renderStep = (c) => (
    <>
                        {/* Figma text boxes are tight (subtitle box 10pt), so the
                        20pt gap reads as subtitle-centre → next-centre 30pt.
                        RN line boxes are taller; pull the next block up. */}
                        {c.header ? (
                          c.header
                        ) : (
                          <View
                            style={{
                              marginBottom: c.subtitle ? subtitleTrim : 0,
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
                                label={c.title}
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
                            {c.subtitle ? (
                              <CustomText
                                label={c.subtitle}
                                // Figma: Medium 14 / −0.5px @64%
                                fontSize={14}
                                letterSpacing={-0.5}
                                fontFamily={fonts.medium}
                                color={COLORS.gray64}
                              />
                            ) : null}
                          </View>
                        )}
                        {c.children}
                          </>
  );

  // Step bookkeeping (multi-step sheets): when `stepKey` changes, the
  // content that was on screen becomes the "leaving" layer (fades out over
  // the new step) and the new step mounts as an "entering" layer that
  // animates itself in from its first frame — never a blank card, never a
  // jump (client, Dec 4: content "showing immediately like a jerk").
  const live = { title, subtitle, header, children };
  const lastKeyRef = useRef(stepKey);
  const lastContentRef = useRef(live);
  const leavingRef = useRef(null);
  const stepSeqRef = useRef(0);
  const [, forceRender] = useState(0);
  // a fresh opening starts still on its current step (no enter animation,
  // nothing leaving from the previous session)
  const openRef = useRef(false);
  if (visible && !openRef.current) {
    leavingRef.current = null;
    stepSeqRef.current = 0;
    lastKeyRef.current = stepKey;
  }
  openRef.current = visible;
  if (stepKey !== undefined && stepKey !== lastKeyRef.current) {
    leavingRef.current = {
      id: stepSeqRef.current,
      content: lastContentRef.current,
    };
    stepSeqRef.current += 1;
    lastKeyRef.current = stepKey;
  }
  lastContentRef.current = live;
  const leaving = leavingRef.current;
  const stepSeq = stepSeqRef.current;
  const clearLeaving = useCallback(() => {
    leavingRef.current = null;
    forceRender((n) => n + 1);
  }, []);
  const cardStyle = useAnimatedStyle(() =>
    measured.value ? { height: cardH.value } : {},
  );

  const finishClose = useCallback(() => {
    setModalVisible(false);
    // iOS reports the end through Modal.onDismiss
    if (Platform.OS !== "ios") onClosedRef.current?.();
  }, []);

  useEffect(() => {
    if (visible) {
      slideStarted.current = false;
      slide.value = SCREEN_HEIGHT;
      setModalVisible(true);
      // the slide starts on the frame after the Modal's views are mounted
      // (UI-thread spring, so it runs right away); onShow is a backup
      let raf2;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(startSlide);
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2) cancelAnimationFrame(raf2);
      };
    }
    if (!modalVisible) return;
    slide.value = withTiming(
      SCREEN_HEIGHT,
      { duration: 260, easing: Easing.in(Easing.cubic) },
      (finished) => {
        if (finished) runOnJS(finishClose)();
      },
    );
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal
      visible={modalVisible}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={onDismiss}
      onShow={startSlide}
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
          <View style={styles.overlay}>
            <KeyboardStickyView>
            <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <Reanimated.View
                style={[
                  styles.wrapper,
                  { marginBottom: Math.max(insets.bottom, 16) + 16 },
                  slideStyle,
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
                      morph
                        ? [
                            styles.morphCard,
                            // page colour behind the content while the
                            // height animates, so no gap shows
                            { backgroundColor: colors.background },
                            cardStyle,
                          ]
                        : null
                    }
                  >
                    <View
                      onLayout={morph ? onInnerLayout : undefined}
                      style={[
                        styles.inner,
                        { backgroundColor: colors.background, gap },
                        // the card clips (it carries the radius): the inner
                        // box must not, or the previous step fading out over
                        // a shorter new step got cut off at once
                        morph && styles.innerUnclipped,
                        innerStyle,
                        // stays in normal flow: inside a fixed-height card an
                        // in-flow child still lays out at its own content
                        // height, so onLayout measures it without the old
                        // absolute-position flip (that flip blanked the card)
                      ]}
                    >
                      {stepKey !== undefined ? (
                        // multi-step sheet: the new step rises / fades in
                        // while the previous one fades out over it
                        <View>
                          <StepLayer
                            key={`in-${stepSeq}`}
                            entering={stepSeq > 0}
                            gap={gap}
                          >
                            {renderStep(live)}
                          </StepLayer>
                          {leaving ? (
                            <StepLayer
                              key={`out-${leaving.id}`}
                              leaving
                              gap={gap}
                              onDone={clearLeaving}
                            >
                              {renderStep(leaving.content)}
                            </StepLayer>
                          ) : null}
                        </View>
                      ) : (
                        renderStep(live)
                      )}
                    </View>
                  </Reanimated.View>
                </View>
              </Reanimated.View>
            </TouchableWithoutFeedback>
            </KeyboardStickyView>
          </View>
        </TouchableWithoutFeedback>
        {/* toasts fired while the sheet is open render in the modal's own
            window, above the blur, instead of behind it */}
        <GlobalToast />
      </View>
    </Modal>
  );
};

/**
 * One step of a multi-step sheet. `entering`: starts invisible (from its very
 * first frame — the value is created at 0, so it never flashes in) and rises
 * / fades / scales in. `leaving`: lies over the new step (absolute, no
 * touches) and fades out, then reports `onDone` so it is removed. Runs on the
 * UI thread (Reanimated), as the client's "Modal Alert" reference.
 */
const StepLayer = ({ entering, leaving, onDone, gap, children }) => {
  const v = useSharedValue(entering ? 0 : 1);
  // layout effect: the fade starts in the same frame the step commits
  useLayoutEffect(() => {
    // Pinterest "Modal Alert" reference: a straight crossfade that starts
    // on the tap frame — new step in ~0.18 s, old step out ~0.13 s, both
    // pinned to the top, no slide / scale, no delay
    if (entering) {
      v.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.quad) });
    } else if (leaving) {
      v.value = withTiming(
        0,
        { duration: 130, easing: Easing.out(Easing.quad) },
        (finished) => {
          if (finished && onDone) runOnJS(onDone)();
        },
      );
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <Reanimated.View
      pointerEvents={leaving ? "none" : "auto"}
      style={[{ gap }, leaving && styles.leavingLayer, style]}
    >
      {children}
    </Reanimated.View>
  );
};

/** Figma sheet footer: Reset All (white 4%) + Confirm (white), h48 r100. */
/**
 * The modal glass outline every PSC sheet sits in (white 16 % + background
 * blur, 1pt white 16 % stroke, r32, 4pt padding). Exported so pinned cards
 * that aren't a FloatingSheet (e.g. the Store promo) use the same glass
 * instead of their own copy (client: one modal component).
 */
export const SheetGlass = ({ style, children }) => (
  <View style={[styles.glass, style]}>
    <BlurView
      style={StyleSheet.absoluteFill}
      blurType="dark"
      blurAmount={6}
      reducedTransparencyFallbackColor="#2A2A2A"
    />
    {children}
  </View>
);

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
    // trimmed like the Figma text box (−0.35 × 14 above the cap): the gap
    // from the tabs / previous block to the label is the Figma 20, the same
    // as the gap above the tabs (client, Dec 4)
    marginTop={-4.9}
    marginBottom={7}
  />
);

/**
 * Figma: 32 glass circle with an 18 icon (close / more / person_add) — the
 * shared glass icon button (GlassBackButton) at the Close-Small size.
 */
export const SheetIconButton = ({ name, onPress, family = "MaterialSymbolsRounded", size = 18, color }) => (
  <GlassBackButton
    onPress={onPress}
    size={32}
    icon={name}
    iconFamily={family}
    iconSize={size}
    // "muted" = Figma Chat sheets: icon @64% idle (pure while pressed)
    color={color && color !== "muted" ? color : undefined}
    accessibilityLabel={name}
  />
);

/**
 * Sheet close (Figma Close-Small-Button: 32 glass circle, `close` @64%): idle glyph at
 * its Figma strength (64%, or the alpha of `color`), pure white / ink while
 * pressed — same rule as the back button.
 */
export const SheetCloseButton = ({ onPress, size, color }) => (
  // the shared glass icon button (GlassBackButton) at the Close-Small size
  <GlassBackButton
    onPress={onPress}
    size={32}
    icon="close"
    iconSize={size || 18}
    color={color && color !== "muted" ? color : undefined}
    accessibilityLabel="Close"
  />
);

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

/**
 * Figma filter-sheet radio row (Filters-Sorting-Comments 9004:11077): 48
 * tall, pad 12 / 16, label Medium 16 / −0.5 %, 24 radio on the right — gold
 * when picked, white 48 % idle (same radio as the Feed language sheet).
 */
export const SheetRadioRow = ({ label, selected, onPress }) => {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={styles.radioRow}
      accessibilityRole="radio"
      accessibilityState={{ checked: !!selected }}
      accessibilityLabel={label}
    >
      <CustomText
        label={label}
        fontSize={16}
        letterSpacing={-0.5}
        fontFamily={fonts.medium}
        color={colors.text}
        numberOfLines={1}
        containerStyle={{ flex: 1 }}
      />
      <Icons
        family="MaterialSymbolsRounded"
        name={selected ? "radio_button_checked" : "radio_button_unchecked"}
        size={24}
        color={selected ? COLORS.buttonColor : COLORS.gray48}
      />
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
  innerUnclipped: { overflow: "visible" },
  // previous step fading out over the new one
  leavingLayer: { position: "absolute", top: 0, left: 0, right: 0 },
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
  radioRow: {
    height: 48,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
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
