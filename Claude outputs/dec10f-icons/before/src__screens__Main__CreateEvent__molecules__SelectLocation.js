import { View } from "react-native";

import FlagImage from "../../../../components/FlagImage";
import { FieldAction, SelectField } from "../../../../components/FormField";
import Icons from "../../../../components/Icons";

/**
 * Events Location / Country row — the one shared SelectField
 * (components/FormField). Location = Figma Location field: 16
 * `location_on` #007BFF · value · gold field action; Country = flag ·
 * value · expand_more.
 */
const SelectLocation = ({ type = "loc", error, showSuccessColor, placeholder, value, onPress, code }) => {
  const loc = type == "loc";
  return (
    <View style={{ marginBottom: 8 }}>
      <SelectField
        label={loc ? "Location" : "Country"}
        value={value}
        placeholder={placeholder}
        onPress={onPress}
        error={!!error}
        success={!!showSuccessColor}
        chevron="expand_more"
        trailing={loc ? <FieldAction icon="my_location" onPress={onPress} /> : "chevron"}
        leading={
          loc ? (
            <Icons
              family="MaterialSymbolsRoundedFilled"
              name="location_on"
              size={16}
              color={value ? "#007BFF" : "rgba(255, 255, 255, 0.48)"}
            />
          ) : code ? (
            <FlagImage code={code} size={16} />
          ) : undefined
        }
      />
    </View>
  );
};

export default SelectLocation;
