import moment from "moment";
import { memo } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import FastImage from "react-native-fast-image";

import fonts from "../assets/fonts";
import CustomText from "./CustomText";
import InitialsFill from "./InitialsFill";
import UserBadge from "./UserBadge";
import { stripRichMarkers } from "./RichCaption";

const W64 = "rgba(255, 255, 255, 0.64)";

const nameOf = (u) =>
  u?.profile?.displayName ||
  [u?.firstName, u?.lastName].filter(Boolean).join(" ") ||
  u?.username ||
  "";

// "3 days ago or 24 Jun 2027, 11:45 AM UTC+2" (Figma)
const whenOf = (date) => {
  if (!date) return "";
  const m = moment(date);
  const off = m.utcOffset() / 60;
  const tz = `UTC${off >= 0 ? "+" : "−"}${Math.abs(off)}`;
  return `${m.fromNow()} or ${m.format("D MMM YYYY, h:mm A")} ${tz}`;
};

const firstText = (d) => (Array.isArray(d) ? d.find((t) => String(t || "").trim()) || "" : String(d || ""));
const firstMedia = (p) => (Array.isArray(p?.images) ? p.images.find((u) => typeof u === "string" && !/\.(mp4|mov|m4v)(\?|$)/i.test(u)) : null);

/**
 * The quoted original of a response (Figma Social Feed › Home-Feed
 * "Frame 48097404", 8947:12530): #121212, 1pt white 4% outline, padding 12,
 * gap 12 — 86 square image · column gap 12: 12 picture r2 · 4 · name Medium
 * 12 −2% + badge / caption Medium 10 −2% white 64% / "3 days ago or …".
 * Used by the feed card and by the composer while writing the response.
 */
const QuotedPostCard = ({ post, onPress, style }) => {
  if (!post) return null;
  const author = post.author || post.userId || {};
  const image = firstMedia(post);
  const avatar = author?.profile?.avatar;
  const caption = stripRichMarkers(firstText(post.description));
  return (
    <TouchableOpacity activeOpacity={onPress ? 0.8 : 1} disabled={!onPress} onPress={onPress} style={[styles.card, style]}>
      {image ? <FastImage source={{ uri: image }} style={styles.image} resizeMode={FastImage.resizeMode.cover} /> : null}
      <View style={styles.column}>
        <View style={styles.nameRow}>
          <View style={styles.pic}>
            {avatar ? (
              <FastImage source={{ uri: avatar }} style={StyleSheet.absoluteFill} />
            ) : (
              <InitialsFill user={author} size={12} />
            )}
          </View>
          <CustomText
            label={nameOf(author)}
            fontSize={12}
            letterSpacing={-0.24}
            fontFamily={fonts.medium}
            color="#FFFFFF"
            numberOfLines={1}
            containerStyle={styles.shrink}
          />
          <UserBadge user={author} size={10} />
        </View>
        {caption ? (
          <CustomText label={caption} fontSize={10} letterSpacing={-0.2} fontFamily={fonts.medium} color={W64} numberOfLines={4} />
        ) : null}
        <CustomText label={whenOf(post.createdAt)} fontSize={10} letterSpacing={-0.2} fontFamily={fonts.medium} color={W64} numberOfLines={1} />
      </View>
    </TouchableOpacity>
  );
};

export default memo(QuotedPostCard);

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    gap: 12,
    padding: 12,
    backgroundColor: "#121212",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.04)",
  },
  image: { width: 86, height: 86 },
  column: { flex: 1, gap: 12, justifyContent: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  pic: { width: 12, height: 12, borderRadius: 2, overflow: "hidden", backgroundColor: "#262626" },
  shrink: { flexShrink: 1 },
});
