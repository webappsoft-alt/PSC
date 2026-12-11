import moment from "moment";
import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import DatePicker from "react-native-date-picker";

import ErrorComponent from "./ErrorComponent";

import { COLORS } from "../utils/COLORS";
import Icons from "./Icons";
import { SelectField } from "./FormField";
import FigmaIcon from "./FigmaIcon";
import { Images } from "../assets/images";
import { useTheme } from "../contexts/ThemeContext";

const CustomDatePicker = ({
  value,
  setValue,
  error,
  withLabel,
  placeholder = "Date",
  type = "date",
  maxDate,
  minDate,
  dateFormat, // moment format for the shown date (default "MMM D, YYYY")
  backgroundColor,
  defaultError,
  width,
  marginBottom,
  height,
  isIcon = false,
  // Figma Publish-A-Poll field: label, then a 16pt Material icon + value
  // (Medium 16), no trailing calendar button — { name, color, filled }
  leadingIcon,
}) => {
  const [isModal, setModal] = useState(false);
  const [showSuccessColor, setShowSuccessColor] = useState(false);
  const [prevError, setPrevError] = useState(error);
  const { colors, isDark } = useTheme();

  useEffect(() => {
    if (prevError && !error) {
      setShowSuccessColor(true);
      const timer = setTimeout(() => {
        setShowSuccessColor(false);
      }, 2000);
      return () => clearTimeout(timer);
    }
    setPrevError(error);
  }, [error]);
  return (
    <>
      {/* the one shared field (components/FormField): label · 16 icon ·
          value, as the Figma date fields (Dates-Active-Locked) */}
      <View style={{ width: width || "100%", marginBottom: error ? 6 : marginBottom || 0 }}>
        <SelectField
          label={withLabel || ""}
          value={
            value && moment(value).isValid()
              ? moment(value).format(type == "date" ? dateFormat || "MMM D, YYYY" : "h:mm A")
              : ""
          }
          placeholder={placeholder}
          onPress={() => setModal(true)}
          error={!!error}
          success={showSuccessColor}
          leading={
            leadingIcon ? (
              leadingIcon.name === "event" || leadingIcon.name === "schedule" ? (
                // Figma date / time field glyphs (Material Icons Round, exported vectors)
                <FigmaIcon name={leadingIcon.name} size={16} color={leadingIcon.color || colors.text} />
              ) : (
                <Icons
                  family={leadingIcon.filled ? "MaterialSymbolsRoundedFilled" : "MaterialSymbolsRounded"}
                  name={leadingIcon.name}
                  size={16}
                  color={leadingIcon.color || colors.text}
                />
              )
            ) : isIcon ? (
              <Image source={Images.smallCalender} resizeMode="contain" style={{ height: 16, width: 16 }} />
            ) : undefined
          }
          trailing={isIcon && !leadingIcon ? <Image source={Images.dateIcon} style={{ height: 32, width: 32 }} /> : "none"}
        />
      </View>
      {(error || defaultError) && (
        <ErrorComponent
          error={error}
          isValid={showSuccessColor}
          errorTitle={
            showSuccessColor ? "Valid Date " : error ? error : defaultError
          }
          color={
            error
              ? "#EE1045"
              : showSuccessColor
              ? "#64CD75"
              : isDark
              ? "#FFFFFFA3"
              : colors.textSecondary
          }
          color1={error ? "#EE1045" : showSuccessColor ? "#64CD75" : ""}
          secondTitle={showSuccessColor ? "" : "PSC."}
          marginTop={error ? 0 : 4}
        />
      )}

      {isModal && (
        <DatePicker
          modal
          open={isModal}
          date={
            value && moment(value).isValid()
              ? new Date(value)
              : maxDate
              ? new Date(maxDate)
              : new Date()
          }
          onConfirm={(date) => {
            setValue(date);
            setModal(false);
          }}
          onCancel={() => setModal(false)}
          mode={type}
          theme={isDark ? "dark" : "light"}
          textColor={COLORS.black}
          buttonColor={COLORS.buttonColor}
          maximumDate={maxDate}
          minimumDate={minDate}
          confirmButtonColor={COLORS.buttonColor}
        />
      )}
    </>
  );
};
export default CustomDatePicker;
