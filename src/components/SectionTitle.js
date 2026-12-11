import { StyleSheet, TouchableOpacity, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import fonts from "../assets/fonts";
import { useTheme } from "../contexts/ThemeContext";
import CustomText from "./CustomText";
import Icons from "./Icons";

/**
 * THE section title of PSC (Figma: 18 of 23 section titles) — Poppins
 * Medium 18, letter-spacing −0.5, Title Case (client rule: capital first
 * letter on every word, applied here, never typed by hand). Optional
 * subtitle (Medium 14 white 64%, 16 below), a right node (e.g. EDIT) or the
 * shared "SEE MORE" link.
 */
const GOLD = "#A19375";
// trim a 1.4 line box to the Figma cap box
const trim = (fs, box) => (box - fs * 1.4) / 2;

// Figma chevron in the 14 box of the SEE MORE circle
const CHEVRON_D =
  "M5.41867 3.91404C5.19117 4.14154 5.19117 4.50904 5.41867 4.73654L7.68201 6.99987L5.41867 9.2632C5.19117 9.4907 5.19117 9.8582 5.41867 10.0857C5.64617 10.3132 6.01367 10.3132 6.24117 10.0857L8.91867 7.4082C9.14617 7.1807 9.14617 6.8132 8.91867 6.5857L6.24117 3.9082C6.01951 3.68654 5.64617 3.68654 5.41867 3.91404Z";

/**
 * Figma "SEE MORE" (85 instances): SemiBold 12 UPPERCASE white 64% · 4 ·
 * 16 circle white 4% with a 14 gold chevron.
 */
export const SeeMore = ({ onPress, label = "See more", color, chevronColor = GOLD }) => {
  const { isDark } = useTheme();
  const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} hitSlop={8} style={styles.more} accessibilityLabel={label}>
      <CustomText
        label={label}
        textTransform="uppercase"
        fontSize={12}
        fontFamily={fonts.semiBold}
        color={color || tint(0.64)}
        marginTop={trim(12, 8)}
        marginBottom={trim(12, 8)}
      />
      <View style={[styles.circle, { backgroundColor: tint(0.04) }]}>
        <Svg width={14} height={14} viewBox="0 0 14 14">
          <Path d={CHEVRON_D} fill={chevronColor} />
        </Svg>
      </View>
    </TouchableOpacity>
  );
};

const SectionTitle = ({
  label,
  subtitle,
  right,
  onMore,
  moreLabel,
  color,
  // 18 leading glyph (e.g. Election rails, event Location), 4 before the title
  icon,
  iconFamily = "MaterialSymbolsRoundedFilled",
  iconSize = 18,
  // a ready glyph node instead of a Material Symbols name (keeps a Figma /
  // original icon exactly)
  iconNode,
  // Figma fixed-height title row (cap centred in it); default hugs the cap (13)
  box,
  // "capitalize" (default) | "none" when the caller already title-cased
  transform = "capitalize",
  containerStyle,
  style,
}) => {
  const { colors, isDark } = useTheme();
  const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
  const text = (
    <CustomText
      label={label}
      textTransform={transform === "none" ? undefined : transform}
      fontSize={18}
      letterSpacing={-0.5}
      fontFamily={fonts.medium}
      color={color || colors.text}
      numberOfLines={2}
      marginTop={trim(18, box || 13)}
      marginBottom={trim(18, box || 13)}
      containerStyle={icon || iconNode ? styles.shrink : styles.grow}
    />
  );
  const title = icon || iconNode ? (
    <View style={[styles.iconRow, styles.grow]}>
      {iconNode || <Icons family={iconFamily} name={icon} size={iconSize} color={color || colors.text} />}
      {text}
    </View>
  ) : (
    text
  );
  const trailing = right || (onMore ? <SeeMore onPress={onMore} label={moreLabel} /> : null);
  return (
    <View style={[containerStyle, style]}>
      {trailing ? (
        <View style={styles.row}>
          {title}
          {trailing}
        </View>
      ) : (
        title
      )}
      {subtitle ? (
        <CustomText
          label={subtitle}
          fontSize={14}
          fontFamily={fonts.medium}
          color={tint(0.64)}
          marginTop={16 + trim(14, 10)}
          marginBottom={trim(14, 10)}
        />
      ) : null}
    </View>
  );
};

export default SectionTitle;

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 16 },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  iconRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  more: { flexDirection: "row", alignItems: "center", gap: 4 },
  circle: { width: 16, height: 16, borderRadius: 100, alignItems: "center", justifyContent: "center" },
});
