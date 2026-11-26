import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import Header from "../../../../components/Header";
import Icons from "../../../../components/Icons";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import useSettingsAccent from "../../../../hooks/useSettingsAccent";
import { updateProfilePreference } from "../../../../utils/updateProfilePreference";
import { PreferenceList, PreferenceRow } from "../molecules/PreferenceList";

/**
 * Figma Time-zone (2268:3383) — the 64-tall line rows. The first row is the
 * device's own zone, marked with the 16 location pin; the rest are the
 * Figma's offsets with their reference cities.
 */
const ZONES = [
  { value: "UTC+0", cities: "London, Lisbon, Accra", offset: 0 },
  { value: "UTC+1", cities: "Berlin, Paris, Rome", offset: 60 },
  { value: "UTC+2", cities: "Athens, Bucharest, Cairo", offset: 120 },
  { value: "UTC+3", cities: "Moscow, Istanbul, Nairobi", offset: 180 },
  { value: "UTC+5:30", cities: "New Delhi, Mumbai", offset: 330 },
  { value: "UTC+8", cities: "Beijing, Singapore, Perth", offset: 480 },
  { value: "UTC+9", cities: "Tokyo, Seoul", offset: 540 },
  { value: "UTC+10", cities: "Sydney, Melbourne", offset: 600 },
  { value: "UTC-8", cities: "Los Angeles, Vancouver", offset: -480 },
  { value: "UTC-5", cities: "New York, Toronto, Lima", offset: -300 },
  { value: "UTC-3", cities: "São Paulo, Buenos Aires", offset: -180 },
  { value: "UTC+12", cities: "Auckland, Wellington", offset: 720 },
  { value: "UTC+14", cities: "Kiritimati (Christmas Island, Kiribati)", offset: 840 },
];

/** "Karachi" from "Asia/Karachi" — the device's own zone, never invented. */
const deviceCity = () => {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const city = zone.split("/").pop();
    return city ? city.replace(/_/g, " ") : "";
  } catch (e) {
    return "";
  }
};

/** "UTC+5:30" for the device's current offset. */
const deviceOffsetLabel = () => {
  const minutes = -new Date().getTimezoneOffset();
  const sign = minutes < 0 ? "-" : "+";
  const abs = Math.abs(minutes);
  const hours = Math.floor(abs / 60);
  const rest = abs % 60;
  return `UTC${sign}${hours}${rest ? `:${String(rest).padStart(2, "0")}` : ""}`;
};

const TimeZone = () => {
  const dispatch = useDispatch();
  const accent = useSettingsAccent();
  const { userData } = useSelector((state) => state.users);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  const current = useMemo(() => {
    const minutes = -new Date().getTimezoneOffset();
    const match = ZONES.find((z) => z.offset === minutes);
    return {
      value: match?.value || deviceOffsetLabel(),
      cities: match?.cities || deviceCity(),
    };
  }, []);

  // the device's zone leads the list and is never repeated below it
  const rest = useMemo(
    () => ZONES.filter((z) => z.value !== current.value),
    [current.value],
  );

  useEffect(() => {
    // profiles saved before this list existed hold "UTC" or an abbreviation
    // like "PKT": anything that isn't one of the rows falls back to the
    // device's own zone so a row is always selected.
    const stored = userData?.profile?.timezone;
    const known =
      stored === current.value || ZONES.some((z) => z.value === stored);
    setSelected(known ? stored : current.value);
  }, [userData?.profile?.timezone, current.value]);

  const choose = async (value) => {
    if (loading || selected === value) return;
    setSelected(value);
    setLoading(true);
    await updateProfilePreference(
      dispatch,
      userData,
      { timezone: value },
      "Timezone updated successfully",
    );
    setLoading(false);
  };

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title={"Time-zone"} textTransform="none" />}
      scrollEnabled
      paddingHorizontal={0}
    >
      <PreferenceList marginBottom={40}>
        <PreferenceRow
          key={current.value}
          title={`Current Timezone (${current.value})`}
          subtitle={current.cities}
          leading={
            <Icons
              family="MaterialSymbolsRoundedFilled"
              name="location_on"
              size={16}
              color={accent}
            />
          }
          selected={selected === current.value}
          onPress={() => choose(current.value)}
        />
        {rest.map((zone) => (
          <PreferenceRow
            key={zone.value}
            title={zone.value}
            subtitle={zone.cities}
            selected={selected === zone.value}
            onPress={() => choose(zone.value)}
          />
        ))}
      </PreferenceList>
    </ScreenWrapper>
  );
};

export default TimeZone;
