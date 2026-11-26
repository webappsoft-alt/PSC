import { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";

import Header from "../../../../components/Header";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import { useFontScale } from "../../../../contexts/FontScaleContext";
import { useHighContrast } from "../../../../contexts/HighContrastContext";
import { updateProfilePreference } from "../../../../utils/updateProfilePreference";
import {
  PreferenceCard,
  PreferenceCardList,
  ScreenIntro,
} from "../molecules/PreferenceList";

/**
 * Figma "Vision" (2285:2185) — intro, then three cards: High contrast,
 * Reduce motion, Large texts. (The app theme lives on the Display screen.)
 */
const Visions = () => {
  const dispatch = useDispatch();
  const { userData } = useSelector((state) => state.users);
  const { isLargeTextEnabled, setLargeTextEnabled } = useFontScale();
  const { isHighContrastEnabled, setHighContrastEnabled } = useHighContrast();

  // "Reduce motion" follows the account; contrast and text size stay
  // per-device in their own contexts.
  const reduceMotion = !!userData?.profile?.reduceMotion;
  const setReduceMotion = useCallback(
    (next) =>
      updateProfilePreference(
        dispatch,
        userData,
        { reduceMotion: !!next },
        "Vision settings updated successfully",
      ),
    [dispatch, userData],
  );

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title={"Vision"} textTransform="none" />}
      scrollEnabled
      paddingHorizontal={0}
    >
      <ScreenIntro label="Manage visual settings like font size and color contrast." />
      <View style={styles.gap} />
      <PreferenceCardList marginBottom={40}>
        <PreferenceCard
          title="High contrast"
          subtitle="Increase the contrast to make text more legible."
          value={isHighContrastEnabled}
          onValueChange={setHighContrastEnabled}
        />
        <PreferenceCard
          title="Reduce motion"
          subtitle="Minimize animations and other distracting effects."
          value={reduceMotion}
          onValueChange={setReduceMotion}
        />
        <PreferenceCard
          title="Large texts"
          subtitle="Use larger text sizes for improved readability."
          value={isLargeTextEnabled}
          onValueChange={setLargeTextEnabled}
        />
      </PreferenceCardList>
    </ScreenWrapper>
  );
};

export default Visions;

const styles = StyleSheet.create({ gap: { height: 40 } });
