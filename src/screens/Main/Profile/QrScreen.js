import { Clipboard, Share, StyleSheet, TouchableOpacity, View } from "react-native";
import { BlurView } from "@react-native-community/blur";
import { useNavigation } from "@react-navigation/native";
import { useSelector } from "react-redux";

import CustomText from "../../../components/CustomText";
import Header from "../../../components/Header";
import Icons from "../../../components/Icons";
import PscQRCode from "../../../components/PscQRCode";
import TrimText from "../../../components/TrimText";
import ScreenWrapper from "../../../components/ScreenWrapper";

import fonts from "../../../assets/fonts";
import { ToastMessage } from "../../../utils/ToastMessage";
import { useState } from "react";
import { useTheme } from "../../../contexts/ThemeContext";

const QrScreen = ({ route }) => {
  const { colors, isDark } = useTheme();
  const { userData } = useSelector((state) => state.users);
  const navigation = useNavigation();

  const user = route?.params?.user;

  const [localUser, setLocalUser] = useState(user || userData);

  const userProfileLink = `psc://user/${localUser?._id}`;
  const userWebLink = `https://psc.sola-group.ch/user/${localUser?._id}`;

  const handleCopyLink = () => {
    Clipboard.setString(userProfileLink);
    ToastMessage("Link copied to clipboard", "success");
  };

  const handleShareLink = async () => {
    try {
      await Share.share({
        message: `Check out my profile on Private Social Club: ${userProfileLink}`,
        url: userProfileLink,
      });
    } catch (error) {
      console.log("Error sharing:", error);
    }
  };

  const name =
    `${localUser?.firstName || ""} ${localUser?.lastName || ""}`.trim() || localUser?.username;
  const isMe = !user || String(user?._id) === String(userData?._id);

  // Figma QR-Code (2281:993): column centred, 20 apart — name SemiBold 24
  // −2% · 16 · username chip 28 (pad 0/10, gap 4, white 4% + blur 16,
  // Medium 12 −0.5% + content_copy 14) — QR frame 240 r32 #121212 32% +
  // 0.76pt white 4% + blur 12, pad 12 → PSC QR 216 r24 — 48 circles
  // (#121212 48% + blur 16, glyph 24 white), 32 apart
  const circle = (icon, onPress, label, family = "MaterialIcons") => (
    <TouchableOpacity key={icon} activeOpacity={0.8} onPress={onPress} style={styles.circle} accessibilityLabel={label}>
      <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={16} tintFree overlayColor="transparent" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(18, 18, 18, 0.48)" }]} />
      <Icons family={family} name={icon} size={24} color="#FFFFFF" />
    </TouchableOpacity>
  );

  return (
    <ScreenWrapper headerUnScrollable={() => <Header title="QR-Code" textTransform="none" />}>
      <View style={styles.column}>
        <TrimText label={name} fontSize={24} fontFamily={fonts.semiBold} letterSpacing={-0.48} color={colors.text} textAlign="center" />
        {!!localUser?.username && (
          <TouchableOpacity activeOpacity={0.8} onPress={handleCopyLink} style={styles.chip}>
            <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={16} tintFree overlayColor="transparent" />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? "rgba(255, 255, 255, 0.04)" : colors.surfaceAlt }]} />
            <CustomText label={localUser.username} fontSize={12} fontFamily={fonts.medium} letterSpacing={-0.06} color={colors.text} />
            <Icons family="MaterialSymbolsRounded" name="content_copy" size={14} color={colors.text} />
          </TouchableOpacity>
        )}

        <View style={styles.qrFrame}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={12} tintFree overlayColor="transparent" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(18, 18, 18, 0.32)" }]} />
          {/* client: custom QR with the PSC star in the middle */}
          <PscQRCode value={userWebLink.toString()} size={216} borderRadius={24} />
        </View>

        <View style={styles.footer}>
          {circle("link", handleCopyLink, "Copy link")}
          {circle("ios-share", handleShareLink, "Share")}
          {!isMe &&
            circle("chat", () =>
              navigation.navigate("InboxScreen", {
                recipientId: localUser?._id,
                recipientName: name,
                profileImage: localUser?.profile?.avatar,
              }),
            "Message")}
        </View>
      </View>
    </ScreenWrapper>
  );
};

export default QrScreen;

const styles = StyleSheet.create({
  column: { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 50 },
  chip: {
    height: 28,
    marginTop: 16,
    paddingHorizontal: 10,
    gap: 4,
    borderRadius: 99,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
  },
  qrFrame: {
    marginTop: 20,
    padding: 12,
    borderRadius: 32,
    borderWidth: 0.76,
    borderColor: "rgba(255, 255, 255, 0.04)",
    overflow: "hidden",
  },
  footer: { marginTop: 20, flexDirection: "row", gap: 32 },
  circle: {
    width: 48,
    height: 48,
    borderRadius: 100,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
});
