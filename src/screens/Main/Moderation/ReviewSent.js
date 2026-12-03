import { useNavigation, useRoute } from "@react-navigation/native";
import { ScrollView, StatusBar, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import fonts from "../../../assets/fonts";
import GlassBackButton from "../../../components/GlassBackButton";
import { PscLegal, PscLockup } from "../../../components/PscBrand";
import TrimText from "../../../components/TrimText";

/**
 * Figma › Social Feed › "Report-Sent-Screen" (8877:9825) and "Appeal-Review"
 * (8877:9783), 375 × 812, #000:
 *  · column pad 52 / 12 / 63 / 12
 *  · title row (gap 12): "We're reviewing your report|appeal" Poppins Medium
 *    32, −4 %, white, 299 wide · Close-Big-Button 40 (glass, close 20 @64 %)
 *  · 32 · body Medium 14, −4 %, white 64 % (report: the e-mail at 100 %)
 *  · 32 · "Thank you for keeping PSC's community safe!" Medium 14, −4 %, white
 *  · 67 · PSC lockup (star 80 · 24 · PSC · 20 · Private Social Club)
 *  · trademark notice at y 693 (bottom pad 63).
 * Route params: { kind: "report" | "appeal" }.
 */
const W64 = "rgba(255, 255, 255, 0.64)";

const maskEmail = (email) => {
  if (!email || !email.includes("@")) return "your e-mail";
  const [user, domain] = email.split("@");
  return `${user.slice(0, 3)}*****@${domain}`;
};

const COPY = {
  report: {
    title: "We're reviewing your report",
    lead: "Thanks for your patience! We're reviewing the account's interactions, profile, and posts. Due to unusually high activity right now, our review may take a little longer than usual. We’ll reach out to you directly at ",
    emailWhite: true,
  },
  appeal: {
    title: "We're reviewing your appeal",
    lead: "Thanks for your patience! We're taking another look at the profile and posts. Due to unusually high activity right now, our review may take a little longer than usual. We’ll reach out to you directly at ",
    emailWhite: false,
  },
};

const ReviewSent = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const email = useSelector((s) => s.users?.userData?.email);
  const copy = COPY[route.params?.kind] || COPY.report;
  const close = () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate("TabStack"));

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 8, paddingBottom: Math.max(63, insets.bottom + 29) }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.top}>
          <View style={styles.titleRow}>
            <TrimText
              label={copy.title}
              fontSize={32}
              fontFamily={fonts.medium}
              letterSpacing={-1.28}
              color="#FFFFFF"
              containerStyle={styles.title}
            />
            <GlassBackButton icon="close" iconSize={20} onPress={close} accessibilityLabel="Close" />
          </View>
          <TrimText fontSize={14} fontFamily={fonts.medium} letterSpacing={-0.56} color={W64}>
            {copy.lead}
            <Text style={copy.emailWhite ? styles.white : null}>{maskEmail(email)}</Text>
            {" as soon as we have an update."}
          </TrimText>
          <TrimText
            label="Thank you for keeping PSC’s community safe!"
            fontSize={14}
            fontFamily={fonts.medium}
            letterSpacing={-0.56}
            color="#FFFFFF"
          />
        </View>
        <PscLockup style={styles.lockup} />
        <View style={styles.flex} />
        <PscLegal />
      </ScrollView>
    </View>
  );
};

export default ReviewSent;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  content: { flexGrow: 1, paddingHorizontal: 12 },
  top: { gap: 32 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  title: { flex: 1 },
  white: { color: "#FFFFFF" },
  lockup: { marginTop: 67 },
  flex: { flex: 1, minHeight: 32 },
});
