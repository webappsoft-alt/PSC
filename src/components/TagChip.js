import { Image, StyleSheet, TouchableOpacity, View } from "react-native";

import fonts from "../assets/fonts";
import { useTheme } from "../contexts/ThemeContext";
import CustomText from "./CustomText";
import { Images } from "../assets/images";

/**
 * Removable tag chip (hashtags under the publish forms): gold 16%, r100,
 * padding 6 / 12, gap 6 · Medium 14 · the crossGray remove icon 12 (tinted
 * to the text colour, as on every publish screen before). One component for every
 * publish screen (post, short, live, audio) — Dec 10.
 */
const TagChip = ({ label, onRemove }) => {
  const { colors } = useTheme();
  return (
    <View style={styles.chip}>
      <CustomText label={label} color={colors.text} fontSize={14} fontFamily={fonts.medium} />
      {onRemove ? (
        <TouchableOpacity onPress={onRemove} hitSlop={8} style={styles.remove} accessibilityLabel={`Remove ${label}`}>
          <Image source={Images.crossGray} style={[styles.removeIcon, { tintColor: colors.text }]} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export default TagChip;

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(161, 147, 117, 0.16)",
    borderRadius: 100,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 6,
  },
  remove: { width: 16, height: 16, justifyContent: "center", alignItems: "center" },
  removeIcon: { width: 12, height: 12 },
});
