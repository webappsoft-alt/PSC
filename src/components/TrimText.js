import { StyleSheet } from "react-native";
import CustomText from "./CustomText";
import { useFontScale } from "../contexts/FontScaleContext";

/**
 * CustomText laid out like a Figma text layer with "vertical trim" (cap
 * height → baseline), so Figma gaps can be used as-is.
 *
 * CustomText draws a 1.4 × fontSize line box; for Poppins (ascender 1.05,
 * descender 0.35, cap height 0.697 em) that box adds 0.353 em above the cap
 * top and 0.35 em below the baseline. TrimText pulls those off with negative
 * margins: a 14pt label takes 9.76 ≈ 10pt (Figma's height), a 12pt one
 * 8.4 ≈ 8pt, an 18pt one 12.5 ≈ 13pt — for any number of lines. The glyphs
 * are not clipped (overflow stays visible). No lineHeight is passed.
 */
export const ABOVE_CAP = 0.353;
export const BELOW_BASELINE = 0.35;

const TrimText = ({ fontSize = 14, containerStyle, ...rest }) => {
  const { isLargeTextEnabled, fontScale } = useFontScale();
  const fs = fontSize * (fontScale ?? (isLargeTextEnabled ? 1.25 : 1));
  // a margin the caller gives is the Figma gap: add the trim to it
  const own = StyleSheet.flatten(containerStyle) || {};
  return (
    <CustomText
      {...rest}
      fontSize={fontSize}
      containerStyle={[
        containerStyle,
        {
          marginTop: (own.marginTop ?? own.marginVertical ?? 0) - ABOVE_CAP * fs,
          marginBottom: (own.marginBottom ?? own.marginVertical ?? 0) - BELOW_BASELINE * fs,
        },
      ]}
    />
  );
};

export default TrimText;
