import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useSelector } from "react-redux";

import ContentPreferenceSheet from "../../../../components/ContentPreferenceSheet";
import Header from "../../../../components/Header";
import PoliticalOrientationSheet from "../../../../components/PoliticalOrientationSheet";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import { isProAccount } from "../../../../utils/political";
import SettingsItems from "../molecules/SettingsItems";
import { ScreenIntro } from "../molecules/PreferenceList";

/**
 * Figma "Accessiblity-Languages" (2285:2056) — 375 wide, fill #121212,
 * padding 0/116/0/186, gap 40 between the intro and the list. Rows are the
 * 55-tall settings row (see molecules/SettingsItems).
 */
const data = [
  {
    id: 1,
    title: "Vision",
    des: "Manage your vision settings.",
    screen: "Visions",
    glyph: "visibility",
    glyphFamily: "MaterialSymbolsRoundedFilled",
  },
  {
    id: 2,
    title: "Display",
    des: "Manage your font size, color, and app theme.",
    glyph: "display_settings",
    screen: "Display",
  },
  {
    id: 3,
    title: "Languages",
    des: "Manage the languages you see content in.",
    glyph: "language",
    screen: "Language",
  },
  {
    id: 4,
    title: "Preferred Currency",
    des: "Set the currency displayed for price.",
    glyph: "currency_exchange",
    screen: "PreferredCountry",
  },
  {
    id: 5,
    title: "Time & Region",
    des: "Set the currency displayed for price.",
    glyph: "language",
    screen: "TimeRegion",
  },
  {
    id: 6,
    title: "Preferred Addressing",
    des: "Set the currency displayed for price.",
    glyph: "record_voice_over",
    glyphFamily: "MaterialSymbolsRoundedFilled",
    screen: "PreferredAddress",
  },
  {
    id: 7,
    title: "App Icon",
    des: "Set your preferred app icon.",
    vector: "pscStar",
    screen: "AppIcon",
  },
  {
    id: 8,
    title: "Data usage",
    des: "Limit how PSC uses some of you network data.",
    glyph: "data_usage",
    screen: "DataUsage",
  },
  // PSC Political Classification System (V1) — client spec, not in the Figma
  {
    id: 9,
    title: "Content Preference",
    des: "Choose the political perspectives you want to see in your feed.",
    glyph: "tune",
    sheet: "contentPreference",
  },
  {
    id: 10,
    title: "Political Orientation",
    des: "Optionally declare your orientation and whether it shows on your profile.",
    glyph: "how_to_vote",
    sheet: "politicalOrientation",
    regularOnly: true,
  },
];

const AccessibilityPreferences = () => {
  const { userData } = useSelector((state) => state.users);
  const [sheet, setSheet] = useState(null);
  // Pro accounts (individual / company) are classified by PSC, so they don't
  // declare an orientation themselves.
  const rows = data.filter((r) => !r.regularOnly || !isProAccount(userData));

  return (
    <>
      <ScreenWrapper
        headerUnScrollable={() => <Header title="Accessibility & Preferences" textTransform="none" />}
        scrollEnabled
        paddingHorizontal={0}
      >
        <ScreenIntro label="Manage how PSC content is displayed to you" />
        <View style={styles.introGap} />
        {rows.map((item, index) => (
          <SettingsItems
            key={item.id}
            title={item.title}
            des={item.des}
            screen={item.screen}
            glyph={item.glyph}
            glyphFamily={item.glyphFamily}
            vector={item.vector}
            isLast={index === rows.length - 1}
            onPress={item.sheet ? () => setSheet(item.sheet) : undefined}
          />
        ))}
        <View style={styles.bottom} />
      </ScreenWrapper>
      {/* sheets live outside the scroll content, never inside it */}
      <ContentPreferenceSheet
        visible={sheet === "contentPreference"}
        onDismiss={() => setSheet(null)}
      />
      <PoliticalOrientationSheet
        visible={sheet === "politicalOrientation"}
        onDismiss={() => setSheet(null)}
      />
    </>
  );
};

export default AccessibilityPreferences;

const styles = StyleSheet.create({
  // Figma: 40 between the intro paragraph and the first row
  introGap: { height: 40 },
  bottom: { height: 40 },
});
