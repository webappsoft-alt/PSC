import React from "react";
import { GestureResponderEvent, View } from "react-native";

import { SelectField } from "./FormField";
import Icons from "./Icons";

interface OptionSelectorProps {
  label?: string;
  value?: string;
  error?: boolean;
  disabled?: boolean;
  marginTop?: number;
  placeHolder?: string;
  marginBottom?: number;
  arrow?: "down" | "right";
  showSuccessColor?: boolean;
  textTransform?: string | any;
  renderValue?: () => React.ReactNode;
  onPress?: (event: GestureResponderEvent) => void;
}

/**
 * Legacy select row — now the one shared SelectField (components/FormField,
 * Figma "Bar-de-recherche"). Props kept for the existing callers.
 */
const OptionSelector = ({
  arrow = "right",
  placeHolder,
  label,
  onPress,
  value,
  marginTop = 10,
  marginBottom = 0,
  renderValue,
  disabled = false,
}: OptionSelectorProps) => (
  <View style={{ marginTop, marginBottom }}>
    <SelectField
      label={label || ""}
      value={value}
      placeholder={placeHolder}
      onPress={onPress}
      disabled={disabled}
      chevron={arrow === "down" ? "expand_more" : "chevron_right"}
      valueNode={renderValue && value ? renderValue() : undefined}
      leading={
        label === "Location" ? (
          <Icons family="MaterialSymbolsRoundedFilled" name="location_on" size={16} color={value ? "#007BFF" : "rgba(255, 255, 255, 0.48)"} />
        ) : undefined
      }
    />
  </View>
);

export default OptionSelector;
