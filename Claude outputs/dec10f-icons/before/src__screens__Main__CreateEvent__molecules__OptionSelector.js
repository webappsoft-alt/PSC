import { View } from "react-native";

import { SelectField } from "../../../../components/FormField";

/**
 * Events select row — the one shared SelectField (components/FormField,
 * Figma "Bar-de-recherche"). Props kept for the existing callers.
 */
const OptionSelector = ({ arrow = "down", error, showSuccessColor, placeHolder, label, onPress, value }) => (
  <View style={{ marginBottom: 8 }}>
    <SelectField
      label={label}
      value={value}
      placeholder={placeHolder}
      onPress={onPress}
      error={!!error}
      success={!!showSuccessColor}
      chevron={arrow == "down" ? "expand_more" : "chevron_right"}
    />
  </View>
);

export default OptionSelector;
