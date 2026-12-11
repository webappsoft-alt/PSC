import {
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import HeaderProgressiveBlur from "../../../../components/HeaderProgressiveBlur";
import Icons from "../../../../components/Icons";
import GlassBackButton from "../../../../components/GlassBackButton";
import { HeaderRow } from "../../../../components/Header";
import { GlassFill, SHOWS } from "./showsLayout";

/**
 * Figma Shows create-flow building blocks ("Create An Episode", "New Show",
 * "Select-Show", "Select-Genre", "Age Rating"): header, section title,
 * radio rows, CTA. The fields themselves are the shared components/FormField.
 */

/* ───────────────────────────── header ──────────────────────────────── */

/**
 * Header (status bar + 56): pad 8 / 12 / 8 / 12, progressive blur; 40 back circle
 * (white 4%, 24 chevron_left @64%) · 16 · SemiBold 20 −0.5%; optional right
 * node. `children` render under the row (search field, chips).
 */
export const FormHeader = ({
  title,
  onBack,
  right,
  children,
  gap = 12,
  // Figma: Create An Episode / Age Rating pad 52 (status bar + 8);
  // Select-Show pad 56 (+ 12). Back → title is the shared 16.
  topPad = 8,
  // useScrollEdgeBlur().headerVisible of the screen's list
  blurVisible,
}) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + topPad }]}>
      {/* Figma Header: progressive blur 16 → 0 + #121212 1%; the form
          scrolls under it */}
      <HeaderProgressiveBlur visible={blurVisible} />
      {/* the shared header row (components/Header) */}
      <HeaderRow title={title} onBack={onBack} right={right} backFill={SHOWS.white04} backColor={SHOWS.white64} />
      {children ? <View style={{ marginTop: gap }}>{children}</View> : null}
    </View>
  );
};

/** 40 translucent circle with a 24 glyph @64% (back / add / close). */
export const CircleButton = ({ icon, onPress, size = 24, filled }) => (
  <TouchableOpacity
    activeOpacity={0.7}
    onPress={onPress}
    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
    style={styles.circle}
  >
    <GlassFill fill={SHOWS.white04} />
    <Icons
      family={filled ? "MaterialSymbolsRoundedFilled" : "MaterialSymbolsRounded"}
      name={icon}
      size={size}
      color={SHOWS.white64}
    />
  </TouchableOpacity>
);

/* ───────────────────────────── texts ───────────────────────────────── */

// Section title: the one shared components/SectionTitle (Dec 10)
export { default as SectionTitle } from "../../../../components/SectionTitle";


/* Form fields (FieldShell / FieldLabel / SelectField / InputField /
   ToggleField / InfoLine) live in components/FormField — Dec 10. */

/** 1pt white 4% rule between form blocks. */
export const FormDivider = () => <View style={styles.divider} />;

/* ─────────────────────────── list rows ─────────────────────────────── */

/** 24 radio: unchecked white @16% (or 48%), checked gold. */
export const Radio = ({ checked, idleColor = SHOWS.white16 }) => (
  <Icons
    family="MaterialSymbolsRounded"
    name={checked ? "radio_button_checked" : "radio_button_unchecked"}
    size={24}
    color={checked ? SHOWS.gold : idleColor}
  />
);

/** 64pt list row (pad 16), 1pt white 4% separator after it. */
export const ListRow = ({ children, onPress, last }) => (
  <>
    <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={styles.listRow}>
      {children}
    </TouchableOpacity>
    {!last ? <View style={styles.listSeparator} /> : null}
  </>
);

/* ─────────────────────────── bottom CTA ────────────────────────────── */

/** Fixed bottom bar: #121212, pad 8 / 12 / home indicator; 48 gold pill. */
export const BottomCTA = ({ label, onPress, disabled, loading }) => {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.cta, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={onPress}
        disabled={disabled || loading}
        style={[styles.ctaButton, (disabled || loading) && styles.ctaDisabled]}
      >
        <CustomText
          label={loading ? "Please wait..." : label}
          fontSize={18}
          fontFamily={fonts.medium}
          color={SHOWS.section}
        />
      </TouchableOpacity>
    </View>
  );
};

/** Sheet buttons (New Show): Cancel (white 4%) · Confirm (gold / white 16%). */
export const SheetButtons = ({ onCancel, onConfirm, confirmLabel = "Confirm", disabled, loading }) => (
  <View style={styles.sheetButtons}>
    <TouchableOpacity activeOpacity={0.8} onPress={onCancel} style={styles.sheetButton}>
      <GlassFill fill={SHOWS.white04} />
      <CustomText label="Cancel" fontSize={16} fontFamily={fonts.medium} color={SHOWS.white} />
    </TouchableOpacity>
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onConfirm}
      disabled={disabled || loading}
      style={[styles.sheetButton, !(disabled || loading) && { backgroundColor: SHOWS.gold }]}
    >
      {disabled || loading ? <GlassFill fill={SHOWS.white16} /> : null}
      <CustomText
        label={loading ? "Please wait..." : confirmLabel}
        fontSize={16}
        fontFamily={fonts.medium}
        color={SHOWS.section}
      />
    </TouchableOpacity>
  </View>
);

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 100,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  divider: {
    height: 1,
    backgroundColor: SHOWS.white04,
  },
  listRow: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  listSeparator: {
    height: 1,
    backgroundColor: SHOWS.white04,
  },
  cta: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 8,
    paddingHorizontal: 12,
    backgroundColor: SHOWS.section,
  },
  ctaButton: {
    height: 48,
    borderRadius: 100,
    backgroundColor: SHOWS.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaDisabled: {
    opacity: 0.48,
  },
  sheetButtons: {
    flexDirection: "row",
    gap: 4,
  },
  sheetButton: {
    flex: 1,
    height: 48,
    borderRadius: 100,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
});
