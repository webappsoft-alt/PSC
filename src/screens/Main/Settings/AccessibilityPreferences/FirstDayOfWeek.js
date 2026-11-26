import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import Header from "../../../../components/Header";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import { updateProfilePreference } from "../../../../utils/updateProfilePreference";
import { PreferenceList, PreferenceRow } from "../molecules/PreferenceList";

/** Figma "First Day of The Week" (2268:3341) — Monday, Saturday, Sunday. */
const WEEK_DAYS = ["Monday", "Saturday", "Sunday"];

const FirstDayOfWeek = () => {
  const dispatch = useDispatch();
  const { userData } = useSelector((state) => state.users);
  const [selectedDay, setSelectedDay] = useState("Monday");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const day = userData?.profile?.firstDayofWeek;
    if (day) {
      setSelectedDay(day.charAt(0).toUpperCase() + day.slice(1).toLowerCase());
    }
  }, [userData]);

  const handleDayChange = async (day) => {
    if (loading || selectedDay === day) return;
    setSelectedDay(day);
    setLoading(true);
    await updateProfilePreference(
      dispatch,
      userData,
      { firstDayofWeek: day.toLowerCase() },
      "First day of week updated successfully",
    );
    setLoading(false);
  };

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title={"First Day of The Week"} textTransform="none" />}
      scrollEnabled
      paddingHorizontal={0}
    >
      <PreferenceList marginBottom={40}>
        {WEEK_DAYS.map((day) => (
          <PreferenceRow
            key={day}
            title={day}
            selected={selectedDay === day}
            onPress={() => handleDayChange(day)}
          />
        ))}
      </PreferenceList>
    </ScreenWrapper>
  );
};

export default FirstDayOfWeek;
