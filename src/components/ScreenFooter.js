import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * The one screen-footer box (Figma "Frame 10", Publish-A-Post / Add-A-Product
 * footers): padding 12 / 12 / 34 / 12 — the bottom follows the device safe
 * area (34 on Face ID phones, never less than 12) — children 8 apart.
 *
 * Every ScreenWrapper `footerUnScrollable` button footer uses this box, so the
 * button sits at the same place and the footer progressive blur behind it is
 * the same on every screen (client, Dec 4: the blur heights differed because
 * each screen padded its own footer).
 */
export const SCREEN_FOOTER_PAD = { top: 12, x: 12, bottomMin: 12 };

const ScreenFooter = ({ children, style, row }) => {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        {
          paddingHorizontal: SCREEN_FOOTER_PAD.x,
          paddingTop: SCREEN_FOOTER_PAD.top,
          paddingBottom: Math.max(insets.bottom, SCREEN_FOOTER_PAD.bottomMin),
          gap: 8,
        },
        row && { flexDirection: "row", alignItems: "center" },
        style,
      ]}
    >
      {children}
    </View>
  );
};

export default ScreenFooter;
