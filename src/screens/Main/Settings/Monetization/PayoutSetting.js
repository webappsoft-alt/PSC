import { useCallback } from "react";
import { Linking, StyleSheet, TouchableOpacity, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import fonts from "../../../../assets/fonts";
import { Images } from "../../../../assets/images";
import CustomText from "../../../../components/CustomText";
import Header from "../../../../components/Header";
import ImageFast from "../../../../components/ImageFast";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import { useTheme } from "../../../../contexts/ThemeContext";
import { updateProfilePreference } from "../../../../utils/updateProfilePreference";
import {
  BOX,
  PreferenceCard,
  PreferenceCardList,
  ScreenIntro,
  SectionHeading,
  trim,
} from "../molecules/PreferenceList";

/**
 * Figma "Payout-settings" (2272:5361) — 375 × 889, fill #121212, gap 40,
 * padding 116 / 12 / 186 / 12: intro · Payout Methods (Stripe card) ·
 * Payout Schedule (radio cards) · Minimum Payout Amount card. Same section
 * heading / boxed cards as the sibling Display screen (PreferenceList).
 */
const SCHEDULES = [
  { value: "weekly", title: "Weekly", subtitle: "Every Monday" },
  { value: "biweekly", title: "Bi-weekly", subtitle: "Every other week on Mondays" },
  { value: "monthly", title: "Monthly", subtitle: "First Monday of the month" },
];

const STRIPE_URL = "https://connect.stripe.com/express_login";

const PayoutSetting = () => {
  const dispatch = useDispatch();
  const { isDark, colors } = useTheme();
  const { userData } = useSelector((state) => state.users);
  const selected = userData?.profile?.payoutSchedule || "weekly";
  const white = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);

  const choose = useCallback(
    (value) => {
      if (value === selected) return;
      updateProfilePreference(
        dispatch,
        userData,
        { payoutSchedule: value },
        "Payout schedule updated",
      );
    },
    [dispatch, userData, selected],
  );

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title={"Payout Settings"} textTransform="none" />}
      scrollEnabled
      paddingHorizontal={0}
    >
      <ScreenIntro label="Control when and how often PSC sends you emails." />
      <View style={styles.gap40} />

      <SectionHeading title="Payout Methods" subtitle="Choose your payout method." />
      {/* Figma "Bar-de-recherche" 351 × 77: pad 12, r12, white 4% — column
          (Stripe 16 r100 · 6 · "Stripe" Medium 16) · 12 · Light 12 @64%,
          "Open" chip 24 (pad 8, r100, white 4%, Medium 12 @64%) */}
      <View style={[styles.stripeCard, { backgroundColor: white(0.04) }]}>
        <View style={styles.stripeColumn}>
          <View style={styles.stripeRow}>
            <ImageFast source={Images.stripe} style={styles.stripeIcon} />
            <CustomText
              label="Stripe"
              fontSize={16}
              fontFamily={fonts.medium}
              color={colors.text}
              marginTop={trim(BOX[16], 16)}
              marginBottom={trim(BOX[16], 16)}
            />
          </View>
          <CustomText
            label="Payouts are sent directly to your Stripe account."
            fontSize={12}
            fontFamily={fonts.light}
            color={white(0.64)}
            marginTop={trim(BOX[12], 12)}
            marginBottom={trim(BOX[12], 12)}
          />
        </View>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => Linking.openURL(STRIPE_URL).catch(() => {})}
          style={[styles.chip, { backgroundColor: white(0.04) }]}
        >
          <CustomText label="Open" fontSize={12} fontFamily={fonts.medium} color={white(0.64)} />
        </TouchableOpacity>
      </View>
      <View style={styles.gap40} />

      <SectionHeading
        title="Payout Schedule"
        subtitle="Choose how often you want to receive payouts."
      />
      <PreferenceCardList marginTop={16}>
        {SCHEDULES.map((s) => (
          <PreferenceCard
            key={s.value}
            control="radio"
            title={s.title}
            subtitle={s.subtitle}
            selected={selected === s.value}
            onPress={() => choose(s.value)}
          />
        ))}
      </PreferenceCardList>
      <View style={styles.gap40} />

      {/* Figma 351 × 97: pad 16 / 12, gap 12, r12, white 4% */}
      <View style={[styles.minCard, { backgroundColor: white(0.04) }]}>
        <CustomText
          label="Minimum Payout Amount"
          fontSize={16}
          fontFamily={fonts.medium}
          color={colors.text}
          marginTop={trim(BOX[16], 16)}
          marginBottom={trim(BOX[16], 16)}
        />
        <CustomText
          label="You must have at least $50 in earnings to receive a payout. If your balance is below this threshold, your earnings will roll over to the next payout period."
          fontSize={12}
          fontFamily={fonts.light}
          color={white(0.64)}
          marginTop={trim(BOX[12], 12)}
          marginBottom={trim(BOX[12], 12)}
        />
      </View>
      <View style={styles.bottom} />
    </ScreenWrapper>
  );
};

export default PayoutSetting;

const styles = StyleSheet.create({
  gap40: { height: 40 },
  bottom: { height: 40 },
  stripeCard: {
    marginTop: 16,
    marginHorizontal: 12,
    padding: 12,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stripeColumn: { flex: 1, gap: 12 },
  stripeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  stripeIcon: { width: 16, height: 16, borderRadius: 100 },
  chip: {
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  minCard: {
    marginHorizontal: 12,
    paddingVertical: 16,
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 12,
  },
});
