import PscSpinner from "../../../../components/PscSpinner";
import {
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import React, { memo, useCallback, useState, useEffect } from "react";
import FigmaIcon from "../../../../components/FigmaIcon";
import TrimText from "../../../../components/TrimText";
import fonts from "../../../../assets/fonts";
import { COLORS } from "../../../../utils/COLORS";
import { BlurView } from "@react-native-community/blur";
import { useSelector } from "react-redux";
import { post } from "../../../../services/ApiRequest";
import { ToastMessage } from "../../../../utils/ToastMessage";

// Figma: 1.2k
const formatNumber = (num) => {
  const v = Math.max(0, Number(num) || 0);
  const f = (x, suf) => `${(Math.round(x * 10) / 10).toString().replace(/\.0$/, "")}${suf}`;
  if (v >= 1000000) return f(v / 1000000, "M");
  if (v >= 1000) return f(v / 1000, "k");
  return String(v);
};

// Figma Shorts 2214:12368 "Frame 48097450": x 323, 40 wide, gap 10 —
// heart · comment · repost · share, each a 40 circle + its count
// (Medium 12 / −0.5%, 8 below). Heart: white circle + #121212 heart when
// liked; the others white 16% + background blur 16, counts @64%.
// module-level (it was declared inside the render, so every re-render of
// the overlay made it a new component type and remounted the buttons)
const Action = memo(({ icon, size, onPress, count, active, busy, label }) => (
  <View style={styles.action}>
    <TouchableOpacity
      style={[styles.actionButton, active && styles.actionButtonActive]}
      onPress={onPress}
      disabled={busy}
      activeOpacity={0.7}
      accessibilityLabel={label}
    >
      {!active ? (
        // the blur is a native (interop) view: it took the touches
        // itself, so the buttons never fired — let them pass through
        <BlurView pointerEvents="none" blurType="light" blurAmount={16} style={styles.blurStyle} />
      ) : null}
      {busy ? (
        <PscSpinner size="small" color={COLORS.white} />
      ) : (
        <FigmaIcon name={icon} size={size} color={active ? "#121212" : COLORS.white} />
      )}
    </TouchableOpacity>
    <TrimText
      label={formatNumber(count || 0)}
      fontSize={12}
      letterSpacing={-0.06}
      fontFamily={fonts.medium}
      color={active ? COLORS.white : COLORS.gray64}
      containerStyle={{ marginTop: 8 }}
    />
  </View>
));
Action.displayName = "ShortsAction";

const RightBottomOverlay = ({
  item,
  onCommentPress,
  onSharePress,
  onVoteUpdate,
  localCommentCount,
  // height of the Short's footer (input + progress + home indicator)
  bottomOffset = 126,
}) => {
  const userData = useSelector((state) => state.users.userData);

  // Reaction state
  const [localUpvotes, setLocalUpvotes] = useState(item?.upvotes || []);
  const [isVoting, setIsVoting] = useState(false);
  const [isReposting, setIsReposting] = useState(false);

  useEffect(() => {
    setLocalUpvotes(item?.upvotes || []);
  }, [item?.upvotes]);

  const hasUpvoted = useCallback(() => {
    return localUpvotes.some((vote) => vote.userId === userData?._id);
  }, [localUpvotes, userData]);

  const handleLike = async () => {
    if (isVoting || !item?._id) return;

    setIsVoting(true);
    const currentlyUpvoted = hasUpvoted();

    // Optimistic UI update
    if (currentlyUpvoted) {
      setLocalUpvotes((prev) =>
        prev.filter((vote) => vote.userId !== userData?._id),
      );
    } else {
      setLocalUpvotes((prev) => [
        ...prev,
        { userId: userData?._id, reaction: "upvote" },
      ]);
    }

    try {
      const response = await post(`posts/${item._id}/reaction`, {
        reaction: "upvote",
      });

      if (response?.data?.success) {
        if (onVoteUpdate) onVoteUpdate();
      } else {
        // Revert on failure
        setLocalUpvotes(item?.upvotes || []);
        ToastMessage("Failed to update reaction", "error");
      }
    } catch (error) {
      console.error("Error updating reaction:", error);
      setLocalUpvotes(item?.upvotes || []);
      ToastMessage("Failed to update reaction", "error");
    } finally {
      setIsVoting(false);
    }
  };

  const handleRepost = async () => {
    if (isReposting || !item?._id) return;

    setIsReposting(true);

    try {
      const payload = {
        type: "reel",
        description: item?.description || [],
        video: item?.video,
        topic: item?.topic || "Technology",
        hashtags: item?.hashtags || [],
        ageRating: item?.ageRating || 14,
        mentions: item?.mentions || [],
        availableTo: item?.availableTo || ["public"],
        duration: item?.duration,
        parentPostId: item?._id,
      };

      const response = await post("posts", payload);

      if (
        response?.data?.success ||
        response?.status === 200 ||
        response?.status === 201
      ) {
        ToastMessage("Reel reposted successfully", "success");
      } else {
        const errorMsg =
          response?.data?.message ||
          response?.message ||
          "Failed to repost reel";
        ToastMessage(errorMsg, "error");
      }
    } catch (error) {
      console.error("Repost error:", error);
      ToastMessage("An error occurred during repost", "error");
    } finally {
      setIsReposting(false);
    }
  };

  const liked = hasUpvoted();

  // Derived count based on optimistic update
  const upvotesCount =
    (item.upvotesCount || 0) +
    (liked
      ? item?.upvotes?.some((v) => v.userId === userData?._id)
        ? 0
        : 1
      : item?.upvotes?.some((v) => v.userId === userData?._id)
      ? -1
      : 0);

  // Use local comment count if available, otherwise fall back to item count
  const displayedCommentCount =
    localCommentCount !== undefined
      ? localCommentCount
      : item.commentsCount || item.comments || 0;

  const blocked = (msg) => () => ToastMessage(msg, "error");

  return (
    <View style={[styles.rightOverlay, { bottom: bottomOffset + 20 }]}>
      <Action
        icon="reel_heart"
        size={24}
        label="Like"
        active={liked}
        count={upvotesCount}
        onPress={
          !item?.privacy?.upvote
            ? blocked("User has disabled upvoting on this post")
            : handleLike
        }
      />
      <Action
        icon="reel_comment"
        size={20}
        label="Comments"
        count={displayedCommentCount}
        // reading the comments is always possible (as on the post detail);
        // the sheet hides the composer when the author turned comments off
        onPress={onCommentPress}
      />
      <Action
        icon="reel_repost"
        size={20}
        label="Repost"
        busy={isReposting}
        count={item.repostsCount || item.reposts || 0}
        onPress={
          item?.privacy?.repost == false
            ? blocked("User has disabled repost on this post")
            : handleRepost
        }
      />
      <Action
        icon="reel_share"
        size={20}
        label="Share"
        count={item.sharesCount || item.shares || 0}
        onPress={
          item?.privacy?.share == false
            ? blocked("User has disabled share on this post")
            : onSharePress
        }
      />
    </View>
  );
};

export default RightBottomOverlay;

const styles = StyleSheet.create({
  rightOverlay: {
    position: "absolute",
    right: 12,
    width: 40,
    alignItems: "center",
    gap: 10,
    zIndex: 20,
  },
  action: {
    width: 40,
    alignItems: "center",
  },
  actionButton: {
    alignItems: "center",
    height: 40,
    width: 40,
    borderRadius: 100,
    justifyContent: "center",
    overflow: "hidden",
  },
  actionButtonActive: {
    backgroundColor: COLORS.white,
  },
  blurStyle: {
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
