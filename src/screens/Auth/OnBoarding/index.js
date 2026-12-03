import { useNavigation } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { Image, StatusBar, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import Animated, { Easing, cancelAnimation, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import FastImage from "react-native-fast-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

import fonts from "../../../assets/fonts";
import { Images } from "../../../assets/images";
import CustomText from "../../../components/CustomText";
import { getToken } from "../../../utils/constants";

/**
 * Figma › NEW on-boarding › "PSC-first-screen" (7894:7402), 375 × 812
 * (client, Dec 2026: "a single Sola account; Take a quick tour; each page its
 * own gif/video + text"):
 *  · full-bleed page media under #121212 64 %
 *  · header pad 52/12/8/12, gap 16: story bars (4 high, gap 4, r100 — white
 *    for the current/seen page, white 16 % ahead) · "Welcome to PSC" Medium
 *    24 −2 % + BETA tag 47 × 20 · "PSC By Viktor Sola" (Medium 16 / Regular
 *    12 80 % / Medium 16) centred, the signature 12 below
 *  · centre: star 41 × 40 white · 16 · page text Medium 20 −2 % white 82 %
 *  · bottom container pad 32/16/34/16 (white 1 % + blur): "Take a quick tour"
 *    44 r100 white, #121212 Medium 16 −2 % · 8 · "Sign in with Sola" 44 r100
 *    #121212 — Sola mark 16 · 6 · white Medium 16 −2 %.
 * Each page shows for PAGE_MS with its bar filling, then the next one.
 */
const PAGES = [
  // Figma page 1 — its animated GIF (Figma image fill, 480 × 270)
  { media: require("../../../assets/images/onboarding/headlines.gif"), text: "Engage with the Headlines." },
];
const PAGE_MS = 5000;
const W82 = "rgba(255, 255, 255, 0.82)";
const STAR =
  "M20.5 0C20.5 0 21.6311 10.2999 26.0369 14.5982C30.4426 18.8965 41 20 41 20C41 20 30.4426 21.1035 26.0369 25.4018C21.6311 29.7001 20.5 40 20.5 40C20.5 40 19.3689 29.7001 14.9631 25.4018C10.5574 21.1035 0 20 0 20C0 20 10.5574 18.8965 14.9631 14.5982C19.3689 10.2999 20.5 0 20.5 0Z";
const BETA =
  "M6.66667 0C2.98477 0 0 2.98477 0 6.66667V13.3333C0 17.0152 2.98477 20 6.66667 20H40C43.6818 20 46.6667 17.0152 46.6667 13.3333V6.66667C46.6667 2.98477 43.6818 0 40 0H6.66667ZM14.3749 11.0133C14.0371 10.5867 13.606 10.3244 13.0815 10.2267C13.5615 10.0756 13.9437 9.81778 14.2282 9.45333C14.5215 9.08888 14.6682 8.63555 14.6682 8.09333C14.6682 7.63112 14.5482 7.21778 14.3082 6.85333C14.0771 6.48888 13.7304 6.20445 13.2682 6C12.8148 5.79555 12.2726 5.69333 11.6415 5.69333H7.80152V15H11.8149C12.446 15 12.9926 14.8933 13.4549 14.68C13.9171 14.4667 14.2682 14.1733 14.5082 13.8C14.7571 13.4178 14.8815 12.9778 14.8815 12.48C14.8815 11.9289 14.7126 11.44 14.3749 11.0133ZM11.3749 9.53333H9.66818V7.2H11.3749C11.8193 7.2 12.1615 7.30222 12.4015 7.50667C12.6415 7.71112 12.7615 8 12.7615 8.37333C12.7615 8.74667 12.6415 9.03555 12.4015 9.24C12.1615 9.43555 11.8193 9.53333 11.3749 9.53333ZM12.6015 13.16C12.3526 13.3733 12.0015 13.48 11.5482 13.48H9.66818V10.9733H11.5082C11.9615 10.9733 12.3215 11.0889 12.5882 11.32C12.8549 11.5422 12.9882 11.8533 12.9882 12.2533C12.9882 12.6445 12.8593 12.9467 12.6015 13.16ZM18.2358 9.53333V7.2H21.7692V5.68H16.3692V15H21.7692V13.48H18.2358V11.0133H21.3692V9.53333H18.2358ZM29.7988 7.2V5.69333H22.9722V7.2H25.4522V15H27.3188V7.2H29.7988ZM32.5475 15L33.1608 13.2267H36.8675L37.4808 15H39.4542L36.1075 5.68H33.9342L30.5875 15H32.5475ZM35.0142 7.84L36.3608 11.7333H33.6675L35.0142 7.84Z";

const X = (fs) => Math.round(fs * 0.35 * 10) / 10;
const T = ({ fs, ...rest }) => <CustomText fontSize={fs} marginTop={-X(fs)} marginBottom={-X(fs)} {...rest} />;

const Bar = ({ state, progress }) => {
  const fill = useAnimatedStyle(() => ({
    transform: [{ scaleX: state === "done" ? 1 : state === "active" ? progress.value : 0 }],
  }));
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.barFill, fill]} />
    </View>
  );
};

const OnBoarding = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    getToken();
  }, []);

  useEffect(() => {
    progress.value = 0;
    const next = () => setPage((p) => (p + 1) % PAGES.length);
    progress.value = withTiming(1, { duration: PAGE_MS, easing: Easing.linear }, (done) => {
      if (done) runOnJS(next)();
    });
    return () => cancelAnimation(progress);
  }, [page, progress]);

  const current = PAGES[page];

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />
      {/* FastImage plays GIFs on iOS and Android */}
      <FastImage source={current.media} style={StyleSheet.absoluteFill} resizeMode={FastImage.resizeMode.cover} />
      <View style={[StyleSheet.absoluteFill, styles.dim]} />

      {/* header */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 44) + 8 }]}>
        <View style={styles.bars}>
          {PAGES.map((_, i) => (
            <Bar key={i} progress={progress} state={i < page ? "done" : i === page ? "active" : "ahead"} />
          ))}
        </View>
        <View style={styles.titleRow}>
          <T fs={24} label="Welcome to PSC" fontFamily={fonts.medium} letterSpacing={-0.48} color="#FFFFFF" />
          <Svg width={47} height={20} viewBox="0 0 47 20">
            <Path d={BETA} fill="#FFFFFF" fillRule="evenodd" clipRule="evenodd" />
          </Svg>
        </View>
        <View style={styles.byBlock}>
          <View style={styles.byRow}>
            <CustomText fontSize={16} fontFamily={fonts.medium} color="#FFFFFF" marginTop={-X(16)} marginBottom={-X(16)}>
              PSC <Text style={styles.by}>By</Text> Viktor Sola
            </CustomText>
          </View>
          <Image source={Images.sign} resizeMode="contain" style={styles.signature} />
        </View>
      </View>

      {/* page text */}
      <View style={styles.center} pointerEvents="none">
        <Svg width={41} height={40} viewBox="0 0 41 40">
          <Path d={STAR} fill="#FFFFFF" />
        </Svg>
        <T fs={20} label={current.text} fontFamily={fonts.medium} letterSpacing={-0.4} color={W82} textAlign="center" />
      </View>

      {/* actions */}
      <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity activeOpacity={0.85} style={[styles.btn, styles.btnLight]} onPress={() => navigation.navigate("TourFeed")}>
          <T fs={16} label="Take a quick tour" fontFamily={fonts.medium} letterSpacing={-0.32} color="#121212" />
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.85} style={[styles.btn, styles.btnDark]} onPress={() => navigation.navigate("Login")}>
          <Image source={require("../../../assets/images/onboarding/sola.png")} style={styles.sola} />
          <T fs={16} label="Sign in with Sola" fontFamily={fonts.medium} letterSpacing={-0.32} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default OnBoarding;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  dim: { backgroundColor: "rgba(18, 18, 18, 0.64)" },
  header: { paddingHorizontal: 12, paddingBottom: 8, gap: 16 },
  bars: { flexDirection: "row", gap: 4, height: 4 },
  bar: { flex: 1, height: 4, borderRadius: 100, overflow: "hidden", backgroundColor: "rgba(255, 255, 255, 0.16)" },
  barFill: { flex: 1, backgroundColor: "#FFFFFF", transformOrigin: "left" },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 4, height: 20 },
  byBlock: { alignItems: "center", gap: 12 },
  byRow: { flexDirection: "row", alignItems: "center", height: 11 },
  by: { fontFamily: fonts.regular, fontSize: 12, color: "rgba(255, 255, 255, 0.8)" },
  signature: { width: 81, height: 14 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, paddingHorizontal: 16 },
  container: {
    paddingTop: 32,
    paddingHorizontal: 16,
    gap: 8,
    backgroundColor: "rgba(255, 255, 255, 0.01)",
  },
  btn: { height: 44, borderRadius: 100, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  btnLight: { backgroundColor: "#FFFFFF" },
  btnDark: { backgroundColor: "#121212" },
  sola: { width: 16, height: 16, borderRadius: 100 },
});
