import { BottomSheetFlatList } from "@gorhom/bottom-sheet";
import { useMemo, useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  TouchableOpacity,
  View,
  Text,
} from "react-native";
import LottieView from "lottie-react-native";
import { post as apiPost, put } from "../../../../services/ApiRequest";

import CustomText from "../../../../components/CustomText";
import TrimText from "../../../../components/TrimText";
import EmptyState from "../../../../components/EmptyState";
import Icons from "../../../../components/Icons";

import fonts from "../../../../assets/fonts";
import { COLORS } from "../../../../utils/COLORS";
import CommentOption from "./CommentOption";
import ImageFast from "../../../../components/ImageFast";
import CommentSkeleton from "../../Home/molecules/CommentSkeleton";
import { FlashList } from "@shopify/flash-list";
import { useTheme } from "../../../../contexts/ThemeContext";
import GlassBackButton from "../../../../components/GlassBackButton";
import FigmaIcon from "../../../../components/FigmaIcon";
import HeaderProgressiveBlur from "../../../../components/HeaderProgressiveBlur";
import useScrollEdgeBlur from "../../../../hooks/useScrollEdgeBlur";
import { languageOf } from "../../../../utils/languages";
import CommentSortSheet, { commentSortLabel } from "./CommentSortSheet";

const GRAY_COLOR = "rgba(255, 255, 255, 0.64)";
// Figma comments header: 8 + handle 4 + 4 + row 40 + 12 + 1pt line
const HEADER_HEIGHT = 69;

const hasLikedReaction = (reactions, userId) => {
  if (!Array.isArray(reactions) || !userId) return false;
  return reactions.some((reaction) => {
    if (!reaction) return false;
    if (typeof reaction === "string" || typeof reaction === "number") {
      return String(reaction) === String(userId);
    }
    const reactionUserId =
      reaction?.user?._id ??
      reaction?.user?.id ??
      reaction?.userId ??
      reaction?._id ??
      reaction?.id;
    const reactionType = reaction?.reaction ?? "like";
    return (
      String(reactionUserId ?? "") === String(userId) &&
      String(reactionType).toLowerCase() === "like"
    );
  });
};

/** Figma comments sheet: display name = first + last name. */
export const commentDisplayName = (user) =>
  [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
  user?.username ||
  "User";

/** Figma: "Just now" · "9h ago" · "3d ago" … */
const shortTimeAgo = (date) => {
  const t = new Date(date).getTime();
  if (!t) return "";
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return "Just now";
  const steps = [
    [60, "m"],
    [24, "h"],
    [7, "d"],
    [4.345, "w"],
    [12, "mo"],
    [Infinity, "y"],
  ];
  let v = s / 60;
  for (const [size, unit] of steps) {
    if (v < size) return `${Math.floor(v)}${unit} ago`;
    v /= size;
  }
  return "";
};

/** Figma vote counts: 124 · 44.4k · 1.2M */
const compactCount = (n) => {
  const v = Math.max(0, Number(n) || 0);
  const f = (x, suf) => `${(Math.round(x * 10) / 10).toString().replace(/\.0$/, "")}${suf}`;
  if (v >= 1e6) return f(v / 1e6, "M");
  if (v >= 1e3) return f(v / 1e3, "k");
  return String(v);
};

const sameId = (a, b) => String(a?._id ?? a ?? "") === String(b ?? "");
const hasDownvote = (list, userId) =>
  !!userId && Array.isArray(list) && list.some((x) => sameId(x, userId));

const isLottieEmoji = (text) =>
  typeof text === "string" &&
  text.startsWith("https://fonts.gstatic.com/s/e/notoemoji/latest/");

const UP_GREEN = "#37B874";
const DOWN_RED = "#EE1045";
const BLUE = "#007BFF";

/**
 * Figma "Detail-page" 8998:8814 — comment head: avatar 16 · name Medium 12
 * / −2% · dot 3 white 16% · username chip h16 (pad 6, white 4%, Regular 10
 * @64%) · time Regular 10 @48% (gap 4); job line under it (gap 4): title
 * Medium 10 @64% + " at" Regular 10 @48% · logo 12 r2 · company Regular 10
 * @64% (gap 3).
 */
const CommentHead = ({ item, styles, colors }) => {
  const user = item?.user || {};
  const currentExp =
    (Array.isArray(user?.experiences) ? user.experiences : []).find(
      (e) => e?.current && e?.title,
    ) || null;
  const jobTitle = currentExp?.title || user?.occupation?.jobTitle || null;
  const company = currentExp?.company ? currentExp?.companyName || null : null;
  const companyLogo = currentExp?.company ? currentExp?.companyLogo || null : null;
  return (
    <View style={styles.headBlock}>
      <View style={styles.nameRow}>
        {user?.profile?.avatar ? (
          <ImageFast source={{ uri: user.profile.avatar }} style={styles.avatar} />
        ) : (
          <View
            style={[
              styles.avatar,
              { backgroundColor: user?.profile?.profileColor || colors.surfaceAlt },
            ]}
          />
        )}
        <CustomText
          label={commentDisplayName(user)}
          fontSize={12}
          letterSpacing={-0.24}
          fontFamily={fonts.medium}
          color={colors.text}
          numberOfLines={1}
          containerStyle={{ flexShrink: 1 }}
        />
        <View style={styles.dot} />
        {user?.username ? (
          <View style={styles.usernameChip}>
            <CustomText
              label={String(user.username).toLowerCase()}
              fontSize={10}
              letterSpacing={-0.2}
              color={GRAY_COLOR}
              numberOfLines={1}
            />
          </View>
        ) : null}
        <CustomText
          label={shortTimeAgo(item?.createdAt)}
          fontSize={10}
          letterSpacing={-0.2}
          color={COLORS.gray48}
        />
        {item?.isAuthor && (
          // Figma: favorite 10 #EE1045 + "By author" Medium 10 −1%
          <View style={styles.byAuthor}>
            <Icons family="MaterialSymbolsRoundedFilled" name="favorite" size={10} color={DOWN_RED} />
            <CustomText
              label="By author"
              fontSize={10}
              letterSpacing={-0.1}
              fontFamily={fonts.medium}
              color={colors.text}
            />
          </View>
        )}
        {item?.isPinned ? (
          <Icons
            family="MaterialSymbolsRoundedFilled"
            name="keep"
            size={12}
            color={GRAY_COLOR}
          />
        ) : null}
      </View>
      {jobTitle ? (
        <View style={styles.jobRow}>
          <CustomText
            numberOfLines={1}
            fontSize={10}
            letterSpacing={-0.2}
            containerStyle={{ flexShrink: 1 }}
            label={
              <Text>
                <Text style={{ fontFamily: fonts.medium, color: GRAY_COLOR }}>{jobTitle}</Text>
                {company ? (
                  <Text style={{ fontFamily: fonts.regular, color: COLORS.gray48 }}> at</Text>
                ) : null}
              </Text>
            }
          />
          {company ? (
            <>
              {companyLogo ? (
                <ImageFast source={{ uri: companyLogo }} style={styles.companyLogo} />
              ) : null}
              <CustomText
                label={company}
                fontSize={10}
                letterSpacing={-0.05}
                color={GRAY_COLOR}
                numberOfLines={1}
              />
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

/** Comment body: attachment, text (or animated emoji) — Medium 12 / −2%. */
const CommentBody = ({ item, styles, colors, translated }) => (
  <>
    {item?.attachment?.type === "image" && item?.attachment?.url ? (
      <View style={styles.attachmentRow}>
        <View style={styles.attachmentFrame}>
          <ImageFast isView source={{ uri: item.attachment.url }} style={styles.attachmentImage} />
        </View>
      </View>
    ) : null}
    {isLottieEmoji(item?.comment) ? (
      <LottieView source={{ uri: item.comment }} autoPlay loop style={styles.lottie} />
    ) : item?.comment ? (
      <TrimText
        label={translated || item.comment}
        fontSize={12}
        letterSpacing={-0.24}
        fontFamily={fonts.medium}
        color={colors.text}
      />
    ) : null}
  </>
);

/**
 * Figma action row (14): Reply Medium 12 @64% · Translate in <app language>
 * (auto_awesome 12 + Medium 12 #007BFF) · See Original @64% — more_vert 14
 * @64% on the right (comment options).
 */
const CommentActions = ({ item, onReply, onMore, styles, translation, appLang, moreOutside }) => {
  const canTranslate =
    !!appLang && appLang.code !== "en" && !!item?.comment && !isLottieEmoji(item.comment);
  return (
    <View style={styles.actionRow}>
      <View style={styles.actionLeft}>
        <TouchableOpacity onPress={() => onReply?.(item)} hitSlop={8}>
          <TrimText label="Reply" fontSize={12} letterSpacing={-0.24} fontFamily={fonts.medium} color={GRAY_COLOR} />
        </TouchableOpacity>
        {canTranslate && !translation.text ? (
          <TouchableOpacity
            onPress={translation.translate}
            disabled={translation.loading}
            hitSlop={8}
            style={styles.translateBtn}
          >
            <FigmaIcon name="auto_awesome" size={12} color={BLUE} />
            <TrimText
              label={translation.loading ? "Translating…" : `Translate in ${appLang.name}`}
              fontSize={12}
              letterSpacing={-0.24}
              fontFamily={fonts.medium}
              color={BLUE}
            />
          </TouchableOpacity>
        ) : null}
        {translation.text ? (
          <TouchableOpacity onPress={translation.reset} hitSlop={8}>
            <TrimText label="See Original" fontSize={12} letterSpacing={-0.24} fontFamily={fonts.medium} color={GRAY_COLOR} />
          </TouchableOpacity>
        ) : null}
      </View>
      {moreOutside ? (
        // drawn by the comment row, level with the downvote button
        <View style={styles.moreBtn} />
      ) : (
        <MoreButton onPress={() => onMore?.(item)} styles={styles} />
      )}
    </View>
  );
};

const MoreButton = ({ onPress, styles, style }) => (
  <TouchableOpacity onPress={onPress} hitSlop={10} style={[styles.moreBtn, style]} accessibilityLabel="Comment options">
    <FigmaIcon name="more_vert" size={14} color={GRAY_COLOR} />
  </TouchableOpacity>
);

// Figma Detail-page 8998:8814: the comment's more_vert (14) sits 64 under
// the top of the comment, level with the downvote button of the vote
// column (up 39 · 4 · down 39). A comment without the job line or with a
// one-line text has its action row higher than that — the icon used to
// float above the down arrow (client, Dec 11). It now stays level with it,
// and only moves lower when the action row itself is lower.
const MORE_TOP = 64;

/** Per-comment translation through the shared AI translate endpoint. */
const useCommentTranslation = (text, appLang) => {
  const [state, setState] = useState({ text: null, loading: false });
  const translate = async () => {
    if (!text || !appLang?.code) return;
    setState({ text: null, loading: true });
    try {
      const r = await apiPost("ai/translate", { text, target: appLang.code });
      const out = r?.data?.data?.translation;
      setState({ text: out || null, loading: false });
    } catch (e) {
      setState({ text: null, loading: false });
    }
  };
  return { ...state, translate, reset: () => setState({ text: null, loading: false }) };
};

/**
 * Figma vote column (36 wide, gap 4): up 36 × 39 r 100/100/8/8 (pad 6/8,
 * arrow_upward 16 + SemiBold 10) — green #37B874 on 16 % when upvoted;
 * down r 8/8/100/100 white 4 % (count Medium 10 + arrow_downward 16 @64 %)
 * — red when downvoted.
 */
const VoteColumn = ({ item, userId, onVote, styles, colors, canDownvote }) => {
  const up = hasLikedReaction(item?.reactions, userId);
  const down = hasDownvote(item?.downReactions, userId);
  const upColor = up ? UP_GREEN : GRAY_COLOR;
  const downColor = down ? DOWN_RED : GRAY_COLOR;
  return (
    <View style={styles.voteCol}>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => onVote(item, "up")}
        style={[styles.voteUp, { backgroundColor: up ? "rgba(55, 184, 116, 0.16)" : colors.surfaceAlt }]}
        accessibilityLabel="Upvote"
      >
        <FigmaIcon name="arrow_upward" size={16} color={upColor} />
        <TrimText
          label={compactCount(item?.stats?.likes)}
          fontSize={10}
          letterSpacing={-0.2}
          fontFamily={up ? fonts.semiBold : fonts.medium}
          color={up ? UP_GREEN : colors.text}
        />
      </TouchableOpacity>
      {canDownvote ? (
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => onVote(item, "down")}
          style={[styles.voteDown, { backgroundColor: down ? "rgba(238, 16, 69, 0.16)" : colors.surfaceAlt }]}
          accessibilityLabel="Downvote"
        >
          <TrimText
            label={compactCount(item?.stats?.downvotes)}
            fontSize={10}
            letterSpacing={-0.05}
            fontFamily={down ? fonts.semiBold : fonts.medium}
            color={down ? DOWN_RED : colors.text}
          />
          <FigmaIcon name="arrow_downward" size={16} color={downColor} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

const CommentItem = ({ item, onReply, onLongPress, onVote, userData, appLang, canDownvote }) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const [showReplies, setShowReplies] = useState(false);
  const replies = item?.replies || [];
  const replyCount = Math.max(replies.length, item?.stats?.replies || 0);
  const translation = useCommentTranslation(item?.comment, appLang);
  // y of the action row inside the comment row (for the more button)
  const [actionsY, setActionsY] = useState(null);
  const moreOutside = !item?.isPosting && !!canDownvote;

  return (
    <TouchableOpacity
      style={styles.commentContainer}
      activeOpacity={0.9}
      onLongPress={() => onLongPress(item)}
    >
      <View style={styles.commentRow}>
        <View style={styles.commentLeft}>
          <CommentHead item={item} styles={styles} colors={colors} />
          <CommentBody item={item} styles={styles} colors={colors} translated={translation.text} />
          {item?.isPosting ? (
            <TrimText label="Posting…" fontSize={12} fontFamily={fonts.medium} color={COLORS.gray48} />
          ) : (
            <>
              <View
                collapsable={false}
                onLayout={
                  moreOutside
                    ? (e) => {
                        const y = Math.round(e.nativeEvent.layout.y);
                        setActionsY((prev) => (prev === y ? prev : y));
                      }
                    : undefined
                }
              >
                <CommentActions
                  item={item}
                  onReply={onReply}
                  onMore={onLongPress}
                  styles={styles}
                  translation={translation}
                  appLang={appLang}
                  moreOutside={moreOutside}
                />
              </View>
              {replyCount > 0 ? (
                // Figma: chat_bubble 14 @48% · "N replies" Medium 12 / −1%
                <TouchableOpacity
                  style={styles.repliesToggle}
                  onPress={() => replies.length && setShowReplies((v) => !v)}
                  activeOpacity={0.7}
                  hitSlop={6}
                >
                  <FigmaIcon name="chat_bubble_outline" size={14} color={COLORS.gray48} />
                  <TrimText
                    label={`${replyCount.toLocaleString()} ${replyCount === 1 ? "reply" : "replies"}`}
                    fontSize={12}
                    letterSpacing={-0.12}
                    fontFamily={fonts.medium}
                    color={colors.text}
                  />
                </TouchableOpacity>
              ) : null}
            </>
          )}
        </View>
        {!item?.isPosting ? (
          <VoteColumn
            item={item}
            userId={userData?._id}
            onVote={onVote}
            styles={styles}
            colors={colors}
            canDownvote={canDownvote}
          />
        ) : null}
        {moreOutside ? (
          <MoreButton
            onPress={() => onLongPress(item)}
            styles={styles}
            style={[
              styles.moreOutside,
              { top: Math.max(MORE_TOP, actionsY ?? 0), opacity: actionsY == null ? 0 : 1 },
            ]}
          />
        ) : null}
      </View>

      {showReplies && replies.length > 0 && (
        <View style={styles.repliesWrapper}>
          <View style={styles.repliesLine} />
          <View style={styles.repliesList}>
            {replies.map((reply) => (
              <ReplyItem
                key={reply?._id || reply?.id}
                item={reply}
                onReply={() => onReply?.(item)}
                onMore={onLongPress}
                appLang={appLang}
              />
            ))}
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
};

/** Figma reply (John Lemon): same head/body/actions, no vote column. */
const ReplyItem = ({ item, onReply, onMore, appLang }) => {
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const translation = useCommentTranslation(item?.comment, appLang);
  return (
    <View style={styles.commentLeft}>
      <CommentHead item={item} styles={styles} colors={colors} />
      <CommentBody item={item} styles={styles} colors={colors} translated={translation.text} />
      {item?.isPosting ? (
        <TrimText label="Posting…" fontSize={12} fontFamily={fonts.medium} color={COLORS.gray48} />
      ) : (
        <CommentActions
          item={item}
          onReply={onReply}
          onMore={onMore}
          styles={styles}
          translation={translation}
          appLang={appLang}
        />
      )}
    </View>
  );
};

const CommentModal = ({
  comments: initialComments,
  loading = false,
  onReply,
  onLike,
  userData,
  post,
  onTabChange,
  // Figma sheet header (sort · "N Comments" / current sort · close)
  count,
  onClose,
  // comments query after `?sort=` ("mostDownvoted&period=7d"); the sort
  // sheet hands the new one to onSortChange (falls back to onTabChange)
  currentSort,
  onSortChange,
  // legacy (old Most likes / Most recent tabs) — still read for the subtitle
  currentTab = null,
  onEditComment,
  onDeleteComment,
  onViewProfile,
  onSendMessage,
  onReportComment,
  onHideComment,
  onHideUserComments,
  isBottomSheet = true,
  marginBottom,
  isBottom,
  // header handle (bottom sheets); pages without a sheet hide it
  showHandle,
}) => {
  const { colors, isDark } = useTheme();
  // styles built once per theme (StyleSheet.create ran on every render)
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const [isOptionModalVisible, setIsOptionModalVisible] = useState(false);
  const [selectedComment, setSelectedComment] = useState(null);
  const [sortSheet, setSortSheet] = useState(false);
  const [headerH, setHeaderH] = useState(HEADER_HEIGHT);
  const listRef = useRef(null);
  const edge = useScrollEdgeBlur();
  const appLang = languageOf(userData?.profile?.language);
  const sortQuery =
    currentSort ??
    (currentTab === 0 ? "mostLiked" : currentTab === 1 ? "mostRecent" : "");
  const postId = post?._id;
  // live-stream comments have no post: upvote = the screen's own like,
  // no downvote there
  const canDownvote = !!postId;

  // Votes are applied here (optimistic) and kept on top of whatever list
  // the screen passes in, so a later refresh of the list can't flash the
  // old counts back.
  const voteOverrides = useRef({});
  const applyOverrides = (list) =>
    (list || []).map((c) =>
      voteOverrides.current[c?._id] ? { ...c, ...voteOverrides.current[c._id] } : c,
    );
  const [comments, setComments] = useState(() => applyOverrides(initialComments));
  // follow the parent's list in the SAME render (it was copied in an
  // effect, one frame late: the header already said "5 Comments" while the
  // list still showed "No Comments" for a frame on every open)
  const [sourceComments, setSourceComments] = useState(initialComments);
  if (sourceComments !== initialComments) {
    setSourceComments(initialComments);
    setComments(applyOverrides(initialComments));
  }

  const handlePinComment = async (comment) => {
    const commentId = comment?._id;
    if (!postId || !commentId) return;

    const newPinStatus = !comment.isPinned;

    try {
      const response = await put(`posts/${postId}/comment/${commentId}`, {
        isPinned: newPinStatus,
        comment: comment.comment,
      });

      if (response?.data?.success) {
        // Mutual exclusion: unpin all other comments if we are pinning a new one
        setComments((prev) => {
          let updatedComments = prev.map((c) => {
            if (c._id === commentId) {
              return { ...c, isPinned: newPinStatus };
            }
            if (newPinStatus && c.isPinned) {
              return { ...c, isPinned: false };
            }
            return c;
          });
          if (newPinStatus) {
            const pinned = updatedComments.find((c) => c._id === commentId);
            const remaining = updatedComments.filter((c) => c._id !== commentId);
            return [pinned, ...remaining];
          }
          return updatedComments;
        });
      }
    } catch (error) {
      console.error("Error pinning/unpinning comment:", error);
    }
  };

  /** Up / down vote (one per user; same arrow again removes it). */
  const handleVote = async (comment, dir) => {
    const uid = userData?._id;
    if (!uid || !comment?._id || comment?.isPosting) return;
    if (!postId) {
      if (dir === "up") onLike?.(comment);
      return;
    }
    const wasUp = hasLikedReaction(comment.reactions, uid);
    const wasDown = hasDownvote(comment.downReactions, uid);
    const ups = (comment.reactions || []).filter((x) => !sameId(x, uid));
    const downs = (comment.downReactions || []).filter((x) => !sameId(x, uid));
    const nowUp = dir === "up" ? !wasUp : false;
    const nowDown = dir === "down" ? !wasDown : false;
    const likes = Math.max(0, (comment.stats?.likes || 0) - (wasUp ? 1 : 0) + (nowUp ? 1 : 0));
    const downvotes = Math.max(
      0,
      (comment.stats?.downvotes || 0) - (wasDown ? 1 : 0) + (nowDown ? 1 : 0),
    );
    const patchFields = {
      reactions: nowUp ? [...ups, uid] : ups,
      downReactions: nowDown ? [...downs, uid] : downs,
      stats: { ...(comment.stats || {}), likes, downvotes },
    };
    const previous = voteOverrides.current[comment._id];
    voteOverrides.current[comment._id] = patchFields;
    setComments((prev) => prev.map((c) => (c._id === comment._id ? { ...c, ...patchFields } : c)));
    try {
      const res = await apiPost(`posts/${postId}/reaction/${comment._id}`, {
        reaction: dir === "up" ? "upvote" : "downvote",
      });
      if (!res?.data?.success && res?.data?.action == null) throw new Error("vote failed");
    } catch (e) {
      if (previous) voteOverrides.current[comment._id] = previous;
      else delete voteOverrides.current[comment._id];
      setComments((prev) => prev.map((c) => (c._id === comment._id ? { ...comment } : c)));
    }
  };

  // Scroll to top when a new comment was added (length increased)
  const prevLengthRef = useRef(initialComments?.length || 0);
  useEffect(() => {
    const prevLength = prevLengthRef.current;
    const nextLength = initialComments?.length || 0;
    prevLengthRef.current = nextLength;
    if (nextLength > prevLength && prevLength > 0) {
      setTimeout(() => {
        listRef.current?.scrollToOffset({ offset: 0, animated: true });
      }, 100);
    }
  }, [initialComments]);

  const handleLongPress = (comment) => {
    setSelectedComment(comment);
    setIsOptionModalVisible(true);
  };

  const handleCloseOptionModal = () => {
    setIsOptionModalVisible(false);
    setSelectedComment(null);
  };

  const applySort = (query) => {
    if (onSortChange) onSortChange(query);
    else onTabChange?.(query);
  };

  const total = count ?? comments.length;
  const handleVisible = showHandle ?? isBottomSheet;

  // Figma "Frame 47": pad 8/12/12/12, gap 4 — handle 24 × 4 (white 16%) ·
  // row 40: sort 40 glass · "N Comments" Medium 16 / −2% over the current
  // sort Regular 14 / −2% @64% · close 40 glass; then a 1pt white 4% line.
  const header = (
    <View
      style={[styles.sheetHeader, !handleVisible && { paddingTop: 12 }]}
      onLayout={(e) => setHeaderH(Math.round(e.nativeEvent.layout.height))}
      pointerEvents="box-none"
    >
      <HeaderProgressiveBlur visible={edge.headerVisible} />
      {handleVisible ? <View style={styles.handle} /> : null}
      <View style={styles.headerRow}>
        <GlassBackButton
          onPress={() => setSortSheet(true)}
          size={40}
          iconSize={20}
          glyph={<FigmaIcon name="swap_vert" size={20} color={COLORS.white} />}
          accessibilityLabel="Sort comments"
        />
        <View style={styles.headerTitles}>
          <CustomText
            label={`${total.toLocaleString()} Comment${total === 1 ? "" : "s"}`}
            fontSize={16}
            letterSpacing={-0.32}
            fontFamily={fonts.medium}
            color={colors.text}
            numberOfLines={1}
          />
          <CustomText
            label={commentSortLabel(sortQuery)}
            fontSize={14}
            letterSpacing={-0.28}
            color={GRAY_COLOR}
            numberOfLines={1}
            containerStyle={{ marginTop: -2.5 }}
          />
        </View>
        {onClose ? (
          <GlassBackButton
            onPress={onClose}
            size={40}
            iconSize={20}
            glyph={<FigmaIcon name="close" size={20} color={COLORS.white} />}
            accessibilityLabel="Close"
          />
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>
      <View style={styles.headerLine} />
    </View>
  );

  const renderItem = ({ item }) => (
    <CommentItem
      item={item}
      onReply={onReply}
      onLongPress={handleLongPress}
      onVote={handleVote}
      userData={userData}
      appLang={appLang}
      canDownvote={canDownvote}
    />
  );
  const listEmpty = loading ? (
    <View>
      {[1, 2, 3, 4, 5].map((i) => (
        <CommentSkeleton key={i} />
      ))}
    </View>
  ) : (
    <EmptyState icon="forum" title="No Comments" subtitle="Be the first to comment." />
  );

  return (
    <View style={[styles.container, isBottomSheet && { flex: 1 }, { marginBottom: marginBottom }]}>
      {/* Comments List — scrolls under the floating header (sheet) */}
      {isBottomSheet ? (
        <BottomSheetFlatList
          ref={listRef}
          data={comments}
          keyExtractor={(item) => item._id || item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          {...edge.scrollProps()}
          scrollEventThrottle={16}
          contentContainerStyle={[
            styles.listContent,
            { paddingTop: headerH, paddingBottom: isBottom ? 550 : 30 },
          ]}
          ListEmptyComponent={listEmpty}
        />
      ) : (
        <>
          {header}
          <FlashList
            ref={listRef}
            data={comments}
            keyExtractor={(item) => item._id || item.id}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: isBottom ? 600 : 30 },
            ]}
            ListEmptyComponent={listEmpty}
          />
        </>
      )}
      {isBottomSheet ? <View style={styles.floatingHeader} pointerEvents="box-none">{header}</View> : null}

      <CommentSortSheet
        visible={sortSheet}
        onDismiss={() => setSortSheet(false)}
        value={sortQuery}
        onApply={applySort}
      />

      {/* Comment Options Modal */}
      <CommentOption
        isVisible={isOptionModalVisible}
        onClose={handleCloseOptionModal}
        displayName={commentDisplayName(selectedComment?.user)}
        username={selectedComment?.user?.username || "username"}
        userImage={selectedComment?.user?.profile?.avatar || null}
        profileColor={selectedComment?.user?.profile?.profileColor}
        commentText={selectedComment?.comment || ""}
        isVerified={
          selectedComment?.user?.profile?.isVerified ??
          selectedComment?.user?.isVerified
        }
        accountType={selectedComment?.user?.accountType}
        userData={userData}
        commentUserId={selectedComment?.user?._id}
        isPinned={selectedComment?.isPinned}
        onPinComment={() => {
          handleCloseOptionModal();
          handlePinComment(selectedComment);
        }}
        onReply={() => {
          handleCloseOptionModal();
          onReply && onReply(selectedComment);
        }}
        onViewProfile={() => {
          handleCloseOptionModal();
          onViewProfile && onViewProfile(selectedComment?.user);
        }}
        onSendMessage={() => {
          handleCloseOptionModal();
          onSendMessage && onSendMessage(selectedComment?.user);
        }}
        onHideComment={() => {
          handleCloseOptionModal();
          onHideComment && onHideComment(selectedComment);
        }}
        onHideUserComments={() => {
          handleCloseOptionModal();
          onHideUserComments && onHideUserComments(selectedComment?.user);
        }}
        onRemoveFriend={() => {
          console.log("Remove friend");
          handleCloseOptionModal();
        }}
        onReportComment={() => {
          handleCloseOptionModal();
          onReportComment && onReportComment(selectedComment);
        }}
        onEditComment={() => {
          handleCloseOptionModal();
          onEditComment && onEditComment(selectedComment);
        }}
        onWhoCanInteract={() => {
          console.log("Who can interact");
          handleCloseOptionModal();
        }}
        onDeleteComment={() => {
          handleCloseOptionModal();
          onDeleteComment && onDeleteComment(selectedComment);
        }}
      />
    </View>
  );
};

export default CommentModal;

const createStyles = (colors, isDark) => StyleSheet.create({
  container: {
    backgroundColor: colors.background,
  },
  // Figma Frame 47 (pad 8 / 12 / 12 / 12, gap 4)
  sheetHeader: {
    paddingTop: 8,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  floatingHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  handle: {
    alignSelf: "center",
    width: 24,
    height: 4,
    borderRadius: 100,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    marginBottom: 4,
  },
  headerRow: {
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerTitles: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerLine: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: -1,
    height: 1,
    backgroundColor: isDark ? "rgba(255, 255, 255, 0.04)" : colors.surfaceAlt,
  },
  listContent: {
    paddingHorizontal: 16, // Figma comment pad 12/16
  },
  // Figma "Frame 9": pad 12 (top / bottom), comment → its replies 12
  commentContainer: {
    paddingVertical: 12,
  },
  commentRow: {
    flexDirection: "row",
    gap: 12,
  },
  // left column: head · text · actions · replies, 12 apart
  commentLeft: {
    flex: 1,
    gap: 12,
  },
  headBlock: {
    gap: 4,
  },
  nameRow: {
    height: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  avatar: {
    height: 16,
    width: 16,
    borderRadius: 100,
    backgroundColor: colors.surfaceAlt,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 100,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
  },
  usernameChip: {
    height: 16,
    paddingHorizontal: 6,
    borderRadius: 100,
    justifyContent: "center",
    backgroundColor: isDark ? "rgba(255, 255, 255, 0.04)" : colors.surfaceAlt,
  },
  byAuthor: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  jobRow: {
    height: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  companyLogo: {
    width: 12,
    height: 12,
    borderRadius: 2,
  },
  lottie: {
    width: 40,
    height: 40,
  },
  attachmentRow: {
    flexDirection: "row",
  },
  // Figma 120 frame, 1pt inside stroke + pad 4 → image 112 at 4 (RN
  // padding sits inside the border: 3)
  attachmentFrame: {
    width: 120,
    height: 120,
    padding: 3,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  attachmentImage: {
    width: 112,
    height: 112,
    borderRadius: 12,
  },
  actionRow: {
    minHeight: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  actionLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  translateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  moreBtn: {
    width: 14,
    height: 14,
  },
  // right edge of the text column: vote column 36 + gap 12
  moreOutside: {
    position: "absolute",
    right: 48,
  },
  repliesToggle: {
    height: 14,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
  },
  // Figma "Frame 17": 36 wide, gap 4
  voteCol: {
    width: 36,
    gap: 4,
  },
  voteUp: {
    height: 39,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderTopLeftRadius: 100,
    borderTopRightRadius: 100,
    borderBottomLeftRadius: 8,
    borderBottomRightRadius: 8,
    alignItems: "center",
    justifyContent: "space-between",
  },
  voteDown: {
    height: 39,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomLeftRadius: 100,
    borderBottomRightRadius: 100,
    alignItems: "center",
    justifyContent: "space-between",
  },
  // Figma replies: pad L8 · 2pt white 4% line · 12 · reply column
  repliesWrapper: {
    marginTop: 12,
    flexDirection: "row",
    paddingLeft: 8,
    gap: 12,
  },
  repliesLine: {
    width: 2,
    backgroundColor: isDark ? "rgba(255, 255, 255, 0.04)" : colors.surfaceAlt,
  },
  repliesList: {
    flex: 1,
    gap: 24,
  },
});
