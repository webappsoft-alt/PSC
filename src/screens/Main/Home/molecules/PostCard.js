import PscSpinner from "../../../../components/PscSpinner";
import { BlurView } from "@react-native-community/blur";
import {
  RichCaptionText,
  renderRichText,
  stripRichMarkers,
} from "../../../../components/RichCaption";
import { StackActions, useNavigation } from "@react-navigation/native";
import { getPalette } from "@somesoap/react-native-image-palette";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  Image,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { getVideoThumbnail } from "../../../../utils/mediaCache";
import {
  Gesture,
  GestureDetector,
  ScrollView,
} from "react-native-gesture-handler";
import Video from "react-native-video";
import { useDispatch, useSelector, useStore } from "react-redux";
import {
  setPlaying,
  setVideoMuted,
} from "../../../../store/reducer/playerSlice";
import fonts from "../../../../assets/fonts";
import { Images } from "../../../../assets/images";
import Blur from "../../../../components/Blur";
import CustomButton from "../../../../components/CustomButton";
import CustomText from "../../../../components/CustomText";
import Icons from "../../../../components/Icons";
import ImageFast from "../../../../components/ImageFast";
import MediaBottomBlur from "../../../../components/MediaBottomBlur";
import ExpandingDots from "../../../../components/ExpandingDots";
import DissolveOverlay from "../../../../components/DissolveOverlay";
import AnimatedNumber from "../../../../components/AnimatedNumber";
import { ensureContrast } from "../../../../utils/contrastColor";
import { openPagerTab, useTabBarActions } from "../../../../navigation/TabStack";
import { isPagerMoving } from "../../../../utils/pagerFocus";
import { useTheme } from "../../../../contexts/ThemeContext";
import { del, get, post } from "../../../../services/ApiRequest";
import { setUserData } from "../../../../store/reducer/usersSlice";
import { COLORS } from "../../../../utils/COLORS";
import { ToastMessage } from "../../../../utils/ToastMessage";
import CreatorSummary from "./CreatorSummary";
import EditModal from "./EditModal";
import RepostModal from "./RepostModal";
import ShareModal from "./ShareModal";
import SummaryMore from "./SummaryMore";
import ViewerModal from "./ViewerModal";
import TaggedSheet, { FollowSheet } from "./TaggedSheet";
import {
  measureImageBands,
  registerNavMedia,
  unregisterNavMedia,
} from "../../../../utils/navTone";
import Svg, { Path } from "react-native-svg";
import VotingComponent from "./VotingComponent";
import PollPostBlock from "../../../../components/Poll/PollPostBlock";
import { isPollPost } from "../../../../components/Poll/pollUtils";
import Text from "../../../../components/ScaledText";
import {
  activeSubtitleText,
  buildSubtitleLines,
  captionWords,
  linesFromTranslation,
} from "../../../../utils/subtitles";
import UserBadge from "../../../../components/UserBadge";
import QuotedPostCard from "../../../../components/QuotedPostCard";
import {
  isPostEditable,
  useFeedLanguage,
  usePostTranslation,
  useSubtitleTranslation,
} from "../../../../utils/feedLanguage";

// Figma Detail fullscreen icon: 24 frame, 14×14 four-corner vector at 5,5,
// white, bold rounded corners
const FullscreenCorners = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path
      d="M5 9.5V5h4.5M14.5 5H19v4.5M19 14.5V19h-4.5M9.5 19H5v-4.5"
      stroke="#FFFFFF"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

// Figma action bar — upvoted state
const UPVOTE_GREEN = "#37B874";


// The ambient glow (blurred copy of the media + a BlurView, and a SECOND
// video decoder on the playing video post) sits exactly behind the media,
// same size and radius, and the media is always "cover" — it was never
// visible (shadowOpacity 0), yet every on-screen post paid a live blur pass
// and the active video post decoded twice: the main source of the phone
// heating up on the Home feed. Off; flip to true only together with a
// visible glow design.
const SHOW_AMBIENT_GLOW = false;

// Per-process caches so a post that scrolls out of the list window and back
// (or shows in the feed AND the profile / detail) pays its native media work
// once: subtitles-job answer, dominant colour (thumbnails: utils/mediaCache).
const subtitlePollCache = new Map(); // postId → captions data | "empty"
const paletteCache = new Map(); // image uri → vibrant hex | Promise

const PostCard = ({
  isChange,
  item,
  onCommentPress,
  isDetail,
  onSwipeRight,
  onSwipeLeft,
  onVoteUpdate,
  displayName = "Display Name",
  username = "username",
  description: rawDescription = "",
  images = [],
  hashtags = [],
  showFollowButton = true,
  onClickRepostedFrom,
  commentsCount = 0,
  repostsCount = 0,
  savedCount = 0,
  stats = {},
  timeAgo = "Just now",
  upvotes = [],
  isBack,
  downvotes = [],
  showHeader = true,
  isView = false,
  profileColor,
  // number of posts in this post's topic (feed "find 2.8k other posts about it.")
  topicPostsCount,

  formatCount = (count) => {
    if (!count || count === 0) return "0";
    if (count < 1000) return count.toString();
    if (count < 1000000) return `${(count / 1000).toFixed(1)}k`;
    return `${(count / 1000000).toFixed(1)}M`;
  },
  onDeletePress,
  onHidePost,
  onHideUserPosts,
  shouldPlay = true,
}) => {
  const navigation = useNavigation();
  // client (Dec 7): captions show in the feed language picked with the
  // header globe — posts are translated once their 15-minute edit window
  // is over; null keeps the post as written
  const feedLang = useFeedLanguage();
  const translatedDescription = usePostTranslation(item, feedLang);
  const description = translatedDescription
    ? typeof rawDescription === "string"
      ? translatedDescription[0] || rawDescription
      : translatedDescription
    : rawDescription;
  const scrollViewRef = useRef(null);
  // media carousel position → expanding pagination dots
  const mediaScrollX = useRef(new Animated.Value(0)).current;
  const dispatch = useDispatch();
  // Perf: every mounted card used to subscribe to the WHOLE userData object
  // — each getProfile() (every feed focus / minute refresh) replaced it and
  // re-rendered every card in the list window. Subscribe only to the few
  // primitives the card renders; handlers read the live object from the
  // store when they run.
  const store = useStore();
  const getUserData = useCallback(() => store.getState()?.users?.userData, [store]);
  const myId = useSelector((state) => state.users.userData?._id);
  const myAvatar = useSelector((state) => state.users.userData?.profile?.avatar);
  const myProfileColor = useSelector(
    (state) => state.users.userData?.profile?.profileColor,
  );
  const authorId = item?.author?._id;
  // null while the profile's following list isn't loaded yet
  const followingHasAuthor = useSelector((state) => {
    const following = state.users.userData?.stats?.following;
    if (!Array.isArray(following)) return null;
    return following.includes(authorId);
  });
  const { colors, themeMode } = useTheme();
  // built once per theme, not on every render of every post (the sheet is large)
  const styles = useMemo(() => createStyles(colors, themeMode), [colors, themeMode]);

  // Safely get the pager scroll control — PostCard may render outside the PagerView context
  const tabBarCtx = useTabBarActions();
  const setPagerScrollEnabled = tabBarCtx?.setPagerScrollEnabled;

  const isOwner = !!authorId && authorId === myId;
  // rows under the action bar (Figma Frame 9 8100:2472)
  const hasReactedRow = upvotes?.length > 0 && item?.friendLikes?.length > 0;
  const hasTopComment = !isDetail && !!item?.topComment?.author?.firstName;
  // PSC special-edition election polls open the election page (general map)
  // and SI topic posts open their topic hub
  const openPostDetail = () =>
    item?.poll?.election?._id
      ? navigation.navigate("ElectionDetail", {
          electionId: item.poll.election._id,
        })
      : item?.kind === "topic" && item?.topicId
      ? navigation.navigate("TopicDetail", { topicId: item.topicId })
      : navigation.navigate("DetailPage", { item: item });

  // Animation values for swipe
  const translateX = useRef(new Animated.Value(0)).current;
  const screenWidth = Dimensions.get("window").width;
  const mediaCarouselGestureActive = useRef(false);
  // A swipe that starts at the left screen edge belongs to the pager (it
  // opens the camera, page 0), like the edge swipe of Instagram / iOS back:
  // the card's own swipe (right = comments, left = share) starts anywhere
  // else on the card. Before, every touch on a post locked the pager, so on
  // a post the camera could not be reached at all and the swipe opened the
  // comments instead (client recording, Dec 11).
  const EDGE_ZONE = 44;

  const [bgColor, setBgColor] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showViewerModal, setShowViewerModal] = useState(false);
  const [showRepostModal, setShowRepostModal] = useState(false);
  const [showCreatorSummary, setShowCreatorSummary] = useState(false);
  const [showSummaryMore, setShowSummaryMore] = useState(false);
  const [showTagged, setShowTagged] = useState(false);
  const [showFollowSheet, setShowFollowSheet] = useState(false);
  // the sheets are mounted the first time any of them is asked for, then
  // stay mounted (their close animations need them)
  const anySheetWanted =
    showModal ||
    showShareModal ||
    showViewerModal ||
    showRepostModal ||
    showCreatorSummary ||
    showSummaryMore ||
    showTagged ||
    showFollowSheet;
  const [sheetsMounted, setSheetsMounted] = useState(false);
  if (anySheetWanted && !sheetsMounted) setSheetsMounted(true);
  const taggedSponsors = Array.isArray(item?.sponsors) ? item.sponsors : [];
  // "In collaboration with" on Publish A Post is saved as `mentions`; the feed
  // API returns them populated as `mentionBy`.
  const taggedCollaborators = Array.isArray(item?.mentionBy)
    ? item.mentionBy
    : [];
  const taggedPeople = useMemo(() => {
    const seen = new Set();
    return [...taggedSponsors, ...taggedCollaborators].filter((u) => {
      const id = String(u?._id || "");
      if (!id || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.sponsors, item?.mentionBy]);
  // Follow sheet (Figma "Follow-Button"): everyone tagged on the post except
  // the author, who is listed under CREATOR
  const followCollaborators = useMemo(
    () =>
      taggedPeople.filter(
        (u) => String(u?._id) !== String(item?.author?._id),
      ),
    [taggedPeople, item?.author?._id],
  );
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [currentDescIndex, setCurrentDescIndex] = useState(0);
  // carousel position for the corner-radius effect: only the page the
  // finger is between and whether it's mid-swipe (a state update on every
  // scroll frame re-rendered this whole card ~60×/s while swiping)
  const [carouselPos, setCarouselPos] = useState({ floor: 0, scrolling: false });
  const [isTruncated, setIsTruncated] = useState(false);
  // Client: the caption container must hug its content — each description
  // page is measured and the pager takes the current page's height.
  const [descPageHeights, setDescPageHeights] = useState({});
  const onDescPageLayout = useCallback((index, e) => {
    const h = e?.nativeEvent?.layout?.height;
    if (!h) return;
    setDescPageHeights((prev) =>
      prev[index] === h ? prev : { ...prev, [index]: h },
    );
  }, []);

  // console.log("item?.author--",item?.author);

  const imageRefs = useRef([]);


  const [videoReady, setVideoReady] = useState({});
  const [bgVideoReady, setBgVideoReady] = useState({});

  // Live captions — same flow as Viral's ShortCard: while this post's video
  // is the one playing and it has no captions yet, poll the backend every
  // 2s (which also bumps the Whisper job to the front of the queue) and
  // show the captions the moment the job finishes.
  const [liveCaptions, setLiveCaptions] = useState(null);

  // Detail (Figma): avatar stack of the first 3 viewers (GET posts/:id/views)
  const [viewerAvatars, setViewerAvatars] = useState([]);
  useEffect(() => {
    if (!isDetail || !item?._id) return undefined;
    let alive = true;
    get(`posts/${item._id}/views`)
      .then((res) => {
        const list = res?.data?.data?.viewers || res?.data?.viewers || [];
        if (alive && Array.isArray(list)) setViewerAvatars(list.slice(0, 3));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isDetail, item?._id]);
  const postHasVideo =
    !!item?.video ||
    (Array.isArray(item?.images) &&
      item.images.some((u) =>
        /\.(mp4|mov|avi|mkv|webm|m4v)(\?.*)?$/i.test(String(u || "")),
      ));
  const postHasCaptions =
    (Array.isArray(item?.subtitles) && item.subtitles.length > 0) ||
    !!String(item?.subtitlesText || "").trim();
  useEffect(() => {
    const postId = item?._id;
    if (!postId || !shouldPlay || !postHasVideo || postHasCaptions) return;
    if (item?.subtitlesStatus === "empty") return;
    if (liveCaptions) return;
    // already answered for this post while another card / an earlier mount
    // was polling: use it, don't start another poller
    const known = subtitlePollCache.get(postId);
    if (known === "empty") return;
    if (known && typeof known === "object") {
      setLiveCaptions(known);
      return;
    }

    // Perf: this polled every 2s for up to 12 minutes per playing video
    // (each call = NetInfo + storage + HTTP). The first calls still bump the
    // Whisper job; after that the interval backs off and the poll stops
    // after ~3 minutes (a post without captions by then is left alone).
    let cancelled = false;
    let attempts = 0;
    let timer = null;
    const delayFor = (n) => (n < 5 ? 2000 : n < 15 ? 4000 : 8000);
    const MAX_ATTEMPTS = 40;
    const schedule = () => {
      if (cancelled || attempts >= MAX_ATTEMPTS) return;
      timer = setTimeout(poll, delayFor(attempts));
    };
    const poll = async () => {
      attempts += 1;
      try {
        const res = await get(`posts/${postId}/subtitles`);
        const data = res?.data?.data;
        if (cancelled) return;
        if (data) {
          const ready =
            (Array.isArray(data.subtitles) && data.subtitles.length > 0) ||
            !!String(data.subtitlesText || "").trim();
          if (ready) {
            subtitlePollCache.set(postId, data);
            setLiveCaptions(data);
            return;
          }
          if (data.subtitlesStatus === "empty") {
            subtitlePollCache.set(postId, "empty");
            return;
          }
        }
      } catch (e) {
        /* job may still be running — keep waiting */
      }
      schedule();
    };
    poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?._id, shouldPlay, postHasVideo, postHasCaptions, liveCaptions]);
  const [generatedThumbnails, setGeneratedThumbnails] = useState({});

  const processedThumbnails = useRef(new Set());

  useEffect(() => {
    let alive = true;
    const generateThumbs = async () => {
      for (let i = 0; i < images.length; i++) {
        const uri = images[i];
        if (
          isVideoUrl(uri) &&
          !item.thumbnail &&
          !generatedThumbnails[i] &&
          !processedThumbnails.current.has(i)
        ) {
          processedThumbnails.current.add(i);
          try {
            // one native decode per video uri for the whole app session
            // (every remount of the card used to decode the file again)
            const path = await getVideoThumbnail(uri, 1000);
            if (!alive) return;
            setGeneratedThumbnails((prev) =>
              prev[i] === path ? prev : { ...prev, [i]: path },
            );
          } catch (error) {
            console.log("Error generating thumbnail for index", i, error);
            // Optionally remove from processed if we want to retry
            processedThumbnails.current.delete(i);
          }
        }
      }
    };

    if (images.length > 0) {
      generateThumbs();
    }
    return () => {
      alive = false;
    };
  }, [images, item.thumbnail]);

  const isFollowingUser = useMemo(() => {
    if (!authorId) return false;

    // Use Redux as the primary source of truth for global sync across all cards
    // Once userData.stats.following is populated, we trust it exclusively
    if (followingHasAuthor !== null) return followingHasAuthor;

    // Fallback to static post metadata only if Redux data isn't loaded yet
    return item?.author?.stats?.followers?.includes(myId) || false;
  }, [followingHasAuthor, authorId, item?.author?.stats?.followers, myId]);

  const handleFollowPress = async () => {
    const userId = item?.author?._id;
    if (!userId || isOwner) return;

    const currentlyFollowing = isFollowingUser;
    const userData = getUserData();
    try {
      setShowSummaryMore(false);

      const updatedFollowing = currentlyFollowing
        ? (userData?.stats?.following || []).filter((id) => id !== userId)
        : [...(userData?.stats?.following || []), userId];

      dispatch(
        setUserData({
          ...userData,
          stats: {
            ...userData.stats,
            following: updatedFollowing,
          },
        }),
      );

      const authorName = item?.author?.firstName || "User";
      if (currentlyFollowing) {
        const res = await del(`relationships/unfollow/${userId}`);
        console.log("follow----", res.data);

        ToastMessage(`Unfollowed ${authorName}`);
      } else {
        const res = await post(`relationships/follow/${userId}`);
        console.log("unfollow----", res.data);

        ToastMessage(`You are now following ${authorName}`, "success");
      }
    } catch (error) {
      console.log("Error following/unfollowing:", error);
      // Revert Redux on error
      dispatch(setUserData(userData));
    }
  };

  const handleCreatorSummaryMore = () => {
    setShowCreatorSummary(false);
    setTimeout(() => {
      setShowSummaryMore(true);
    }, 800);
  };

  const handleViewProfile = () => {
    setShowSummaryMore(false);
    navigation.navigate("UserProfile", { userId: item?.author?._id });
  };

  // Add state for video progress - track current time and duration by index
  const [videoProgress, setVideoProgress] = useState({});

  // Vote state management
  const [localUpvotes, setLocalUpvotes] = useState(upvotes);
  const [localDownvotes, setLocalDownvotes] = useState(downvotes);
  const [isVoting, setIsVoting] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [localSaves, setLocalSaves] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (item?.saved && myId) {
      const saved = item.saved.some(
        (savedItem) =>
          savedItem === myId ||
          savedItem.userId === myId ||
          savedItem._id === myId,
      );
      setIsSaved(saved);
    }
  }, [item?.saved, myId]);

  useEffect(() => {
    setLocalSaves(savedCount);
  }, [savedCount]);

  // Update local state when props change
  useEffect(() => {
    setLocalUpvotes(upvotes);
    setLocalDownvotes(downvotes);
  }, [upvotes, downvotes]);

  // Check if current user has upvoted
  const hasUpvoted = useCallback(() => {
    return localUpvotes.some((vote) => vote.userId === myId);
  }, [localUpvotes, myId]);

  // Check if current user has downvoted
  const hasDownvoted = useCallback(() => {
    return localDownvotes.some((vote) => vote.userId === myId);
  }, [localDownvotes, myId]);

  // Handle upvote/downvote API call
  const handleVote = useCallback(
    async (reactionType) => {
      if (isVoting || !item?._id) return;

      setIsVoting(true);
      const isUpvote = reactionType === "upvote";
      const currentlyUpvoted = hasUpvoted();
      const currentlyDownvoted = hasDownvoted();

      // Optimistic UI update
      if (isUpvote) {
        if (currentlyUpvoted) {
          // Remove upvote
          setLocalUpvotes((prev) =>
            prev.filter((vote) => vote.userId !== myId),
          );
        } else {
          setLocalUpvotes((prev) => [
            ...prev,
            { userId: myId, reaction: "upvote" },
          ]);
          if (currentlyDownvoted) {
            setLocalDownvotes((prev) =>
              prev.filter((vote) => vote.userId !== myId),
            );
          }
        }
      } else {
        if (currentlyDownvoted) {
          // Remove downvote
          setLocalDownvotes((prev) =>
            prev.filter((vote) => vote.userId !== myId),
          );
        } else {
          // Add downvote and remove upvote if exists
          setLocalDownvotes((prev) => [
            ...prev,
            { userId: myId, reaction: "downvote" },
          ]);
          if (currentlyUpvoted) {
            setLocalUpvotes((prev) =>
              prev.filter((vote) => vote.userId !== myId),
            );
          }
        }
      }

      try {
        const response = await post(`posts/${item._id}/reaction`, {
          reaction: reactionType,
        });

        if (response?.data?.success) {
          // Refresh posts to get updated data
          if (onVoteUpdate) {
            onVoteUpdate();
          }
        } else {
          // Revert optimistic update on failure
          setLocalUpvotes(upvotes);
          setLocalDownvotes(downvotes);
          ToastMessage("Failed to update vote", "error");
        }
      } catch (error) {
        console.error("Error voting:", error);
        // Revert optimistic update on error
        setLocalUpvotes(upvotes);
        setLocalDownvotes(downvotes);
        ToastMessage("Failed to update vote", "error");
      } finally {
        setIsVoting(false);
      }
    },
    [
      isVoting,
      item,
      hasUpvoted,
      hasDownvoted,
      myId,
      upvotes,
      downvotes,
      onVoteUpdate,
    ],
  );

  const handleSaveToggle = async () => {
    if (isSaving || !item?._id) return;
    setIsSaving(true);
    const newSavedState = !isSaved;
    const newSaveCount = newSavedState ? localSaves + 1 : localSaves - 1;
    setIsSaved(newSavedState);
    setLocalSaves(newSaveCount);

    try {
      if (newSavedState) {
        await post("saved", { postId: item._id });
      } else {
        await del(`saved/${item._id}`);
      }
    } catch (error) {
      setIsSaved(!newSavedState);
      setLocalSaves(localSaves);
      ToastMessage("Failed to update save status", "error");
    } finally {
      setIsSaving(false);
    }
  };

  // Refs for video components
  const videoRefs = useRef([]);

  // Calculate image height based on aspect ratio
  // Figma: feed media 367 wide (4px gutters) r8; Post Detail media 359 wide
  // (8px gutters) r16.
  const MEDIA_INSET = isDetail ? 16 : 8;
  const MEDIA_RADIUS = isDetail ? 16 : 8;

  const getImageHeight = () => {
    // Figma: media 367×489 @ 375 frame → width = screen - 8, default 3:4 portrait
    const mediaWidth = screenWidth - MEDIA_INSET;
    const sizeString = item?.size || "3:4 ratio";
    const aspectRatio = sizeString.replace(" ratio", "").trim();

    switch (aspectRatio) {
      case "16:9":
        return mediaWidth * (9 / 16);
      case "4:3":
        return mediaWidth * (3 / 4);
      case "3:4":
        return mediaWidth * (4 / 3);
      case "1:1":
        return mediaWidth;
      default:
        return mediaWidth * (4 / 3);
    }
  };

  // Helper function to detect if URL is a video
  const isVideoUrl = (url) => {
    if (!url) return false;
    return url.match(/\.(mp4|mov|avi|mkv|webm|flv|wmv|m4v)(\?.*)?$/i);
  };

  // Helper function to format time in MM:SS format
  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  // Handle video progress updates
  // Perf: onProgress fires ~4×/s and every call re-rendered this whole card.
  // Without captions only the "m:ss" pill reads the time, so a re-render is
  // needed only when the displayed second changes (1×/s). With captions the
  // pill follows the spoken word, so the full rate is kept.
  const captionsLiveRef = useRef(false);
  captionsLiveRef.current = postHasCaptions || !!liveCaptions;
  const lastProgressSecRef = useRef({});
  const handleVideoProgress = useCallback((index, data) => {
    const currentTime = data.currentTime;
    const duration = data.seekableDuration || data.playableDuration;
    if (!captionsLiveRef.current) {
      const sec = Math.floor(currentTime || 0);
      const last = lastProgressSecRef.current[index];
      if (last && last.sec === sec && last.duration === duration) return;
      lastProgressSecRef.current[index] = { sec, duration };
    }
    setVideoProgress((prev) => ({
      ...prev,
      [index]: { currentTime, duration },
    }));
  }, []);

  // "@Name" mentions picked in the publish form (post.textMentions): the
  // whole name in SemiBold, without "@", tap → that profile
  const openMentioned = (userId) => {
    if (!userId) return;
    if (String(userId) === String(myId)) {
      navigation.dispatch(StackActions.popTo("TabStack"));
      openPagerTab("Profile");
      return;
    }
    navigation.navigate("UserProfile", { userId });
  };
  // caption effects (*bold* _italic_ ~strike~ __underline__ ==highlight==
  // ^circle^ #tag @user) — components/RichCaption
  const richOpts = {
    textStyle: { fontSize: 14, letterSpacing: -0.14, fontFamily: fonts.regular, color: COLORS.gray64 },
    color: colors.text,
    onHashtag: (tag) => navigation.navigate("PostFilter", { hashtag: tag }),
  };
  const renderWords = (text, keyPrefix = "") =>
    renderRichText(text, richOpts, `w${keyPrefix}`);
  const renderFormattedText = (text) => {
    if (!text) return "";
    const tagged = (item?.textMentions || item?.parentPost?.textMentions || []).filter(
      (m) => m?.name && m?.user,
    );
    if (tagged.length) {
      const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const byName = new Map(tagged.map((m) => [m.name, m]));
      const names = [...byName.keys()].sort((a, b) => b.length - a.length);
      const re = new RegExp(`@(${names.map(esc).join("|")})`, "g");
      const out = [];
      let last = 0;
      let m;
      while ((m = re.exec(text)) !== null) {
        if (m.index > last) out.push(...renderWords(text.slice(last, m.index), `t${last}-`));
        const who = byName.get(m[1]);
        out.push(
          <Text
            key={`m${m.index}`}
            suppressHighlighting
            onPress={() => openMentioned(who?.user?._id || who?.user)}
            style={{ color: colors.text, fontFamily: fonts.semiBold }}
          >
            {m[1]}
          </Text>,
        );
        last = m.index + m[0].length;
      }
      if (last < text.length) out.push(...renderWords(text.slice(last), `t${last}-`));
      return out;
    }
    return renderWords(text);
  };

  // Get dynamic border radius for each image based on scroll position
  const getBorderRadiusStyle = (index) => {
    const isScrolling = carouselPos.scrolling;
    const scrollProgress = isScrolling ? carouselPos.floor + 0.5 : carouselPos.floor;

    if (!isScrolling) {
      // Fully snapped - all corners have radius
      return {
        borderTopLeftRadius: MEDIA_RADIUS,
        borderTopRightRadius: MEDIA_RADIUS,
        borderBottomLeftRadius: MEDIA_RADIUS,
        borderBottomRightRadius: MEDIA_RADIUS,
      };
    }

    // During swipe
    if (index === Math.floor(scrollProgress)) {
      // Current/left image - remove right corners radius
      return {
        borderTopLeftRadius: MEDIA_RADIUS,
        borderTopRightRadius: 0,
        borderBottomLeftRadius: MEDIA_RADIUS,
        borderBottomRightRadius: 0,
      };
    } else if (index === Math.ceil(scrollProgress)) {
      // Next/right image - remove left corners radius
      return {
        borderTopLeftRadius: 0,
        borderTopRightRadius: MEDIA_RADIUS,
        borderBottomLeftRadius: 0,
        borderBottomRightRadius: MEDIA_RADIUS,
      };
    }

    // Default - full radius for images not involved in current swipe
    return {
      borderTopLeftRadius: MEDIA_RADIUS,
      borderTopRightRadius: MEDIA_RADIUS,
      borderBottomLeftRadius: MEDIA_RADIUS,
      borderBottomRightRadius: MEDIA_RADIUS,
    };
  };

  // Handle scroll and update current index
  const handleScroll = (event) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const cardWidth = screenWidth - MEDIA_INSET;
    const progress = contentOffsetX / cardWidth;
    const floor = Math.max(0, Math.floor(progress));
    const scrolling = Math.abs(progress - Math.round(progress)) > 0.01;
    setCarouselPos((prev) =>
      prev.floor === floor && prev.scrolling === scrolling
        ? prev
        : { floor, scrolling },
    );
    const index = Math.round(progress);
    setCurrentImageIndex((prev) => (prev === index ? prev : index));
  };

  const handleDescScroll = (event) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / (screenWidth - 16));
    setCurrentDescIndex(index);
  };

  // Client rule: while a radio is playing, feed videos are muted (one sound
  // at a time). Unmuting a video then pauses the radio.
  const radioPlaying = useSelector(
    (state) => !!(state.player.showRadioPlayer && state.player.isPlaying),
  );
  // Viral / Instagram: one app-wide mute state for every post video (not one
  // per post) — seeded on launch from the phone volume and lifted by the
  // hardware volume-up button (useVolumeButtonUnmute)
  const videoMuted = useSelector((state) => !!state.player.videoMuted);
  const isVideoMuted = () => radioPlaying || videoMuted;

  // Toggle mute for the current video (all videos share it)
  const toggleMute = useCallback(() => {
    const currentUri = images[currentImageIndex];
    if (!isVideoUrl(currentUri)) return;
    if (radioPlaying) {
      // muted because of the radio → unmute = pause the radio, sound on
      dispatch(setPlaying(false));
      dispatch(setVideoMuted(false));
      return;
    }
    dispatch(setVideoMuted(!videoMuted));
  }, [currentImageIndex, images, radioPlaying, videoMuted, dispatch]);

  // Get mute state for current video
  const isCurrentVideoMuted = () => isVideoMuted();

  // Handle video press to open fullscreen
  const handleVideoPress = useCallback((index) => {
    const videoRef = videoRefs.current[index];
    if (videoRef) {
      videoRef.presentFullscreenPlayer();
    }
  }, []);

  const handleFullScreenPress = useCallback(() => {
    if (isVideoUrl(images[currentImageIndex])) {
      handleVideoPress(currentImageIndex);
    } else {
      const imageRef = imageRefs.current[currentImageIndex];
      if (imageRef) {
        imageRef.showModal();
      }
    }
  }, [images, currentImageIndex, handleVideoPress]);

  // Initialize video refs array
  useEffect(() => {
    videoRefs.current = videoRefs.current.slice(0, images.length);
  }, [images]);

  const completeHorizontalSwipe = useCallback(
    (dx, vx = 0) => {
      const threshold = screenWidth * 0.35;
      // a quick flick counts too (not only a drag past 35%)
      const flick = Math.abs(vx) > 900 && Math.abs(dx) > 40;

      if (dx > threshold || (flick && dx > 0)) {
        Animated.spring(translateX, {
          toValue: screenWidth,
          useNativeDriver: true,
          tension: 50,
          friction: 7,
        }).start(() => {
          translateX.setValue(0);
          // the pager moved during this swipe (it went to the camera): one
          // gesture, one action — no post detail underneath the camera
          if (isPagerMoving(600)) return;
          if (onSwipeRight) {
            onSwipeRight();
          } else if (onCommentPress) {
            onCommentPress();
          }
        });
      } else if (dx < -threshold || (flick && dx < 0)) {
        Animated.spring(translateX, {
          toValue: -screenWidth,
          useNativeDriver: true,
          tension: 50,
          friction: 7,
        }).start(() => {
          translateX.setValue(0);
          if (isPagerMoving(600)) return;
          if (onSwipeLeft) {
            onSwipeLeft();
          } else {
            setShowShareModal(true);
          }
        });
      } else {
        Animated.spring(translateX, {
          toValue: 0,
          useNativeDriver: true,
          tension: 50,
          friction: 7,
        }).start();
      }
    },
    [screenWidth, translateX, onSwipeRight, onSwipeLeft, onCommentPress],
  );

  // Client (Nov 2026): a carousel post nudges sideways once, 5s after it
  // comes on screen, so people see there is more to swipe (ChatGPT video
  // reference: peek the next image, settle back). Only while it's still on
  // the first image and the user hasn't touched it.
  const nudgeDoneRef = useRef(false);
  const mediaTouchedRef = useRef(false);
  useEffect(() => {
    if (nudgeDoneRef.current || images.length < 2) return undefined;
    if (!(shouldPlay || isDetail)) return undefined;
    const timer = setTimeout(() => {
      if (nudgeDoneRef.current || mediaTouchedRef.current) return;
      if (currentImageIndex !== 0) return;
      const sv = scrollViewRef.current;
      if (!sv?.scrollTo) return;
      nudgeDoneRef.current = true;
      sv.scrollTo({ x: 36, animated: true });
      setTimeout(() => {
        if (!mediaTouchedRef.current) sv.scrollTo({ x: 0, animated: true });
      }, 420);
    }, 5000);
    return () => clearTimeout(timer);
  }, [images.length, shouldPlay, isDetail, currentImageIndex]);

  const onMediaCarouselTouchStart = useCallback(() => {
    mediaTouchedRef.current = true;
    if (images.length <= 1) return;
    mediaCarouselGestureActive.current = true;
    translateX.stopAnimation();
    translateX.setValue(0);
  }, [images.length, translateX]);

  // the carousel flag (set on the media's touch start) ends with the touch
  const resetCarouselTouch = useCallback(() => {
    mediaCarouselGestureActive.current = false;
  }, []);

  // Dec 11 (client recording): the card swipe ran on JS touch events and
  // asked the pager to hold still through a prop — that lands a few frames
  // late, so a swipe started on a post was taken by the pager (camera) or by
  // BOTH (camera + a post detail underneath). The swipe is now a native
  // RNGH pan: it activates on the UI thread after 8pt sideways, before the
  // pager's own pan, and the pager then doesn't move. The left screen edge
  // (EDGE_ZONE, negative hitSlop) and the areas between posts / the top of
  // the Feed are not covered — those swipes open the camera.
  const panYielded = useRef(false);
  const springCardBack = useCallback(() => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
      tension: 50,
      friction: 7,
    }).start();
  }, [translateX]);
  const cardPan = useMemo(() => {
    let pan = Gesture.Pan()
      .runOnJS(true)
      .enabled(!isDetail)
      .activeOffsetX([-8, 8])
      .failOffsetY([-12, 12])
      .hitSlop({ left: -EDGE_ZONE })
      .onStart(() => {
        translateX.stopAnimation();
        // a pager swipe already in flight keeps the gesture
        panYielded.current = isPagerMoving();
        if (!panYielded.current) setPagerScrollEnabled?.(false);
      })
      .onUpdate((e) => {
        if (panYielded.current) return;
        if (isPagerMoving()) {
          // the native pager still won (should not happen): let it have it
          panYielded.current = true;
          springCardBack();
          setPagerScrollEnabled?.(true);
          return;
        }
        translateX.setValue(e.translationX);
      })
      .onEnd((e) => {
        if (panYielded.current) return;
        completeHorizontalSwipe(e.translationX, e.velocityX);
      })
      .onFinalize((_e, success) => {
        if (!success && !panYielded.current) springCardBack();
        panYielded.current = false;
        mediaCarouselGestureActive.current = false;
        setPagerScrollEnabled?.(true);
      });
    // a multi-image carousel scrolls first; the card swipe only when it
    // doesn't take the drag
    if (images.length > 1) pan = pan.requireExternalGestureToFail(scrollViewRef);
    return pan;
  }, [
    isDetail,
    images.length,
    translateX,
    setPagerScrollEnabled,
    springCardBack,
    completeHorizontalSwipe,
  ]);

  useEffect(() => {
    const uri = images.length > 0 ? images[0] : Images.person;
    if (!uri) return undefined;
    // videos have no palette (and the native call decoded the whole file)
    if (typeof uri === "string" && isVideoUrl(uri)) return undefined;
    let alive = true;
    const cached = paletteCache.get(uri);
    if (typeof cached === "string") {
      setBgColor(cached);
      return undefined;
    }
    const p =
      cached ||
      getPalette(uri)
        .then((palette) => {
          const vibrant = palette?.vibrant || "";
          paletteCache.set(uri, vibrant);
          return vibrant;
        })
        .catch(() => {
          paletteCache.delete(uri);
          return "";
        });
    if (!cached) paletteCache.set(uri, p);
    p.then((vibrant) => {
      if (alive && vibrant) setBgColor(vibrant);
    });
    return () => {
      alive = false;
    };
  }, [images]);

  // Client reference (Nov 2026): a deleted post dissolves into particles
  // before it leaves the list (DissolveOverlay); the API call runs after
  const [dissolving, setDissolving] = useState(false);
  const pendingDissolve = useRef(false);
  const [cardSize, setCardSize] = useState({ width: 0, height: 0 });
  const dissolveFade = useRef(new Animated.Value(1)).current;
  const onCardLayout = useCallback((e) => {
    const { width, height } = e.nativeEvent.layout;
    setCardSize((prev) =>
      prev.width === width && prev.height === height ? prev : { width, height },
    );
  }, []);
  const startDissolve = useCallback(() => {
    setDissolving(true);
    // the overlay's band wipes the card away (1.3s); the card itself only
    // fades at the very end, so nothing is left once the sweep is done
    Animated.timing(dissolveFade, {
      toValue: 0,
      duration: 250,
      delay: 1050,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [dissolveFade]);
  const onDissolveDone = useCallback(() => {
    onDeletePress && onDeletePress();
  }, [onDeletePress]);

  const dotsColor = useMemo(
    () => ensureContrast(bgColor, colors.background, 3, COLORS.buttonColor),
    [bgColor, colors.background],
  );

  const isCurrentMediaVideo =
    images[currentImageIndex] && isVideoUrl(images[currentImageIndex]);

  // Adaptive tab bar: report this post's media + its brightness bands so the
  // bottom nav icons can flip dark/light while it scrolls behind the bar.
  const mediaWrapRef = useRef(null);
  const navMediaKey = useRef(
    `post-${item?._id || Math.random().toString(36).slice(2)}`,
  ).current;
  const toneUri = isCurrentMediaVideo
    ? item?.thumbnail || generatedThumbnails[currentImageIndex] || null
    : images[currentImageIndex] || null;
  useEffect(() => {
    let alive = true;
    if (!toneUri || isDetail) return undefined;
    measureImageBands(toneUri).then((bands) => {
      if (alive && bands && mediaWrapRef.current) {
        registerNavMedia(navMediaKey, mediaWrapRef.current, bands);
      }
    });
    return () => {
      alive = false;
    };
  }, [toneUri, isDetail, navMediaKey]);
  useEffect(() => () => unregisterNavMedia(navMediaKey), [navMediaKey]);

  // Auto-generated subtitles pill (Figma). Words + timings come from the
  // backend Whisper job (same data as Viral: { word, startMs, endMs }); the
  // pill shows the phrase being spoken at the current playback position.
  const captionVideoIndex = useMemo(() => {
    if (item?.video) {
      const i = images.indexOf(item.video);
      if (i >= 0) return i;
    }
    return images.findIndex((u) => isVideoUrl(u));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images, item?.video]);
  const captionDurationMs =
    (videoProgress[captionVideoIndex]?.duration || 0) * 1000;
  // header globe (client, Dec 10): the captions follow the feed language —
  // translated phrases, same timing; null → the spoken captions
  const translatedCaptions = useSubtitleTranslation(item, feedLang, {
    spokenLang: liveCaptions?.subtitlesLanguage,
    // asked only for a video that's playing (feed posts ship their
    // translations; this is the fallback for older posts)
    ready: (postHasCaptions || !!liveCaptions) && (shouldPlay || isDetail),
  });
  const spokenLines = useMemo(
    () =>
      buildSubtitleLines(captionWords(liveCaptions || item, captionDurationMs)),
    // duration only matters for the plain-text fallback; round it so the
    // lines aren't rebuilt on every progress tick
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      liveCaptions,
      item?.subtitles,
      item?.subtitlesText,
      Math.round(captionDurationMs / 1000),
    ],
  );
  const subtitleLines = useMemo(
    () => (translatedCaptions ? linesFromTranslation(translatedCaptions) : spokenLines),
    [translatedCaptions, spokenLines],
  );

  const captionedVideoIndex = subtitleLines.length ? captionVideoIndex : -1;
  const captionForIndex =
    currentImageIndex === captionedVideoIndex
      ? activeSubtitleText(
          subtitleLines,
          (videoProgress[currentImageIndex]?.currentTime || 0) * 1000,
        )
      : null;

  return (
    <View>
      {/* Fixed Swipe indicators - placed outside the animated container */}
      <Animated.View
        style={[
          styles.swipeLeftIndicator,
          {
            opacity: translateX.interpolate({
              inputRange: [0, screenWidth * 0.1],
              outputRange: [0, 1],
              extrapolate: "clamp",
            }),
            transform: [
              {
                scale: translateX.interpolate({
                  inputRange: [0, screenWidth * 0.1],
                  outputRange: [0.5, 1],
                  extrapolate: "clamp",
                }),
              },
              {
                translateX: translateX.interpolate({
                  inputRange: [0, screenWidth / 1],
                  outputRange: [0, screenWidth / 2 - 100],
                  extrapolate: "clamp",
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.swipeIndicatorContent}>
          <Icons
            family="MaterialSymbolsRoundedFilled"
            name="chat_bubble"
            size={67}
            color={COLORS.gray64}
          />
          <View style={[styles.row, { gap: 4, paddingHorizontal: 0 }]}>
            <CustomText
              label="Share Your Thought"
              color={COLORS.gray64}
              fontSize={16}
              fontFamily={fonts.medium}
            />
            <Icons
              family="MaterialSymbolsRounded"
              name="north_east"
              size={16}
              color={COLORS.gray64}
            />
          </View>
        </View>
      </Animated.View>

      <Animated.View
        style={[
          styles.swipeRightIndicator,
          {
            opacity: translateX.interpolate({
              inputRange: [-screenWidth * 0.1, 0],
              outputRange: [1, 0],
              extrapolate: "clamp",
            }),
            transform: [
              {
                scale: translateX.interpolate({
                  inputRange: [-screenWidth * 0.1, 0],
                  outputRange: [1, 0.5],
                  extrapolate: "clamp",
                }),
              },
              {
                translateX: translateX.interpolate({
                  inputRange: [-screenWidth / 1, 0],
                  outputRange: [-(screenWidth / 2 - 100), 0],
                  extrapolate: "clamp",
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.swipeIndicatorContent}>
          <Icons
            family="MaterialSymbolsRoundedFilled"
            name="share"
            size={67}
            color={COLORS.gray64}
          />
          <View style={[styles.row, { gap: 4, paddingHorizontal: 0 }]}>
            <CustomText
              label="Share It With Others"
              color={COLORS.gray64}
              fontSize={16}
              fontFamily={fonts.medium}
            />
            <Icons
              family="MaterialSymbolsRounded"
              name="north_east"
              size={16}
              color={COLORS.gray64}
            />
          </View>
        </View>
      </Animated.View>

      <GestureDetector gesture={cardPan}>
      <Animated.View
        onLayout={onCardLayout}
        pointerEvents={dissolving ? "none" : "auto"}
        style={[
          styles.mainContainer,
          {
            backgroundColor: colors.background,
            opacity: dissolveFade,
            transform: [{ translateX }],
          },
        ]}
        onTouchEnd={!isDetail ? resetCarouselTouch : undefined}
        onTouchCancel={!isDetail ? resetCarouselTouch : undefined}
      >
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() =>
            openPostDetail()
          }
        >
          <View>
            {showHeader && (
              <View
                style={[
                  styles.rowBetween,
                  { paddingHorizontal: 8 },
                  // Figma: header row 32 (= avatar ring); the name column's
                  // 1.4 line boxes are taller, so the row is pinned to 32
                  // and the column overflows symmetrically
                  !isDetail && { height: 32 },
                ]}
              >
                {/* Left Section — the header row already insets 8
                    (Figma card pad 8); styles.row's own 8 doubled it.
                    Client: the creator summary opens ONLY from the
                    profile picture; the name opens the profile. */}
                <View style={[styles.row, styles.noInset, { flexShrink: 1 }]}>
                  <TouchableOpacity
                    activeOpacity={0.6}
                    onPress={() => setShowCreatorSummary(true)}
                    // client (Nov 2026): no profile-colour ring on the feed
                    // avatar — plain 32 circle (Figma header row 32)
                    style={{ borderRadius: 99 }}
                  >
                    {item?.author?.profile?.avatar ? (
                      <ImageFast
                        source={{ uri: item.author.profile.avatar }}
                        style={styles.avatar}
                      />
                    ) : (
                      <View
                        style={[
                          styles.avatar,
                          {
                            backgroundColor:
                              item?.author?.profile?.profileColor,
                          },
                        ]}
                      />
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.6}
                    onPress={() => openMentioned(item?.author?._id)}
                    style={[styles.userInfo, { flexShrink: 1 }]}
                  >
                    <View style={styles.nameRow}>
                      <CustomText
                        label={displayName}
                        numberOfLines={1}
                        containerStyle={{ flexShrink: 1 }}
                        fontSize={14}
                        letterSpacing={-0.07}
                        fontFamily={fonts.medium}
                      />
                      {/* shield (verified / unverified) + Premium / Premium+ star */}
                      {/* Figma: 14 badge, 2 after the name */}
                      <UserBadge user={item?.author} size={14} style={styles.verifiedIcon} />
                    </View>
                    {/* Figma: username Regular 14 / −2% @48% */}
                    <CustomText
                      label={`${username}`}
                      numberOfLines={1}
                      fontSize={14}
                      letterSpacing={-0.28}
                      color={COLORS.gray48}
                    />
                  </TouchableOpacity>
                </View>

                {/* Right Section */}
                <View
                  style={[
                    styles.row,
                    styles.noInset,
                    {
                      width: showFollowButton && "28%",
                      justifyContent: showFollowButton && "flex-end",
                    },
                  ]}
                >
                  {showFollowButton && !isOwner && !isFollowingUser && (
                    <CustomButton
                      title="Follow"
                      width={64}
                      // posts with collaborators open the Follow sheet so
                      // the user picks who to follow; others follow directly
                      onPress={() =>
                        followCollaborators.length
                          ? setShowFollowSheet(true)
                          : handleFollowPress()
                      }
                      height={28}
                      borderRadius={8}
                      fontSize={14}
                      fontFamily={fonts.medium}
                      backgroundColor={COLORS.white}
                      color="#121212"
                    />
                  )}
                  {/* Figma: already following → 36 × 32 r8 white 4% with a
                      16 "how_to_reg" icon instead of a "Following" label */}
                  {showFollowButton && !isOwner && isFollowingUser && (
                    <TouchableOpacity
                      onPress={handleFollowPress}
                      style={[
                        styles.followingIconBtn,
                        { backgroundColor: colors.surfaceAlt },
                      ]}
                    >
                      <Icons
                        family="MaterialSymbolsRoundedFilled"
                        name="how_to_reg"
                        size={16}
                        color={colors.text}
                      />
                    </TouchableOpacity>
                  )}
                  {/* {!showFollowButton && ( */}
                  <TouchableOpacity
                    onPress={() => setShowModal(true)}
                    style={[
                      styles.moreButton,
                      { backgroundColor: colors.surfaceAlt },
                    ]}
                  >
                    {/* Figma: 32 circle, 16 icon */}
                    <Icons
                      family="MaterialSymbolsRounded"
                      name="more_vert"
                      size={16}
                      color={colors.text}
                    />
                  </TouchableOpacity>
                  {/* )} */}
                </View>
              </View>
            )}

            {/* reposted from */}
            {item?.parentPostId && (
              <View style={[styles.row, { gap: 4, marginTop: 4 }]}>
                {/* Figma: row 20 tall, 4 below the header row, gap 4 —
                    20 arrow · Regular 12 / −0.5% @48% */}
                <Icons
                  family="MaterialSymbolsRounded"
                  name={item?.isResponse ? "reply" : "subdirectory_arrow_right"}
                  size={20}
                  color={colors.text}
                />
                <CustomText
                  label={
                    item?.isResponse
                      ? "Responding to"
                      : item?.repostType === "share" || item?.type === "share"
                      ? "Original post from"
                      : "Reposted from"
                  }
                  color={COLORS.gray48}
                  fontSize={12}
                  letterSpacing={-0.06}
                />
                <TouchableOpacity
                  onPress={() =>
                    onClickRepostedFrom ||
                    navigation.navigate("UserProfile", {
                      userId: item?.parentPost?.author?._id,
                    })
                  }
                  style={[styles.row, { paddingHorizontal: 0 }]}
                >
                  <Image
                    source={
                      item?.parentPost?.author?.profile?.avatar
                        ? { uri: item?.parentPost?.author?.profile?.avatar }
                        : item?.parentPost?.author?.avatar && {
                            uri: item?.parentPost?.author?.avatar,
                          }
                    }
                    style={{
                      height: 16,
                      width: 16,
                      // Figma "Responding to": 16 picture r4
                      borderRadius: item?.isResponse ? 4 : 99,
                      backgroundColor:
                        !item?.parentPost?.author?.profile?.avatar &&
                        !item?.parentPost?.author?.avatar &&
                        item?.parentPost?.author?.profile?.profileColor,
                    }}
                  />
                  {/* Figma: Medium 14 / −0.5% white */}
                  <CustomText
                    label={item?.parentPost?.author?.firstName}
                    fontSize={14}
                    letterSpacing={-0.07}
                    fontFamily={fonts.medium}
                    marginLeft={4}
                  />
                </TouchableOpacity>
              </View>
            )}
            {/* Figma: "in Partnership with ✋ Brand" — everyone tagged on the
                post: sponsors first, then collaborators (deduped). Shows the
                first name and "& N others"; tap opens the Tagged sheet. */}
            {taggedPeople.length > 0 && (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setShowTagged(true)}
                style={[styles.row, { gap: 4, marginTop: 6 }]}
              >
                <Icons
                  family="MaterialSymbolsRounded"
                  name="handshake"
                  size={18}
                  color={COLORS.gray48}
                />
                <CustomText
                  label="in Partnership with"
                  color={COLORS.gray48}
                  fontSize={13}
                />
                <View style={[styles.row, { paddingHorizontal: 0 }]}>
                  {taggedPeople.slice(0, 3).map((u, i) => (
                    <View
                      key={u?._id || i}
                      style={{
                        marginLeft: i === 0 ? 0 : -6,
                        borderRadius: 99,
                        borderWidth: 1,
                        borderColor: colors.background,
                      }}
                    >
                      {u?.profile?.avatar ? (
                        <ImageFast
                          source={{ uri: u.profile.avatar }}
                          style={{ height: 16, width: 16, borderRadius: 99 }}
                        />
                      ) : (
                        <View
                          style={{
                            height: 16,
                            width: 16,
                            borderRadius: 99,
                            backgroundColor:
                              u?.profile?.profileColor || COLORS.gray48,
                          }}
                        />
                      )}
                    </View>
                  ))}
                  <CustomText
                    label={
                      (taggedPeople[0]?.firstName ||
                        taggedPeople[0]?.username ||
                        "Partner") +
                      (taggedPeople.length > 1
                        ? ` & ${taggedPeople.length - 1} other${
                            taggedPeople.length > 2 ? "s" : ""
                          }`
                        : "")
                    }
                    fontSize={13}
                    fontFamily={fonts.semiBold}
                    marginLeft={4}
                    numberOfLines={1}
                  />
                </View>
              </TouchableOpacity>
            )}
            {/* Figma: "Looking for INVESTMENT" chip only on posts whose author
                has that status; there is no such field yet, so the old
                hard-coded chip (shown on every post) is off until the backend
                sends `author.profile.lookingFor` */}
            {item?.author?.profile?.lookingFor ? (
              <View style={styles.investmentCard}>
                <CustomText
                  label={`LOOKING FOR ${String(item.author.profile.lookingFor).toUpperCase()}`}
                  fontSize={10}
                  fontFamily={fonts.semiBold}
                  color={COLORS.white}
                />
              </View>
            ) : null}

            {(item?.hashtags?.length > 0 || item?.isSponsored) && (
            <View
              style={[
                styles.wrapper,
                {
                  // Figma top block: gap 10 between blocks
                  marginTop: 10,
                },
              ]}
            >
              {/* Figma Home-Feed "AD" chip (8335:3030): h24 r100 pad 8,
                  white 4 % + 1px white 16 %, SemiBold 12 white 64 % */}
              {item?.isSponsored ? (
                <View style={styles.adChip}>
                  <CustomText
                    label="AD"
                    fontSize={12}
                    fontFamily={fonts.semiBold}
                    color={COLORS.gray64}
                  />
                </View>
              ) : null}
              {item?.hashtags?.map((item, index) => (
                <View
                  style={[styles.tagBg, { backgroundColor: colors.surfaceAlt }]}
                  key={index}
                >
                  {/* Figma chip (8100:2417): 12 icon · 1.5 · Medium 12 @64% */}
                  <Icons
                    family="MaterialSymbolsRounded"
                    name="tag"
                    size={12}
                    color={COLORS.gray64}
                  />
                  <CustomText
                    label={`${item}`}
                    fontSize={12}
                    color={COLORS.gray64}
                    fontFamily={fonts.medium}
                    marginLeft={1.5}
                  />
                </View>
              ))}
            </View>
            )}

            {isChange ? (
              <>
                <CustomText
                  label={"Who was the most influential individual in 2025?"}
                  marginTop={8}
                  color={colors.textSecondary}
                  marginBottom={10}
                />
                <VotingComponent />
              </>
            ) : (
              <>
                {description ? (
                  <>
                    {Array.isArray(description) && description.length > 1 ? (
                      <View style={{ paddingHorizontal: 8 }}>
                        <ScrollView
                          horizontal
                          pagingEnabled
                          showsHorizontalScrollIndicator={false}
                          onScroll={handleDescScroll}
                          scrollEventThrottle={16}
                          style={{
                            width: screenWidth - 16,
                            height: descPageHeights[currentDescIndex],
                          }}
                        >
                          {description?.map((desc, index) => (
                            <View
                              key={index}
                              onLayout={(e) => onDescPageLayout(index, e)}
                              style={{
                                width: screenWidth - 16,
                                alignSelf: "flex-start",
                              }}
                            >
                              {!isDetail && index === 0 && !isTruncated ? (
                                <CustomText
                                  fontSize={14}
                                  letterSpacing={-0.14}
                                  numberOfLines={3}
                                  containerStyle={styles.truncationProbe}
                                  onTextLayout={(e) => {
                                    if (e.nativeEvent.lines.length > 2) {
                                      setIsTruncated(true);
                                    }
                                  }}
                                  label={stripRichMarkers(desc)}
                                />
                              ) : null}
                              <RichCaptionText
                                text={desc || ""}
                                render={renderFormattedText}
                                marginTop={4}
                                fontSize={14}
                                letterSpacing={-0.14}
                                color={COLORS.gray64}
                                marginBottom={6}
                                numberOfLines={isDetail ? undefined : 2}
                              />
                            </View>
                          ))}
                        </ScrollView>

                        <View
                          style={[
                            styles.row,
                            {
                              justifyContent: "space-between",
                              marginBottom: 12,
                              paddingHorizontal: 0,
                            },
                          ]}
                        >
                          {!isDetail && isTruncated ? (
                            <CustomText
                              color={COLORS.buttonColor}
                              label={"Read full post..."}
                              fontFamily={fonts.medium}
                              onPress={() =>
                                openPostDetail()
                              }
                            />
                          ) : (
                            <View />
                          )}
                          {description.length > 1 && (
                            <View
                              style={{
                                paddingHorizontal: 8,
                                paddingVertical: 4,
                                borderRadius: 75,
                                backgroundColor: colors.surfaceAlt,
                              }}
                            >
                              <CustomText
                                label={`${currentDescIndex + 1}/${
                                  description.length
                                }`}
                                fontFamily={fonts.medium}
                                fontSize={10}
                                color={colors.textSecondary}
                              />
                            </View>
                          )}
                        </View>
                      </View>
                    ) : (
                      <View style={{ paddingHorizontal: 8 }}>
                        {/* invisible 3-line probe: >2 lines ⇒ the 2-line
                            caption below is clamped ⇒ show "Read full post…"
                            (onTextLayout never fires on a nested Text, and a
                            2-line-clamped Text only ever reports 2 lines) */}
                        {!isDetail && !isTruncated ? (
                          <CustomText
                            fontSize={14}
                            letterSpacing={-0.14}
                            numberOfLines={3}
                            containerStyle={[
                              styles.truncationProbe,
                              { left: 8, right: 8 },
                            ]}
                            onTextLayout={(e) => {
                              if (e.nativeEvent.lines.length > 2) {
                                setIsTruncated(true);
                              }
                            }}
                            label={stripRichMarkers(
                              typeof description === "string"
                                ? description
                                : Array.isArray(description) && description[0]
                                ? description[0]
                                : "",
                            )}
                          />
                        ) : null}
                        <RichCaptionText
                          text={
                            typeof description === "string"
                              ? description
                              : Array.isArray(description) && description[0]
                              ? description[0]
                              : ""
                          }
                          render={renderFormattedText}
                          // Figma header block (8100:2385, gap 10): header / chips → 10 →
                          // caption cap; the 14pt line box adds 0.353 × 14 above the cap
                          marginTop={isDetail ? 4 : 10 - 0.353 * 14}
                          fontSize={14}
                          letterSpacing={-0.14}
                          color={COLORS.gray64}
                          // Figma: caption → 10 → read-more / topic row; last block of the
                          // header (pad B8) → 8 → media / poll options. The line boxes add
                          // 0.35 × 14 below the caption and 0.353 × 14 above "Read full post"
                          marginBottom={
                            isDetail
                              ? 10
                              : isTruncated
                              ? 10 - 0.35 * 14 - 0.353 * 14
                              : item?.topic
                              ? 10 - 0.35 * 14
                              : 8 - 0.35 * 14
                          }
                          numberOfLines={isDetail ? undefined : 2}
                        />
                        {!isDetail && isTruncated ? (
                          <View
                            style={[
                              styles.row,
                              {
                                justifyContent: "space-between",
                                // Figma: read-more → 10 → topic row, or → 8 (header pad B8)
                                // → media / options; minus the 14pt line box below the cap
                                marginBottom: (item?.topic ? 10 : 8) - 0.35 * 14,
                                paddingHorizontal: 0,
                              },
                            ]}
                          >
                            <CustomText
                              color={COLORS.buttonColor}
                              label={"Read full post..."}
                              // Figma 7431:1527: Regular 14 / −1%
                              fontFamily={fonts.regular}
                              letterSpacing={-0.14}
                              onPress={() =>
                                openPostDetail()
                              }
                            />
                          </View>
                        ) : null}
                      </View>
                    )}
                  </>
                ) : null}
                {/* Repost › Respond: the quoted original under the caption
                    (Figma Home-Feed "Frame 48097404", block gap 10) */}
                {item?.isResponse && item?.parentPost ? (
                  <QuotedPostCard
                    post={item.parentPost}
                    style={styles.quotedCard}
                    onPress={() =>
                      item?.parentPost?._id &&
                      navigation.navigate("DetailPageWithId", { postId: item.parentPost._id })
                    }
                  />
                ) : null}
                {!isDetail && item?.topic ? (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => navigation.navigate("SearchScreen")}
                    style={[
                      styles.findPostsRow,
                      { backgroundColor: colors.surfaceAlt },
                    ]}
                  >
                    <Icons
                      family="MaterialSymbolsRounded"
                      name="tag"
                      size={14}
                      color={colors.text}
                    />
                    <View style={styles.findPostsTextWrap}>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 12,
                          fontFamily: fonts.medium,
                          color: colors.text,
                        }}
                      >
                        {item.topic}
                        <Text
                          style={{
                            fontFamily: fonts.regular,
                            color: COLORS.gray48,
                          }}
                        >
                          {" find "}
                          {/* Figma / client: the count in full white, one
                              weight above the regular text */}
                          {topicPostsCount > 0 ? (
                            <Text
                              style={{
                                fontFamily: fonts.medium,
                                color: colors.text,
                              }}
                            >
                              {formatCount(topicPostsCount)}
                            </Text>
                          ) : null}
                          {topicPostsCount > 0
                            ? " other posts about it."
                            : "other posts about it."}
                        </Text>
                      </Text>
                    </View>
                    <Icons
                      family="MaterialSymbolsRounded"
                      name="chevron_right"
                      size={24}
                      color={COLORS.gray64}
                    />
                  </TouchableOpacity>
                ) : null}
                <View
                  ref={mediaWrapRef}
                  collapsable={false}
                  style={{
                    // paddingVertical: 8,
                    alignItems: "center",
                  }}
                  onTouchStart={
                    images.length > 1 ? onMediaCarouselTouchStart : undefined
                  }
                >
                  {/* Swipeable Media Carousel */}
                  {images.length > 0 && images[0] ? (
                    <>
                      {SHOW_AMBIENT_GLOW && images[currentImageIndex] && (
                        <View
                          style={[
                            styles.glowShadowContainer,
                            {
                              height: getImageHeight(),
                              width: screenWidth - MEDIA_INSET,
                              shadowColor: bgColor || "#FFFFFF",
                            },
                          ]}
                        >
                          <View style={[styles.ambientWrapper, { borderRadius: MEDIA_RADIUS }]}>
                            {isCurrentMediaVideo ? (
                              <View
                                style={{
                                  height: getImageHeight(),
                                  width: screenWidth - MEDIA_INSET,
                                }}
                              >
                                {/* ambient glow player: only for the
                                    active post (or once loaded), and paused
                                    off-screen — it used to play in every
                                    mounted video post */}
                                {shouldPlay ||
                                bgVideoReady[currentImageIndex] ? (
                                  <Video
                                    repeat
                                    source={{ uri: images[currentImageIndex] }}
                                    style={{
                                      height: getImageHeight(),
                                      width: screenWidth - MEDIA_INSET,
                                      borderRadius: MEDIA_RADIUS,
                                    }}
                                    resizeMode="cover"
                                    muted
                                    paused={!shouldPlay}
                                    onReadyForDisplay={() =>
                                      setBgVideoReady((prev) => ({
                                        ...prev,
                                        [currentImageIndex]: true,
                                      }))
                                    }
                                  />
                                ) : null}
                                {!bgVideoReady[currentImageIndex] && (
                                  <ImageFast
                                    source={{
                                      uri:
                                        item.thumbnail ||
                                        generatedThumbnails[
                                          currentImageIndex
                                        ] ||
                                        images[currentImageIndex],
                                    }}
                                    style={[
                                      StyleSheet.absoluteFill,
                                      {
                                        height: getImageHeight(),
                                        width: screenWidth - MEDIA_INSET,
                                        borderRadius: MEDIA_RADIUS,
                                      },
                                    ]}
                                    resizeMode="cover"
                                  />
                                )}
                              </View>
                            ) : (
                              <ImageFast
                                source={{ uri: images[currentImageIndex] }}
                                style={{
                                  height: getImageHeight(),
                                  width: screenWidth - MEDIA_INSET,
                                  borderRadius: MEDIA_RADIUS,
                                }}
                              />
                            )}
                            <BlurView
                              style={StyleSheet.absoluteFill}
                              blurType="dark"
                              blurAmount={10}
                            />
                          </View>
                        </View>
                      )}
                      <ScrollView
                        scrollEnabled={images.length > 1}
                        ref={scrollViewRef}
                        horizontal
                        pagingEnabled={false}
                        showsHorizontalScrollIndicator={false}
                        onScroll={Animated.event(
                          [{ nativeEvent: { contentOffset: { x: mediaScrollX } } }],
                          { useNativeDriver: false, listener: handleScroll },
                        )}
                        scrollEventThrottle={16}
                        decelerationRate="fast"
                        snapToInterval={screenWidth - MEDIA_INSET}
                        snapToAlignment="center"
                        disableIntervalMomentum={true}
                        onTouchStart={
                          images.length > 1
                            ? onMediaCarouselTouchStart
                            : undefined
                        }
                        style={[
                          styles.scrollView,
                          {
                            width: screenWidth - MEDIA_INSET,
                            // reserve the media's full height so the next
                            // block (poll options, action bar) never overlaps it
                            height: getImageHeight(),
                            borderRadius: MEDIA_RADIUS,
                          },
                        ]}
                      >
                        {images.map((imageUri, index) => (
                          <View
                            key={index}
                            style={{
                              width: screenWidth - MEDIA_INSET,
                              height: getImageHeight(),
                            }}
                          >
                            {isVideoUrl(imageUri) ? (
                              <TouchableOpacity
                                activeOpacity={0.9}
                                // fills the cell: the player may not be
                                // mounted yet (thumbnail only)
                                style={{ flex: 1 }}
                                onPress={() =>
                                  openPostDetail()
                                }
                              >
                                {/* A player is created only once the post
                                    is the active one (or already loaded).
                                    Every mounted feed cell used to start its
                                    own AVPlayer, which stalled fast scrolls
                                    (blank feed) and filled memory. */}
                                {shouldPlay || videoReady[index] ? (
                                <Video
                                  ref={(ref) =>
                                    (videoRefs.current[index] = ref)
                                  }
                                  repeat
                                  source={{
                                    uri: imageUri,
                                    metadata: {
                                      title:
                                        (item?.text || item?.description || "")
                                          .toString()
                                          .slice(0, 80) || "PSC",
                                      artist:
                                        `${item?.author?.firstName || ""} ${item?.author?.lastName || ""}`.trim() ||
                                        "PSC",
                                      imageUri:
                                        item?.thumbnail ||
                                        item?.author?.profile?.avatar ||
                                        undefined,
                                    },
                                  }}
                                  style={[
                                    {
                                      height: getImageHeight(),
                                      width: screenWidth - MEDIA_INSET,
                                      backgroundColor: "rgba(0, 0, 0, 0.2)",
                                    },
                                    getBorderRadiusStyle(index),
                                  ]}
                                  resizeMode="cover"
                                  paused={
                                    !shouldPlay || index !== currentImageIndex
                                  }
                                  muted={isVideoMuted()}
                                  controls={false}
                                  // the mute button must work with the
                                  // iPhone on silent: a video with sound on
                                  // ignores the ring/silent switch (with
                                  // "obey" iOS played no sound at all)
                                  ignoreSilentSwitch={
                                    isVideoMuted() ? "obey" : "ignore"
                                  }
                                  // with sound on, keep playing with the
                                  // screen locked + lock screen controls
                                  playInBackground={!isVideoMuted()}
                                  playWhenInactive={!isVideoMuted()}
                                  showNotificationControls={
                                    !isVideoMuted() &&
                                    shouldPlay &&
                                    index === currentImageIndex
                                  }
                                  onProgress={(data) =>
                                    handleVideoProgress(index, data)
                                  }
                                  onReadyForDisplay={() =>
                                    setVideoReady((prev) => ({
                                      ...prev,
                                      [index]: true,
                                    }))
                                  }
                                  poster={item.thumbnail}
                                  posterResizeMode="cover"
                                />
                                ) : null}
                                {!videoReady[index] && (
                                  <View
                                    style={[
                                      StyleSheet.absoluteFill,
                                      getBorderRadiusStyle(index),
                                      {
                                        backgroundColor:
                                          themeMode === "dark"
                                            ? COLORS.black
                                            : "rgba(18, 18, 18, 0.04)",
                                      },
                                    ]}
                                  >
                                    <ImageFast
                                      source={{
                                        uri:
                                          item.thumbnail ||
                                          generatedThumbnails[index] ||
                                          imageUri,
                                      }}
                                      style={[
                                        {
                                          height: getImageHeight(),
                                          width: screenWidth - MEDIA_INSET,
                                        },
                                        getBorderRadiusStyle(index),
                                      ]}
                                      resizeMode="cover"
                                    />
                                    <View
                                      style={[
                                        styles.videoOverlay,
                                        { backgroundColor: "transparent" },
                                      ]}
                                    >
                                      {shouldPlay ? (
                                        <PscSpinner
                                          size="small"
                                          color={COLORS.white}
                                        />
                                      ) : null}
                                    </View>
                                  </View>
                                )}
                                <View style={styles.videoOverlay}>
                                  <Image
                                    source={Images.playIcon}
                                    style={styles.playIcon}
                                  />
                                </View>
                              </TouchableOpacity>
                            ) : (
                              <ImageFast
                                ref={(ref) => (imageRefs.current[index] = ref)}
                                isView={isDetail}
                                source={{ uri: imageUri }}
                                style={[
                                  {
                                    height: getImageHeight(),
                                    width: screenWidth - MEDIA_INSET,
                                  },
                                  getBorderRadiusStyle(index),
                                ]}
                              />
                            )}

                            {/* Figma: no top blur; bottom 56px progressive
                                blur + 16% linear fill behind the controls */}
                            <MediaBottomBlur
                              uri={imageUri}
                              isVideo={!!isVideoUrl(imageUri)}
                              // client: the band adapts to the image colour
                              adaptiveTint
                              width={screenWidth - MEDIA_INSET}
                              mediaHeight={getImageHeight()}
                              // client: iOS-style progressive blur — a long
                              // soft ramp (35% of the media), not a 56pt band
                              height={Math.max(
                                56,
                                Math.round(getImageHeight() * 0.35),
                              )}
                              borderBottomLeftRadius={
                                getBorderRadiusStyle(index)
                                  .borderBottomLeftRadius
                              }
                              borderBottomRightRadius={
                                getBorderRadiusStyle(index)
                                  .borderBottomRightRadius
                              }
                            />
                          </View>
                        ))}
                      </ScrollView>

                      {/* Overlay Elements */}
                      {isCurrentMediaVideo && hashtags?.length > 0 && (
                        <View
                          style={[
                            styles.cardBg,
                            // Figma detail: chip 12pt inside the media's top-left
                            isDetail && { left: MEDIA_INSET / 2 + 12, top: 12 },
                          ]}
                        >
                          <Blur />
                          <CustomText
                            label={`#${hashtags[0]}`}
                            fontSize={12}
                            color={colors.textSecondary}
                            fontFamily={fonts.medium}
                          />
                        </View>
                      )}

                      <View
                        style={[
                          styles.rowBetween,
                          {
                            position: "absolute",
                            bottom: 0,
                            // aligned to the media's edges (it's centred in a
                            // full-width wrapper), so the buttons never touch
                            // the media edge
                            left: MEDIA_INSET / 2,
                            right: MEDIA_INSET / 2,
                            // rowBetween sets width 100%, which beat left/right
                            // and pushed the duration past the media edge
                            width: "auto",
                            // Figma feed: 367 × 56 hug, pad L8 T16 R8 B8;
                            // Figma detail: media frame padding 12
                            minHeight: 56,
                            paddingLeft: isDetail ? 12 : 8,
                            paddingRight: isDetail ? 12 : 8,
                            paddingTop: 16,
                            // Detail (Figma): media frame pad 12; viewers row
                            // (16) at the bottom, 12 above it this row
                            paddingBottom: isDetail ? 12 + 16 + 12 : 8,
                            // Figma: mute circle, caption pill and time pill
                            // share one centre line
                            alignItems: "center",
                          },
                        ]}
                      >
                        {/* Figma video row: [mute 32 circle] [subtitle pill,
                            centred] [time pill] */}
                        {isCurrentMediaVideo ? (
                          <TouchableOpacity
                            onPress={toggleMute}
                            style={[styles.videoPill, { overflow: "hidden" }]}
                          >
                            <Blur />
                            <Icons
                              name={
                                isCurrentVideoMuted() ? "volume_off" : "volume_up"
                              }
                              family={"MaterialSymbolsRoundedFilled"}
                              size={16}
                              color={COLORS.white}
                            />
                          </TouchableOpacity>
                        ) : isDetail ? (
                          <View />
                        ) : taggedSponsors.length ||
                          taggedCollaborators.length ? (
                          <TouchableOpacity
                            style={[
                              styles.repostButton,
                              { overflow: "hidden" },
                            ]}
                            onPress={() => setShowTagged(true)}
                          >
                            <Blur />
                            <View pointerEvents="none" style={styles.mediaBtnTint} />
                            <Icons
                              family="MaterialSymbolsRoundedFilled"
                              name="group"
                              size={16}
                              color={COLORS.white}
                            />
                          </TouchableOpacity>
                        ) : (
                          <View />
                        )}

                        {isCurrentMediaVideo && captionForIndex ? (
                          <View
                            style={styles.subtitlePill}
                          >
                            <Icons
                              family="MaterialSymbolsRoundedFilled"
                              name="record_voice_over"
                              size={12}
                              color={COLORS.white}
                            />
                            <CustomText
                              label={captionForIndex}
                              fontSize={12}
                              fontFamily={fonts.medium}
                              color={COLORS.white}
                              numberOfLines={1}
                              marginLeft={4}
                              containerStyle={{ flexShrink: 1 }}
                            />
                          </View>
                        ) : null}

                        {isCurrentMediaVideo ? (
                          <View style={{ alignItems: "flex-end" }}>
                            <View
                              style={[styles.videoPill, { overflow: "hidden" }]}
                            >
                              <Blur />
                              <CustomText
                                label={
                                  videoProgress[currentImageIndex]
                                    ? formatTime(
                                        videoProgress[currentImageIndex]
                                          .currentTime,
                                      )
                                    : "0:00"
                                }
                                fontFamily={fonts.medium}
                                fontSize={12}
                                letterSpacing={-0.06}
                              />
                            </View>
                          </View>
                        ) : isDetail ? (
                          <View />
                        ) : (
                          // Figma: every image post shows the repost circle
                          // at the media's bottom-right
                          <TouchableOpacity
                            style={[
                              styles.repostButton,
                              { overflow: "hidden" },
                            ]}
                            onPress={() => setShowRepostModal(true)}
                          >
                            <Blur />
                            <View pointerEvents="none" style={styles.mediaBtnTint} />
                            <Icons
                              family="MaterialSymbolsRounded"
                              name="repeat"
                              size={16}
                              color={colors.text}
                            />
                          </TouchableOpacity>
                        )}
                      </View>

                      {/* Detail (Figma): second row — 40×16 avatar stack
                          (overlap −4) · 8 · "12.3K viewers" Medium 14 −0.5%
                          … fullscreen icon; 12pt inside the media edges */}
                      {isDetail && (
                        <View
                          style={[
                            styles.detailViewersRow,
                            {
                              left: MEDIA_INSET / 2 + 12,
                              right: MEDIA_INSET / 2 + 12,
                            },
                          ]}
                        >
                          <TouchableOpacity
                            activeOpacity={0.7}
                            onPress={() => setShowViewerModal(true)}
                            style={[styles.row, { gap: 8, paddingHorizontal: 0 }]}
                          >
                            {viewerAvatars.length > 0 && (
                              <View style={styles.row}>
                                {viewerAvatars.map((v, i) => (
                                  <View
                                    key={v?._id || i}
                                    style={[
                                      styles.person,
                                      {
                                        marginLeft: i === 0 ? 0 : -4,
                                        overflow: "hidden",
                                        backgroundColor:
                                          v?.profile?.profileColor ||
                                          COLORS.gray48,
                                      },
                                    ]}
                                  >
                                    {v?.profile?.avatar ? (
                                      <ImageFast
                                        source={{ uri: v.profile.avatar }}
                                        style={styles.person}
                                      />
                                    ) : null}
                                  </View>
                                ))}
                              </View>
                            )}
                            <CustomText
                              label={`${formatCount(item?.stats?.views || 0)} viewer${
                                item?.stats?.views === 1 ? "" : "s"
                              }`}
                              fontSize={14}
                              letterSpacing={-0.07}
                              fontFamily={fonts.medium}
                              color={COLORS.white}
                            />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={handleFullScreenPress}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                            style={styles.fullscreenBtn}
                          >
                            <FullscreenCorners />
                          </TouchableOpacity>
                        </View>
                      )}

                      {/* feed: dots live below the media (dotsRow); detail
                          keeps them under the media edge */}
                      {images?.length > 1 && isDetail && (
                        <View
                          pointerEvents="none"
                          style={[styles.dotsOverlay, { bottom: -17 }]}
                        >
                          <ExpandingDots
                            scrollX={mediaScrollX}
                            count={images.length}
                            pageWidth={screenWidth - MEDIA_INSET}
                            activeWidth={32}
                            activeColor={COLORS.white}
                          />
                        </View>
                      )}
                    </>
                  ) : null}

                  {/* Dynamic Pagination Indicators */}
                </View>
              </>
            )}
            {!isDetail && images?.length > 1 && (
              <View pointerEvents="none" style={styles.dotsRow}>
                {/* client: expanding dots that follow the swipe smoothly */}
                <ExpandingDots
                  scrollX={mediaScrollX}
                  count={images.length}
                  pageWidth={screenWidth - MEDIA_INSET}
                  activeWidth={30}
                  // client: dynamic (the media's palette colour), kept at
                  // ≥ 3:1 against the card so it always reads
                  activeColor={dotsColor}
                />
              </View>
            )}
            {/* Poll post: options + votes / time left (Figma 8100:2384) */}
            {isPollPost(item) ? (
              <View
                style={
                  images?.length > 0 && images[0] ? { marginTop: 8 } : null
                }
              >
                <PollPostBlock
                  postId={item?._id}
                  poll={item.poll}
                  isOwner={isOwner}
                  paddingHorizontal={isDetail ? 12 : 8}
                />
              </View>
            ) : null}
            <View
              style={[
                styles.rowButtons,
                {
                  // Detail (Figma): dots below the media, row inset 12
                  // Figma feed: media → 12 → action bar; with a carousel the
                  // dots row sits between them (media → 8 → dots → 8 → bar)
                  marginTop: isDetail
                    ? images?.length > 1
                      ? 26
                      : 8
                    : images?.length > 1 && !isPollPost(item)
                    ? 8
                    : // poll (Figma 8100:2384): meta row → 8 → pill row pad 4
                      12,
                  paddingHorizontal: isDetail ? 12 : 8,
                },
              ]}
            >
              {/* Upvote Button */}
              <TouchableOpacity
                onPress={() =>
                  !item?.privacy?.upvote
                    ? ToastMessage(
                        "User has disabled upvoting on this post",
                        "error",
                      )
                    : handleVote("upvote")
                }
                onStartShouldSetResponder={() => true}
                disabled={isVoting}
                style={[
                  styles.rowbtn,
                  styles.rowbtnSpread,
                  { backgroundColor: colors.surfaceAlt },
                  hasUpvoted() && {
                    backgroundColor: "rgba(55, 184, 116, 0.16)",
                  },
                ]}
              >
                <Icons
                  family="MaterialSymbolsRounded"
                  name="arrow_upward"
                  size={16}
                  color={hasUpvoted() ? UPVOTE_GREEN : colors.text}
                />
                <AnimatedNumber
                  value={formatCount(localUpvotes.length)}
                  fontFamily={fonts.medium}
                  fontSize={12}
                  letterSpacing={-0.06}
                  color={hasUpvoted() ? UPVOTE_GREEN : colors.text}
                />
              </TouchableOpacity>

              {/* Downvote Button */}
              <TouchableOpacity
                onPress={() =>
                  !item?.privacy?.upvote
                    ? ToastMessage(
                        "Downvoting is disabled",
                        "error",
                      )
                    : handleVote("downvote")
                }
                onStartShouldSetResponder={() => true}
                disabled={isVoting}
                style={[
                  styles.rowbtn,
                  styles.rowbtnSpreadRev,
                  { backgroundColor: colors.surfaceAlt },
                  hasDownvoted() && {
                    backgroundColor:
                      themeMode === "dark" ? COLORS.white : COLORS.black,
                  },
                ]}
              >
                <AnimatedNumber
                  value={formatCount(localDownvotes.length)}
                  fontFamily={fonts.medium}
                  fontSize={12}
                  letterSpacing={-0.06}
                  color={
                    hasDownvoted()
                      ? themeMode === "dark"
                        ? COLORS.black
                        : COLORS.white
                      : colors.text
                  }
                />
                <Icons
                  family="MaterialSymbolsRounded"
                  name="arrow_downward"
                  size={16}
                  color={
                    hasDownvoted()
                      ? themeMode === "dark"
                        ? COLORS.black
                        : COLORS.white
                      : colors.iconMuted
                  }
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={
                  item?.privacy?.comment == false
                    ? () =>
                        ToastMessage(
                          "User has disabled comment on this post",
                          "error",
                        )
                    : onCommentPress
                }
                onStartShouldSetResponder={() => true}
                style={[
                  styles.rowbtn,
                  styles.rowbtnSpread,
                  { backgroundColor: colors.surfaceAlt },
                ]}
              >
                <Icons
                  family="MaterialSymbolsRounded"
                  name="chat_bubble"
                  size={16}
                  color={COLORS.gray48}
                />
                <AnimatedNumber
                  value={formatCount(commentsCount)}
                  fontFamily={fonts.medium}
                  fontSize={12}
                  letterSpacing={-0.06}
                  color={colors.text}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() =>
                  item?.privacy?.share == false
                    ? ToastMessage(
                        "User has disabled share on this post",
                        "error",
                      )
                    : setShowShareModal(true)
                }
                onStartShouldSetResponder={() => true}
                style={[
                  styles.rowbtn,
                  styles.rowbtnSpread,
                  { backgroundColor: colors.surfaceAlt },
                ]}
              >
                <Icons
                  family="MaterialSymbolsRounded"
                  name="north_east"
                  size={16}
                  color={COLORS.gray48}
                />
                <AnimatedNumber
                  value={formatCount(stats?.shares || 0)}
                  fontFamily={fonts.medium}
                  fontSize={12}
                  letterSpacing={-0.06}
                  color={colors.text}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.rowbtn,
                  styles.rowbtnSpread,
                  { backgroundColor: colors.surfaceAlt },
                ]}
                onPress={() =>
                  item?.privacy?.repost == false
                    ? ToastMessage(
                        "User has disabled repost on this post",
                        "error",
                      )
                    : setShowRepostModal(true)
                }
                onStartShouldSetResponder={() => true}
              >
                <Icons
                  family="MaterialSymbolsRounded"
                  name="repeat"
                  size={16}
                  color={COLORS.gray48}
                />
                <AnimatedNumber
                  value={formatCount(repostsCount)}
                  fontFamily={fonts.medium}
                  fontSize={12}
                  letterSpacing={-0.06}
                  color={colors.text}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() =>
                  item?.privacy?.save == false
                    ? ToastMessage(
                        "User has disabled save on this post",
                        "error",
                      )
                    : handleSaveToggle()
                }
                onStartShouldSetResponder={() => true}
                disabled={isSaving}
                style={[
                  styles.rowbtn,
                  styles.rowbtnSpread,
                  { backgroundColor: colors.surfaceAlt },
                  isSaved && {
                    backgroundColor:
                      themeMode === "dark" ? COLORS.white : COLORS.black,
                  },
                ]}
              >
                <Icons
                  family="MaterialSymbolsRoundedFilled"
                  name="bookmark_add"
                  size={16}
                  color={
                    isSaved
                      ? themeMode === "dark"
                        ? COLORS.black
                        : COLORS.white
                      : colors.iconMuted
                  }
                />
                <AnimatedNumber
                  value={formatCount(localSaves)}
                  fontFamily={fonts.medium}
                  fontSize={12}
                  letterSpacing={-0.06}
                  color={
                    isSaved
                      ? themeMode === "dark"
                        ? COLORS.black
                        : COLORS.white
                      : colors.text
                  }
                />
              </TouchableOpacity>
            </View>
            {hasReactedRow && (
              <View
                style={[
                  styles.row,
                  // Figma Frame 9 (8100:2472): pill row (32, pad 4) → 8 →
                  // reacted row (16) ⇒ 4 + 8 below the 28 pills; pinned to 16
                  // (the 12pt line boxes overflow it symmetrically)
                  { gap: 4, marginTop: 12 },
                  !isDetail && { height: 16 },
                  isDetail && { paddingHorizontal: 16, marginTop: 8 },
                ]}
              >
                {item?.friendLikes[0]?.profile?.avatar ||
                myAvatar ? (
                  <ImageFast
                    source={{
                      uri:
                        item?.friendLikes[0]?.profile?.avatar ||
                        myAvatar,
                    }}
                    style={{ height: 16, width: 16, borderRadius: 99 }}
                  />
                ) : (
                  <View
                    style={{
                      height: 16,
                      width: 16,
                      borderRadius: 99,
                      backgroundColor:
                        item?.friendLikes[0]?.profile?.profileColor ||
                        myProfileColor,
                    }}
                  />
                )}
                <CustomText
                  label={`${item?.friendLikes[0]?.firstName}${
                    item?.friendLikes?.length > 1
                      ? ` & ${item.friendLikes.length - 1} friend${
                          item.friendLikes.length - 1 > 1 ? "s" : ""
                        }`
                      : ""
                  }`}
                  // Detail (Figma): Medium 14 / −0.5%; feed: 12
                  fontSize={isDetail ? 14 : 12}
                  letterSpacing={isDetail ? -0.07 : -0.06}
                  fontFamily={fonts.medium}
                />
                <CustomText
                  label={"reacted to this post"}
                  fontSize={12}
                  letterSpacing={-0.06}
                  fontFamily={fonts.regular}
                  color={COLORS.gray48}
                />
              </View>
            )}

            {/* Detail (Figma): no top-comment / "View all" — the comments
                list is right below */}
            {!isDetail && item?.topComment?.author?.firstName && (
              <View
                style={[
                  styles.row,
                  // Figma Frame 9: reacted row → 8 → comment row; straight
                  // after the pills: 4 (pill row pad) + 8
                  {
                    justifyContent: "space-between",
                    marginTop: hasReactedRow ? 8 : 12,
                    // Figma row 16 (16 icons); 12pt line boxes overflow it
                    height: 16,
                  },
                ]}
              >
                <View style={[styles.row, { gap: 4, paddingHorizontal: 0 }]}>
                  <CustomText
                    label={item?.topComment?.author?.firstName}
                    fontSize={12}
                    letterSpacing={-0.12}
                    fontFamily={fonts.medium}
                  />
                  <View
                    style={{
                      height: 4,
                      width: 4,
                      borderRadius: 99,
                      backgroundColor: "rgba(255, 255, 255, 0.16)",
                    }}
                  />
                  <CustomText
                    label={"With the most liked comment"}
                    fontSize={12}
                    letterSpacing={-0.12}
                    fontFamily={fonts.regular}
                    color={colors.text}
                  />
                </View>
                <View style={[styles.row, { gap: 4, paddingHorizontal: 0 }]}>
                  <Icons
                    family="MaterialSymbolsRoundedFilled"
                    name="group"
                    size={16}
                    color={COLORS.gray48}
                  />
                  <CustomText
                    label={formatCount(
                      item?.topComment?.stats?.likes ||
                        item?.topComment?.likes?.length ||
                        0,
                    )}
                    fontSize={12}
                    fontFamily={fonts.medium}
                  />
                  <Icons
                    family="MaterialSymbolsRounded"
                    name="arrow_upward"
                    size={14}
                    color={colors.text}
                  />
                </View>
              </View>
            )}
            {!isDetail && commentsCount > 0 && (
              <CustomText
                label={`View all ${formatCount(commentsCount)} comments`}
                fontSize={12}
                letterSpacing={-0.06}
                color={COLORS.gray48}
                fontFamily={fonts.regular}
                // Figma Frame 2085663870: comment row → 8 → "View all" cap
                // (Frame 9: reacted → 8; pills → 4 + 8); minus the 12pt line
                // box above the cap
                marginTop={
                  (hasTopComment || hasReactedRow ? 8 : 12) - 0.353 * 12
                }
                marginLeft={8}
              />
            )}
            <CustomText
              // edited within its 15-minute window → "· Edited" (client, Dec 7)
              label={item?.editedAt ? `${timeAgo} · Edited` : timeAgo}
              color={COLORS.gray48}
              // Detail (Figma): Regular 12 / −0.5% @48%; feed: 10
              fontSize={isDetail ? 12 : 10}
              letterSpacing={isDetail ? -0.06 : -0.05}
              marginLeft={isDetail ? 16 : 8}
              // Figma Frame 7: comments block → 12 → time; Frame 9: reacted
              // row → 8 → time; pills → 4 + 8. Cap to cap: minus the 10pt
              // line box above the time cap (and the 12pt one below "View all")
              marginTop={
                isDetail
                  ? 4
                  : commentsCount > 0
                  ? 12 - 0.35 * 12 - 0.353 * 10
                  : hasTopComment
                  ? 12 - 0.353 * 10
                  : hasReactedRow
                  ? 8 - 0.353 * 10
                  : 12 - 0.353 * 10
              }
              fontFamily={fonts.regular}
            />
          </View>
        </TouchableOpacity>

        {/* Perf: the 8 sheets below (7 FloatingSheets + a modal, each with
            its own Reanimated values and a Modal host) are only built once
            this card first opens one of them — before, every card in the
            list window carried all of them while hidden. */}
        {sheetsMounted ? (
        <>
        <EditModal
          isVisible={showModal}
          onClose={() => setShowModal(false)}
          displayName={displayName}
          username={username}
          postCaption={description}
          isOwner={isOwner}
          // editable for 15 minutes after publishing (client, Dec 7)
          canEdit={isPostEditable(item)}
          user={item?.author}
          // report → the Submit Report form, then the Report-Sent screen
          onReport={
            item?.author?._id
              ? () => setTimeout(() => navigation.navigate("ReportChat", { user: item.author, postId: item._id }), 500)
              : undefined
          }
          onEditPress={() => {
            setShowModal(false);
            setTimeout(() => {
              navigation.navigate("CreatePost", {
                editMode: true,
                postData: item,
              });
            }, 700);
          }}
          onReschedulePress={() => {
            setShowModal(false);
            setTimeout(() => {
              navigation.navigate("CreatePost", {
                editMode: true,
                postData: item,
              });
            }, 700);
          }}
          onDeletePress={() => {
            // dissolve first, delete when the particles are gone — but only
            // once the sheet has fully closed: starting it while the native
            // modal was still fading out left the dimmed backdrop stuck on
            // screen until the next tap (simulator check, Dec 3)
            pendingDissolve.current = true;
            setShowModal(false);
            // safety net if the modal never reports its dismissal
            setTimeout(() => {
              if (!pendingDissolve.current) return;
              pendingDissolve.current = false;
              startDissolve();
            }, 700);
          }}
          onClosed={() => {
            if (!pendingDissolve.current) return;
            pendingDissolve.current = false;
            startDissolve();
          }}
          onHidePost={onHidePost}
          onHideUserPosts={onHideUserPosts}
        />
        <CreatorSummary
          isVisible={showCreatorSummary}
          onClose={() => setShowCreatorSummary(false)}
          onMore={handleCreatorSummaryMore}
          user={item?.author}
        />
        <SummaryMore
          isVisible={showSummaryMore}
          onClose={() => setShowSummaryMore(false)}
          onViewProfile={handleViewProfile}
          userId={item?.author?._id}
          isFollowing={isFollowingUser}
          onSendMessage={() => {
            setShowSummaryMore(false);
            setTimeout(() => {
              navigation.navigate("InboxScreen", {
                recipientId: item?.author?._id,
                recipientName: `${item?.author?.firstName} ${item?.author?.lastName}`,
                otherUser: item?.author,
              });
            }, 700);
          }}
          onRemoveFriend={handleFollowPress}
          onReportPost={() => {
            console.log("Report post from summary");
            setShowSummaryMore(false);
          }}
        />
        <ShareModal
          isVisible={showShareModal}
          onClose={() => setShowShareModal(false)}
          postImage={images[0] || Images.person}
          username={username}
          date={timeAgo}
          onShareToStory={async () => {
            const isVideo = (url) => {
              return /\.(mp4|mov|avi|mkv|webm|flv|wmv|m4v)(\?.*)?$/i.test(url);
            };
            try {
              const url = images[0] || "";
              const mediaType = isVideo(url) ? "video" : "image";

              await Promise.all([
                post(`posts/${item?._id}/repost`, {
                  type: "share",
                }),
                post("stories", {
                  media: {
                    url: url,
                    type: mediaType,
                  },
                  status: "active",
                  postId: item?._id,
                }),
              ]);

              setShowShareModal(false);
              ToastMessage("Post share to story successfully", "success");
            } catch (error) {
              console.log("Error sharing to story:", error);
              ToastMessage("Failed to share to story", "error");
            }
          }}
          postId={item?._id}
        />
        <RepostModal
          isVisible={showRepostModal}
          onClose={() => setShowRepostModal(false)}
          postImage={images[0] || Images.person}
          username={username}
          date={timeAgo}
          onRepost={() => console.log("Repost")}
          onRespond={() => console.log("Respond")}
          onUseMedia={() => console.log("Use Media")}
          item={item}
        />

        <FollowSheet
          visible={showFollowSheet}
          onDismiss={() => setShowFollowSheet(false)}
          creator={item?.author}
          collaborators={followCollaborators}
        />

        <TaggedSheet
          visible={showTagged}
          onDismiss={() => setShowTagged(false)}
          sponsors={taggedSponsors}
          collaborators={taggedCollaborators}
        />

        {/* Viewer Modal */}
        <ViewerModal
          isVisible={showViewerModal}
          onDisable={() => setShowViewerModal(false)}
          viewersCount={item?.stats?.views || 0}
          postId={item?._id}
        />
        </>
        ) : null}
      </Animated.View>
      </GestureDetector>
      <DissolveOverlay
        active={dissolving}
        width={cardSize.width}
        height={cardSize.height}
        color={COLORS.buttonColor}
        coverColor={colors.background}
        onDone={onDissolveDone}
      />
    </View>
  );
};

export default PostCard;

const createStyles = (colors, themeMode) =>
  StyleSheet.create({
    // quoted original of a response: 10 from the caption block (Figma gap 10)
    quotedCard: { marginTop: 10 - 0.35 * 14, marginBottom: 8 },
    mainContainer: {
      paddingTop: 12,
      // Figma card pad B12 below the time cap; the 10pt time text's 1.4
      // line box already adds 0.35 × 10 below the cap
      paddingBottom: 12 - 0.35 * 10,
      backgroundColor: colors.background,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 8,
    },
    // Figma action pill: 56.5 fill × 28, r4, pad 6/2/4/2, gap 2, left-aligned
    rowbtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: 2,
      backgroundColor:
        themeMode === "dark" ? "#FFFFFF0A" : "rgba(18, 18, 18, 0.04)",
      paddingLeft: 6,
      paddingRight: 4,
      paddingVertical: 2,
      borderRadius: 4,
      height: 28,
      flex: 1,
      minWidth: 0,
    },
    // Figma action pills (56.5 × 28, r4):
    //  upvote   icon left / count right, pad L4 R6
    //  downvote count left / icon right, pad L8 R4
    //  others   icon + 4 + count, left-aligned, pad L4
    rowbtnSpread: {
      justifyContent: "space-between",
      paddingLeft: 4,
      paddingRight: 6,
    },
    rowbtnSpreadRev: {
      justifyContent: "space-between",
      paddingLeft: 8,
      paddingRight: 4,
    },
    // Figma (node 7431-1316): comment pill — 16 icon · 2 · count,
    // left-aligned, pad L6 R4 T2 B2
    rowbtnComment: {
      justifyContent: "flex-start",
      gap: 2,
      paddingLeft: 6,
      paddingRight: 4,
    },
    // Figma (7431-1321/1326/1330): share / repost / save — 16 icon · 2 ·
    // count, left-aligned, pad L4 R4 T2 B2
    rowbtnLead: {
      justifyContent: "flex-start",
      gap: 2,
      paddingLeft: 4,
      paddingRight: 4,
    },
    rowBetween: {
      flexDirection: "row",
      width: "100%",
      alignItems: "center",
      justifyContent: "space-between",
    },
    // Figma: 32 ring (2px profile colour + 2 pad) → 24 avatar
    avatar: {
      height: 32,
      width: 32,
      borderRadius: 99,
    },
    noInset: { paddingHorizontal: 0 },
    // Figma: name cap 3 below the 32 row's top, username cap 18 below it.
    // Two 1.4 line boxes (19.6) put them 19.6 apart → pull the username up
    // 1.6 and drop the column 0.86 (×2, it is centred in the row)
    userInfo: {
      marginLeft: 8,
      marginTop: 1.72,
    },
    nameRow: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: -1.6,
    },
    verifiedIcon: {
      marginLeft: 2,
    },
    moreButton: {
      height: 32,
      width: 32,
      borderRadius: 99,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 8,
    },
    wrapper: {
      gap: 4,
      flexWrap: "wrap",
      flexDirection: "row",
      paddingHorizontal: 8,
      alignItems: "center",
    },
    cardBg: {
      backgroundColor:
        themeMode === "dark"
          ? "rgba(18, 18, 18, 0.44)"
          : "rgba(255, 255, 255, 0.44)",
      paddingLeft: 6,
      paddingRight: 7.5,
      borderRadius: 99,
      position: "absolute",
      overflow: "hidden",
      top: 16,
      height: 24,
      left: 18,
      justifyContent: "center",
      alignItems: "center",
    },
    rowSwipper: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginVertical: 8,
      alignSelf: "center",
    },
    rowButtons: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingVertical: 0,
    },
    // Figma: dots centred ~17pt above the media bottom
    // Figma feed carousel: dots 6 tall, 8 below the media, active 30 × 6 gold
    dotsRow: {
      marginTop: 8,
      height: 8,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 4,
    },
    feedDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "rgba(161, 147, 117, 0.16)",
    },
    feedDotActive: {
      width: 30,
      backgroundColor: COLORS.buttonColor,
    },
    followingIconBtn: {
      width: 36,
      height: 32,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    dotsOverlay: {
      position: "absolute",
      bottom: 14,
      alignSelf: "center",
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      zIndex: 2,
    },
    // Figma: inactive 6 × 6 dark, active 32 × 6 white, gap 4
    dot: {
      height: 6,
      width: 6,
      borderRadius: 99,
      backgroundColor: "rgba(18, 18, 18, 0.56)",
    },
    dotActive: {
      width: 32,
      height: 6,
      backgroundColor: COLORS.white,
    },
    glowBg: {
      position: "absolute",
      left: 12,
      right: 12,
      borderRadius: 12,
      opacity: 0.8,
      shadowOpacity: 0.9,
      shadowRadius: 20,
      shadowOffset: { width: 0, height: 0 },
      elevation: 50,
    },
    scrollView: {
      borderRadius: 8,
    },
    // Blurred media backdrop only — no coloured shadow (Figma has none)
    glowShadowContainer: {
      position: "absolute",
      borderRadius: 8,
      shadowOpacity: 0,
      elevation: 0,
    },

    ambientWrapper: {
      width: "100%",
      height: "100%",
      borderRadius: 8,
      overflow: "hidden",
    },
    videoOverlay: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(0,0,0,0.1)",
      borderRadius: 8,
    },
    playIcon: {
      width: 50,
      height: 50,
      tintColor: "rgba(255,255,255,0.8)",
    },
    modalContent: {
      backgroundColor: colors.cardColor,
      borderRadius: 12,
      width: "90%",
      alignSelf: "center",
      overflow: "hidden",
    },
    modalButton: {
      paddingVertical: 16,
      paddingHorizontal: 20,
      alignItems: "center",
    },
    modalDivider: {
      height: 1,
      backgroundColor:
        themeMode === "dark"
          ? "rgba(255, 255, 255, 0.1)"
          : "rgba(18, 18, 18, 0.1)",
    },
    swipeRightIndicator: {
      position: "absolute",
      right: 10,
      top: "50%",
      transform: [{ translateY: -25 }],
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      flexDirection: "row",
      alignItems: "center",
      zIndex: -10,
    },
    swipeLeftIndicator: {
      position: "absolute",
      left: 10,
      top: "50%",
      transform: [{ translateY: -25 }],
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 20,
      flexDirection: "row",
      alignItems: "center",
      zIndex: -10,
    },
    swipeIndicatorContent: {
      alignItems: "center",
    },
    swipeIcon: {
      height: 80,
      width: 80,
      tintColor: COLORS.white,
    },
    investmentCard: {
      alignSelf: "flex-start",
      paddingHorizontal: 6,
      justifyContent: "center",
      borderRadius: 4,
      backgroundColor: "rgba(55, 184, 116, 0.48)",
      marginTop: 10,
      height: 20,
      marginHorizontal: 8,
      width: 143,
      alignItems: "center",
    },
    backButton: {
      borderRadius: 99,
      backgroundColor:
        themeMode === "dark" ? COLORS.inputBg : "rgba(18, 18, 18, 0.04)",
      height: 40,
      width: 40,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    repostButton: {
      height: 32,
      width: 32,
      borderRadius: 99,
      alignItems: "center",
      justifyContent: "center",
    },
    truncationProbe: {
      position: "absolute",
      left: 0,
      right: 0,
      opacity: 0,
    },
    adChip: {
      height: 24,
      borderRadius: 100,
      paddingHorizontal: 8,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: "rgba(255, 255, 255, 0.04)",
      borderWidth: 1,
      borderColor: "rgba(255, 255, 255, 0.16)",
    },
    tagWrapper: {
      gap: 4,
      flexWrap: "wrap",
      flexDirection: "row",
      alignItems: "center",
    },

    tagBg: {
      backgroundColor:
        themeMode === "dark" ? COLORS.inputBg : "rgba(18, 18, 18, 0.04)",
      flexDirection: "row",
      alignItems: "center",
      // Figma chip (8100:2417): h24, r100, pad L6 R7.5
      borderRadius: 99,
      paddingLeft: 6,
      paddingRight: 7.5,
      height: 24,
    },
    detailViewersRow: {
      position: "absolute",
      // Figma: 16pt row at 12 from the media bottom (the 24pt fullscreen
      // frame overhangs it by 4 each side, as in Figma)
      bottom: 12,
      height: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      zIndex: 3,
    },
    fullscreenBtn: {
      width: 24,
      height: 24,
      marginVertical: -4,
      marginRight: -5,
      alignItems: "center",
      justifyContent: "center",
    },
    person: {
      height: 16,
      width: 16,
      borderRadius: 99,
    },
    findPostsRow: {
      flexDirection: "row",
      alignItems: "center",
      height: 32,
      borderRadius: 100,
      paddingLeft: 8,
      paddingRight: 10,
      marginHorizontal: 8,
      // Figma: last block of the header (pad B8) → 8 → media / poll options
      marginBottom: 8,
      // Figma 8100:2443: icon → 2 → text, chevron space-between
      gap: 2,
    },
    findPostsTextWrap: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
    },
    // Figma (7431-1381): caption pill hugs its text, centred between the
    // mute and time pills (row is space-between) — h24, r100, pad L8 R10,
    // 12 icon · 4 · Medium 12 white, fill #121212 @80%, no blur
    subtitlePill: {
      flexShrink: 1,
      height: 24,
      borderRadius: 100,
      backgroundColor: "rgba(18, 18, 18, 0.8)",
      flexDirection: "row",
      alignItems: "center",
      paddingLeft: 8,
      paddingRight: 10,
      marginHorizontal: 8,
      overflow: "hidden",
    },
    // Figma (7431-1378 / 7431-1387): mute + time pills — h32 hug, pad H10
    // V2, r100, white @4% + background blur 16 (mute = 10 · 16 icon · 10 = 36)
    videoPill: {
      height: 32,
      minWidth: 36,
      paddingHorizontal: 10,
      borderRadius: 100,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255, 255, 255, 0.04)",
    },
    // Figma (7431-1292): image post group / repost circles — #121212 @16%
    // over a background blur 16
    mediaBtnTint: {
      ...StyleSheet.absoluteFillObject,
      borderRadius: 100,
      backgroundColor: "rgba(18, 18, 18, 0.16)",
    },
    topBlurContainer: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      overflow: "hidden",
      zIndex: 1,
    },
    bottomBlurContainer: {
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
      overflow: "hidden",
      zIndex: 1,
    },
  });
