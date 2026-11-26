import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import Header from "../../../../components/Header";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import { updateProfilePreference } from "../../../../utils/updateProfilePreference";
import { PreferenceList, PreferenceRow } from "../molecules/PreferenceList";

const OPTIONS = [
  { value: "12h", title: "12h", subtitle: "12-hour clock (E.g. 2:30 PM)" },
  { value: "24h", title: "24h", subtitle: "24-hour clock (E.g. 14:30)" },
];

const TimeFormat = () => {
  const dispatch = useDispatch();
  const { userData } = useSelector((state) => state.users);
  const [selectedFormat, setSelectedFormat] = useState("24h");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (userData?.profile?.timeFormat) {
      setSelectedFormat(userData.profile.timeFormat);
    }
  }, [userData]);

  const handleFormatChange = async (format) => {
    if (loading || selectedFormat === format) return;
    setSelectedFormat(format);
    setLoading(true);
    await updateProfilePreference(
      dispatch,
      userData,
      { timeFormat: format },
      "Time format updated successfully",
    );
    setLoading(false);
  };

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title={"Time Format"} textTransform="none" />}
      scrollEnabled
      paddingHorizontal={0}
    >
      <PreferenceList marginBottom={40}>
        {OPTIONS.map((option) => (
          <PreferenceRow
            key={option.value}
            title={option.title}
            subtitle={option.subtitle}
            selected={selectedFormat === option.value}
            onPress={() => handleFormatChange(option.value)}
          />
        ))}
      </PreferenceList>
    </ScreenWrapper>
  );
};

export default TimeFormat;
