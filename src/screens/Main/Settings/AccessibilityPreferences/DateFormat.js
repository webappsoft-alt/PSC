import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import Header from "../../../../components/Header";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import { updateProfilePreference } from "../../../../utils/updateProfilePreference";
import { PreferenceList, PreferenceRow } from "../molecules/PreferenceList";

/** Figma "Date Format" (2268:3363) — the three formats with their examples. */
const OPTIONS = [
  { value: "DD/MM/YYYY", subtitle: "E.g. 10/06/2026" },
  { value: "MM/DD/YYYY", subtitle: "E.g. 06/25/2026" },
  { value: "YYYY/MM/DD", subtitle: "E.g. 2026/06/25" },
];

const DateFormat = () => {
  const dispatch = useDispatch();
  const { userData } = useSelector((state) => state.users);
  const [selectedFormat, setSelectedFormat] = useState("DD/MM/YYYY");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (userData?.profile?.dateFormat) {
      setSelectedFormat(userData.profile.dateFormat.toUpperCase());
    }
  }, [userData]);

  const handleFormatChange = async (format) => {
    if (loading || selectedFormat === format) return;
    setSelectedFormat(format);
    setLoading(true);
    await updateProfilePreference(
      dispatch,
      userData,
      { dateFormat: format.toLowerCase() },
      "Date format updated successfully",
    );
    setLoading(false);
  };

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title={"Date Format"} textTransform="none" />}
      scrollEnabled
      paddingHorizontal={0}
    >
      <PreferenceList marginBottom={40}>
        {OPTIONS.map((option) => (
          <PreferenceRow
            key={option.value}
            title={option.value}
            subtitle={option.subtitle}
            selected={selectedFormat === option.value}
            onPress={() => handleFormatChange(option.value)}
          />
        ))}
      </PreferenceList>
    </ScreenWrapper>
  );
};

export default DateFormat;
