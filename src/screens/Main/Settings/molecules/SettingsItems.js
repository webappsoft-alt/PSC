import { useNavigation } from "@react-navigation/native";
import { Image, Pressable, StyleSheet, View } from "react-native";

import fonts from "../../../../assets/fonts";
import { PNGIcons } from "../../../../assets/images/icons";
import CustomText from "../../../../components/CustomText";
import Icons from "../../../../components/Icons";
import { useTheme } from "../../../../contexts/ThemeContext";
import useSettingsAccent from "../../../../hooks/useSettingsAccent";
import { ToastMessage } from "../../../../utils/ToastMessage";
import { BOX, trim } from "./PreferenceList";
import { SettingsIcon } from "./SettingsIcons";

/**
 * Figma settings row — Accessibility & Preferences (2285:2056) and
 * Time & Regions: 375 × 55 hug, padding 12, gap 10.
 *   24 icon in the plan accent at 64 % · 10 ·
 *   column (Medium 16 white · 12 · Light 12 white 64 %) · 10 · 24 chevron 64 %
 * Rows are split by a 1pt #FFFFFF 8 % rule with 8 above and below it.
 */

/** Is `name` registered on this navigator or any of its parents? */
const hasRoute = (navigation, name) => {
  for (let nav = navigation; nav; nav = nav.getParent?.()) {
    if (nav.getState?.()?.routeNames?.includes(name)) return true;
  }
  return false;
};

const SettingsItems = ({
  title,
  des,
  screen,
  img,
  glyph,
  vector,
  glyphFamily = "MaterialSymbolsRounded",
  isLast,
  onPress,
}) => {
  const navigation = useNavigation();
  const { colors, isDark } = useTheme();
  const glyphColor = useSettingsAccent(0.64);
  const accent = useSettingsAccent();
  const muted = isDark ? "rgba(255, 255, 255, 0.64)" : "rgba(18, 18, 18, 0.64)";
  const rule = isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(18, 18, 18, 0.08)";

  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        onPress={() => {
          if (onPress) return onPress();
          // a settings row whose screen isn't built yet must never throw
          if (!screen || !hasRoute(navigation, screen)) {
            return ToastMessage("This section is coming soon");
          }
          navigation.navigate(screen);
        }}
      >
        {vector ? (
          <SettingsIcon name={vector} size={24} color={accent} opacity={0.64} />
        ) : glyph ? (
          <Icons family={glyphFamily} name={glyph} size={24} color={glyphColor} />
        ) : (
          <Image
            source={img ? img : PNGIcons.user}
            style={[styles.icon, { tintColor: glyphColor }]}
          />
        )}
        <View style={styles.column}>
          <CustomText
            label={title}
            fontSize={16}
            fontFamily={fonts.medium}
            color={colors.text}
            marginTop={trim(BOX[16], 16)}
            marginBottom={trim(BOX[16], 16)}
          />
          {des ? (
            <CustomText
              label={des}
              fontSize={12}
              fontFamily={fonts.light}
              color={muted}
              marginTop={trim(BOX[12], 12)}
              marginBottom={trim(BOX[12], 12)}
            />
          ) : null}
        </View>
        <Icons
          family="MaterialSymbolsRounded"
          name="chevron_right"
          size={24}
          color={muted}
        />
      </Pressable>
      {!isLast ? (
        <View style={[styles.rule, { backgroundColor: rule }]} />
      ) : null}
    </>
  );
};

export default SettingsItems;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  pressed: { opacity: 0.7 },
  icon: { height: 24, width: 24, resizeMode: "contain" },
  column: { flex: 1, gap: 12 },
  // Figma list gap 8 → 8 above and below the 1pt rule
  rule: { height: 1, width: "100%", marginVertical: 8 },
});
