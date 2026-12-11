import { View } from "react-native";

import { InfoLine, ToggleField } from "../../../../components/FormField";

/**
 * Events toggle row — the one shared ToggleField + its info line
 * (components/FormField, Figma "Bar-de-recherche" with the PSC switch).
 */
const SwitchOption = ({
  value,
  setValue,
  lable = "DISABLE FRIENDLY?",
  error = "Offer accessibilty features for disable people.",
}) => (
  <View style={{ marginBottom: 8 }}>
    <ToggleField label={lable} value={value} onValueChange={setValue} />
    {error ? <InfoLine label={error} /> : null}
  </View>
);

export default SwitchOption;
