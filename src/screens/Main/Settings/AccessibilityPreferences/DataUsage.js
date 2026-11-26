import { useCallback } from "react";
import { StyleSheet, View } from "react-native";
import { useDispatch, useSelector } from "react-redux";

import Header from "../../../../components/Header";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import { updateProfilePreference } from "../../../../utils/updateProfilePreference";
import {
  PreferenceCard,
  PreferenceCardList,
  ScreenIntro,
} from "../molecules/PreferenceList";

/** Figma "Data Usage" (2285:2243) — intro, then three cards. */
const DataUsage = () => {
  const dispatch = useDispatch();
  const { userData } = useSelector((state) => state.users);
  const profile = userData?.profile;

  const save = useCallback(
    (fields) =>
      updateProfilePreference(
        dispatch,
        userData,
        fields,
        "Data usage updated successfully",
      ),
    [dispatch, userData],
  );

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title={"Data Usage"} textTransform="none" />}
      scrollEnabled
      paddingHorizontal={0}
    >
      <ScreenIntro label="Limit how PSC uses some of your network data. These settings affects all the Sola accounts." />
      <View style={styles.gap} />
      <PreferenceCardList marginBottom={40}>
        <PreferenceCard
          title="Data saver"
          subtitle="Reduce data usage by lowering image & video quality."
          value={!!profile?.dataSaver}
          onValueChange={(next) => save({ dataSaver: !!next })}
        />
        <PreferenceCard
          title="Autoplay videos"
          subtitle="Videos will start playing automatically in your feed."
          value={profile?.autoplayVideos !== false}
          onValueChange={(next) => save({ autoplayVideos: !!next })}
        />
        <PreferenceCard
          title="4K Images"
          subtitle="Load images in high definition when available."
          value={!!profile?.hdImages}
          onValueChange={(next) => save({ hdImages: !!next })}
        />
      </PreferenceCardList>
    </ScreenWrapper>
  );
};

export default DataUsage;

const styles = StyleSheet.create({ gap: { height: 40 } });
