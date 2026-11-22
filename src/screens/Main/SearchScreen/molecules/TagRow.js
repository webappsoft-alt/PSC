import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import Icons from "../../../../components/Icons";

const X = (fs) => Math.round(fs * 0.35 * 10) / 10;
const INK = "#121212";
const GOLD = "#A19375";
const W4 = "rgba(255, 255, 255, 0.04)";
const W16 = "rgba(255, 255, 255, 0.16)";
const W48 = "rgba(255, 255, 255, 0.48)";
const W64 = "rgba(255, 255, 255, 0.64)";
const MS = "MaterialSymbolsRounded";
const MSF = "MaterialSymbolsRoundedFilled";

export const compactCount = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e6) return `${(v / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
  if (v >= 1e3) return `${(v / 1e3).toFixed(1).replace(/\.0$/, "")}k`;
  return String(v);
};

// "1.4k following" — number white, word white 64% (Figma mixed fills)
const Stat = ({ value, word }) => (
  <CustomText
    fontSize={10}
    letterSpacing={-0.05}
    fontFamily={fonts.medium}
    color="#FFFFFF"
    marginTop={-X(10)}
    marginBottom={-X(10)}
  >
    <Text>{`${compactCount(value)} `}</Text>
    <Text style={{ color: W64 }}>{word}</Text>
  </CustomText>
);

/**
 * Figma Search-People #tag row (8574:5589 › Frame 48096623): padding 12 / 16,
 * gap 8 — 32 circle white 4% + `rss_feed` 16 gold · column gap 8: "#tag"
 * Medium 16 −4% gold, stats `groups` 16 white 48% · 4 · "1.4k following"
 * | 1×8 white 16% | "1.4k posts" (Medium 10 −0.5%) · 32 circle white 4%
 * + `add` 20 white 64% (adds the tag to the Home feed; `check` once added).
 */
// client mockup (Nov 20): a tag nobody has used yet shows in white, no stats
const TagRow = ({ tag, followers = 0, posts = 0, added, onToggle, onPress }) => {
  const fresh = !posts && !followers;
  return (
  <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={styles.row}>
    <View style={styles.circle}>
      <Icons family={MS} name="rss_feed" size={16} color={GOLD} />
    </View>
    <View style={styles.column}>
      <CustomText
        label={`#${tag}`}
        fontSize={16}
        letterSpacing={-0.64}
        fontFamily={fonts.medium}
        color={fresh ? "#FFFFFF" : GOLD}
        numberOfLines={1}
        marginTop={-X(16)}
        marginBottom={-X(16)}
      />
      {fresh ? null : (
        <View style={styles.stats}>
          <Icons family={MSF} name="groups" size={16} color={W48} />
          <Stat value={followers} word="following" />
          <View style={styles.rule} />
          <Stat value={posts} word="posts" />
        </View>
      )}
    </View>
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onToggle}
      hitSlop={6}
      style={styles.circle}
      accessibilityLabel={added ? "Remove from feed" : "Add to feed"}
    >
      <Icons family={MS} name={added ? "check" : "add"} size={20} color={W64} />
    </TouchableOpacity>
  </TouchableOpacity>
  );
};

export default TagRow;

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: INK,
  },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 100,
    backgroundColor: W4,
    alignItems: "center",
    justifyContent: "center",
  },
  column: { flex: 1, gap: 8 },
  stats: { flexDirection: "row", alignItems: "center", gap: 4 },
  rule: { width: 1, height: 8, backgroundColor: W16 },
});
