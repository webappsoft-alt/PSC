import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";

import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import Icons from "../../../../components/Icons";
import { useTheme } from "../../../../contexts/ThemeContext";
import { COLORS } from "../../../../utils/COLORS";
import { FEED_HEADER_CHIPS_HEIGHT } from "../../Home/molecules/FeedHeader";

/**
 * The Home feed's topic chips, shared by every category row in the app
 * (client, Nov 2026: "Tabs use now the same as Feed across all the app").
 * Mirrors FeedHeader row 3 exactly:
 *  · For You pill — h32 r100, pad L8 R10, `explore` 16 · 4 · "For You"
 *    SemiBold 14 −4% (upright, Title Case)
 *  · topic chips — h32 r8 padH8, UPPERCASE BoldItalic 14 −4%
 *  · row gap 4, padH 8; active white / #121212, idle surfaceAlt / white 64%
 * `value` / `onChange` use the topic name (null = For You).
 * `showForYou={false}` — Figma Search-Posts (8508:11725): topic chips only
 * (row gap 3, 12 side padding), one topic is always picked.
 */
const TopicChips = ({
  topics,
  value,
  onChange,
  style,
  showForYou = true,
  gap = 4,
  paddingHorizontal = 8,
  // without For You: tapping the picked chip again clears it (Circles
  // search — no topic = the featured Circles)
  allowDeselect = false,
}) => {
  const { colors } = useTheme();
  const forYouActive = value == null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={style}
      contentContainerStyle={[styles.content, { gap, paddingHorizontal }]}
    >
      {showForYou && (
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => onChange?.(null)}
        style={[
          styles.forYouChip,
          { backgroundColor: forYouActive ? COLORS.white : colors.surfaceAlt },
        ]}
      >
        <Icons
          family="MaterialSymbolsRoundedFilled"
          name="explore"
          size={16}
          color={forYouActive ? "#121212" : COLORS.gray64}
        />
        <CustomText
          label="For You"
          fontSize={14}
          fontFamily={fonts.semiBold}
          letterSpacing={-0.56}
          color={forYouActive ? "#121212" : COLORS.gray64}
          marginLeft={4}
        />
      </TouchableOpacity>
      )}
      {topics.map((t) => {
        const active = value === t;
        return (
          <TouchableOpacity
            key={t}
            activeOpacity={0.7}
            // without For You there is nothing to fall back to: a picked
            // chip stays picked
            onPress={() =>
              onChange?.(active ? (showForYou || allowDeselect ? null : t) : t)
            }
            style={[
              styles.topicChip,
              { backgroundColor: active ? COLORS.white : colors.surfaceAlt },
            ]}
          >
            <CustomText
              label={t.toUpperCase()}
              fontSize={14}
              fontFamily={fonts.BoldItalic}
              fontStyle="italic"
              letterSpacing={-0.56}
              color={active ? "#121212" : COLORS.gray64}
            />
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
};

export default TopicChips;

const styles = StyleSheet.create({
  content: { alignItems: "center" },
  forYouChip: {
    height: FEED_HEADER_CHIPS_HEIGHT,
    borderRadius: 100,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 8,
    paddingRight: 10,
  },
  topicChip: {
    height: FEED_HEADER_CHIPS_HEIGHT,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
});
