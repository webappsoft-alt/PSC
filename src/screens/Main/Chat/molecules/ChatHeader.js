import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import TrimText from "../../../../components/TrimText";
import GlassBackButton from "../../../../components/GlassBackButton";
import Icons from "../../../../components/Icons";
import ImageFast from "../../../../components/ImageFast";
import { useTheme } from "../../../../contexts/ThemeContext";
import CallOptionsSheet from "./CallOptionsSheet";

/**
 * Figma Chat page "Inbox_General-Default" 2212:6975 header 2212:7082 —
 * floats over the messages (blur behind it drawn by ScreenWrapper
 * `headerBlur`, status bar included), row 56 (pad 8/12/8/12, gap 12):
 *  Back-button glass 40 (white 4%, chevron_left 20 white @64%) ·
 *  [online dot 8 #64CD75 · 6 · "Jensen, 63" Medium 18 −3% white]
 *  · 4 · [pin_drop 12 #007BFF · 4 · "Los Angeles" · 4 dot · "CEO at" ·
 *  logo 14 r2 · "Nvidia" — Regular 12 white @64%, gaps 4]
 *  · call: glass 40 (white 4%, classic Material "phone" 20 @64%) → Call-Options.
 * Tapping the name opens the conversation settings.
 */


const ChatHeader = ({
  title,
  subtitle,
  location,
  company,
  companyLogo,
  online,
  onSettingsPress,
  onVoiceCall,
  onVideoCall,
}) => {
  const navigation = useNavigation();
  const { colors, isDark } = useTheme();
  const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
  const [calls, setCalls] = useState(false);
  const insets = useSafeAreaInsets();
  const sub = tint(0.64);

  return (
    <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
      {/* background: ScreenWrapper `headerBlur` draws the Figma progressive blur behind this header */}
      <GlassBackButton onPress={() => navigation.goBack()} iconSize={20} />

      <TouchableOpacity activeOpacity={0.7} onPress={onSettingsPress} disabled={!onSettingsPress} style={styles.texts}>
        <View style={styles.nameRow}>
          {online && <View style={styles.dot} />}
          <TrimText
            label={title || "Chat"}
            fontSize={18}
            fontFamily={fonts.medium}
            letterSpacing={-0.54}
            color={colors.text}
            numberOfLines={1}
            containerStyle={styles.shrink}
          />
        </View>
        {(!!subtitle || !!company || !!location) && (
          <View style={styles.subRow}>
            {!!location && (
              <View style={styles.locGroup}>
                <Icons family="MaterialSymbolsRoundedFilled" name="pin_drop" size={12} color="#007BFF" />
                <CustomText label={location} fontSize={12} color={sub} numberOfLines={1} containerStyle={styles.shrink} />
              </View>
            )}
            {!!location && (!!subtitle || !!company) && <View style={[styles.sep, { backgroundColor: sub }]} />}
            {!!subtitle && (
              <CustomText label={company ? `${subtitle} at` : subtitle} fontSize={12} color={sub} numberOfLines={1} containerStyle={styles.noShrink} />
            )}
            {!!company && !!companyLogo && <ImageFast source={{ uri: companyLogo }} style={styles.logo} />}
            {!!company && <CustomText label={company} fontSize={12} color={sub} numberOfLines={1} containerStyle={styles.shrink} />}
          </View>
        )}
      </TouchableOpacity>

      <GlassBackButton
        onPress={() => setCalls(true)}
        icon="phone"
        iconFamily="MaterialIcons"
        iconSize={20}
        accessibilityLabel="Call"
      />

      <CallOptionsSheet visible={calls} onClose={() => setCalls(false)} onVoice={onVoiceCall} onVideo={onVideoCall} />
    </View>
  );
};

export default ChatHeader;

const styles = StyleSheet.create({
  header: {
    paddingBottom: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    overflow: "hidden",
  },
  texts: {
    flex: 1,
  },
  // Figma: name row 13 (caps) · 4 · sub row 16 → 33, centred in the 40 row
  nameRow: {
    height: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 1000,
    backgroundColor: "#64CD75",
  },
  subRow: {
    height: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  locGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 1,
  },
  sep: {
    width: 4,
    height: 4,
    borderRadius: 100,
  },
  logo: { width: 14, height: 14, borderRadius: 2 },
  shrink: { flexShrink: 1 },
  noShrink: { flexShrink: 0 },
});
