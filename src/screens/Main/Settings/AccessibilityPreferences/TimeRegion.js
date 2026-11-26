import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import Header from "../../../../components/Header";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import SettingsItems from "../molecules/SettingsItems";
import { ScreenIntro } from "../molecules/PreferenceList";

/**
 * Figma "Time & Regions" (2268:…) — intro, then three settings rows (no Time
 * Format row). The copy below is the Figma's verbatim; its descriptions were
 * written for the monetisation screen and are flagged with the client.
 */
const TimeRegion = () => {
  const timeRegionData = useMemo(
    () => [
      {
        id: "1",
        title: "Time-zone",
        des: "View your earnings history and payout details.",
        screen: "TimeZone",
        glyph: "schedule",
      },
      {
        id: "2",
        title: "First day of the week",
        des: "Manage your subscription offerings for your followers.",
        screen: "FirstDayOfWeek",
        glyph: "looks_one",
        glyphFamily: "MaterialSymbolsRoundedFilled",
      },
      {
        id: "3",
        title: "Date Format",
        des: "Set up your preferred payout method and schedule.",
        screen: "DateFormat",
        glyph: "calendar_month",
        glyphFamily: "MaterialSymbolsRoundedFilled",
      },
    ],
    [],
  );

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title="Time & Regions" textTransform="none" />}
      scrollEnabled
      paddingHorizontal={0}
    >
      <ScreenIntro label="See how you can generate revenues on PSC and manage your monetisation options." />
      <View style={styles.introGap} />
      {timeRegionData.map((item, index) => (
        <SettingsItems
          key={item.id}
          title={item.title}
          des={item.des}
          screen={item.screen}
          glyph={item.glyph}
          glyphFamily={item.glyphFamily}
          isLast={index === timeRegionData.length - 1}
        />
      ))}
      <View style={styles.bottom} />
    </ScreenWrapper>
  );
};

export default TimeRegion;

const styles = StyleSheet.create({
  introGap: { height: 40 },
  bottom: { height: 40 },
});
