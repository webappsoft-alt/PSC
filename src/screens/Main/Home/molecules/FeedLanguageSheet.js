import { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import FlagImage from "../../../../components/FlagImage";
import FloatingSheet, { SheetPrimaryButton } from "../../../../components/FloatingSheet";
import Icons from "../../../../components/Icons";
import { useTheme } from "../../../../contexts/ThemeContext";
import { COLORS } from "../../../../utils/COLORS";
import { FEED_LANGUAGES } from "../../../../utils/feedLanguage";
import { languageOf } from "../../../../utils/languages";

/**
 * Feed header globe → "Feed Language" (client design, Dec 10): the language
 * posts and video subtitles are shown in. Six languages (the ones the server
 * pre-translates). Tapping the picked row again clears it → posts and
 * subtitles as written; Confirm Selection applies.
 * Rows: 16 round flag · 8 · name Medium 16 −0.5 white, native Regular 12
 * white 48% under it (left-aligned with the flag) — 24 radio on the right
 * (white 48%, gold when picked, as the Filters sheet).
 */
const ROWS = FEED_LANGUAGES.map((code) => languageOf(code)).filter(Boolean);

const LanguageRow = ({ lang, selected, onPress }) => {
  const { colors } = useTheme();
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={styles.row}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={lang.name}
    >
      <View style={styles.texts}>
        <View style={styles.nameRow}>
          <FlagImage code={lang.flag} size={16} />
          <CustomText
            label={lang.name}
            fontSize={16}
            letterSpacing={-0.5}
            fontFamily={fonts.medium}
            color={colors.text}
            numberOfLines={1}
          />
        </View>
        <CustomText
          label={lang.native}
          fontSize={12}
          letterSpacing={-0.5}
          fontFamily={fonts.regular}
          color={COLORS.gray48}
          numberOfLines={1}
        />
      </View>
      <Icons
        family="MaterialSymbolsRounded"
        name={selected ? "radio_button_checked" : "radio_button_unchecked"}
        size={24}
        color={selected ? COLORS.buttonColor : COLORS.gray48}
      />
    </TouchableOpacity>
  );
};

const FeedLanguageSheet = ({ visible, onDismiss, value, onConfirm }) => {
  const [draft, setDraft] = useState(value || null);

  useEffect(() => {
    if (visible) setDraft(value || null);
  }, [visible, value]);

  return (
    <FloatingSheet
      visible={visible}
      onDismiss={onDismiss}
      title="Feed Language"
      subtitle="Preferred Feed language"
    >
      <View style={styles.list}>
        {ROWS.map((lang) => (
          <LanguageRow
            key={lang.code}
            lang={lang}
            selected={draft === lang.code}
            // the picked row again → back to the original language
            onPress={() => setDraft((d) => (d === lang.code ? null : lang.code))}
          />
        ))}
      </View>
      <View style={styles.actions}>
        <SheetPrimaryButton
          label="Confirm Selection"
          onPress={() => {
            onConfirm?.(draft);
            onDismiss?.();
          }}
        />
      </View>
    </FloatingSheet>
  );
};

export default FeedLanguageSheet;

const styles = StyleSheet.create({
  // design: rows 48 apart (name 16 · native 12 under it, baselines 20 apart)
  list: { gap: 12 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingRight: 4,
  },
  texts: { flex: 1, gap: 2 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  actions: { flexDirection: "row" },
});
