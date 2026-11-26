import { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";

import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import Header from "../../../../components/Header";
import Icons from "../../../../components/Icons";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import { useFontScale } from "../../../../contexts/FontScaleContext";
import { useTheme } from "../../../../contexts/ThemeContext";
import useSettingsAccent from "../../../../hooks/useSettingsAccent";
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
 * Figma "Display" (2285:7659) — 375 × 1259, fill #121212, gap 40,
 * padding 12/116/12/186. Three sections: App Theme, Font size and the
 * conversation preview, each a heading (gap 16) over its list (gap 8).
 */
const THEMES = [
  { value: "light", title: "Light", subtitle: "Every Monday" },
  { value: "dark", title: "Dark Mode", subtitle: "Every other week on Mondays" },
  { value: "gold", title: "Gold", subtitle: "First Monday of the month" },
  { value: "platinum", title: "Platinum", subtitle: "First Monday of the month" },
];

// Each option's label is set in the size it stands for (Figma 2285:7757,
// 7762, 7767, 7772 — Poppins Medium 14 / 16 / 18 / 20).
const FONT_SIZE_OPTIONS = [
  { value: "small", title: "Small", size: 14, subtitle: "14px font size." },
  { value: "medium", title: "Medium", size: 16, subtitle: "16px font size. (Default)" },
  { value: "large", title: "Large", size: 18, subtitle: "18px font size." },
  { value: "xlarge", title: "Extra Large", size: 20, subtitle: "20px font size." },
];

/** Figma bubble: 208 wide, padding 12, radius 8, Medium 16 at 140 %. */
const Bubble = ({ label, outgoing, accent }) => (
  <View
    style={[
      styles.bubble,
      outgoing
        ? { backgroundColor: accent, alignSelf: "flex-end" }
        : { backgroundColor: "rgba(255, 255, 255, 0.04)" },
    ]}
  >
    <CustomText
      label={label}
      fontSize={16}
      fontFamily={fonts.medium}
      color={outgoing ? "#121212" : "#FFFFFF"}
      marginTop={trim(BOX[16], 16)}
      marginBottom={trim(BOX[16], 16)}
    />
  </View>
);

const Display = () => {
  const dispatch = useDispatch();
  const accent = useSettingsAccent();
  const { userData } = useSelector((state) => state.users);
  const { themeMode, setThemeMode } = useTheme();
  const { fontSize, setFontSize } = useFontScale();

  // Light / Dark drive the app theme; Gold and Platinum are the plan accents
  // the Figma lists — the pick is stored on the profile.
  const stored = userData?.profile?.appTheme;
  const selectedTheme = stored || themeMode;

  const chooseTheme = useCallback(
    (value) => {
      if (value === "light" || value === "dark") setThemeMode(value);
      updateProfilePreference(
        dispatch,
        userData,
        { appTheme: value },
        "App theme updated successfully",
      );
    },
    [dispatch, setThemeMode, userData],
  );

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title={"Display"} textTransform="none" />}
      scrollEnabled
      paddingHorizontal={0}
    >
      <ScreenIntro label="Control when and how often PSC sends you emails." />
      <View style={styles.gap40} />

      <SectionHeading
        title="App Theme"
        subtitle="Choose how you want to experience the app"
      />
      <PreferenceCardList marginTop={16}>
        {THEMES.map((theme) => (
          <PreferenceCard
            key={theme.value}
            control="radio"
            title={theme.title}
            subtitle={theme.subtitle}
            selected={selectedTheme === theme.value}
            onPress={() => chooseTheme(theme.value)}
          />
        ))}
      </PreferenceCardList>
      <View style={styles.gap40} />

      <SectionHeading
        title="Font size"
        subtitle="Choose your font size for the app"
      />
      <PreferenceCardList marginTop={16}>
        {FONT_SIZE_OPTIONS.map((option) => (
          <PreferenceCard
            key={option.value}
            control="radio"
            title={option.title}
            titleFontSize={option.size}
            subtitle={option.subtitle}
            selected={fontSize === option.value}
            onPress={() => setFontSize(option.value)}
          />
        ))}
      </PreferenceCardList>
      <View style={styles.gap40} />

      {/* Figma preview (2285:7698 / 2285:7734) */}
      <View style={styles.preview}>
        <View style={styles.previewHeading}>
          <CustomText
            label="See how it will end up looking like"
            fontSize={16}
            fontFamily={fonts.medium}
            color="#FFFFFF"
            marginTop={trim(BOX[16], 16)}
            marginBottom={trim(BOX[16], 16)}
          />
        </View>
        <View style={styles.previewChat}>
          <Bubble label="Hi James, how are you?" accent={accent} />
          <Bubble
            label="Hey Catie, I'm doing well. I hope you too!"
            outgoing
            accent={accent}
          />
        </View>
        <View style={styles.previewInfo}>
          <Icons
            family="MaterialSymbolsRounded"
            name="info"
            size={12}
            color="#828282"
          />
          <CustomText
            label="This is how your conversation will look like."
            fontSize={12}
            color="#828282"
            marginTop={trim(BOX[12], 12)}
            marginBottom={trim(BOX[12], 12)}
          />
        </View>
      </View>
      <View style={styles.bottom} />
    </ScreenWrapper>
  );
};

export default Display;

const styles = StyleSheet.create({
  gap40: { height: 40 },
  bottom: { height: 40 },
  preview: { paddingHorizontal: 12, gap: 8 },
  previewHeading: {
    paddingHorizontal: 12,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
  },
  previewChat: {
    paddingHorizontal: 12,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    gap: 16,
  },
  bubble: { width: 208, padding: 12, borderRadius: 8 },
  previewInfo: { flexDirection: "row", alignItems: "center", gap: 4 },
});
