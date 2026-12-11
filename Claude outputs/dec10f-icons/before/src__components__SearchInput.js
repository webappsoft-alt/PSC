import { forwardRef, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Reanimated, { LinearTransition, ZoomIn, ZoomOut } from "react-native-reanimated";

import fonts from "../assets/fonts";
import { useTheme } from "../contexts/ThemeContext";
import CustomText from "./CustomText";
import GlassBackButton, { GlassSurface } from "./GlassBackButton";
import GradientBorder from "./GradientBorder";
import Icons from "./Icons";

/**
 * THE search bar of PSC — the Figma "Search-bar" component (Design-System
 * page, e.g. 9021:7056 / 8276:9617). Client rule (Dec 10): one component,
 * used everywhere a search field appears; no per-screen sizes or paddings.
 *
 * Figma: 40 tall, r100, white 4% + GLASS, padding 0/10, gap 4 —
 * `search` 20 @64% · Poppins Medium 14 −2% (placeholder @48%) ·
 * `cancel` 20 @48% while there is text. Optional 40 glass Close-Big-Button
 * (`close` 20) 8 to the right. Caret: the app gold.
 *
 * Nothing here is sizable from outside on purpose: the visual spec lives
 * in this file only. Behavioural options: rotating suggestions, a travelling
 * outline, a tappable (non-editable) pill, a close button / right accessory.
 */
const GOLD = "#A19375";
// same timing as the chat composer's bar (ChatFooter BAR_MS)
const PILL_MS = 200;
const pillLayout = LinearTransition.duration(PILL_MS);

const HEIGHT = 40;
const ICON = 20;
const FONT = 14;
const LETTER_SPACING = -0.28; // −2% of 14

const SearchInput = forwardRef(
  (
    {
      placeholder,
      value,
      onChangeText,
      maxLength,
      autoFocus,
      editable = true,
      // whole pill tappable (e.g. "Search your city" opener on the map)
      onPress,
      onSubmitEditing,
      returnKeyType,
      autoCapitalize,
      autoCorrect = false,
      onFocus,
      onBlur,
      // rotating suggestions shown in place of a static placeholder
      suggestions,
      // travelling outline colours (GradientBorder, outline only)
      outline,
      // clear × pressed (the field is emptied first)
      onClear,
      // show the 40 glass close button 8 to the right
      onClose,
      // a node drawn in the close button's place (e.g. the tune / tickets buttons)
      rightAccessory,
      // layout only
      width,
      marginTop,
      marginBottom,
      style,
      // ─── legacy aliases (older call sites) ───
      isFocus,
      isBlur,
      isCross,
      CrossPress,
      CrossPressBack,
      withLabel,
    },
    ref,
  ) => {
    const { colors, isDark } = useTheme();
    const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);

    const handleClear = onClear || CrossPress;
    const handleClose = onClose || CrossPressBack;
    const showClose = !!handleClose || (isCross && !!rightAccessory);

    const rotating = Array.isArray(suggestions) && suggestions.length > 0 && !value;
    // hidden on the keystroke itself (native value), not one render later:
    // the first letter used to sit on top of the suggestion (Nov 20 test)
    const shown = useRef(new Animated.Value(value ? 0 : 1)).current;
    const handleChange = (t) => {
      shown.setValue(t ? 0 : 1);
      onChangeText?.(t);
    };

    // the clear button pops in / out (client, Dec 7/9: "transform, not
    // instant") — not on the first render, a screen must not open popping
    const mounted = useRef(false);
    useEffect(() => {
      mounted.current = true;
    }, []);
    const popIn = mounted.current
      ? ZoomIn.duration(PILL_MS).withInitialValues({ transform: [{ scale: 0.6 }] })
      : undefined;
    const popOut = ZoomOut.duration(PILL_MS - 40);

    const hasText = typeof value === "string" && value.trim().length > 0;
    // opener pill (no keyboard, the whole pill is the button)
    const tappable = editable === false && !!onPress;

    const pill = (
      <Reanimated.View layout={pillLayout} style={[styles.pill, style]}>
        <GlassSurface />
        {outline ? <GradientBorder colors={outline} borderRadius={100} strokeWidth={1} fill={null} /> : null}
        <Icons family="MaterialSymbolsRounded" name="search" size={ICON} color={tint(0.64)} />
        <View style={styles.inputWrap}>
          {rotating ? (
            <RotatingPlaceholder shown={shown} items={suggestions} color={tint(0.48)} />
          ) : null}
          {tappable ? (
            <CustomText
              label={value || placeholder}
              fontSize={FONT}
              letterSpacing={LETTER_SPACING}
              fontFamily={fonts.medium}
              color={value ? colors.text : tint(0.48)}
              numberOfLines={1}
            />
          ) : (
            <TextInput
              ref={ref}
              value={value}
              onChangeText={handleChange}
              placeholder={rotating ? undefined : placeholder}
              placeholderTextColor={tint(0.48)}
              style={[styles.input, { color: colors.text }]}
              selectionColor={GOLD}
              cursorColor={GOLD}
              editable={editable}
              autoFocus={autoFocus}
              autoCorrect={autoCorrect}
              autoCapitalize={autoCapitalize}
              maxLength={maxLength}
              returnKeyType={returnKeyType || (onSubmitEditing ? "done" : "search")}
              onSubmitEditing={onSubmitEditing}
              blurOnSubmit={!onSubmitEditing}
              onFocus={onFocus || isFocus}
              onBlur={onBlur || isBlur}
            />
          )}
        </View>
        {hasText && !tappable ? (
          <Reanimated.View key="clear" entering={popIn} exiting={popOut} layout={pillLayout}>
            <TouchableOpacity
              activeOpacity={0.6}
              hitSlop={8}
              onPress={() => {
                handleChange("");
                handleClear?.();
              }}
              accessibilityLabel="Clear"
            >
              <Icons family="MaterialSymbolsRoundedFilled" name="cancel" size={ICON} color={tint(0.48)} />
            </TouchableOpacity>
          </Reanimated.View>
        ) : null}
      </Reanimated.View>
    );

    return (
      <View style={[styles.row, { width, marginTop, marginBottom }]}>
        {withLabel ? (
          <CustomText label={withLabel} fontFamily={fonts.medium} fontSize={18} marginBottom={4} />
        ) : null}
        {tappable ? (
          <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={styles.grow}>
            {pill}
          </TouchableOpacity>
        ) : (
          pill
        )}
        {rightAccessory ? rightAccessory : null}
        {showClose && !rightAccessory ? (
          <GlassBackButton onPress={handleClose} icon="close" iconSize={20} accessibilityLabel="Close" />
        ) : null}
      </View>
    );
  },
);

export default SearchInput;

/**
 * Placeholder that cycles through suggestions ("Michael Jordan..." in
 * Figma Search-Posts). Client ref (Raycast home search): a vertical ticker
 * — the current line slides UP and fades out while the next one rises in
 * from below at the same time, one continuous motion every 3 s.
 */
const ROTATE_MS = 3000;
const SWAP_MS = 320;
const RISE = 10;
const RotatingPlaceholder = ({ items, shown, color }) => {
  const [index, setIndex] = useState(0);
  // 0 → current line at rest; 1 → current line gone up, next line in place
  const swap = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (items.length < 2) return undefined;
    let running = false;
    const id = setInterval(() => {
      if (running) return;
      running = true;
      Animated.timing(swap, {
        toValue: 1,
        duration: SWAP_MS,
        easing: Easing.bezier(0.4, 0, 0.2, 1),
        useNativeDriver: true,
      }).start(({ finished }) => {
        running = false;
        if (!finished) return;
        setIndex((i) => (i + 1) % items.length);
        swap.setValue(0);
      });
    }, ROTATE_MS);
    return () => clearInterval(id);
  }, [items, swap]);
  const current = items[index % items.length];
  const next = items[(index + 1) % items.length];
  const outOpacity = swap.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const outY = swap.interpolate({ inputRange: [0, 1], outputRange: [0, -RISE] });
  const inY = swap.interpolate({ inputRange: [0, 1], outputRange: [RISE, 0] });
  const textStyle = { fontFamily: fonts.medium, fontSize: FONT, letterSpacing: LETTER_SPACING, color };
  return (
    <Animated.View pointerEvents="none" style={[styles.rotating, shown ? { opacity: shown } : null]}>
      <View>
        <Animated.Text
          numberOfLines={1}
          style={[textStyle, { opacity: outOpacity, transform: [{ translateY: outY }] }]}
        >
          {`${current}...`}
        </Animated.Text>
        <Animated.Text
          numberOfLines={1}
          style={[textStyle, styles.rotatingNext, { opacity: swap, transform: [{ translateY: inY }] }]}
        >
          {`${next}...`}
        </Animated.Text>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  // fills the remaining width beside a header button (flexGrow, no basis 0:
  // inside a hug-height column the row keeps its 40 content height)
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  grow: { flex: 1 },
  pill: {
    flex: 1,
    height: HEIGHT,
    borderRadius: 100,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    gap: 4,
  },
  inputWrap: { flex: 1, height: "100%", justifyContent: "center" },
  input: {
    flex: 1,
    height: "100%",
    padding: 0,
    margin: 0,
    fontFamily: fonts.medium,
    fontSize: FONT,
    letterSpacing: LETTER_SPACING,
  },
  rotating: { ...StyleSheet.absoluteFillObject, justifyContent: "center" },
  rotatingNext: { position: "absolute", top: 0, left: 0, right: 0 },
});
