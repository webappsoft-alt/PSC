import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import Header from "../../../../components/Header";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import { updateProfilePreference } from "../../../../utils/updateProfilePreference";
import { PreferenceList, PreferenceRow } from "../molecules/PreferenceList";

/** Figma "Set Preferred Addressing" (2270:4102) — the 64-tall line rows. */
const OPTIONS = [
  {
    value: "friendly",
    title: "Friendly",
    subtitle: "E.g. Hi Ana, how was your day?",
  },
  {
    value: "corporate",
    title: "Corporate/Formal",
    subtitle: "E.g. Hello Mr. Johnson, how was your day?",
  },
];

const PreferredAddress = () => {
  const dispatch = useDispatch();
  const { userData } = useSelector((state) => state.users);
  const [selectedOption, setSelectedOption] = useState("friendly");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (userData?.profile?.addressing) {
      setSelectedOption(userData.profile.addressing);
    }
  }, [userData]);

  const handleOptionChange = async (value) => {
    if (loading || selectedOption === value) return;
    setSelectedOption(value);
    setLoading(true);
    await updateProfilePreference(
      dispatch,
      userData,
      { addressing: value },
      "Preferred addressing updated successfully",
    );
    setLoading(false);
  };

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title={"Set Preferred Addressing"} textTransform="none" />}
      scrollEnabled
      paddingHorizontal={0}
    >
      <PreferenceList marginBottom={40}>
        {OPTIONS.map((option) => (
          <PreferenceRow
            key={option.value}
            title={option.title}
            subtitle={option.subtitle}
            selected={selectedOption === option.value}
            onPress={() => handleOptionChange(option.value)}
          />
        ))}
      </PreferenceList>
    </ScreenWrapper>
  );
};

export default PreferredAddress;
