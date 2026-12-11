import { useNavigation } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Reanimated, { LinearTransition, ZoomIn, ZoomOut } from "react-native-reanimated";

import ScreenFooter from "../../../../components/ScreenFooter";
import fonts from "../../../../assets/fonts";
import CustomSwitch from "../../../../components/CustomSwitch";
import CustomText from "../../../../components/CustomText";
import GlassBackButton from "../../../../components/GlassBackButton";
import GradientBorder from "../../../../components/GradientBorder";
import Icons from "../../../../components/Icons";
import ImageFast from "../../../../components/ImageFast";
import { GlassFill } from "../../BandMateMatching/molecules/matchLayout";

/**
 * Shared pieces of the Jobs module (Figma Matching › Add-An-Experience,
 * Select-Company / Job-Title / Employment-Type / Education, Job-Listing).
 * Every value is the Figma inspect value; texts never carry a lineHeight —
 * CustomText draws 1.4 × fontSize line boxes, so gaps between trimmed Figma
 * texts lose 0.35 × fontSize per side (X).
 */
export const MS = "MaterialSymbolsRounded";
export const MSF = "MaterialSymbolsRoundedFilled";
export const X = (fs) => Math.round(fs * 0.35 * 10) / 10;

export const WHITE_4 = "rgba(255, 255, 255, 0.04)";
export const WHITE_8 = "rgba(255, 255, 255, 0.08)";
export const WHITE_16 = "rgba(255, 255, 255, 0.16)";
export const WHITE_46 = "rgba(255, 255, 255, 0.46)";
export const WHITE_48 = "rgba(255, 255, 255, 0.48)";
export const WHITE_64 = "rgba(255, 255, 255, 0.64)";
export const GOLD = "#A19375";
export const INK = "#121212";
export const SHEET_BG = "#262626";

export const HEADER_TOP_GAP = 8; // Figma header padding 52 − 44 status bar

/**
 * Figma "Header" 375 × 100 (Add-An-Experience, My-Job-Offers): padding
 * 52 / 12 / 8 / 12, row gap 12: back 40 circle (white 4% + blur) · title
 * SemiBold 20 −0.5% left-aligned · optional right control.
 */
export const CareerHeader = ({ title, onBack, right, gap = 12, titleLetterSpacing = -0.1, backFill }) => {
  const navigation = useNavigation();
  return (
    <View style={[styles.header, { gap }]}>
      <GlassBackButton
        onPress={onBack || (() => navigation.goBack())}
        color={WHITE_64}
        fill={backFill}
      />
      <CustomText
        label={title}
        fontSize={20}
        letterSpacing={titleLetterSpacing}
        fontFamily={fonts.semiBold}
        color="#FFFFFF"
        numberOfLines={1}
        containerStyle={styles.grow}
      />
      {right}
    </View>
  );
};

/** Figma Close-Big-Button: 40 circle white 4% + GLASS, `close` 20 white 64% */
export const CloseCircle = ({ onPress }) => (
  <GlassBackButton onPress={onPress} icon="close" iconSize={20} color={WHITE_64} accessibilityLabel="Close" />
);

/**
 * Figma search pill (Select-Company 40h / Job-Listing 44h): r100 white 4%,
 * padding 16 / 10, `search` icon white 64%, Medium text, clear icon.
 */
export const SearchPill = ({
  value,
  onChangeText,
  placeholder,
  height = 40,
  iconSize = 20,
  fontSize = 14,
  letterSpacing = -0.14,
  autoFocus,
  onSubmitEditing,
  // Figma Job-Listing search (8204:8889): padding 12, gap 10, placeholder
  // white 64%, `cancel` 22 always shown
  placeholderColor = WHITE_48,
  paddingHorizontal = 16,
  paddingLeft,
  paddingRight,
  gap = 8,
  clearSize,
  clearAlways = false,
  // no outline icons anywhere (client): the clear button is the filled cancel
  clearFamily = MSF,
  clearColor = WHITE_64,
  onClear,
  showIcon = true,
  iconColor = WHITE_64,
  // rotating suggestions shown in place of a static placeholder (Search)
  suggestions,
  // travelling outline colours (GradientBorder, outline only)
  outline,
}) => {
  const rotating = Array.isArray(suggestions) && suggestions.length > 0 && !value;
  // hidden on the keystroke itself (native value), not one render later: the
  // first letter used to sit on top of the suggestion (Nov 20 test)
  const shown = useRef(new Animated.Value(value ? 0 : 1)).current;
  const handleChange = (t) => {
    shown.setValue(t ? 0 : 1);
    onChangeText(t);
  };
  // Every reshape of the pill moves, like the chat composer's field
  // (client, Dec 7/9: "transform, not instant"): the search icon and the
  // clear button pop in / out and the field eases to its new height,
  // padding and width. Not on the first render — a screen must not open
  // with its search icon popping.
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  const popIn = mounted.current ? ZoomIn.duration(PILL_MS).withInitialValues({ transform: [{ scale: 0.6 }] }) : undefined;
  const popOut = ZoomOut.duration(PILL_MS - 40);
  return (
    <Reanimated.View
      layout={pillLayout}
      style={[
        styles.searchPill,
        { height, paddingHorizontal, gap },
        paddingLeft != null && { paddingLeft },
        paddingRight != null && { paddingRight },
      ]}
    >
      <GlassFill borderRadius={100} glass />
      {outline ? <GradientBorder colors={outline} borderRadius={100} strokeWidth={1} fill={null} /> : null}
      {showIcon ? (
        <Reanimated.View key="icon" entering={popIn} exiting={popOut} layout={pillLayout}>
          <Icons family={MS} name="search" size={iconSize} color={iconColor} />
        </Reanimated.View>
      ) : null}
      <Reanimated.View layout={pillLayout} style={styles.inputWrap}>
        {rotating ? (
          <RotatingPlaceholder
            shown={shown}
            items={suggestions}
            fontSize={fontSize}
            letterSpacing={letterSpacing}
            color={placeholderColor}
          />
        ) : null}
        <TextInput
          value={value}
          onChangeText={handleChange}
          placeholder={rotating ? undefined : placeholder}
          placeholderTextColor={placeholderColor}
          autoFocus={autoFocus}
          autoCorrect={false}
          // app caret colour (same gold as SearchInput / the chat composer)
          selectionColor={GOLD}
          cursorColor={GOLD}
          returnKeyType={onSubmitEditing ? "done" : "search"}
          onSubmitEditing={onSubmitEditing}
          blurOnSubmit={!onSubmitEditing}
          style={[styles.searchInput, { fontSize, letterSpacing }]}
        />
      </Reanimated.View>
      {!!value || clearAlways ? (
        <Reanimated.View key="clear" entering={popIn} exiting={popOut} layout={pillLayout}>
          <TouchableOpacity
            onPress={() => {
              handleChange("");
              onClear?.();
            }}
            hitSlop={8}
            activeOpacity={0.6}
          >
            <Icons family={clearFamily} name="cancel" size={clearSize || iconSize} color={clearColor} />
          </TouchableOpacity>
        </Reanimated.View>
      ) : null}
    </Reanimated.View>
  );
};
// same timing as the chat composer's bar (ChatFooter BAR_MS)
const PILL_MS = 200;
const pillLayout = LinearTransition.duration(PILL_MS);

/**
 * Placeholder that cycles through suggestions ("Michael Jordan..." in
 * Figma Search-Posts). Client ref (Raycast home search): a vertical ticker
 * — the current line slides UP and fades out while the next one rises in
 * from below at the same time, one continuous motion every 3 s.
 */
const ROTATE_MS = 3000;
const SWAP_MS = 320;
const RISE = 10;
const RotatingPlaceholder = ({ items, shown, fontSize, letterSpacing, color }) => {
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
  const textStyle = { fontFamily: fonts.medium, fontSize, letterSpacing, color };
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.rotating, shown ? { opacity: shown } : null]}
    >
      <View>
        <Animated.Text
          numberOfLines={1}
          style={[textStyle, { opacity: outOpacity, transform: [{ translateY: outY }] }]}
        >
          {`${current}...`}
        </Animated.Text>
        <Animated.Text
          numberOfLines={1}
          style={[
            textStyle,
            styles.rotatingNext,
            { opacity: swap, transform: [{ translateY: inY }] },
          ]}
        >
          {`${next}...`}
        </Animated.Text>
      </View>
    </Animated.View>
  );
};

/** Section title — Medium 18 −0.5% */
export const SectionTitle = ({ label, letterSpacing = -0.09 }) => (
  // trimmed to the Figma 13pt text box, so section padding / gaps are exact.
  // Client rule (Dec 7): section titles always take a capital first letter
  // on every word — done here, never typed by hand ("capitalize" in
  // CustomText raises first letters only, so "TOS" / "iPhone" survive)
  <CustomText
    label={label}
    textTransform="capitalize"
    fontSize={18}
    letterSpacing={letterSpacing}
    fontFamily={fonts.medium}
    color="#FFFFFF"
    marginTop={-X(18)}
    marginBottom={-X(18)}
  />
);

/**
 * Figma field box 56h r12 white 4% padding 12, row gap 10: label Medium 12
 * uppercase white 64% (8 tall trimmed) · 10 · value Medium 16 −0.5
 * (11 tall trimmed); `chevron_right` 24 white 46% / a switch / nothing.
 */
export const FieldBox = ({
  label,
  value,
  placeholder = "Select",
  onPress,
  leading,
  trailing = "chevron",
  switchValue,
  onSwitch,
  valueColor,
  valueLetterSpacing = -0.5,
  switchColor,
  switchDisabled,
  valueRowGap = 6,
  // Add-An-Experience chevrons are white 46%, New Job Offer / sheets 64%
  chevronColor = WHITE_46,
}) => {
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper activeOpacity={0.8} onPress={onPress} style={styles.field}>
      <View style={styles.fieldColumn}>
        <CustomText
          label={label}
          fontSize={12}
          fontFamily={fonts.medium}
          textTransform="uppercase"
          color={WHITE_64}
          numberOfLines={1}
          marginTop={(8 - 12 * 1.4) / 2}
          marginBottom={(8 - 12 * 1.4) / 2}
        />
        <View style={[styles.fieldValueRow, { gap: valueRowGap }]}>
          {leading}
          <CustomText
            label={value || placeholder}
            fontSize={16}
            letterSpacing={valueLetterSpacing}
            fontFamily={fonts.medium}
            color={value ? valueColor || "#FFFFFF" : WHITE_48}
            numberOfLines={1}
            marginTop={(11 - 16 * 1.4) / 2}
            marginBottom={(11 - 16 * 1.4) / 2}
            containerStyle={styles.shrink}
          />
        </View>
      </View>
      {trailing === "chevron" && <Icons family={MS} name="chevron_right" size={24} color={chevronColor} />}
      {trailing === "switch" && (
        <CustomSwitch value={!!switchValue} setValue={onSwitch} bgColor={switchColor} disabled={switchDisabled} />
      )}
    </Wrapper>
  );
};

/** Field box with a typed value (same box as FieldBox; label + TextInput Medium 16 −0.5) */
/**
 * Figma 56 input box: UPPERCASE label Medium 12 white 64 % · 10 · value
 * Medium 16. `prefix` (e.g. a currency symbol, Figma Add-A-Product price:
 * Regular 16 white 48 %, 2 before the value) sits on the value line.
 */
export const TextFieldBox = ({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  maxLength,
  autoCapitalize,
  valueLetterSpacing,
  prefix,
}) => {
  const input = (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={WHITE_48}
      keyboardType={keyboardType}
      maxLength={maxLength}
      autoCapitalize={autoCapitalize}
      autoCorrect={false}
      selectionColor={GOLD}
      cursorColor={GOLD}
      style={[styles.fieldInput, prefix != null && styles.fieldInputInRow, valueLetterSpacing != null && { letterSpacing: valueLetterSpacing }]}
    />
  );
  return (
    <View style={styles.field}>
      <View style={styles.fieldColumn}>
        <CustomText
          label={label}
          fontSize={12}
          fontFamily={fonts.medium}
          textTransform="uppercase"
          color={WHITE_64}
          numberOfLines={1}
          marginTop={(8 - 12 * 1.4) / 2}
          marginBottom={(8 - 12 * 1.4) / 2}
        />
        {prefix != null ? (
          <View style={styles.fieldPrefixRow}>
            <Text style={styles.fieldPrefix}>{String(prefix).trim()}</Text>
            {input}
          </View>
        ) : (
          input
        )}
      </View>
    </View>
  );
};

/**
 * Material Symbols glyph centred in an exact size × size box (same technique
 * as GlassBackButton): the font's line box is taller than the em square, so
 * a bare glyph sits low and clips in rows sized to the icon.
 */
export const BoxIcon = ({ name, size = 12, color, family = MS }) => (
  <View style={{ width: size, height: size }}>
    <Icons
      family={family}
      name={name}
      size={size}
      color={color}
      style={{
        position: "absolute",
        left: 0,
        top: -0.1 * size,
        width: size,
        height: 1.2 * size,
        lineHeight: 1.2 * size,
        textAlign: "center",
      }}
    />
  </View>
);

/** Figma helper row under a field: `info` 12 white 48% · 4 · Regular 12 −3% */
export const HelperRow = ({ label, icon = "info", color = WHITE_48, letterSpacing = -0.36 }) => (
  <View style={styles.helperRow}>
    <BoxIcon name={icon} size={12} color={color} />
    <CustomText
      label={label}
      fontSize={12}
      letterSpacing={letterSpacing}
      color={color}
      marginTop={-X(12)}
      marginBottom={-X(12)}
      containerStyle={styles.shrink}
    />
  </View>
);

/** 24 radio (Figma Select-* rows): white 48% ring, gold dot when selected */
export const Radio = ({ selected }) => (
  <Icons
    family={MS}
    name={selected ? "radio_button_checked" : "radio_button_unchecked"}
    size={24}
    color={selected ? GOLD : WHITE_48}
  />
);

/** "Dell Technologies" → "DT" */
export const nameInitials = (name) =>
  String(name || "")
    .split(/[\s\-_.,&()/'"+]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

/**
 * Company / school logo: image, else (PSC avatar rule) the name's initials
 * on white 8%, else a `domain` glyph on white 4%.
 */
export const LogoBox = ({ uri, size = 32, radius, icon = "domain", name }) => {
  const initials = !uri ? nameInitials(name) : "";
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius ?? Math.round(size / 4),
        backgroundColor: initials ? WHITE_8 : WHITE_4,
        overflow: "hidden",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {uri ? (
        <ImageFast source={{ uri }} style={{ width: size, height: size }} />
      ) : initials ? (
        <CustomText label={initials} fontSize={Math.round(size * 0.36)} fontFamily={fonts.semiBold} color="#FFFFFF" />
      ) : (
        <Icons family={MSF} name={icon} size={Math.round(size * 0.5)} color={WHITE_48} />
      )}
    </View>
  );
};

/** Figma rating chip 28h p0/8 r100: 1px white 4% border, Medium 12 white 48%;
 * selected: white fill, #121212 text */
export const SelectChip = ({ label, selected, onPress, disabled, flex }) => (
  <TouchableOpacity
    activeOpacity={0.8}
    disabled={disabled}
    onPress={onPress}
    style={[
      styles.chip,
      flex && styles.grow,
      selected ? styles.chipOn : styles.chipOff,
      disabled && !selected && { opacity: 0.4 },
    ]}
  >
    <CustomText
      label={label}
      fontSize={12}
      fontFamily={fonts.medium}
      color={selected ? INK : WHITE_48}
      numberOfLines={1}
    />
  </TouchableOpacity>
);

/** Figma footer 94h padding 12 / 12 / 34: Continue 48h r100 gold, Medium 18 */
// `glass`: Figma Job-Apply footer (8336:5704) — white 1% over the blur, no top rule
export const FooterButton = ({ label = "Continue", onPress, disabled, loading, loadingLabel = "Saving…", glass }) => {
  return (
    // the shared footer box (components/ScreenFooter) — same padding and
    // blur height as every other screen footer
    <ScreenFooter style={glass && styles.footerGlass}>
      <TouchableOpacity
        activeOpacity={0.8}
        disabled={disabled || loading}
        onPress={onPress}
        style={[styles.footerBtn, (disabled || loading) && { opacity: 0.5 }]}
      >
        <CustomText label={loading ? loadingLabel : label} fontSize={18} fontFamily={fonts.medium} color={INK} />
      </TouchableOpacity>
    </ScreenFooter>
  );
};

/** 1px white 4% row separator */
export const Separator = () => <View style={styles.separator} />;

/** 3px dot between inline metas ("Jan 2026 - Present • 3 yrs") */
export const Dot = ({ color = WHITE_48 }) => <View style={[styles.dot, { backgroundColor: color }]} />;

const styles = StyleSheet.create({
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  header: {
    paddingTop: HEADER_TOP_GAP,
    paddingHorizontal: 12,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  searchPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 100,
    overflow: "hidden",
  },
  inputWrap: { flex: 1, height: "100%", justifyContent: "center" },
  rotating: { ...StyleSheet.absoluteFillObject, justifyContent: "center" },
  rotatingNext: { position: "absolute", top: 0, left: 0, right: 0 },
  searchInput: {
    flex: 1,
    padding: 0,
    margin: 0,
    height: "100%",
    fontFamily: fonts.medium,
    color: "#FFFFFF",
  },
  field: {
    height: 56,
    borderRadius: 12,
    backgroundColor: WHITE_4,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  fieldColumn: { flex: 1, gap: 10 },
  // value line (11 box) with a prefix: the same 22 / −5.5 trick for both
  fieldPrefixRow: { flexDirection: "row", alignItems: "center", gap: 2, height: 22, marginTop: -5.5, marginBottom: -5.5 },
  fieldInputInRow: { flex: 1, marginTop: 0, marginBottom: 0 },
  fieldPrefix: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, letterSpacing: 0, color: WHITE_48, includeFontPadding: false },
  fieldInput: {
    // 22 tall so iOS doesn't clip descenders; −3 margins keep the 11 box
    height: 22,
    marginTop: -5.5,
    marginBottom: -5.5,
    padding: 0,
    fontFamily: fonts.medium,
    fontSize: 16,
    letterSpacing: -0.5,
    color: "#FFFFFF",
  },
  fieldValueRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  helperRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  chip: {
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOff: { borderWidth: 1, borderColor: WHITE_4 },
  chipOn: { backgroundColor: "#FFFFFF" },
  // Figma "Frame 10" (Add-An-Experience): solid #121212, 1pt #262626 line
  // above it (the page's section gap), padding 12/12/34
  // transparent like the post-creation footer: the ScreenWrapper's shared
  // progressive footer blur shows through (a solid #121212 slab + top border
  // hid it on Add/Edit Education & Experience)
  footer: { paddingHorizontal: 12, paddingTop: 12 },
  footerGlass: { backgroundColor: "rgba(255, 255, 255, 0.01)", borderTopWidth: 0 },
  footerBtn: {
    height: 48,
    borderRadius: 100,
    backgroundColor: GOLD,
    alignItems: "center",
    justifyContent: "center",
  },
  separator: { height: 1, backgroundColor: WHITE_4 },
  dot: { width: 3, height: 3, borderRadius: 100 },
});
