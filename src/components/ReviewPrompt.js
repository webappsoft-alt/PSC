import AsyncStorage from "@react-native-async-storage/async-storage";
import { BlurView } from "@react-native-community/blur";
import { memo, useEffect, useState } from "react";
import { Linking, Platform, StyleSheet, TouchableOpacity, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";
import fonts from "../assets/fonts";
import GlassBackButton from "./GlassBackButton";
import { PSC_STAR_80 } from "./PscBrand";
import TrimText from "./TrimText";

/**
 * Store-review prompt — Figma › Social Feed › "Profile-verification-promo"
 * (8877:9593), shown once after 2 weeks of use (client, Dec 2026: "Sharing
 * the review on app marketplace maybe after 2 weeks of usage"):
 *  · backdrop: #121212 48 % + blur 8 over the whole screen; a bottom block
 *    458 high, gold #A19375 0 % → 100 %, pad 32 / 12 / 20 / 12
 *  · card 351 × 406: white 16 % + 1pt inside white 16 % + blur 16, r32, pad 4
 *  · inner 343 × 398, r28, pad 12, space-between: gold art (the PSC star,
 *    Figma image fill) under #1A1A1D 0 % (32 %) → 100 % (64 %)
 *    – top row: star 24 #121212 · 4 · "PSC" SemiBold 24 −2 % #121212 ·
 *      glass close 40 (#121212 48 %, close 20 white)
 *    – bottom (gap 32): title SemiBold 22 −2 % white, centred · 12 · body
 *      Medium 14 −0.5 % white 64 % centred · button 48 r100 white,
 *      "Share Your Experience" Medium 16 #121212.
 */
const KEY_FIRST = "psc.firstUseAt";
const KEY_DONE = "psc.reviewPromptDone";
const AFTER_MS = 14 * 24 * 3600 * 1000;
const GOLD = "#A19375";
// the app's store pages (App Store id is set once the app is published)
const IOS_APP_ID = "";
const ANDROID_PACKAGE = "com.solagroup.psc";

const openStore = () => {
  const url =
    Platform.OS === "ios"
      ? IOS_APP_ID
        ? `itms-apps://itunes.apple.com/app/id${IOS_APP_ID}?action=write-review`
        : "itms-apps://itunes.apple.com/"
      : `market://details?id=${ANDROID_PACKAGE}`;
  Linking.openURL(url).catch(() => {
    if (Platform.OS === "android") Linking.openURL(`https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`).catch(() => {});
  });
};

const Art = ({ w, h }) => {
  // Figma image: gold field with the PSC star, ~260pt, centred 190 from top
  const s = 260 / 80;
  const cx = w / 2;
  const cy = 190;
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill}>
      <Rect x={0} y={0} width={w} height={h} fill={GOLD} />
      <Path d={PSC_STAR_80} fill="#121212" transform={`translate(${cx - 40 * s} ${cy - 40 * s}) scale(${s})`} />
    </Svg>
  );
};

/**
 * The Figma promo card (gold star art · PSC · close · title · body · white
 * button) as a modal — the review prompt, and the guest tour's sign-up
 * prompt (same app modal, no one-off design).
 */
export const PromoModal = ({ visible, title, body, cta, onCta, onClose, secondary, onSecondary }) => {
  const [box, setBox] = useState({ w: 343, h: 398 });
  const insets = useSafeAreaInsets();
  if (!visible) return null;
  return (
    // an in-screen overlay, not a native <Modal>: on iOS 26 the modal window
    // came out larger than the screen and pushed the card off the bottom
    <View style={styles.overlay}>
      <View style={styles.backdrop}>
        <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={8} tintFree overlayColor="transparent" />
        <View style={[StyleSheet.absoluteFill, styles.dim]} />
        {/* the gradient is only a background layer: on Fabric a
            LinearGradient that lays out padded children offset them and
            pushed the card off the right / bottom edge (client screenshot) */}
        <View style={[styles.bottom, { paddingBottom: Math.max(20, insets.bottom + 4) }]}>
          <LinearGradient colors={["rgba(161,147,117,0)", "rgba(161,147,117,1)"]} style={StyleSheet.absoluteFill} />
          <View style={[styles.card, secondary ? styles.cardTall : null]}>
            <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={16} tintFree overlayColor="transparent" />
            <View style={styles.inner} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
              <Art w={box.w} h={box.h} />
              <LinearGradient colors={["rgba(26,26,29,0)", "rgba(26,26,29,1)"]} locations={[0.32, 0.64]} style={StyleSheet.absoluteFill} />
              <View style={styles.topRow}>
                <View style={styles.brand}>
                  <Svg width={24} height={24} viewBox="0 0 80 80">
                    <Path d={PSC_STAR_80} fill="#121212" />
                  </Svg>
                  <TrimText label="PSC" fontSize={24} fontFamily={fonts.semiBold} letterSpacing={-0.48} color="#121212" />
                </View>
                {onClose ? (
                  <GlassBackButton icon="close" iconSize={20} fill="rgba(18, 18, 18, 0.48)" color="#FFFFFF" onPress={onClose} accessibilityLabel="Close" />
                ) : null}
              </View>
              <View style={styles.bottomCol}>
                <View style={styles.texts}>
                  <TrimText label={title} fontSize={22} fontFamily={fonts.semiBold} letterSpacing={-0.44} color="#FFFFFF" textAlign="center" />
                  <TrimText label={body} fontSize={14} fontFamily={fonts.medium} letterSpacing={-0.07} color="rgba(255, 255, 255, 0.64)" textAlign="center" />
                </View>
                <View style={styles.buttons}>
                  <TouchableOpacity activeOpacity={0.85} style={styles.button} onPress={onCta}>
                    <TrimText label={cta} fontSize={16} fontFamily={fonts.medium} color="#121212" />
                  </TouchableOpacity>
                  {secondary ? (
                    <TouchableOpacity activeOpacity={0.85} style={[styles.button, styles.buttonDark]} onPress={onSecondary}>
                      <TrimText label={secondary} fontSize={16} fontFamily={fonts.medium} color="#FFFFFF" />
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
};

const ReviewPrompt = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (await AsyncStorage.getItem(KEY_DONE)) return;
        const first = Number(await AsyncStorage.getItem(KEY_FIRST));
        if (!first) {
          await AsyncStorage.setItem(KEY_FIRST, String(Date.now()));
          return;
        }
        if (Date.now() - first >= AFTER_MS && alive) setTimeout(() => alive && setVisible(true), 4000);
      } catch (e) {
        // storage unavailable — never nag
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const finish = (share) => {
    setVisible(false);
    AsyncStorage.setItem(KEY_DONE, "1").catch(() => {});
    if (share) setTimeout(openStore, 300);
  };

  return (
    <PromoModal
      visible={visible}
      title="Love Using Our App?"
      body="Share your experience with others so they could also benefit from using it!"
      cta="Share Your Experience"
      onCta={() => finish(true)}
      onClose={() => finish(false)}
    />
  );
};

export default memo(ReviewPrompt);

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 10000, elevation: 10000 },
  backdrop: { flex: 1, justifyContent: "flex-end" },
  dim: { backgroundColor: "rgba(18, 18, 18, 0.48)" },
  // Figma: 458 high, the card ends 20 above the screen bottom
  bottom: { minHeight: 458, paddingTop: 32, paddingBottom: 20, paddingHorizontal: 12, justifyContent: "flex-end" },
  card: {
    height: 406,
    borderRadius: 32,
    padding: 4,
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  inner: { flex: 1, borderRadius: 28, overflow: "hidden", padding: 12, justifyContent: "space-between" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  brand: { height: 24, flexDirection: "row", alignItems: "center", gap: 4 },
  bottomCol: { gap: 32 },
  texts: { gap: 12 },
  button: { height: 48, borderRadius: 100, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" },
  buttonDark: { backgroundColor: "#121212" },
  buttons: { gap: 8 },
  cardTall: { height: 500 },
});
