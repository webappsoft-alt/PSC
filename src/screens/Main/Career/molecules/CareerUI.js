import { useNavigation } from "@react-navigation/native";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";

import ScreenFooter from "../../../../components/ScreenFooter";
import fonts from "../../../../assets/fonts";
import CustomSwitch from "../../../../components/CustomSwitch";
import CustomText from "../../../../components/CustomText";
import GlassBackButton from "../../../../components/GlassBackButton";
import { HeaderRow } from "../../../../components/Header";
import Icons from "../../../../components/Icons";
import ImageFast from "../../../../components/ImageFast";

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
export const CareerHeader = ({ title, onBack, right, backFill }) => (
  // the shared header row (components/Header): back · 16 · title · right
  <View style={styles.header}>
    <HeaderRow title={title} onBack={onBack} right={right} backFill={backFill} backColor={WHITE_64} />
  </View>
);

// The search pill lives in components/SearchInput (the one Figma Search-bar
// component, Dec 10) — no per-module copies.

// Section title: the one shared components/SectionTitle (Dec 10)
export { default as SectionTitle } from "../../../../components/SectionTitle";

// Form fields live in components/FormField (the one Figma "Bar-de-recherche"
// field, Dec 10) — SelectField / InputField / ToggleField / InfoLine.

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
