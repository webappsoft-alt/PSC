import { PSC_TOPIC_NAMES } from "../../../utils/feedTopics";
import { PullRefreshSlot, usePscPullRefresh } from "../../../components/PullRefreshIndicator";
import {
  useFocusEffect,
  useIsFocused,
  useNavigation,
} from "@react-navigation/native";
import moment from "moment/moment";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppState,
  Animated,
  DeviceEventEmitter,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  View,
} from "react-native";
import ReactNativeHapticFeedback from "react-native-haptic-feedback";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import fonts from "../../../assets/fonts";
import CustomText from "../../../components/CustomText";
import Divider from "../../../components/Divider";
import ScreenWrapper from "../../../components/ScreenWrapper";
import { useSocket } from "../../../components/SocketProvider";
import UpdateUserLocation from "../../../components/UpdateUserLocation";
import { useTabBarActions } from "../../../navigation/TabStack";
import useScrollEdgeBlur from "../../../hooks/useScrollEdgeBlur";
import { del, get, post } from "../../../services/ApiRequest";
import { selectStoryUploadStatus } from "../../../store/reducer/appSlice";
import { setLocation } from "../../../store/reducer/usersSlice";
import { COLORS } from "../../../utils/COLORS";
import { useTheme } from "../../../contexts/ThemeContext";
import { getProfile } from "../../../utils/constants";
import { ToastMessage } from "../../../utils/ToastMessage";
import useLocation from "../../../utils/useLocation";
import FeedComposerRow from "./molecules/FeedComposerRow";
import { evaluateNavTone } from "../../../utils/navTone";
import {
  resetHomeNavHide,
  snapHomeNavHide,
  trackHomeNavScroll,
} from "../../../utils/navBarMotion";
import EmptyState from "../../../components/EmptyState";
import {
  FEED_HEADER_COLLAPSE,
  feedHeaderHeight,
} from "./molecules/FeedHeader";
import MomentCard from "./molecules/MomentCard";
import NewPostsPill from "./molecules/NewPostsPill";
import FeedPostItem from "./molecules/FeedPostItem";
import FeedEventCard from "./molecules/FeedEventCard";
import PostCard from "./molecules/PostCard";
import PostCardSkeleton from "./molecules/PostCardSkeleton";
import RadioCard from "./molecules/RadioCard";
import ReelCard from "./molecules/ReelCard";
import TendingTopic from "./molecules/TendingTopic";
import TrendingIndividual from "./molecules/TrendingIndividual";
import QuestionModal from "../../../components/QuestionModal";
import GiftModal from "../../../components/GiftModal";

const TAB_NAMES = PSC_TOPIC_NAMES;
// a return to the feed re-fetches posts / the meta batch only if older than
// this (client: tabs refresh about once a minute, not on every visit)
const FEED_STALE_MS = 60 * 1000;

const areTopicListsEqual = (current = [], next = []) => {
  if (current.length !== next.length) return false;
  return current.every(
    (item, index) =>
      item?._id === next[index]?._id &&
      item?.tag === next[index]?.tag &&
      item?.topic === next[index]?.topic,
  );
};


// native-driven scroll offset (Animated.event useNativeDriver) needs an Animated list
const AnimatedFlatList = Animated.createAnimatedComponent(FlatList);

const Home = ({
  route,
  pagerProgress,
  onSetPage,
  isFocusedPage,
  sharedTab,
  sharedTabNames,
  sharedElectionId,
  sharedTag,
  feedFilters,
}) => {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const { socket } = useSocket();
  const { colors } = useTheme();
  const isFocus = useIsFocused();
  const activeFocus = isFocusedPage !== undefined ? isFocusedPage : isFocus;
  const [viewablePostId, setViewablePostId] = useState(null);
  const tab = sharedTab;
  const [posts, setPosts] = useState([]);
  const [unfollowedPosts, setUnfollowedPosts] = useState([]);
  // upcoming events mixed into the feed (Figma Home-Feed event card)
  const [feedEvents, setFeedEvents] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  // iOS pull-to-refresh is the shared PSC one (components/PullRefreshIndicator;
  // the native RefreshControl left its ~60pt inset stuck under the floating
  // header on Fabric). `refreshing` here is only ever on for a pull.
  const onRefreshRef = useRef(null);
  const [skeletonLoading, setSkeletonLoading] = useState(true);
  const [isFirstLoad, setIsFirstLoad] = useState(true);
  const [storiesData, setStoriesData] = useState([]);
  const [myStoriesData, setMyStoriesData] = useState([]);
  const [radioData, setRadioData] = useState([]);
  const [hashtags, setHashtags] = useState([]);
  const [selectedHashtag, setSelectedHashtag] = useState(null);
  const [trendingTopics, setTrendingTopics] = useState([]);
  const [selectedTrendingTopic, setSelectedTrendingTopic] = useState(null);
  const { getCurrentLocation } = useLocation();
  const getLocation = useCallback(async () => {
    const location = await getCurrentLocation();
    if (location) {
      dispatch(setLocation(location));
    }
  }, [dispatch, getCurrentLocation]);

  const [error, setError] = useState(null);
  const storyUploadStatus = useSelector(selectStoryUploadStatus);
  // Only the part of the location the feed query uses: the stored location
  // object changes on every GPS fix (timestamp, accuracy…) and used to
  // re-create fetchPosts → a second full feed load right after launch
  const feedAreaKey = useSelector((state) => {
    const loc = state.users.location;
    if (!loc?.feedArea) return "";
    if (loc.city) return `city:${loc.city}`;
    if (loc.latitude && loc.longitude) return `geo:${loc.latitude},${loc.longitude}`;
    return "";
  });

  const [feedType, setFeedType] = useState(route?.params?.feedType || "social");
  const {
    setIsTabBarVisible,
    setFeedRowVisible,
    feedRowAnim,
    reportPageEdges,
    feedScrollY,
  } = useTabBarActions();
  // shared with the pager's Feed header: its blur follows this offset
  // directly (JS-driven, same frame as the list)
  const localScrollY = useRef(new Animated.Value(0)).current;
  const scrollY = feedScrollY || localScrollY;
  // the shared pull-to-refresh: hold, trigger and loader modes live in the
  // hook; the loader follows the feed's own (native) offset
  const pull = usePscPullRefresh({
    refreshing,
    onRefresh: () => onRefreshRef.current?.(),
  });
  const pullLoader = useMemo(() => ({ ...pull, pullY: scrollY }), [pull, scrollY]);
  // feed header / bottom-nav blur only while posts sit under them
  const edge = useScrollEdgeBlur({
    onChange: (edges) => reportPageEdges?.("Home", edges),
  });
  const lastContentOffset = useRef(0);
  const scrollRef = useRef(null);
  const pullSetScroller = pull.setScroller;
  const setListRef = useCallback(
    (r) => {
      scrollRef.current = r;
      pullSetScroller(r);
    },
    [pullSetScroller],
  );
  const hasFeedContentRef = useRef(false);
  const isFirstLoadRef = useRef(true);
  const viewedPostIdsRef = useRef(new Set());
  // when the post lists / the meta batch were last requested (see the focus
  // effects below) — stamped by every caller so a pull, the pill or the
  // per-minute refresh never doubles up with the focus reload of the meta
  const lastFetchRef = useRef({ fn: null, at: 0 });
  const lastMetaRef = useRef(0);

  const tabBarVisibleRef = useRef(true);

  useEffect(() => {
    getLocation();
  }, [getLocation]);

  // The feed offset is a module singleton (utils/navBarMotion) shared with
  // the bar, the "+" and the Feed/Shorts row. A remounted feed (account
  // switch, re-login, reload) starts at the top but keeps the old offset
  // until its first scroll event: the bar stayed hidden and the Feed row
  // collapsed over an empty gap. Start every mount from the top.
  useEffect(() => {
    scrollY.setValue(0);
    lastContentOffset.current = 0;
    trackHomeNavScroll(0);
    resetHomeNavHide(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // runs on the JS thread for every scroll event (the offset itself is
  // tracked natively — see onScroll)
  // The bottom nav / "+" no longer wait for this JS listener: they follow
  // the feed's native scroll offset (utils/navBarMotion) and react at once.
  const pullTrack = pull.track;
  const handleScrollValue = useCallback((value) => {
    // the pull-to-refresh arms itself from the live offset
    pullTrack(value);
    // adaptive tab bar: re-check the media under the bar (once per frame)
    evaluateNavTone();
    trackHomeNavScroll(value);
    if (value < 0) return;
    lastContentOffset.current = value;
  }, [pullTrack]);

  // a scroll that ends half-way finishes the bar/"+" motion (hidden or shown)
  const navSnapTimer = useRef(null);
  const pullEndDrag = pull.onEndDrag;
  const onScrollEndDragSnap = useCallback(
    (e) => {
      pullEndDrag(e);
      // momentum may follow the drag — only snap if it does not
      if (navSnapTimer.current) clearTimeout(navSnapTimer.current);
      navSnapTimer.current = setTimeout(() => {
        navSnapTimer.current = null;
        snapHomeNavHide();
      }, 90);
    },
    [pullEndDrag],
  );
  const onMomentumBeginCancelSnap = useCallback(() => {
    if (navSnapTimer.current) {
      clearTimeout(navSnapTimer.current);
      navSnapTimer.current = null;
    }
  }, []);
  const onMomentumEndSnap = useCallback(() => {
    onMomentumBeginCancelSnap();
    snapHomeNavHide();
  }, [onMomentumBeginCancelSnap]);
  useEffect(() => onMomentumBeginCancelSnap, [onMomentumBeginCancelSnap]);

  // coming back to the Feed page of the pager (from Shorts, Profile…): the
  // bar starts shown, whatever the feed offset was when we left
  useEffect(() => {
    if (activeFocus) resetHomeNavHide(lastContentOffset.current);
  }, [activeFocus]);

  useFocusEffect(
    useCallback(() => {
      // When the Feed page comes into focus, show the bottom tab — not
      // while the pager sits on Shorts (full-bleed, no bar: Figma Shorts)
      if (!activeFocus) return;
      tabBarVisibleRef.current = true;
      setIsTabBarVisible(true);
      setFeedRowVisible?.(true);
      resetHomeNavHide(lastContentOffset.current);
    }, [activeFocus, setIsTabBarVisible, setFeedRowVisible]),
  );

  useEffect(() => {
    const type = route?.params?.feedType || "social";
    if (type !== feedType) {
      setSkeletonLoading(true); // Show skeleton instantly
      setPosts([]); // Clear old posts instantly
      setUnfollowedPosts([]);
      setFeedType(type);
    }
  }, [route?.params?.feedType]);

  useEffect(() => {
    const unsubscribe = navigation.addListener("tabPress", (e) => {
      if (!isFocus) return;

      const currentOffset = lastContentOffset.current || 0;

      // Check if we are scrolled down significantly
      if (currentOffset > 50) {
        e.preventDefault();

        const scrollComp = scrollRef.current;
        if (scrollComp) {
          // Try multiple ways to scroll to top, covering Animated wrappers and different ScrollView/FlatList types
          if (typeof scrollComp.scrollToOffset === "function") {
            scrollComp.scrollToOffset({ offset: 0, animated: true });
          } else if (typeof scrollComp.scrollTo === "function") {
            scrollComp.scrollTo({ y: 0, animated: true });
          } else if (typeof scrollComp.scrollToPosition === "function") {
            scrollComp.scrollToPosition(0, 0, true);
          } else if (typeof scrollComp.getNode === "function") {
            const node = scrollComp.getNode();
            if (node) {
              if (typeof node.scrollToOffset === "function") {
                node.scrollToOffset({ offset: 0, animated: true });
              } else if (typeof node.scrollTo === "function") {
                node.scrollTo({ y: 0, animated: true });
              } else if (typeof node.scrollToPosition === "function") {
                node.scrollToPosition(0, 0, true);
              }
            }
          }
        }
      }
    });

    return unsubscribe;
  }, [navigation, isFocus]);

  const getStories = useCallback(async () => {
    try {
      const response = await get("stories");
      setStoriesData(response.data?.data || []);
    } catch (error) {
      console.log("getStories error", error);
    }
  }, []);

  const getMyStories = useCallback(async () => {
    try {
      const response = await get(`stories/me`);
      setMyStoriesData(response.data?.data || []);
    } catch (error) {
      console.log("getStoriesMy error", error);
    }
  }, []);

  const fetchHashtags = useCallback(async () => {
    try {
      const response = await get("hashtag/top?&type=post");
      if (response?.data?.success && response?.data?.data?.hashtags) {
        const nextHashtags = response.data.data.hashtags.slice(0, 8);
        setHashtags((currentHashtags) =>
          areTopicListsEqual(currentHashtags, nextHashtags)
            ? currentHashtags
            : nextHashtags,
        );
      }
    } catch (error) {
      console.log("fetchHashtags error", error);
    }
  }, []);

  const fetchTrendingTopics = useCallback(async () => {
    try {
      const response = await get("posts/trending-topics?type=post");
      if (response?.data?.success && response?.data?.data) {
        const nextTrendingTopics = response.data.data.slice(0, 6);
        setTrendingTopics((currentTrendingTopics) =>
          areTopicListsEqual(currentTrendingTopics, nextTrendingTopics)
            ? currentTrendingTopics
            : nextTrendingTopics,
        );
      }
    } catch (error) {
      console.log("fetchTrendingTopics error", error);
    }
  }, []);

  const fetchRadios = useCallback(async () => {
    try {
      const response = await get("radio");
      if (response?.data?.success && response?.data?.data) {
        setRadioData(response.data.data);
      } else {
        setRadioData([]);
      }
    } catch (error) {
      console.log("fetchRadios error", error);
      setRadioData([]);
    }
  }, []);

  const fetchMetaData = useCallback(async () => {
    lastMetaRef.current = Date.now();
    try {
      await Promise.all([
        getStories(),
        getMyStories(),
        fetchHashtags(),
        fetchRadios(),
        dispatch(getProfile()),
      ]);
    } catch (error) {
      console.log("fetchMetaData error", error);
    }
  }, [dispatch, fetchHashtags, getMyStories, getStories, fetchRadios]);

  // Pull-to-refresh (Dec 2 recording: the list stayed pulled down for
  // seconds and froze): the spinner is released and the list allowed to
  // settle back BEFORE the new posts render — rendering 20 post cards in the
  // same commit held the JS thread, so the bounce-back waited for it.
  // a refresh that brings back the same posts keeps the arrays already on
  // screen (setState with the previous value = no re-render of every card)
  const keepIfSame = (next) => (prev) => {
    if (!Array.isArray(prev) || prev.length !== next.length) return next;
    const sig = (p) =>
      `${p?._id}|${p?.updatedAt || ""}|${p?.stats?.upvotes || 0}|${p?.stats?.comments || 0}|${p?.stats?.reposts || 0}|${p?.isLiked ? 1 : 0}|${p?.isSaved ? 1 : 0}`;
    for (let i = 0; i < next.length; i++) if (sig(prev[i]) !== sig(next[i])) return next;
    return prev;
  };
  // a pull: the loader is drawn full and the list settles back up (the
  // shared hook, ~650ms) BEFORE the new posts render — rendering 20 cards in
  // the same frame as the release made it stutter
  const releasePull = useCallback(async (fromPull) => {
    if (!fromPull) return;
    setRefreshing(false);
    await new Promise((r) => setTimeout(r, 700));
  }, []);

  const fetchPosts = useCallback(
    async (isManualRefresh = false, fromPull = false) => {
      lastFetchRef.current.at = Date.now();
      try {
        // Only a user pull shows the RefreshControl. Starting it
        // programmatically leaves UIRefreshControl's ~60pt content inset stuck
        // on iOS (the gap under the header).
        if (fromPull) {
          setRefreshing(true);
        } else if (
          !isManualRefresh &&
          (isFirstLoadRef.current || !hasFeedContentRef.current)
        ) {
          setSkeletonLoading(true);
        }
        setError(null);

        let endpoint = "posts?&type=post";

        if (feedType === "friends") {
          endpoint = "posts/my-following?type=post";
        } else if (feedType === "favourite") {
          endpoint = "saved?page=1&limit=10";
        } else {
          const topicNames = sharedTabNames || TAB_NAMES;
          const selectedTopic =
            (tab !== null && topicNames[tab]) || selectedTrendingTopic;
          if (selectedTopic) {
            endpoint += `&topic=${selectedTopic}`;
          }
          // election chip (e.g. PRÉSIDENTIELLE 2027)
          if (sharedElectionId) {
            endpoint += `&election=${sharedElectionId}`;
          }

          // feed tag chip (#elonmusk) from the header
          if (sharedTag) {
            endpoint += `&hashtags=${encodeURIComponent(sharedTag)}`;
          }

          if (selectedHashtag) {
            const tagObj = hashtags.find((h) => h._id === selectedHashtag);
            if (tagObj) {
              endpoint += `&hashtags=${tagObj.tag}`;
            }
          }

          // Filters sheet: sorting + time period
          if (feedFilters?.sortBy && feedFilters.sortBy !== "createdAt") {
            endpoint += `&sortBy=${feedFilters.sortBy}`;
          }
          if (feedFilters?.period) {
            endpoint += `&period=${feedFilters.period}`;
          }

          // Area picked from the header location → posts published around it
          // — except while an election chip filters the feed: the election is
          // country-wide (its poll sits in Paris), so the area must not
          // empty it for viewers who picked their own city
          if (!sharedElectionId && feedAreaKey) {
            if (feedAreaKey.startsWith("city:")) {
              endpoint += `&city=${encodeURIComponent(feedAreaKey.slice(5))}`;
            } else {
              const [lat, lng] = feedAreaKey.slice(4).split(",");
              endpoint += `&lat=${lat}&lng=${lng}&radius=50`;
            }
          }
        }

        if (feedType !== "friends" && feedType !== "favourite") {
          const followingEndpoint = endpoint + "&following=true";
          const unfollowEndpoint = endpoint + "&unfollow=true";

          const [followingResponse, unfollowResponse] = await Promise.all([
            get(followingEndpoint),
            get(unfollowEndpoint),
          ]);
          await releasePull(fromPull);

          if (
            followingResponse?.data?.success &&
            followingResponse?.data?.data
          ) {
            setPosts(keepIfSame(followingResponse.data.data));
          } else {
            setPosts([]);
          }

          if (unfollowResponse?.data?.success && unfollowResponse?.data?.data) {
            setUnfollowedPosts(keepIfSame(unfollowResponse.data.data));
          } else {
            setUnfollowedPosts([]);
          }

          if (
            !followingResponse?.data?.success &&
            !unfollowResponse?.data?.success
          ) {
            setError("Failed to fetch posts");
          }
        } else {
          const response = await get(endpoint);
          await releasePull(fromPull);
          if (response?.data?.success && response?.data?.data) {
            setPosts(keepIfSame(response.data.data));
            setUnfollowedPosts((prev) => (prev.length ? [] : prev));
          } else {
            setPosts([]);
            setUnfollowedPosts([]);
            setError("Failed to fetch posts");
          }
        }
      } catch (err) {
        console.error("Error fetching posts:", err);
        setError(err?.message || "Something went wrong");
      } finally {
        setRefreshing(false);
        setSkeletonLoading(false);
        setIsFirstLoad(false);
        isFirstLoadRef.current = false;
      }
    },
    [
      feedType,
      hashtags,
      selectedHashtag,
      selectedTrendingTopic,
      tab,
      sharedTabNames,
      sharedElectionId,
      sharedTag,
      feedFilters,
      feedAreaKey,
      releasePull,
    ],
  );

  const onRefresh = useCallback(() => {
    // iOS: the PSC pull already buzzed when the pull armed
    if (Platform.OS !== "ios") {
      ReactNativeHapticFeedback.trigger("impactLight", {
        enableVibrateFallback: true,
        ignoreAndroidSystemSettings: false,
      });
    }
    fetchPosts(true, true);
    fetchMetaData();
  }, [fetchMetaData, fetchPosts]);
  onRefreshRef.current = onRefresh;

  // Client rule (Dec 7): a tab keeps what it loaded and refreshes quietly
  // about once a minute — never just because it was opened again. This
  // used to reload both lists on EVERY focus change (even on the way out).
  // A parameter change (topic, filter, feed type…) always reloads; a return
  // to the feed reloads only when the posts are older than FEED_STALE_MS
  // (the pill, the socket and the per-minute refresh keep it fresh between).
  useEffect(() => {
    const paramsChanged = lastFetchRef.current.fn !== fetchPosts;
    if (!paramsChanged && !isFocus) return;
    if (!paramsChanged && Date.now() - lastFetchRef.current.at < FEED_STALE_MS) {
      return;
    }
    lastFetchRef.current = { fn: fetchPosts, at: Date.now() };
    fetchPosts(!isFocus);
  }, [fetchPosts, isFocus]);

  // ── Figma "New posts available" ──────────────────────────────────────
  // Any post newer than the newest one loaded in the feed shows the pill;
  // checked every 30s while the feed is on screen (and the app is active),
  // and right away when a "post" notification arrives. Tap → back to the top
  // and the whole feed reloads.
  // TEMP (client demo): force the pill on. After tapping it the feed
  // reloads, it hides, then comes back 2s later so it can be shown again.
  // Set to false to go back to real new-post detection.
  const DEMO_NEW_POSTS_PILL = false;
  const [showNewPosts, setShowNewPosts] = useState(DEMO_NEW_POSTS_PILL);
  const newPostsAnim = useRef(new Animated.Value(0)).current;
  const newestLoadedRef = useRef(0);
  const newestRemoteRef = useRef(0);
  const myId = useSelector((state) => state.users?.userData?._id);
  // radio mini-player (64 + 8 gap) floats over the bottom of the feed:
  // leave room so the last post can scroll clear of it
  const radioPlayerShown = useSelector((state) => !!state.player?.showRadioPlayer);

  useEffect(() => {
    let newest = 0;
    [...posts, ...unfollowedPosts].forEach((p) => {
      const t = new Date(p?.createdAt || 0).getTime();
      if (t > newest) newest = t;
    });
    newestLoadedRef.current = newest;
    // a reload (pull, tap, upload) that brought the newest post in hides it
    if (newestRemoteRef.current && newest >= newestRemoteRef.current) {
      setShowNewPosts(false);
    }
  }, [posts, unfollowedPosts]);

  const checkNewPosts = useCallback(async () => {
    if (!newestLoadedRef.current) return;
    try {
      const res = await get("posts?&type=post&limit=1");
      const latest = res?.data?.data?.[0];
      if (!latest) return;
      const t = new Date(latest.createdAt || 0).getTime();
      const isMine =
        String(latest?.author?._id || latest?.userId || "") === String(myId);
      if (t > newestLoadedRef.current && !isMine) {
        newestRemoteRef.current = t;
        setShowNewPosts(true);
      }
    } catch (e) {
      // silent: the pill is a hint only
    }
  }, [myId]);

  useEffect(() => {
    if (!activeFocus) return undefined;
    let appActive = AppState.currentState === "active";
    const sub = AppState.addEventListener("change", (state) => {
      appActive = state === "active";
      if (appActive) checkNewPosts();
    });
    const id = setInterval(() => {
      if (appActive) checkNewPosts();
    }, 30000);
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [activeFocus, checkNewPosts]);

  // client (Dec 7): while another tab is shown, keep the Feed fresh so it is
  // already up to date when you come back — a silent reload every minute
  // (only when the feed sits at the top, so nobody's reading spot moves)
  useEffect(() => {
    if (activeFocus) return undefined;
    const id = setInterval(() => {
      if (AppState.currentState !== "active") return;
      if (lastContentOffset.current > 40) return;
      fetchPosts(true);
    }, 60000);
    return () => clearInterval(id);
  }, [activeFocus, fetchPosts]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNotification = (data) => {
      if (data?.notificationType === "post") checkNewPosts();
    };
    socket.on("notification", onNotification);
    return () => socket.off("notification", onNotification);
  }, [socket, checkNewPosts]);

  useEffect(() => {
    Animated.timing(newPostsAnim, {
      toValue: showNewPosts ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [showNewPosts, newPostsAnim]);

  const handleNewPostsPress = useCallback(() => {
    setShowNewPosts(false);
    const list = scrollRef.current;
    list?.scrollToOffset?.({ offset: 0, animated: true });
    setFeedRowVisible?.(true);
    fetchPosts(true);
    fetchMetaData();
    if (DEMO_NEW_POSTS_PILL) setTimeout(() => setShowNewPosts(true), 2000);
  }, [fetchPosts, fetchMetaData, setFeedRowVisible, DEMO_NEW_POSTS_PILL]);

  // stories / hashtags / radios / profile: five requests that used to run on
  // every focus change (in and out); now at most once a minute on a return
  // (a pull, the pill and an upload still refresh them at once)
  useEffect(() => {
    if (!isFocus) return;
    if (Date.now() - lastMetaRef.current < FEED_STALE_MS) return;
    lastMetaRef.current = Date.now();
    fetchMetaData();
  }, [fetchMetaData, isFocus]);

  useEffect(() => {
    getMyStories();
  }, [getMyStories, storyUploadStatus]);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      "uploadCompleted",
      () => {
        fetchPosts(true);
        fetchMetaData();
      },
    );
    return () => {
      subscription.remove();
    };
  }, [fetchPosts, fetchMetaData]);

  useEffect(() => {
    fetchTrendingTopics();
  }, [fetchTrendingTopics]);

  useEffect(() => {
    (async () => {
      try {
        const res = await get(`events?startDateFrom=${encodeURIComponent(new Date().toISOString())}&limit=10`);
        if (res?.data?.success && Array.isArray(res.data.data)) setFeedEvents(res.data.data);
      } catch (e) {
        console.log("feed events error", e);
      }
    })();
  }, []);

  // Figma: list content starts 1px below the 170pt header.
  // On iOS the pager (react-native-pager-view 8 / SwiftUI TabView) already
  // shifts every page down by the status-bar safe-area inset, so that part of
  // the header is cleared natively and must not be padded a second time.
  const pagerTopShift = Platform.OS === "ios" ? insets.top : 0;
  const listTopPadding = feedHeaderHeight(insets.top) + 1 - pagerTopShift;

  const formatCount = useCallback((count) => {
    if (!count || count === 0) return "0";
    if (count < 1000) return count.toString();
    if (count < 1000000) return `${(count / 1000).toFixed(1)}k`;
    return `${(count / 1000000).toFixed(1)}M`;
  }, []);

  // Handle delete post
  const handleDeletePost = useCallback(
    async (postId) => {
      try {
        const api = `posts/${postId}`;
        const response = await del(api);

        if (response?.data?.success) {
          ToastMessage("Post Deleted Successfully", "success");
          setPosts((prevPosts) =>
            prevPosts.filter((post) => post._id !== postId),
          );
          setUnfollowedPosts((prevPosts) =>
            prevPosts.filter((post) => post._id !== postId),
          );
          fetchPosts(false);
        }
      } catch (error) {
        console.error("Error deleting post:", error);
      }
    },
    [fetchPosts],
  );

  // Handle edit post
  const handleEditPost = useCallback(
    (post) => {
      navigation.navigate("CreatePost", {
        editMode: true,
        postData: post,
      });
    },
    [navigation],
  );

  // Handle hide post
  const handleHidePost = useCallback(async (postId) => {
    try {
      const response = await post("hide/post", { postId });

      console.log("response?.data--", response?.data);

      if (response?.data?.success) {
        ToastMessage("Post hidden successfully", "success");
        setPosts((prev) => prev.filter((p) => p._id !== postId));
        setUnfollowedPosts((prev) => prev.filter((p) => p._id !== postId));
      }
    } catch (error) {
      console.log("handleHidePost error", error);
    }
  }, []);

  // Handle hide user posts
  const handleHideUserPosts = useCallback(async (authorId) => {
    try {
      const response = await post("hide/post", { authorId });
      if (response?.data?.success) {
        ToastMessage("User posts hidden successfully", "success");
        setPosts((prev) => prev.filter((p) => p.author?._id !== authorId));
        setUnfollowedPosts((prev) =>
          prev.filter((p) => p.author?._id !== authorId),
        );
      }
    } catch (error) {
      console.log("handleHideUserPosts error", error);
    }
  }, []);

  // Insert ReelCard and unfollowed text at specific positions
  const processedPosts = useMemo(() => {
    if (posts.length === 0 && unfollowedPosts.length === 0) return [];

    const result = [];
    let postsAdded = 0;
    // The same post can come back in both the followed and unfollowed lists;
    // keys must be unique, so skip repeats.
    const seen = new Set();

    const addPost = (post) => {
      const id = post?._id;
      if (id) {
        if (seen.has(id)) return;
        seen.add(id);
      }
      result.push({
        type: "post",
        data: post,
        // real poll posts render their own options (item.poll); the old
        // random dummy voting block is gone
        isChange: false,
      });
      postsAdded++;

      if (postsAdded === 2) {
        result.push({ type: "reelCard" });
      }
      if (postsAdded === 5) {
        result.push({ type: "trendingIndividual" });
      }
      // one upcoming event after post 7, then every 10 posts (≈10 % of the
      // feed — client mix; the final order comes from the client)
      if (postsAdded >= 7 && (postsAdded - 7) % 10 === 0) {
        const event = feedEvents[(postsAdded - 7) / 10];
        if (event) result.push({ type: "event", data: event });
      }
    };

    posts.forEach((post) => addPost(post));

    if (unfollowedPosts.length > 0) {
      result.push({ type: "unfollowedText" });
      unfollowedPosts.forEach((post) => addPost(post));
    }

    return result;
  }, [posts, unfollowedPosts, feedEvents]);

  useEffect(() => {
    hasFeedContentRef.current = posts.length > 0 || unfollowedPosts.length > 0;
    viewedPostIdsRef.current.clear();
  }, [posts, unfollowedPosts]);

  // Client: a video kept its sound after picking a topic with no posts —
  // nothing may play once the post it belongs to is no longer in the list
  // (empty topic, skeleton, new feed type).
  useEffect(() => {
    if (!viewablePostId) return;
    const stillListed = processedPosts.some(
      (it) => it?.type === "post" && it?.data?._id === viewablePostId,
    );
    if (!stillListed) setViewablePostId(null);
  }, [processedPosts, viewablePostId]);

  // comment button + the card's swipe-right: the ONE post detail, scrolled
  // to its comments (it opened a separate comment screen: no image, a
  // composer stuck at the bottom and behind the keyboard — client, Dec 11)
  const handleOpenComments = useCallback(
    (post) => {
      if (post?.poll?.election?._id) {
        navigation.navigate("ElectionDetail", { electionId: post.poll.election._id });
      } else if (post?.kind === "topic" && post?.topicId) {
        navigation.navigate("TopicDetail", { topicId: post.topicId });
      } else {
        navigation.navigate("DetailPage", { item: post, focusComments: true });
      }
    },
    [navigation],
  );

  // topic → number of posts, for "find 2.8k other posts about it."
  const topicCounts = useMemo(() => {
    const map = {};
    (trendingTopics || []).forEach((t) => {
      if (t?.topic) map[t.topic] = t.count || 0;
    });
    return map;
  }, [trendingTopics]);

  // the post allowed to play: the viewable one while the Feed page is shown.
  // One value, so a tab switch with no video on screen keeps renderItem (a
  // new renderItem re-ran every mounted cell)
  const playingPostId = activeFocus ? viewablePostId : null;
  // the reel strip reads the focus through a ref (see ReelCard: it also
  // receives the live value through its own prop below)
  const reelActiveRef = useRef(activeFocus);
  reelActiveRef.current = activeFocus;
  const renderItem = useCallback(
    ({ item, index }) => {
      if (item.type === "reelCard") {
        return (
          <>
            {/* <Divider marginBottom={12} marginTop={8} thickness={4} /> */}
            <ReelCard onSetPage={onSetPage} isScreenActive={reelActiveRef.current} />
          </>
        );
      }
      if (item.type === "trendingIndividual") {
        return (
          <>
            {/* <Divider marginBottom={12} marginTop={8} thickness={4} /> */}
            <TrendingIndividual />
          </>
        );
      }

      if (item.type === "event") {
        return <FeedEventCard event={item.data} />;
      }

      if (item.type === "unfollowedText") {
        return (
          <>
            {/* Figma: 375 fill × 60 hug, pad 16, linear #121212 → gold (sampled
                bottom ≈ rgb(143,128,98)); text 351 fill, Medium 14 / 125% /
                −2%, white, centered */}
            <View style={styles.unfollowedBanner}>
              <LinearGradient
                colors={["rgba(161, 147, 117, 0)", "rgba(161, 147, 117, 0.86)"]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <CustomText
                label={
                  "From now on you will only see posts from unfollowed users"
                }
                fontSize={14}
                lineHeight={17.5}
                letterSpacing={-0.28}
                color={COLORS.white}
                fontFamily={fonts.medium}
                textAlign={"center"}
                containerStyle={{ width: "100%" }}
              />
            </View>
            <View style={{ height: 1, backgroundColor: COLORS.authHeader }} />
          </>
        );
      }

      // Render post
      const post = item.data;

      return (
        <FeedPostItem
          post={post}
          shouldPlay={post?._id === playingPostId}
          formatCount={formatCount}
          onOpenComments={handleOpenComments}
          onDeletePress={handleDeletePost}
          onEditPress={handleEditPost}
          onHidePost={handleHidePost}
          onHideUserPosts={handleHideUserPosts}
          topicPostsCount={topicCounts[post?.topic]}
        />
      );
    },
    [
      playingPostId,
      formatCount,
      topicCounts,
      handleDeletePost,
      handleEditPost,
      handleHidePost,
      handleHideUserPosts,
      handleOpenComments,
      onSetPage,
    ],
  );

  const renderListEmpty = useCallback(() => {
    if (skeletonLoading || refreshing) {
      return (
        <View>
          <PostCardSkeleton />
          <View style={{ height: 1, backgroundColor: COLORS.authHeader }} />
          <PostCardSkeleton />
          <View style={{ height: 1, backgroundColor: COLORS.authHeader }} />
          <PostCardSkeleton />
          <View style={{ height: 1, backgroundColor: COLORS.authHeader }} />
        </View>
      );
    }

    if (error) {
      return (
        <EmptyState
          minHeight={0}
          style={styles.feedEmptyState}
          icon="error"
          title="Something Went Wrong"
          subtitle={error}
          action={{ label: "Try Again", onPress: () => fetchPosts(true) }}
        />
      );
    }

    // app empty-state pattern (icon + text + call-to-action), never bare text
    return (
      <EmptyState
        minHeight={0}
        style={styles.feedEmptyState}
        icon="article"
        title="No Posts"
        subtitle="There are no posts here right now."
        action={{
          label: "Create A Post",
          onPress: () => navigation.navigate("CreatePost"),
        }}
      />
    );
  }, [refreshing, error, skeletonLoading, fetchPosts, navigation]);

  const keyExtractor = useCallback((item, index) => {
    if (item.type === "post") return `post-${item.data?._id || index}`;
    if (item.type === "event") return `event-${item.data?._id || index}`;
    return `${item.type}-${index}`;
  }, []);

  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
        // native: the Feed/Shorts row + header blur follow the offset on the
        // UI thread; the listener keeps the JS-side tab-bar logic
        useNativeDriver: true,
        listener: (e) => handleScrollValue(e.nativeEvent.contentOffset.y),
      }),
    [scrollY, handleScrollValue],
  );

  const socketRef = useRef(socket);

  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems && viewableItems.length > 0) {
      const firstViewable = viewableItems.find(
        (viewableItem) => viewableItem?.item?.type === "post",
      );
      if (firstViewable?.item?.type === "post") {
        const nextPostId = firstViewable.item.data?._id || null;
        setViewablePostId((currentPostId) =>
          currentPostId === nextPostId ? currentPostId : nextPostId,
        );
      }
    }

    viewableItems?.forEach((viewableItem) => {
      if (viewableItem.isViewable && viewableItem?.item?.type === "post") {
        const postId = viewableItem?.item?.data?._id;
        if (
          postId &&
          socketRef.current &&
          !viewedPostIdsRef.current.has(postId)
        ) {
          viewedPostIdsRef.current.add(postId);
          socketRef.current?.emit("post:view", { postId }, (response) => {
            // console.log(`Post View Callback for ${postId}:`, response);
          });
        }
      }
    });
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 20, // Emit when 50% of the post is visible
  }).current;

  const handleHashtagSelection = useCallback((tag) => {
    setSkeletonLoading(true); // Show skeleton when filtration is applied
    setPosts([]); // Clear posts for clean transition
    setUnfollowedPosts([]);
    setSelectedHashtag((prev) => (prev === tag ? null : tag));
  }, []);

  const handleTrendingTopicSelection = useCallback((topic) => {
    setSkeletonLoading(true); // Show skeleton when filtration is applied
    setPosts([]); // Clear posts for clean transition
    setUnfollowedPosts([]);
    setSelectedTrendingTopic((prev) => (prev === topic ? null : topic));
  }, []);

  // Fixed header is now in TabStack.js

  const renderListHeader = useCallback(
    () => (
      <View style={{ marginBottom: 0 }}>
        <FeedComposerRow />
        <View style={{ height: 1, backgroundColor: COLORS.authHeader }} />
        <MomentCard storiesData={storiesData} myStoriesData={myStoriesData} />
        <View style={{ height: 1, backgroundColor: COLORS.authHeader }} />
        {radioData?.length > 0 && (
          <>
            <RadioCard data={radioData} />
            <View style={{ height: 1, backgroundColor: COLORS.authHeader }} />
          </>
        )}
        <TendingTopic
          hashtags={hashtags}
          selectedHashtag={selectedHashtag}
          onSelectHashtag={handleHashtagSelection}
          trendingTopics={trendingTopics}
          selectedTrendingTopic={selectedTrendingTopic}
          onSelectTrendingTopic={handleTrendingTopicSelection}
        />
        <View style={{ height: 1, backgroundColor: COLORS.authHeader }} />
      </View>
    ),
    [
      storiesData,
      myStoriesData,
      hashtags,
      selectedHashtag,
      handleHashtagSelection,
      trendingTopics,
      selectedTrendingTopic,
      handleTrendingTopicSelection,
    ],
  );

  return (
    <View style={{ flex: 1 }}>
      <UpdateUserLocation />
      <View style={{ flex: 1 }}>
        <ScreenWrapper
          translucent
          paddingHorizontal={0.1}
          statusBarColor={colors.statusBarColor}
          headerFloating
        >
          <AnimatedFlatList
            showsVerticalScrollIndicator={false}
            ref={setListRef}
            // iOS otherwise adds the safe-area inset on top of paddingTop
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustContentInsets={false}
            data={processedPosts}
            renderItem={renderItem}
            keyExtractor={keyExtractor}
            ListHeaderComponent={renderListHeader}
            ListEmptyComponent={renderListEmpty}
            scrollEnabled={true}
            {...edge.scrollProps({
              onScroll,
              scrollEventThrottle: 16,
              onScrollBeginDrag: pull.onBeginDrag,
              onScrollEndDrag: onScrollEndDragSnap,
              onMomentumScrollBegin: onMomentumBeginCancelSnap,
              onMomentumScrollEnd: onMomentumEndSnap,
            })}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            // iOS: the PSC pull-to-refresh hold; Android keeps the native control
            {...pull.insetProps}
            refreshControl={
              Platform.OS === "android" ? (
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} progressViewOffset={listTopPadding} />
              ) : undefined
            }
            removeClippedSubviews={true}
            // a fast flick outran the old window (5 screens, 5 posts a batch)
            // and showed blank space until it caught up. Inactive posts no
            // longer hold a video player (PostCard), so more of them can be
            // kept ready ahead of the viewport.
            maxToRenderPerBatch={6}
            updateCellsBatchingPeriod={40}
            initialNumToRender={5}
            // Perf: 21 viewports (~40 posts, each with its blur passes,
            // modals and native colour work) were kept mounted — most of
            // the feed at once. 9 viewports keep ~4 screens ready on each
            // side, enough for a fast flick, and roughly halves the live
            // view count, memory and the per-card native work.
            windowSize={9}
            contentContainerStyle={{
              paddingTop: listTopPadding,
              paddingBottom: 100 + (radioPlayerShown ? 72 : 0),
            }}
          />
          {Platform.OS === "ios" ? (
            // the shared PSC pull loader (components/PullRefreshIndicator):
            // in the gap above the first post, moved by the native offset;
            // dim while pulling, traced round while the feed reloads (X)
            <PullRefreshSlot
              pull={pullLoader}
              top={listTopPadding}
              color={colors.text}
            />
          ) : null}
          {/* Figma: centred, 12 below the 171pt header; follows the header
              when its Feed/Shorts row collapses */}
          <Animated.View
            pointerEvents={showNewPosts ? "box-none" : "none"}
            style={[
              styles.newPostsWrap,
              {
                top: listTopPadding - 1 + 12,
                opacity: newPostsAnim,
                transform: [
                  {
                    translateY: feedRowAnim
                      ? feedRowAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-FEED_HEADER_COLLAPSE, 0],
                        })
                      : 0,
                  },
                ],
              },
            ]}
          >
            <NewPostsPill onPress={handleNewPostsPress} />
          </Animated.View>
        </ScreenWrapper>
      </View>
    </View>
  );
};

// memo: every page of the tab pager stays mounted, so a TabStack state
// change (page swipe, chips…) used to re-render all of them — the swipe lag
export default memo(Home);

const styles = StyleSheet.create({
  // the empty state must end above the floating bottom nav bar (client
  // screenshot: "Create A Post" touched it)
  feedEmptyState: { paddingVertical: 20 },
  unfollowedBanner: {
    width: "100%",
    padding: 16,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
  newPostsWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 5,
  },
  pullIndicator: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingTop: 12,
    paddingBottom: 12,
    paddingHorizontal: 12,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40,
    minHeight: 200,
  },
});
