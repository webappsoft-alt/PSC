import { Platform, StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop, Text as SvgText } from "react-native-svg";
import fonts from "../assets/fonts";
import CustomText from "./CustomText";

/**
 * PSC brand pieces shared by the splash (SplashScreen_2 2319:3551) and the
 * Report-Sent / Appeal-Review screens (8877:9825 / 8877:9783):
 *  · PscLockup — gold star 80 · 24 · "PSC" Clash Display Semibold 64 (box 43)
 *    · 20 · "Private Social / Club" Poppins Medium 32, −2 % (box 55), both
 *    gradient #A19375 → #1F1F20
 *  · PscLegal — the trademark notice, Poppins 10 / −2 %, gold: regular at
 *    48 %, the names Medium at 100 % (Figma text 2390:8148 segments).
 */
const GOLD = "#A19375";
const GRAD_END = "#1F1F20";
export const PSC_STAR_80 =
  "M40 0C40 0 42.207 20.5997 50.8036 29.1964C59.4002 37.793 80 40 80 40C80 40 59.4002 42.207 50.8036 50.8036C42.207 59.4002 40 80 40 80C40 80 37.793 59.4002 29.1964 50.8036C20.5997 42.207 0 40 0 40C0 40 20.5997 37.793 29.1964 29.1964C37.793 20.5997 40 0 40 0Z";

export const PscLockup = ({ style }) => (
  <View style={[styles.lockup, style]}>
    <Svg width={80} height={80} viewBox="0 0 80 80">
      <Path d={PSC_STAR_80} fill={GOLD} />
    </Svg>
    <View style={styles.words}>
      <Svg width={209} height={43}>
        <Defs>
          <LinearGradient id="lkTitle" x1="0" y1="0" x2="209" y2="43" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={GOLD} />
            <Stop offset="1" stopColor={GRAD_END} />
          </LinearGradient>
        </Defs>
        <SvgText
          x={0}
          y={43}
          fill="url(#lkTitle)"
          fontSize={64}
          fontWeight="600"
          fontFamily={Platform.OS === "ios" ? "Clash Display Variable" : fonts.ClashDisplay}
        >
          PSC
        </SvgText>
      </Svg>
      <Svg width={209} height={55}>
        <Defs>
          <LinearGradient id="lkSub" x1="0" y1="0" x2="209" y2="55" gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor={GOLD} />
            <Stop offset="1" stopColor={GRAD_END} />
          </LinearGradient>
        </Defs>
        <SvgText x={0} y={22} fill="url(#lkSub)" fontSize={32} letterSpacing={-0.64} fontFamily={fonts.medium}>
          Private Social
        </SvgText>
        <SvgText x={0} y={55} fill="url(#lkSub)" fontSize={32} letterSpacing={-0.64} fontFamily={fonts.medium}>
          Club
        </SvgText>
      </Svg>
    </View>
  </View>
);

const B = ({ children }) => <Text style={styles.strong}>{children}</Text>;

export const LEGAL_YEAR = 2027; // client (Dec 2026): "Splashscreen updated to 2027"

export const PscLegal = ({ style }) => (
  <CustomText
    fontSize={10}
    fontFamily={fonts.regular}
    letterSpacing={-0.2}
    color="rgba(161, 147, 117, 0.48)"
    textAlign="center"
    containerStyle={style}
  >
    © {LEGAL_YEAR} <B>Sola Group</B>. All rights reserved. <B>Sola Group</B>, <B>SG</B>, the <B>Sola Group</B> logo,{" "}
    <B>Private Social Club</B>, <B>Private Social Club</B> (stylized), <B>PSC</B>, <B>PSC</B> logo are trademarks or
    registered of <B>Sola Group</B> in the USA and elsewhere. All other trademarks are the property of their respective
    owners.
  </CustomText>
);

const styles = StyleSheet.create({
  lockup: { gap: 24, alignItems: "flex-start" },
  words: { gap: 20 },
  strong: { fontFamily: fonts.medium, color: GOLD },
});
