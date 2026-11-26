import { Children } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import CustomToggle from "../../../../components/CustomToggle";
import Icons from "../../../../components/Icons";
import { useTheme } from "../../../../contexts/ThemeContext";
import useSettingsAccent from "../../../../hooks/useSettingsAccent";

/**
 * Accessibility & Preferences rows, measured off the Figma Profile page.
 * The module uses two row shapes and the client asked for both to be exact:
 *
 *  · PreferenceCard  — Vision (2285:2185), Data Usage (2285:2243) and the
 *    Display option lists (2285:7659): 351 wide, padding 12, gap 10, radius
 *    12, fill #FFFFFF 4%, stacked with a gap of 8 inside a 12pt screen inset.
 *  · PreferenceRow   — Set Preferred Addressing (2270:4102), Date Format,
 *    First Day of The Week and Time-zone (2268:…): full-bleed rows 64 tall,
 *    padding 16, gap 8, split by a 1pt #FFFFFF 4% rule.
 *
 * Figma text boxes are cap-height while CustomText renders at
 * lineHeight = fontSize × 1.4, so every label is trimmed by `trim()` and the
 * Figma gaps then land exactly.
 */
export const trim = (box, fontSize) => (box - fontSize * 1.4) / 2;

// Figma box heights for this module
export const BOX = { 20: 14, 18: 13, 16: 11, 14: 10, 12: 8 };

/** Figma frame fill behind the header / list panels (2270:4102). */
export const HEADER_DIVIDER = "#262626";

const white = (isDark, alpha) =>
  isDark ? `rgba(255, 255, 255, ${alpha})` : `rgba(18, 18, 18, ${alpha})`;

/* ------------------------------------------------------------------ cards */

/** Stack of PreferenceCards — Figma list gap 8, inset by the screen's 12. */
export const PreferenceCardList = ({ children, marginTop, marginBottom }) => (
  <View style={[styles.cardList, { marginTop, marginBottom }]}>{children}</View>
);

/**
 * Figma card: 351 × hug, padding 12, gap 10, radius 12, fill #FFFFFF 4%.
 * Title Medium 16 (box 11) over Light 12 at 64% (box 8), column gap 12.
 * Right control: the 51 × 31 iOS switch, or the 24 radio.
 */
export const PreferenceCard = ({
  title,
  // Display's "Font size" options print their own size (Figma 2285:7757…7772:
  // Small 14, Medium 16, Large 18, Extra Large 20, all Poppins Medium).
  titleFontSize = 16,
  subtitle,
  control = "toggle",
  value,
  onValueChange,
  selected,
  onPress,
  disabled,
}) => {
  const { colors, isDark } = useTheme();
  const accent = useSettingsAccent();

  // A disabled Touchable still claims the touch, which would stop the
  // toggle inside it from responding, so a card without its own press
  // target is a plain View.
  const Card = onPress ? TouchableOpacity : View;
  const cardProps = onPress
    ? { activeOpacity: 0.6, onPress, disabled: !!disabled }
    : {};

  return (
    <Card
      {...cardProps}
      style={[styles.card, { backgroundColor: white(isDark, 0.04) }]}
    >
      <View style={styles.cardColumn}>
        <CustomText
          label={title}
          fontSize={titleFontSize}
          fontFamily={fonts.medium}
          color={colors.text}
          marginTop={trim(BOX[titleFontSize], titleFontSize)}
          marginBottom={trim(BOX[titleFontSize], titleFontSize)}
        />
        {subtitle ? (
          <CustomText
            label={subtitle}
            fontSize={12}
            fontFamily={fonts.light}
            color={white(isDark, 0.64)}
            marginTop={trim(BOX[12], 12)}
            marginBottom={trim(BOX[12], 12)}
          />
        ) : null}
      </View>
      {control === "radio" ? (
        <Icons
          family="MaterialSymbolsRounded"
          name={selected ? "radio_button_checked" : "radio_button_unchecked"}
          size={24}
          color={selected ? accent : white(isDark, 0.32)}
        />
      ) : (
        <CustomToggle
          value={!!value}
          setValue={onValueChange}
          activeColor={accent}
          disabled={disabled}
        />
      )}
    </Card>
  );
};

/* ------------------------------------------------------------- line rows */

/** Full-bleed list of PreferenceRows split by the Figma 1pt #FFFFFF 4% rule. */
export const PreferenceList = ({ children, marginTop, marginBottom }) => {
  const { colors, isDark } = useTheme();
  const rows = Children.toArray(children);

  return (
    <View style={{ marginTop, marginBottom }}>
      {/* Figma (2270:4102): the frame is #262626 behind a #121212 header and a
          #121212 list, so the 4pt between them reads as a divider */}
      <View style={[styles.headerDivider, { backgroundColor: HEADER_DIVIDER }]} />
      <View style={[styles.list, { backgroundColor: colors.background }]}>
      {rows.map((row, index) => (
        <View key={row.key ?? index}>
          {index > 0 ? (
            <View style={[styles.rule, { backgroundColor: white(isDark, 0.04) }]} />
          ) : null}
          {row}
        </View>
      ))}
      </View>
    </View>
  );
};

/**
 * Figma row: 64 tall, padding 16, gap 8. Title Medium 16 / −0.5 (box 11) over
 * Regular 12 at 48% (box 8), column gap 8, 24 radio on the right.
 */
export const PreferenceRow = ({
  title,
  subtitle,
  leading,
  selected,
  onPress,
  disabled,
}) => {
  const { colors, isDark } = useTheme();
  const accent = useSettingsAccent();

  return (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={onPress}
      disabled={!onPress || disabled}
      style={styles.row}
    >
      <View style={styles.rowColumn}>
        <View style={styles.titleRow}>
          {leading}
          <CustomText
            label={title}
            fontSize={16}
            letterSpacing={-0.5}
            fontFamily={fonts.medium}
            color={colors.text}
            numberOfLines={1}
            marginTop={trim(BOX[16], 16)}
            marginBottom={trim(BOX[16], 16)}
          />
        </View>
        {subtitle ? (
          <CustomText
            label={subtitle}
            fontSize={12}
            color={white(isDark, 0.48)}
            numberOfLines={1}
            marginTop={trim(BOX[12], 12)}
            marginBottom={trim(BOX[12], 12)}
          />
        ) : null}
      </View>
      <Icons
        family="MaterialSymbolsRounded"
        name={selected ? "radio_button_checked" : "radio_button_unchecked"}
        size={24}
        color={selected ? accent : white(isDark, 0.32)}
      />
    </TouchableOpacity>
  );
};

/* --------------------------------------------------------------- headings */

/** Figma section heading: SemiBold 18 / −2% (box 13) · 12 · Regular 14 at 64%. */
export const SectionHeading = ({ title, subtitle, marginTop }) => {
  const { colors, isDark } = useTheme();
  return (
    <View style={[styles.heading, { marginTop }]}>
      <CustomText
        label={title}
        fontSize={18}
        fontFamily={fonts.semiBold}
        letterSpacing={-0.36}
        color={colors.text}
        marginTop={trim(BOX[18], 18)}
        marginBottom={trim(BOX[18], 18)}
      />
      {subtitle ? (
        <CustomText
          label={subtitle}
          fontSize={14}
          letterSpacing={-0.28}
          color={white(isDark, 0.64)}
          marginTop={trim(BOX[14], 14)}
          marginBottom={trim(BOX[14], 14)}
        />
      ) : null}
    </View>
  );
};

/** Figma intro paragraph under the header: Regular 14 / −2% at 64%. */
export const ScreenIntro = ({ label }) => {
  const { isDark } = useTheme();
  return (
    <View style={styles.intro}>
      <CustomText
        label={label}
        fontSize={14}
        letterSpacing={-0.28}
        color={white(isDark, 0.64)}
        marginTop={trim(BOX[14], 14)}
        marginBottom={trim(BOX[14], 14)}
      />
    </View>
  );
};

export default PreferenceList;

const styles = StyleSheet.create({
  // cards (Figma 351 inside the screen's 12pt inset)
  cardList: { paddingHorizontal: 12, gap: 8 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 10,
    borderRadius: 12,
  },
  cardColumn: { flex: 1, gap: 12 },

  // full-bleed line rows
  list: { width: "100%" },
  headerDivider: { height: 4, width: "100%" },
  rule: { height: 1, width: "100%" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 8,
  },
  rowColumn: { flex: 1, gap: 8 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },

  heading: { paddingHorizontal: 12, gap: 12 },
  // Figma: the Header is 100 tall (2285:2262) and the frame's padding-top is
  // 116, so the intro's cap top sits 16 below the header.
  intro: { paddingHorizontal: 12, paddingTop: 16 },
});
