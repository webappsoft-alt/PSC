import { memo } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { BlurView } from "@react-native-community/blur";
import fonts from "../assets/fonts";
import CustomText from "./CustomText";
import Icons from "./Icons";

const WHITE_48 = "rgba(255, 255, 255, 0.48)";

/**
 * PSC empty state (client rule, Nov 2026: "we don't show just a text as an
 * empty state, we show it with an icon, see other screens") — the Jobs
 * marketplace / profile-tab pattern: 80 filled Material icon · 32
 * BoldItalic title · Medium 48% subtitle · optional pill call-to-action
 * ("Create A Job Offer"). `compact` is the same thing scaled for a sheet or
 * a list that only has a small area (mention list, pickers): 40 icon,
 * 18 title, 14 subtitle.
 */
const EmptyState = ({
  icon = "search",
  filled = true,
  title,
  subtitle,
  action, // { label, onPress }
  compact = false,
  minHeight,
  style,
}) => {
  const iconSize = compact ? 40 : 80;
  const titleSize = compact ? 18 : 32;
  return (
    <View
      style={[
        styles.wrap,
        compact ? styles.compact : null,
        minHeight != null ? { minHeight } : null,
        style,
      ]}
    >
      <Icons
        family={filled ? "MaterialSymbolsRoundedFilled" : "MaterialSymbolsRounded"}
        name={icon}
        size={iconSize}
        color={WHITE_48}
      />
      {title ? (
        <CustomText
          label={title}
          fontSize={titleSize}
          fontFamily={fonts.BoldItalic}
          fontStyle="italic"
          color="#FFFFFF"
          marginTop={compact ? 8 : 12}
          textAlign="center"
        />
      ) : null}
      {subtitle ? (
        <CustomText
          label={subtitle}
          fontSize={compact ? 14 : 16}
          fontFamily={fonts.medium}
          color={WHITE_48}
          textAlign="center"
        />
      ) : null}
      {action?.label && action?.onPress ? (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={action.onPress}
          style={[styles.action, compact && styles.actionCompact]}
        >
          {/* opacity = blur (client rule): translucent pill on a blur */}
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { borderRadius: 100, overflow: "hidden" }]}
          >
            <BlurView
              style={StyleSheet.absoluteFill}
              blurType="dark"
              blurAmount={16}
              overlayColor="transparent"
              reducedTransparencyFallbackColor="rgba(18, 18, 18, 0.64)"
            />
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(255, 255, 255, 0.04)" }]}
            />
          </View>
          <CustomText
            label={action.label}
            fontSize={compact ? 14 : 16}
            fontFamily={fonts.medium}
            color="#FFFFFF"
          />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export default memo(EmptyState);

const styles = StyleSheet.create({
  wrap: {
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 40,
    minHeight: 320,
  },
  compact: { paddingVertical: 20, minHeight: 0 },
  action: {
    height: 48,
    paddingHorizontal: 24,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    marginTop: 20,
  },
  actionCompact: { height: 40, paddingHorizontal: 20, marginTop: 12 },
});
