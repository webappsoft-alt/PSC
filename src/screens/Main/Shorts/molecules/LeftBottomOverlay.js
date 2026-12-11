import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { BlurView } from "@react-native-community/blur";
import { useSelector } from "react-redux";
import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import ImageFast from "../../../../components/ImageFast";
import { del, post } from "../../../../services/ApiRequest";
import { COLORS } from "../../../../utils/COLORS";
import { ToastMessage } from "../../../../utils/ToastMessage";
import UserBadge from "../../../../components/UserBadge";
import TrimText from "../../../../components/TrimText";
import FigmaIcon from "../../../../components/FigmaIcon";

const LeftBottomOverlay = ({ item, bottomOffset = 126 }) => {
  const navigation = useNavigation();
  const [expanded, setExpanded] = useState(false);
  const [truncated, setTruncated] = useState(false);

  const userData = useSelector((state) => state.users.userData);
  const [localFollowing, setLocalFollowing] = useState(null);

  const isFollowing =
    localFollowing !== null
      ? localFollowing
      : item?.author?.stats?.followers?.includes(userData?._id) || false;

  const isOwner = userData?._id === item?.author?._id;

  const handleFollowPress = async () => {
    const userId = item?.author?._id;
    if (!userId || isOwner) return;

    const currentlyFollowing = isFollowing;
    try {
      setLocalFollowing(!currentlyFollowing);
      const username = item?.author?.firstName || "User";
      if (currentlyFollowing) {
        await del(`relationships/unfollow/${userId}`);
        ToastMessage(`Unfollowed ${username}`);
      } else {
        await post(`relationships/follow/${userId}`);
        ToastMessage(`You are now following ${username}`, "success");
      }
    } catch (error) {
      console.log("Error following/unfollowing:", error);
      setLocalFollowing(currentlyFollowing);
    }
  };

  const caption = Array.isArray(item?.description)
    ? item?.description.filter(Boolean).join(" ")
    : item?.description || item?.caption || "";
  const chips = (Array.isArray(item?.hashtags) && item.hashtags.length
    ? item.hashtags
    : item?.topic
    ? [item.topic]
    : []
  ).slice(0, 3);
  const authorName = item?.author?.firstName
    ? `${item.author.firstName} ${item.author.lastName || ""}`.trim()
    : item?.creator?.name || "";

  // Figma Shorts 2214:12368 "Frame 2085663177": x 12, ends on the footer.
  // Caption Medium 14 / −0.5% · 12 · "Read more" Medium 12 @64% · 16 ·
  // chip 24 (white 16% + blur 16, r75, tag 12 @48% + Medium 12 @48%) · 12 ·
  // row 32: avatar 32 · 8 · name SemiBold 16 + badge 16 (gap 2) · 8 ·
  // Follow 24 (white, pad 8, Medium 12 / −0.5% #121212).
  return (
    <View style={[styles.leftOverlay, { bottom: bottomOffset }]}>
      {caption ? (
        <View style={styles.captionBlock}>
          <TrimText
            label={caption}
            fontFamily={fonts.medium}
            numberOfLines={expanded ? undefined : 2}
            fontSize={14}
            letterSpacing={-0.07}
            color={COLORS.white}
            onTextLayout={(e) => {
              if (!expanded && e?.nativeEvent?.lines?.length >= 2) {
                const lines = e.nativeEvent.lines;
                const shown = lines.map((l) => l.text).join("");
                if (shown.trim().length < caption.trim().length) setTruncated(true);
              }
            }}
          />
          {truncated ? (
            <TouchableOpacity onPress={() => setExpanded((v) => !v)} hitSlop={8}>
              <TrimText
                label={expanded ? "Show less" : "Read more"}
                fontFamily={fonts.medium}
                fontSize={12}
                letterSpacing={-0.06}
                color={COLORS.gray64}
              />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {chips.length ? (
        <View style={styles.chipsRow}>
          {chips.map((tag, index) => (
            <View style={styles.tagBg} key={`${tag}-${index}`}>
              <BlurView blurType="light" blurAmount={16} style={styles.tagBlur} />
              <FigmaIcon name="tag" size={12} color={COLORS.gray48} />
              <CustomText
                label={`${tag}`}
                fontSize={12}
                color={COLORS.gray48}
                fontFamily={fonts.medium}
                numberOfLines={1}
              />
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.creatorInfo}>
        <TouchableOpacity
          onPress={() =>
            navigation.navigate("UserProfile", { userId: item?.author?._id })
          }
          activeOpacity={0.8}
          style={styles.creatorTap}
        >
          {item?.author?.profile?.avatar ? (
            <ImageFast
              source={{ uri: item.author.profile.avatar }}
              style={styles.creatorImage}
            />
          ) : (
            <View
              style={[
                styles.creatorImage,
                { backgroundColor: item?.author?.profile?.profileColor || COLORS.gray48 },
              ]}
            />
          )}
          <View style={styles.nameRow}>
            <CustomText
              label={authorName}
              fontSize={16}
              fontFamily={fonts.semiBold}
              color={COLORS.white}
              numberOfLines={1}
              containerStyle={{ flexShrink: 1 }}
            />
            <UserBadge user={item?.author} size={16} />
          </View>
        </TouchableOpacity>
        {!isOwner && (
          <TouchableOpacity
            onPress={handleFollowPress}
            activeOpacity={0.8}
            style={[styles.followBtn, isFollowing && styles.followingBtn]}
          >
            <CustomText
              label={isFollowing ? "Following" : "Follow"}
              fontSize={12}
              letterSpacing={-0.06}
              fontFamily={fonts.medium}
              color={isFollowing ? COLORS.white : "#121212"}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

export default LeftBottomOverlay;

const styles = StyleSheet.create({
  leftOverlay: {
    position: "absolute",
    left: 12,
    // stops before the action column (x 323 − 12)
    right: 64,
    zIndex: 20,
  },
  captionBlock: {
    gap: 12,
    marginBottom: 16,
    alignItems: "flex-start",
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  tagBg: {
    flexDirection: "row",
    alignItems: "center",
    gap: 1.5,
    borderRadius: 75,
    paddingLeft: 6,
    paddingRight: 7.5,
    height: 24,
    overflow: "hidden",
  },
  tagBlur: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
  },
  creatorInfo: {
    height: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  creatorTap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  creatorImage: {
    width: 32,
    height: 32,
    borderRadius: 100,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    flexShrink: 1,
  },
  followBtn: {
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 100,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  followingBtn: {
    backgroundColor: "rgba(255, 255, 255, 0.16)",
  },
});
