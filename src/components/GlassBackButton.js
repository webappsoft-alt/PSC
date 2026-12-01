import { StyleSheet, View } from "react-native";
import { BlurView } from "@react-native-community/blur";
import { useTheme } from "../contexts/ThemeContext";
import HeaderIconButton, { HEADER_ICON_OPACITY, splitAlpha } from "./HeaderIconButton";
import Icons from "./Icons";
import GlassEffect from "./GlassEffect";

/**
 * Shared back / header circle button — the ONE back button of PSC.
 *
 * Figma standard (Back-button / Close-Big-Button components, used across
 * Onboarding, Profile, Social Feed, Chat, Shows, Matching, Poll detail):
 *   40 × 40, r100, fill white 4% (dark) / #121212 4% (light),
 *   GLASS effect (frost 4, refraction 80, depth 20, light −45° 80%,
 *   dispersion 50 → GlassEffect), Material Symbols Rounded "chevron_left",
 *   glyph white @64% idle (HeaderIconButton: 82% hover, 100% pressed).
 * Figma variants on photos / colour headers use a stronger fill
 * (white 8% / 16%) → `fill` prop. 48 pt footer variant → `size` /
 * `iconSize`. Client rule "opacity = blur": the fill always gets the blur.
 *
 * `backdrop` (optional) replaces the live blur with a pre-rendered blurred
 * copy of what is behind the button (e.g. the election hero photo), which
 * matches the Figma background blur exactly.
 */
export const GLASS_FILL = "rgba(255, 255, 255, 0.04)";
const GLASS_FILL_LIGHT = "rgba(18, 18, 18, 0.04)";

// `glass` (default): the Figma GLASS effect — frost 4 + rim light + depth.
// glass={false} keeps the plain BACKGROUND_BLUR 16 surface.
export const GLASS_FROST = 4;

export const GlassSurface = ({ borderRadius = 100, fill, children, glass = true, blurAmount, width, height }) => {
  const { isDark } = useTheme();
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius, overflow: "hidden" }]}
    >
      {children || (
        <BlurView
          style={StyleSheet.absoluteFill}
          blurType={isDark ? "dark" : "xlight"}
          blurAmount={blurAmount ?? (glass ? GLASS_FROST : 16)}
          // Figma glass = plain frost of the backdrop + the fill: no iOS
          // material tint (the "dark" material darkened the inside ~35%)
          tintFree={glass}
          overlayColor="transparent"
          reducedTransparencyFallbackColor={
            isDark ? "rgba(18, 18, 18, 0.64)" : "rgba(255, 255, 255, 0.64)"
          }
        />
      )}
      <View
        style={[
          StyleSheet.absoluteFill,
          { backgroundColor: fill || (isDark ? GLASS_FILL : GLASS_FILL_LIGHT) },
        ]}
      />
      {glass ? <GlassEffect borderRadius={borderRadius} width={width} height={height} /> : null}
    </View>
  );
};

const GlassBackButton = ({
  onPress,
  backdrop,
  fill,
  size = 40,
  icon = "chevron_left",
  // Material Symbols family of `icon` ("MaterialSymbolsRoundedFilled" for
  // the filled glyphs, e.g. call / photo_camera / mic)
  iconFamily = "MaterialSymbolsRounded",
  iconSize = 24,
  color,
  fullOpacity,
  disabled,
  style,
  accessibilityLabel = "Back",
  // custom glyph (e.g. a Figma vector) drawn in the iconSize box instead
  // of the Material Symbols icon
  glyph,
  // Figma inside stroke colour (1pt), e.g. the comment send "Frame 1332"
  stroke,
}) => {
  const { isDark } = useTheme();
  // A translucent `color` (Figma "white 64%" / "48%") is the idle strength:
  // the glyph itself stays opaque and fades by the button's opacity, so it
  // turns pure white while pressed. (Before, the 64% idle opacity was
  // applied on top of an already-64% colour → ~41%.)
  const { color: glyphColor, alpha } = splitAlpha(color || (isDark ? "#FFFFFF" : "#121212"));
  const idleOpacity = alpha != null ? alpha : HEADER_ICON_OPACITY.inactive;
  const symbolsFont = String(iconFamily).startsWith("MaterialSymbols");
  return (
    <HeaderIconButton
      idleOpacity={idleOpacity}
      onPress={onPress}
      disabled={disabled}
      fullOpacity={fullOpacity}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      backdrop={
        <>
          <GlassSurface fill={fill} width={size} height={size}>{backdrop}</GlassSurface>
          {stroke ? (
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { borderRadius: 100, borderWidth: 1, borderColor: stroke }]}
            />
          ) : null}
        </>
      }
      style={[styles.circle, { width: size, height: size }, style]}
    >
      <View style={{ width: iconSize, height: iconSize }}>
        {glyph || (
        <Icons
          family={iconFamily}
          name={icon}
          size={iconSize}
          color={glyphColor}
          style={{
            position: "absolute",
            left: 0,
            // Material Symbols' line box is 1.2 em (ascent 1.1); the classic
            // Material Icons font is exactly 1 em
            top: symbolsFont ? -0.1 * iconSize : 0,
            width: iconSize,
            height: (symbolsFont ? 1.2 : 1) * iconSize,
            lineHeight: (symbolsFont ? 1.2 : 1) * iconSize,
            textAlign: "center",
          }}
        />
        )}
      </View>
    </HeaderIconButton>
  );
};

const styles = StyleSheet.create({
  circle: {
    borderRadius: 100,
    overflow: "hidden",
  },
});

export default GlassBackButton;
