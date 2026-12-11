import { useEffect, useState } from "react";
import { View } from "react-native";

import ErrorComponent from "./ErrorComponent";
import { FieldAction, SelectField } from "./FormField";
import Icons from "./Icons";

/**
 * Legacy tappable form row (Topic, Age rating, Location, Collaborators…) —
 * now the one shared SelectField (components/FormField, Figma
 * "Bar-de-recherche"). Props kept for the existing callers.
 *   islocation → Figma Location field: 16 `location_on` #007BFF before the
 *                value and the gold field action on the right
 *   icColabe   → collaborator names ("A, B and 2")
 */
const CustomInputTextOnly = ({
  placeholder,
  value,
  withLabel,
  width,
  marginBottom,
  marginTop,
  Isicon,
  iconSrc,
  error,
  cardInfo,
  icColabe,
  islocation,
  collabNames = [],
  onPress,
}) => {
  const [showSuccessColor, setShowSuccessColor] = useState(false);
  const [prevError, setPrevError] = useState(error);

  useEffect(() => {
    if (prevError && !error) {
      setShowSuccessColor(true);
      const timer = setTimeout(() => setShowSuccessColor(false), 2000);
      return () => clearTimeout(timer);
    }
    setPrevError(error);
  }, [error]); // eslint-disable-line react-hooks/exhaustive-deps

  const collabText =
    icColabe && collabNames?.length
      ? collabNames.slice(0, 2).join(", ") + (collabNames.length > 2 ? ` and ${collabNames.length - 2}` : "")
      : "";
  const shown = collabText || (value?.length ? value : "");

  let trailing = "none";
  if (islocation || iconSrc) trailing = <FieldAction icon="my_location" onPress={onPress} />;
  else if (Isicon) trailing = "chevron";

  return (
    <View style={{ width: width || "100%", marginTop, marginBottom: error || cardInfo ? 0 : marginBottom || 8 }}>
      <SelectField
        label={withLabel || ""}
        value={shown}
        placeholder={placeholder || ""}
        onPress={onPress}
        error={!!error}
        success={showSuccessColor}
        trailing={trailing}
        leading={
          islocation ? (
            <Icons
              family="MaterialSymbolsRoundedFilled"
              name="location_on"
              size={16}
              color={shown ? "#007BFF" : "rgba(255, 255, 255, 0.48)"}
            />
          ) : undefined
        }
      />
      {cardInfo ? <ErrorComponent errorTitle={cardInfo} marginTop={6} marginBottom={marginBottom || 8} /> : null}
      {error ? (
        <ErrorComponent errorTitle={error} color="#EE1045" error={error} marginTop={6} marginBottom={marginBottom || 8} />
      ) : null}
    </View>
  );
};

export default CustomInputTextOnly;
