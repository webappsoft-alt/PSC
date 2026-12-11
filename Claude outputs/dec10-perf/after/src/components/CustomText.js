import { Text, TouchableOpacity, View } from "react-native";

import fonts from "../assets/fonts";
import { useTheme } from "../contexts/ThemeContext";
import { useFontScale } from "../contexts/FontScaleContext";

// iOS's native `capitalize` lower-cases the rest of each word ("UBS" → "Ubs").
// Capitalize in JS instead: raise each word's first letter, lower nothing.
const capitalizeWords = (v) =>
  v.replace(/(^|[\s/(-])([a-zà-öø-ÿ])/g, (m, a, b) => a + b.toUpperCase());

const CustomText = ({
  textStyle,
  fontSize,
  marginTop,
  marginBottom,
  marginRight,
  marginLeft,
  alignSelf,
  fontFamily,
  fontStyle,
  textTransform,
  textAlign,
  label,
  color,
  fontWeight,
  bottom,
  width,
  borderColor,
  borderBottomWidth,
  onPress,
  marginVertical,
  paddingBottom,
  activeOpacity,
  textDecorationLine,
  containerStyle,
  right,
  left,
  numberOfLines,
  onTextLayout,
  children,
  disabled,
  letterSpacing,
  lineHeight,
  marginHorizontal,
}) => {
  const { colors } = useTheme();
  const { isLargeTextEnabled, fontScale } = useFontScale();
  
  const scale = fontScale ?? (isLargeTextEnabled ? 1.25 : 1);
  const defaultFontSize = (fontSize || 14) * scale;
  const defaultLineHeight = lineHeight ? lineHeight * scale : defaultFontSize * 1.4; // 1.4 is a good multiplier for readability
  const jsCapitalize = textTransform === "capitalize" && typeof label === "string";
  const shownLabel = jsCapitalize ? capitalizeWords(label) : label;

  // Perf: a text that cannot be pressed (the vast majority — thousands in a
  // feed) used to be wrapped in a disabled TouchableOpacity: an Animated
  // view with its own opacity value and responder plumbing per text. A plain
  // View lays out exactly the same (same wrapper, same containerStyle).
  const Wrapper = onPress ? TouchableOpacity : View;
  const wrapperProps = onPress
    ? { onPress, disabled, activeOpacity: activeOpacity || 0.6 }
    : null;

  return (
    <Wrapper style={containerStyle} {...wrapperProps}>
      <Text
        numberOfLines={numberOfLines}
        onTextLayout={onTextLayout}
        style={[
          {
            fontSize: defaultFontSize,
            color: color || colors.text,
            marginTop: marginTop || 0,
            marginBottom: marginBottom || 0,
            marginLeft: marginLeft || 0,
            marginRight: marginRight || 0,
            fontFamily: fontFamily || fonts.regular,
            fontStyle: fontStyle,
            lineHeight: defaultLineHeight,
            textAlign: textAlign,
            textTransform: jsCapitalize ? "none" : textTransform || "none",
            fontWeight: fontWeight,
            bottom: bottom,
            borderBottomWidth: borderBottomWidth,
            borderColor: borderColor,
            width: width,
            marginVertical: marginVertical,
            marginHorizontal: marginHorizontal,
            paddingBottom: paddingBottom,
            right: right,
            left: left,
            letterSpacing,
            textDecorationLine: textDecorationLine || "none",
            alignSelf: alignSelf,
          },
          textStyle,
        ]}
      >
        {shownLabel}
        {children}
      </Text>
    </Wrapper>
  );
};

export default CustomText;
