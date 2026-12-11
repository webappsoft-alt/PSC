import { BlurView } from "@react-native-community/blur";
import ReviewPrompt from "../components/ReviewPrompt";
import GlassEffect from "../components/GlassEffect";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useIsFocused } from "@react-navigation/native";

import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Platform,
  PlatformColor,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import {
  LiquidGlassView,
  isLiquidGlassSupported,
} from "@callstack/liquid-glass";
import ReactNativeHapticFeedback from "react-native-haptic-feedback";
import { PanGestureHandler, State as GestureState } from "react-native-gesture-handler";
import PagerView from "react-native-pager-view";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import LinearGradient from "react-native-linear-gradient";
import MaskedView from "@react-native-masked-view/masked-view";
import { useDispatch, useSelector } from "react-redux";
import { setIsTabBarVisible as setReduxTabBarVisible } from "../store/reducer/playerSlice";
import fonts from "../assets/fonts";
import { useTheme } from "../contexts/ThemeContext";
import {
  CreatePostSvg,
  FavouriteSvg,
  FriendSvg,
  GoLiveSvg,
  HomeSvg,
  Matching,
  Movie,
  ShowsSvg,
  SocialFeedSvg,
  StorySvg,
} from "../assets/svgs";
import CustomText from "../components/CustomText";
import CustomModal from "../components/CustomModal";
import CustomModalGooglePlaces from "../components/CustomModalGooglePlaces";
import { setLocation } from "../store/reducer/usersSlice";
import Icons from "../components/Icons";
import ImageFast from "../components/ImageFast";
import BandMateMatching from "../screens/Main/BandMateMatching";
import CameraScreen from "../screens/Main/CameraScreen";
import Event from "../screens/Main/Event";
import JobMarketplace from "../screens/Main/Jobs/JobMarketplace";
import Home from "../screens/Main/Home/Index";
import {
  FEED_SCROLL_Y,
  combineNavHide,
  getLastFeedScrollAt,
  resetPageNavHide,
  setHomeNavGate,
} from "../utils/navBarMotion";
import {
  notePagerMoved,
  notePagerScrollState,
  setFocusedPagerPage,
} from "../utils/pagerFocus";
import Profile from "../screens/Main/Profile/Profile";
import Shows from "../screens/Main/TvShow/Shows";
import { COLORS } from "../utils/COLORS";
import Shorts from "../screens/Main/Shorts/index";
import FeedHeader, {
  FEED_HEADER_COLLAPSE,
} from "../screens/Main/Home/molecules/FeedHeader";
import {
  navToneAnim,
  setNavRect,
  setNavToneEnabled,
} from "../utils/navTone";
import FeedLanguageSheet from "../screens/Main/Home/molecules/FeedLanguageSheet";
import { setFeedLanguage, useFeedLanguage } from "../utils/feedLanguage";
import FeedFilterSheet, {
  DEFAULT_FEED_FILTERS,
} from "../screens/Main/Home/molecules/FeedFilterSheet";
import { removeFeedTag, useFeedTags } from "../utils/feedTags";
import FilterModal from "../components/CarFilterModal";
import {
  enabledTopicNames,
  loadFeedTopics,
  persistFeedTopics,
  resolveFeedTopics,
  PSC_TOPIC_NAMES,
} from "../utils/feedTopics";
import CustomButton from "../components/CustomButton";
import ProgressiveBlur from "../components/ProgressiveBlur";
import HeaderProgressiveBlur, {
  FooterProgressiveBlur,
} from "../components/HeaderProgressiveBlur";
import ViewerWatchScreen from "../screens/Main/LiveScreens/ViewerWatchScreen";
import { get as apiGet } from "../services/ApiRequest";
import GlassBackButton from "../components/GlassBackButton";

const TAB_NAMES = PSC_TOPIC_NAMES;

// Viral (components/MainPager.tsx): while a page is swiped, every page turns
// into a rounded card (r52), side pages shrink to 0.96 and sit 4pt apart, and
// the space between them reads as pure black against the screens' #121212.
const PAGE_RADIUS_MAX = 52;
const PAGE_GAP = 4;
const PAGE_SCALE_DRAG = 0.96;
const PAGE_BACKDROP = "#000000";

// memo: the pager container re-renders on every page change; a wrapper whose
// props and child element did not change is skipped (its Animated.View
// otherwise re-created its animated props and was re-committed each time)
const PagerPage = memo(({
  index,
  pageScroll,
  pagerChrome,
  pagerDrag,
  gap = true,
  // react-native-pager-view 6 (UIPageViewController) lays pages out at the
  // real screen top. The screens were built around v8's SwiftUI TabView,
  // which shifted every page one status-bar inset lower, so that shift is
  // reproduced here; `bleedTop` pages span the real screen edge to edge
  // (they opted out of the shift under v8 too).
  bleedTop = false,
  // the page's own floating header (Feed/Shorts), drawn inside the card so
  // it clips, insets and scales with it
  header = null,
  // PagerView clones each page with an absolute-fill style
  style,
  // false until the page is first visited (or next to the visited one): an
  // unvisited page renders nothing, so launch no longer builds all 8 screens
  // (and their API calls, players and sockets) at once
  mounted = true,
  children,
}) => {
  const { top: safeTop } = useSafeAreaInsets();
  const { colors } = useTheme();
  const bleed = !bleedTop && Platform.OS === "ios" ? safeTop : 0;
  return (
    <View
      style={[styles.pagerPage, style, { backgroundColor: PAGE_BACKDROP }]}
      collapsable={false}
    >
      <Animated.View
        style={{
          flex: 1,
          overflow: "hidden",
          // Only the corner radius follows the swipe. The gap between two
          // pages is the pager's native `pageMargin` — one constant,
          // full-height gutter for every pair (client: "same gap across all
          // the screens"). The old animated marginHorizontal re-laid out every
          // page (the whole feed) at each drag start/end, and the 0.96 scale
          // made the gutter widen and shrink while settling.
          borderRadius: Animated.multiply(pagerChrome, PAGE_RADIUS_MAX),
        }}
      >
        {/* The v8 status-bar shift happened INSIDE a full-bleed page, so
            during a swipe every page card had the same height (client
            Instagram ref). Shifting the card itself made non-bleed pages
            look "shrunk at the top" next to full-bleed ones (client
            screenshot, Nov 22 16:24): the shift now lives inside the card
            and the exposed strip is painted with the app background, like
            v8 painted it with the screen's own background. */}
        {bleed > 0 ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: bleed,
              backgroundColor: colors.background,
            }}
          />
        ) : null}
        <View style={{ flex: 1, marginTop: bleed, marginBottom: -bleed }}>
          {mounted ? children : null}
        </View>
        {mounted ? header : null}
      </Animated.View>
    </View>
  );
});

// native-driven onPageScroll (Animated.event) so the tab chip follows the
// swipe on the UI thread
const AnimatedPagerView = Animated.createAnimatedComponent(PagerView);

const Tab = createBottomTabNavigator();

const HOME_PAGE_INDEX = 1;

// Pager page indices
// 0: Camera
// 1: Home
// 2: Shorts
// 3: ShowsFromShorts  ← new: Shows opened from Shorts (no tab bar, with header)
// 4: Matching
// 5: Jobs (job marketplace — client: 6th tab between people and stadium)
// 6: Events
// 7: Shows (tab)
// 8: Profile

const PAGER_HOME_INDEX = 1;
const PAGER_SHORTS_INDEX = 2;
const PAGER_SHOWS_FROM_SHORTS_INDEX = 3;
const PAGER_MATCHING_INDEX = 4;
const PAGER_JOBS_INDEX = 5;
const PAGER_EVENTS_INDEX = 6;
const PAGER_SHOWS_INDEX = 7;
const PAGER_PROFILE_INDEX = 8;

// Maps tab route name -> pager index
const TAB_TO_PAGER = {
  Home: PAGER_HOME_INDEX,
  Matching: PAGER_MATCHING_INDEX,
  Jobs: PAGER_JOBS_INDEX,
  Events: PAGER_EVENTS_INDEX,
  Shows: PAGER_SHOWS_INDEX,
  Profile: PAGER_PROFILE_INDEX,
};

// Material Symbols Rounded (filled) — Figma bottom nav (+ client: briefcase
// "job marketplace" tab between people and stadium)
const TAB_ICON_BY_ROUTE = {
  Home: "home",
  Matching: "group",
  Jobs: "work",
  Events: "stadium",
  Shows: "live_tv",
};

// Ported from Viral `components/PagerTabBar` (client: "re-use the one on
// Viral, adapt the colours"). Figma "Bottom nav": 335 × 60 on a 375 frame
// (20 from each edge), padding 4, five equal 52-tall slots, the active slot
// drawn as a pill chip (white 4%) sliding behind its icon.
const NAV_BAR_HEIGHT = 60;
const NAV_BAR_PAD = 4;
const NAV_TAB_HEIGHT = NAV_BAR_HEIGHT - NAV_BAR_PAD * 2;
// Figma Social Feed › Job-Listing nav (six tabs): bar 351 wide (12 from each
// edge), 64 × 52 slots with a −8 gap
const TAB_ROUTE_ORDER = ["Home", "Matching", "Jobs", "Events", "Shows", "Profile"];
const SIX_TABS = TAB_ROUTE_ORDER.length > 5;
const NAV_BAR_INSET = SIX_TABS ? 12 : 20;
// Figma (Feed Posts › New-Feed-Filter nav): each tab is a 72 × 52 slot with
// a -8 gap, so the #080808 r100 chip is 72 wide and the tab centres sit
// (bar − pad·2 − 72) / 4 apart
const NAV_CHIP_WIDTH = SIX_TABS ? 64 : 72;
// Figma "Plus" (Home-Feed, fixed): 60 circle, #1E1E1E 64% + background
// blur, 1px white 8% inside stroke, `add` 28 white 64%, right 12 / bottom 20
const FAB_SIZE = 60;
// Figma nav container (375 × 112): progressive background blur 0 → 16 and a
// #121212 0% → 100% linear fill, top → bottom; pad 32 above the 60 bar,
// 20 below (= the bar's bottom offset, added at render)
// Figma nav container: a 32pt band above the bar where the blur ramps in
// (client, Nov 2026: "same progressive blur as iOS" — no hard edge at the
// bar top)
// iOS scroll-edge feel (senior / client, Nov 26): the blur ramps in over a
// soft ramp over the bar area (104pt was far too tall, Nov 26) — so its top never reads as a line
const NAV_PROGRESSIVE_BAND = 24;
const NAV_PROGRESSIVE_HEIGHT = NAV_PROGRESSIVE_BAND + NAV_BAR_HEIGHT;
// share of the container over which the blur eases in from 0 (top) — only
// the last 15% at the screen edge is at full strength, like iOS
const NAV_PROGRESSIVE_RAMP = 0.9;
// Distance from the screen bottom to the top of the nav bar, from the bar's
// real geometry: container 70 + offset tall, bar drawn 20 below its top
// (paddingTop 10 + marginTop 10) → bar top = container − 20. Screens that
// stack content right above the bar use it.
export const getNavBarClearance = (bottomInset = 0) =>
  70 + Math.max(12, (bottomInset ?? 0) - 4) - 20;
// iOS 26+: the bar is real Liquid Glass (same as Viral / Reddit) — the system
// re-tints the glass and `labelColor` from the content behind it, natively.
// Elsewhere we fall back to blur + the JS tone probe (utils/navTone).
// iOS 26+: real Liquid Glass with the system-adaptive selected icon / chip
// (Reddit / iOS 26 TabView). Everywhere else the Figma bar: #1E1E1E 64% +
// blur 16, #080808 chip, white / white-48% icons.
const USE_LIQUID_GLASS = true;
const NATIVE_GLASS =
  USE_LIQUID_GLASS && Platform.OS === "ios" && !!isLiquidGlassSupported;
// Figma Home-Feed nav: active icon white on a #080808 chip, inactive icons
// white 48%
const TAB_ICON_ACTIVE = "#FFFFFF";
const TAB_ICON_INACTIVE = "rgba(255, 255, 255, 0.48)";
const GLASS_LABEL = NATIVE_GLASS ? PlatformColor("labelColor") : null;
const NAV_TAB_SPRING = { damping: 20, stiffness: 320, mass: 0.55 };

const HomeWithCameraPager = ({ route, navigation }) => {
  const pagerRef = useRef(null);
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const { colors, themeMode, isDark } = useTheme();
  const {
    setIsTabBarVisible,
    headerAnim,
    feedRowAnim,
    pagerScrollEnabled,
    registerPagerRef,
    setActivePagerPage,
    pagerProgressShared,
    pagerPositionNative,
    pagerOffsetNative,
    headerPageGate,
    setChipFollow,
    feedScrollY,
    activePagerPage,
  } = useTabBarVisibility();

  const attachPagerRef = useCallback(
    (ref) => {
      pagerRef.current = ref;
      registerPagerRef(ref);
    },
    [registerPagerRef],
  );

  const [currentPageState, setCurrentPage] = useState(HOME_PAGE_INDEX);
  // "idle" | "dragging" | "settling" (onPageScrollStateChanged)
  const pagerStateRef = useRef("idle");
  // A bar tap sets activePagerPage (provider) and, one effect later,
  // currentPage — two full renders + Fabric commits of the pager per tap
  // (profiled Dec 9). While the pager is idle the tapped page IS the
  // current one, so it is derived in the same render; the state catches up
  // in the effect below with an identical result (cheap commit).
  const currentPage =
    pagerStateRef.current === "idle" && activePagerPage !== currentPageState
      ? activePagerPage
      : currentPageState;
  // pages that only need the focus for effects read it from this store
  // (utils/pagerFocus) and are never re-rendered for a tab change
  useEffect(() => {
    setFocusedPagerPage(isFocused ? currentPage : -1);
  }, [currentPage, isFocused]);
  // Lazy pages: pager-view 6 on Fabric renders every child, so all 8 screens
  // (feeds, players, sockets, API calls) used to be built at launch and kept
  // re-rendering. A page is built the first time it is shown or becomes a
  // neighbour of the shown page, then stays mounted (no state lost).
  const [mountedPages, setMountedPages] = useState(
    () => new Set([HOME_PAGE_INDEX]),
  );
  const ensurePagesMounted = useCallback((pages) => {
    setMountedPages((prev) => {
      let next = null;
      pages.forEach((p) => {
        if (p >= 0 && !prev.has(p)) {
          if (!next) next = new Set(prev);
          next.add(p);
        }
      });
      return next || prev;
    });
  }, []);
  // client (Dec 7): main tabs must feel instant — once the Feed is up and
  // the app is idle, build the other pages one by one in the background so
  // their data is already loaded when you swipe / tap to them (each page
  // still refreshes itself when it becomes the shown page)
  useEffect(() => {
    const order = [
      PAGER_PROFILE_INDEX,
      PAGER_SHORTS_INDEX,
      PAGER_MATCHING_INDEX,
      PAGER_EVENTS_INDEX,
      PAGER_JOBS_INDEX,
      PAGER_SHOWS_INDEX,
      PAGER_SHOWS_FROM_SHORTS_INDEX,
    ];
    let i = 0;
    let timer = null;
    const next = () => {
      if (i >= order.length) return;
      // Perf (measured): building a page while the feed is being scrolled
      // dropped the JS frame rate to 0–20 fps for a second or two. Wait for
      // a quiet moment (no feed scroll for 1.5 s) before each build.
      if (Date.now() - getLastFeedScrollAt() < 1500) {
        timer = setTimeout(next, 1000);
        return;
      }
      const page = order[i++];
      ensurePagesMounted([page]);
      // spaced out so a building page never competes with the user's
      // swipes / taps for the JS thread. Plain timers: this used to wait on
      // InteractionManager, which never clears while any Animated.loop runs
      // (skeleton shimmers, glows) — the far tabs were still unbuilt when
      // tapped, and opened on a black page seconds later (client, Dec 9)
      timer = setTimeout(next, 2500);
    };
    timer = setTimeout(next, 6000);
    return () => clearTimeout(timer);
  }, [ensurePagesMounted]);
  const [tabState, setTabState] = useState(null);
  // Home feed election chips ("🇫🇷 PRÉSIDENTIELLE 2027"): picking one
  // filters the feed to that election; picking a topic / For You clears it
  const [elections, setElections] = useState([]);
  const [electionId, setElectionId] = useState(null);
  // feed tag chip ("#elonmusk ×"): picking one filters the feed by that tag;
  // a topic / For You / election clears it (and picking it clears those)
  const feedTags = useFeedTags();
  const [feedTag, setFeedTag] = useState(null);
  const tab = tabState;
  const setTab = useCallback((next) => {
    setElectionId(null);
    setFeedTag(null);
    setTabState(next);
  }, []);
  const pickFeedTag = useCallback((t) => {
    setElectionId(null);
    setTabState(null);
    setFeedTag(t);
  }, []);
  const dropFeedTag = useCallback((t) => {
    setFeedTag((cur) => (cur === t ? null : cur));
    removeFeedTag(t);
  }, []);
  useEffect(() => {
    if (feedTag && !feedTags.includes(feedTag)) setFeedTag(null);
  }, [feedTag, feedTags]);
  useEffect(() => {
    apiGet("elections/active")
      .then((r) => setElections(Array.isArray(r?.data?.data) ? r.data.data : []))
      .catch(() => {});
  }, []);
  const pickElection = useCallback((id) => {
    setTabState(null);
    setFeedTag(null);
    setElectionId(id);
  }, []);
  // "+" chip → the app's existing topic sheet in toggle mode: a switch per
  // topic, on = shown as a header chip. Saved on device (utils/feedTopics).
  const [topicSheetVisible, setTopicSheetVisible] = useState(false);
  // Header tune button → Figma "Filters" sheet (sorting / time period / topics)
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  // feed header globe → Feed Language (posts + video subtitles)
  const [languageSheetVisible, setLanguageSheetVisible] = useState(false);
  const feedLanguage = useFeedLanguage();
  const [feedFilters, setFeedFilters] = useState(DEFAULT_FEED_FILTERS);
  const [topicPrefs, setTopicPrefs] = useState(() => resolveFeedTopics(null));
  const enabledTopics = useMemo(() => enabledTopicNames(topicPrefs), [topicPrefs]);

  useEffect(() => {
    let alive = true;
    loadFeedTopics().then((prefs) => alive && setTopicPrefs(prefs));
    return () => {
      alive = false;
    };
  }, []);

  const handleTopicToggle = useCallback(
    (name, enabled) => {
      const selectedName = tab !== null ? enabledTopics[tab] : null;
      const nextPrefs = topicPrefs.map((t) =>
        t.name === name ? { ...t, enabled } : t,
      );
      const nextEnabled = enabledTopicNames(nextPrefs);
      setTopicPrefs(nextPrefs);
      persistFeedTopics(nextPrefs);
      // keep the same chip selected if it is still shown
      const nextIndex = selectedName ? nextEnabled.indexOf(selectedName) : -1;
      setTab(nextIndex >= 0 ? nextIndex : null);
    },
    [tab, enabledTopics, topicPrefs],
  );

  // Drag-to-reorder in the "+" sheet (Viral's Pick Your Interests): the new
  // order becomes the header chip order; the selected chip stays selected.
  const handleTopicReorder = useCallback(
    (orderedNames) => {
      const selectedName = tab !== null ? enabledTopics[tab] : null;
      const byName = new Map(topicPrefs.map((t) => [t.name, t]));
      const nextPrefs = orderedNames.map((n) => byName.get(n)).filter(Boolean);
      const nextEnabled = enabledTopicNames(nextPrefs);
      setTopicPrefs(nextPrefs);
      persistFeedTopics(nextPrefs);
      const nextIndex = selectedName ? nextEnabled.indexOf(selectedName) : -1;
      setTab(nextIndex >= 0 ? nextIndex : null);
    },
    [tab, enabledTopics, topicPrefs],
  );

  // Figma: tapping the header location opens the location picker; the chosen
  // area becomes the feed's area filter (posts published around that place).
  const dispatch = useDispatch();
  const [locationModalVisible, setLocationModalVisible] = useState(false);
  const handleFeedLocationSelect = useCallback(
    (loc) => {
      if (!loc) return;
      dispatch(
        setLocation({
          ...loc,
          city: loc.city || null,
          state: loc.state || null,
          country: loc.country || null,
          countryCode: loc.countryCode || null,
          feedArea: true,
        }),
      );
      setLocationModalVisible(false);
    },
    [dispatch],
  );
  const [isCameraActive, setIsCameraActive] = useState(false);
  const isCameraActiveRef = useRef(false);
  const pagerProgress = useRef(new Animated.Value(HOME_PAGE_INDEX)).current;
  // Viral pager chrome: `pagerChrome` drives the radius/gap (on while the
  // finger is down or the page is settling), `pagerDrag` the 0.96 scale
  // (eases out 250ms after release)
  const pagerChrome = useRef(new Animated.Value(0)).current;
  // separate from pagerProgress on purpose: pagerProgress feeds the header
  // opacity together with a native-driven animation, which moves it (and
  // anything built on it) to the native driver — the page cards animate
  // margin/radius, which only the JS driver supports
  const pageScroll = useRef(new Animated.Value(HOME_PAGE_INDEX)).current;
  const pagerDrag = useRef(new Animated.Value(0)).current;
  // page chrome (radius / inset / 0.96 scale) is on while a swipe is in
  // flight; `chromeOnRef` mirrors it so a settle seen through onPageScroll
  // can release it even when the pager never reports "idle" (a page's own
  // pan gesture — the Matching cards — can swallow the swipe after the
  // pager already reported "dragging": the page stayed shrunk for seconds)
  const chromeOnRef = useRef(false);
  // last onPageScroll values, for the idle snap below
  const lastPagerScrollRef = useRef({ position: HOME_PAGE_INDEX, offset: 0 });
  const chromeWatchdogRef = useRef(null);
  const chromeMovedRef = useRef(false);
  const releaseChrome = useCallback(
    (animated) => {
      if (chromeWatchdogRef.current) {
        clearTimeout(chromeWatchdogRef.current);
        chromeWatchdogRef.current = null;
      }
      const wasOn = chromeOnRef.current;
      chromeOnRef.current = false;
      pagerDrag.stopAnimation();
      if (animated && wasOn) {
        Animated.timing(pagerDrag, {
          toValue: 0,
          duration: 250,
          useNativeDriver: false,
        }).start(({ finished }) => {
          if (finished) pagerChrome.setValue(0);
        });
      } else {
        // always hard-reset, even when the chrome was already marked off:
        // an interrupted release (a "settling" timing cutting in) left
        // pagerChrome at 1 and the page stayed inset/shrunk (recording,
        // Nov 20) — "idle" now unconditionally restores the page
        pagerDrag.setValue(0);
        pagerChrome.setValue(0);
      }
    },
    [pagerChrome, pagerDrag],
  );
  // The page the pager actually settled on (onPageSelected). The idle snap
  // and the settle timer below use it instead of the last onPageScroll
  // values: a cancelled swipe or a late scroll event left the tab chip (and
  // the header copies) between two tabs (client screenshot: pill stuck
  // between Jobs and Events).
  const selectedPageRef = useRef(HOME_PAGE_INDEX);
  const settleTimerRef = useRef(null);
  const settleToSelectedPage = useCallback(() => {
    const page = selectedPageRef.current;
    pagerProgress.setValue(page);
    pageScroll.setValue(page);
    pagerProgressShared.setValue(page);
    pagerPositionNative.setValue(page);
    pagerOffsetNative.setValue(0);
    lastPagerScrollRef.current = { position: page, offset: 0 };
  }, [
    pagerProgress,
    pageScroll,
    pagerProgressShared,
    pagerPositionNative,
    pagerOffsetNative,
  ]);
  useEffect(
    () => () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    },
    [],
  );
  // onPageSelected arrives late on iOS (seconds while the JS thread is busy)
  // or not at all. Until then `selectedPageRef` still named the page the
  // swipe left: the idle snap put the header / tab chip / camera state back
  // on the Feed while the camera was on screen (the "frozen camera" and the
  // dimmed Feed header over it). A finished swipe's last scroll event
  // (offset 0) says where the pager is: commit that page.
  const handlePageChangeRef = useRef(null);
  const swipeSeenRef = useRef(false);
  const commitScrolledPage = useCallback(() => {
    if (!swipeSeenRef.current) return;
    const { position, offset } = lastPagerScrollRef.current;
    if (Math.abs(offset) > 0.001) return;
    swipeSeenRef.current = false;
    if (position !== selectedPageRef.current) {
      handlePageChangeRef.current?.({ nativeEvent: { position } });
    }
  }, []);
  const handlePageScrollStateChanged = useCallback(
    (e) => {
      const state = e.nativeEvent.pageScrollState;
      pagerStateRef.current = state;
      notePagerScrollState(state);
      if (state === "dragging") swipeSeenRef.current = true;
      if (state === "dragging") {
        // the tab chip tracks the swipe natively from here on
        setChipFollow(1);
        chromeOnRef.current = true;
        chromeMovedRef.current = false;
        pagerChrome.setValue(1);
        pagerDrag.setValue(1);
        // safety net: no settle / idle within 600ms of the last scroll
        // event → the swipe was taken over by the page, restore the chrome
        if (chromeWatchdogRef.current) clearTimeout(chromeWatchdogRef.current);
        chromeWatchdogRef.current = setTimeout(() => releaseChrome(true), 600);
      } else if (state === "settling") {
        // only while the chrome is still on — an unguarded timing here cut
        // into the release animation and left the page stuck inset
        if (chromeOnRef.current) {
          Animated.timing(pagerDrag, {
            toValue: 0,
            duration: 250,
            useNativeDriver: false,
          }).start();
        }
      } else if (state === "idle") {
        releaseChrome(false);
        commitScrolledPage();
        // A cancelled swipe never emits onPageSelected (UIPageViewController
        // reports completed=false), so the last onPageScroll could leave the
        // progress values a few points off the page — and the header copies
        // and the tab chip are anchored to them. Snap everything to the page
        // the pager settled on.
        settleToSelectedPage();
      }
    },
    [
      pagerChrome,
      pagerDrag,
      setChipFollow,
      releaseChrome,
      settleToSelectedPage,
      commitScrolledPage,
    ],
  );

  // Shorts hides the Feed header (overlay toggle, comment sheet): a hidden
  // header must not take touches either
  const [headerHiddenByPage, setHeaderHiddenByPage] = useState(false);
  const animateHeader = useCallback(
    (visible) => {
      setHeaderHiddenByPage(!visible);
      Animated.timing(headerAnim, {
        toValue: visible ? 1 : 0,
        duration: 300,
        useNativeDriver: true,
      }).start();
    },
    [headerAnim],
  );

  useEffect(() => {
    if (!isFocused || !pagerRef.current) return;
    // coming back from a pushed screen: the bar follows the page it left
    // (hidden on Camera and Shorts — Figma Shorts is full-bleed with its
    // own footer; showing it there covered the Short's input / follow row)
    const page = selectedPageRef.current;
    setIsTabBarVisible(page !== 0 && page !== PAGER_SHORTS_INDEX);
    // back on the camera page from a pushed screen: the session was stopped
    // when the screen lost focus (below) and nothing started it again — the
    // camera showed its last frame, frozen (client recording, Dec 11)
    if (page === 0 && !isCameraActiveRef.current) {
      isCameraActiveRef.current = true;
      setIsCameraActive(true);
    }
  }, [isFocused, setIsTabBarVisible]);

  useEffect(() => {
    if (isFocused) return;
    if (!isCameraActiveRef.current) return;
    isCameraActiveRef.current = false;
    setIsCameraActive(false);
  }, [isFocused]);

  const { requestedPagerPage, clearRequestedPagerPage } = useTabBarVisibility();
  useEffect(() => {
    if (requestedPagerPage !== null && pagerRef.current) {
      // move the native page position WITH the jump: the Feed/Shorts header
      // (and the other pager-driven chrome) follow pagerPositionNative, which
      // otherwise only caught up in onPageSelected — seconds later while the
      // JS thread was busy, so coming back to the Feed from Profile showed a
      // blank header area (client recording, Dec 8)
      pagerPositionNative.setValue(requestedPagerPage);
      pagerOffsetNative.setValue(0);
      pagerRef.current.setPageWithoutAnimation(requestedPagerPage);
      clearRequestedPagerPage();
    }
  }, [requestedPagerPage, clearRequestedPagerPage, pagerPositionNative, pagerOffsetNative]);

  const handlePageChange = useCallback(
    (e) => {
      const pageIndex = e.nativeEvent.position;
      selectedPageRef.current = pageIndex;
      lastPagerScrollRef.current = { position: pageIndex, offset: 0 };
      swipeSeenRef.current = false;
      setCurrentPage((prevPage) =>
        prevPage === pageIndex ? prevPage : pageIndex,
      );
      setActivePagerPage(pageIndex);
      // adaptive tab bar tone only follows media on the Home feed
      setNavToneEnabled(pageIndex === PAGER_HOME_INDEX);
      pagerProgress.setValue(pageIndex);
      pageScroll.setValue(pageIndex);
      pagerProgressShared.setValue(pageIndex);
      // keep the native chip source in sync after jumps (tab taps use
      // setPageWithoutAnimation, which may not emit scroll events)
      pagerPositionNative.setValue(pageIndex);
      pagerOffsetNative.setValue(0);

      const nextIsCameraActive = pageIndex === 0 && isFocused;
      if (isCameraActiveRef.current !== nextIsCameraActive) {
        isCameraActiveRef.current = nextIsCameraActive;
        setIsCameraActive(nextIsCameraActive);
      }

      if (pageIndex === PAGER_HOME_INDEX) {
        setIsTabBarVisible(true);
      } else if (pageIndex === PAGER_SHORTS_INDEX) {
        setIsTabBarVisible(false);
      } else if (pageIndex === PAGER_SHOWS_FROM_SHORTS_INDEX) {
        // Live opened from Shorts — show tab bar, hide header
        setIsTabBarVisible(true);
      } else if (pageIndex === PAGER_MATCHING_INDEX) {
        setIsTabBarVisible(true);
      } else if (pageIndex === PAGER_JOBS_INDEX) {
        setIsTabBarVisible(true);
      } else if (pageIndex === PAGER_EVENTS_INDEX) {
        setIsTabBarVisible(true);
      } else if (pageIndex === PAGER_SHOWS_INDEX) {
        setIsTabBarVisible(true);
      } else if (pageIndex === PAGER_PROFILE_INDEX) {
        setIsTabBarVisible(true);
      } else {
        // Camera (0) or any other
        setIsTabBarVisible(false);
      }
    },
    [isFocused, setActivePagerPage, setIsTabBarVisible],
  );
  handlePageChangeRef.current = handlePageChange;

  const handlePageScroll = useCallback(
    (e) => {
      const { position, offset } = e.nativeEvent;
      lastPagerScrollRef.current = { position, offset };
      if (offset !== 0) notePagerMoved();
      const val = position + offset;
      pagerProgress.setValue(val);
      pageScroll.setValue(val);
      pagerProgressShared.setValue(val);
      // pager-view 6 on the new architecture never delivers onPageScroll to
      // the NATIVE Animated.event mirror (v8's SwiftUI path did): the header
      // slide/opacity, its blur gate, the camera drawer and the tab chip all
      // read these two native values and sat still mid-swipe (client
      // screenshots, Nov 22). This JS listener does fire every frame, and a
      // JS setValue on a native-driven value reaches the native driver, so
      // the mirror is fed from here.
      pagerPositionNative.setValue(position);
      pagerOffsetNative.setValue(offset);
      // safety net: when the scroll events stop and the pager is not being
      // dragged, land exactly on the selected page (a late event could
      // otherwise leave the chip/stretch pill mid-way between two tabs)
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      settleTimerRef.current = setTimeout(() => {
        settleTimerRef.current = null;
        if (pagerStateRef.current !== "dragging") {
          commitScrolledPage();
          settleToSelectedPage();
        }
      }, 140);
      if (chromeOnRef.current) {
        if (offset === 0 && chromeMovedRef.current) {
          // back on a page after moving: release the chrome, "idle" or not
          releaseChrome(true);
        } else if (offset !== 0) {
          chromeMovedRef.current = true;
          // still moving: push the watchdog back
          if (chromeWatchdogRef.current) clearTimeout(chromeWatchdogRef.current);
          chromeWatchdogRef.current = setTimeout(() => releaseChrome(true), 600);
        }
      }

      // the camera page is visible only while position 0 is on screen.
      // `offset > 0` was true during EVERY page swipe, so each drag
      // started the camera session mid-swipe and dropped it on settle
      // (main-thread stalls while the pager decelerates).
      const nextIsCameraActive = position === 0 && isFocused;
      if (isCameraActiveRef.current !== nextIsCameraActive) {
        isCameraActiveRef.current = nextIsCameraActive;
        setIsCameraActive(nextIsCameraActive);
      }

      // between the camera and the Feed the bar follows the swipe (its
      // slide is native, see CustomTabBar `cameraHide`); its shown/hidden
      // state flips at half way instead of waiting for onPageSelected, so
      // it is back the moment the Feed returns (it came back ~3 s late)
      if (position === 0) setIsTabBarVisible(offset > 0.5);
    },
    [
      isFocused,
      setIsTabBarVisible,
      pagerProgress,
      pagerProgressShared,
      pagerPositionNative,
      pagerOffsetNative,
      releaseChrome,
      settleToSelectedPage,
      commitScrolledPage,
    ],
  );
  // native mirror of the scroll for the tab chip; the JS handler above still
  // runs as the listener (header fade, page cards, camera)
  const onPageScrollNative = useMemo(
    () =>
      Animated.event(
        [
          {
            nativeEvent: {
              position: pagerPositionNative,
              offset: pagerOffsetNative,
            },
          },
        ],
        { useNativeDriver: true, listener: handlePageScroll },
      ),
    [handlePageScroll, pagerPositionNative, pagerOffsetNative],
  );

  // The camera page's Back: slide back to the Feed, like the swipe. It
  // used to reset the whole navigator to a NEW TabStack — every page was
  // rebuilt (the Feed refetched behind its skeleton and lost its scroll),
  // and a post detail pushed meanwhile could show up instead of the Feed.
  const closeCamera = useCallback(() => {
    const pager = pagerRef.current;
    if (!pager) return;
    try {
      pager.setPage(HOME_PAGE_INDEX);
    } catch (err) {
      pager.setPageWithoutAnimation?.(HOME_PAGE_INDEX);
    }
    // a programmatic page change may report neither a drag nor
    // onPageSelected (iOS): finish the switch once the slide is over
    setTimeout(() => {
      if (selectedPageRef.current !== HOME_PAGE_INDEX) {
        handlePageChangeRef.current?.({
          nativeEvent: { position: HOME_PAGE_INDEX },
        });
      }
    }, 450);
  }, []);

  const onSetPage = useCallback(
    (index) => {
      pagerRef.current?.setPageWithoutAnimation(index);
      // iOS (pager-view Fabric) doesn't always report onPageSelected for
      // setPageWithoutAnimation: run the page change here too (idempotent),
      // or the Feed → Shorts title tap left the bar / header state of Feed
      handlePageChange({ nativeEvent: { position: index } });
    },
    [handlePageChange],
  );

  // Header visible on pages 1 (Home), 2 (Shorts)
  // Fades in from page 0→1, fades out from page 2→3
  // Instagram-style (client): the header belongs to the Feed/Shorts pages
  // and slides out WITH them (towards Camera on the left, the next tab on
  // the right) instead of sitting still and fading over a moving page —
  // which showed the next page's controls through the chips mid-swipe.
  // Opaque the whole way; it is simply off-screen on other pages.
  // Driven by the pager's native scroll mirror (same source as the tab
  // chip): the header node lives on the native driver, where JS setValue()s
  // on pagerProgress mid-swipe did not reach it — the header sat still while
  // the pages moved (client recording).
  const pagerNative = useMemo(
    () => Animated.add(pagerPositionNative, pagerOffsetNative),
    [pagerPositionNative, pagerOffsetNative],
  );
  // the shared Feed/Shorts header: still between pages 1 and 2, carried
  // off with the page beyond them (one page = screen width + the gutter)
  const headerSlideX = useMemo(() => {
    const step = Dimensions.get("window").width + PAGE_GAP * 2;
    return pagerNative.interpolate({
      inputRange: [0, 1, 2, 3],
      outputRange: [step, 0, 0, -step],
      extrapolate: "clamp",
    });
  }, [pagerNative]);
  const headerOpacity = pagerNative.interpolate({
    inputRange: [0, 0.01, 2.99, 3],
    outputRange: [0, 1, 1, 0],
    extrapolate: "clamp",
  });


  // X-drawer: camera page (0) ← feed page (1); 0 = drawer fully open
  const cameraDrawerOpacity = pagerNative.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.4],
    extrapolate: "clamp",
  });
  const cameraDrawerTranslateY = pagerNative.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 24],
    extrapolate: "clamp",
  });
  const cameraDrawerDim = pagerNative.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.6],
    extrapolate: "clamp",
  });

  // NOTE: both ranges hold an exact 1 around the Feed page. A UIVisualEffectView
  // loses its blur when any ancestor's alpha is even a hair under 1 (the pager
  // reports 0.9999 / 1.0001 while settling), which made the content behind the
  // header show sharp "sometimes".
  // the header blur belongs to the Feed page (Shorts plays full-bleed video);
  // it fades over the first half of a swipe so a slightly diagonal vertical
  // scroll (pager nudged a few points) doesn't flicker it
  const bgOpacity = pagerNative.interpolate({
    inputRange: [0, 1.05, 1.5, 2, 3],
    outputRange: [1, 1, 0, 0, 0],
    extrapolate: "clamp",
  });
  const feedHeaderBlur = useMemo(
    () =>
      feedScrollY.interpolate({
        inputRange: [0, 4],
        outputRange: [0, 1],
        extrapolate: "clamp",
      }),
    [feedScrollY],
  );

  // Figma Shorts (2214:12368) always shows the "Feed Shorts" title row: the
  // row follows the feed's scroll on the Feed page and eases to fully shown
  // as the pager moves onto Shorts (row + (1 − row) · s, all native).
  const headerRowAnim = useMemo(() => {
    const onShorts = Animated.add(pagerPositionNative, pagerOffsetNative).interpolate({
      inputRange: [PAGER_HOME_INDEX, PAGER_SHORTS_INDEX],
      outputRange: [0, 1],
      extrapolate: "clamp",
    });
    return Animated.add(
      feedRowAnim,
      Animated.multiply(Animated.subtract(1, feedRowAnim), onShorts),
    );
  }, [feedRowAnim, pagerPositionNative, pagerOffsetNative]);

  // which header blur is on (see render): a hard 0/1 step on the native row
  // value, so neither blur is ever part-transparent
  const feedBlurFull = useMemo(
    () =>
      headerRowAnim.interpolate({
        inputRange: [0, 0.499, 0.5, 1],
        outputRange: [0, 0, 1, 1],
        extrapolate: "clamp",
      }),
    [headerRowAnim],
  );
  const feedBlurShort = useMemo(
    () =>
      headerRowAnim.interpolate({
        inputRange: [0, 0.499, 0.5, 1],
        outputRange: [1, 1, 0, 0],
        extrapolate: "clamp",
      }),
    [headerRowAnim],
  );

  // touchable only on Feed / Shorts. activePagerPage is set right away by a
  // bar tap (setPageWithoutAnimation doesn't always report onPageSelected on
  // iOS, which left `currentPage` stale and the header's buttons dead)
  // A bar tap jumps with setPageWithoutAnimation, which on iOS does not
  // always report onPageSelected: `currentPage` (every page's isFocusedPage)
  // and the bar visibility stayed those of the previous tab — e.g. the bar
  // left hidden by a Profile scroll stayed hidden at the top of Shows, and
  // Shows' own scroll handler ignored events as "not focused". Follow the
  // tapped page once the pager is not mid-swipe.
  useEffect(() => {
    if (activePagerPage === currentPageState) return;
    if (pagerStateRef.current !== "idle") return;
    selectedPageRef.current = activePagerPage;
    lastPagerScrollRef.current = { position: activePagerPage, offset: 0 };
    // the render already used activePagerPage (derived currentPage); this
    // only brings the state in line, so the re-render changes nothing
    setCurrentPage(activePagerPage);
    setNavToneEnabled(activePagerPage === PAGER_HOME_INDEX);
    setIsTabBarVisible(
      activePagerPage !== 0 && activePagerPage !== PAGER_SHORTS_INDEX,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePagerPage]);

  // the page being shown mounts at once (a bar tap jumps straight to it)…
  useEffect(() => {
    ensurePagesMounted([activePagerPage, currentPage]);
  }, [activePagerPage, currentPage, ensurePagesMounted]);
  // …its neighbours right after the swipe settles, so the next swipe lands
  // on a built page without the build blocking the current settle
  useEffect(() => {
    const t = setTimeout(
      () => ensurePagesMounted([currentPage - 1, currentPage + 1]),
      350,
    );
    return () => clearTimeout(t);
  }, [currentPage, ensurePagesMounted]);

  const headerPage =
    activePagerPage === currentPage ? currentPage : activePagerPage;
  const isHeaderVisible =
    headerPage >= PAGER_HOME_INDEX && headerPage <= PAGER_SHORTS_INDEX;
  // A bottom-bar tap jumps the pager straight to a far page (Matching,
  // Events…): the native pager passes the Feed/Shorts positions on the way,
  // which used to flash the Feed header over the target page. The target is
  // known up front (activePagerPage), so the header is off for any page
  // beyond Shorts' neighbours.
  const headerPageAllowed = activePagerPage <= PAGER_SHOWS_FROM_SHORTS_INDEX;
  // The header opacity is native-driven: swapping that Animated style for a
  // plain number leaves the native node in charge (the header stayed on
  // every tab), so the page gate is an Animated value in the same chain.
  // owned by the provider: a bottom-bar tap sets it in the same instant it
  // moves the pager (navigateToPagerPage); this keeps it right for swipes
  // The Feed/Shorts header is driven by these native values. A bar tap
  // sets activePagerPage; this effect moves the values right after that
  // render's commit, so the native-driver update lands on the main thread
  // AFTER the commit's mount — the same run-loop turn in which the pager's
  // non-animated page swap is laid out. Set synchronously in the tap handler
  // (Dec 9) the header vanished a run-loop turn earlier, and with a heavy
  // mount in between the Feed sat headerless for seconds before the page
  // changed (client recording, Dec 9); left to onPageSelected (Dec 8) it
  // came back seconds late. Swipes keep feeding them from onPageScroll.
  // Dec 10: a native setValue reaches the screen BEFORE the heavy commit of
  // the tap is mounted, and the pager jump lands with that mount — so the
  // header hid ~0.4 s before the Feed left (empty top) and showed ~0.15 s
  // before it came back (header over Shows). Visibility is now the plain
  // `headerGateOpen` wrapper below, mounted in the same transaction as the
  // jump; these values are moved early only when the target shows the
  // header (it is still hidden by the wrapper until the page is there).
  useLayoutEffect(() => {
    if (headerPageAllowed) {
      headerPageGate.setValue(1);
      pagerPositionNative.setValue(activePagerPage);
      pagerOffsetNative.setValue(0);
      return undefined;
    }
    // far page: moving the position now would slide the header off the
    // still-visible Feed; onPageSelected moves it, this is the fallback
    // (setPageWithoutAnimation doesn't always report onPageSelected on iOS)
    const t = setTimeout(() => {
      if (pagerStateRef.current !== "idle") return;
      pagerPositionNative.setValue(activePagerPage);
      pagerOffsetNative.setValue(0);
    }, 400);
    return () => clearTimeout(t);
  }, [headerPageAllowed, headerPageGate, activePagerPage, pagerPositionNative, pagerOffsetNative]);
  // the pager (re)mounts on its initial page — keep the shared active page in
  // step with it (a pending bar-tap jump still wins, see setActivePagerPage)
  useEffect(() => {
    setActivePagerPage(HOME_PAGE_INDEX);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const headerContainerOpacity = useMemo(
    () =>
      Animated.multiply(
        Animated.multiply(headerOpacity, headerAnim),
        headerPageGate,
      ),
    [headerOpacity, headerAnim, headerPageGate],
  );

  // The Feed/Shorts header lives INSIDE each page card (Instagram / the
  // client recording, Nov 22 16:48): rendered per page, it is clipped by
  // the card's rounded corners and insets/scales with the card, so the
  // gutter between Feed and Shorts is identical to every other screen
  // pair, top to bottom — an overlay (static or sliding copies) always
  // read as chips gliding across the seam.
  // stable handlers for the memo'd pager pages
  const openLocationModal = useCallback(() => setLocationModalVisible(true), []);
  const openTopicSheet = useCallback(() => setTopicSheetVisible(true), []);
  const openFilterSheet = useCallback(() => setFilterSheetVisible(true), []);
  const openLanguageSheet = useCallback(() => setLanguageSheetVisible(true), []);

  // Page elements, memoised on their real inputs. A tab change used to
  // re-create all eight elements, so every PagerPage wrapper (and its
  // Animated.View) re-rendered and was re-committed; now only the two pages
  // whose focus flips get a new element and the other wrappers are skipped
  // (PagerPage is memo). Shows / Jobs / Events take no focus prop at all —
  // they read it from utils/pagerFocus — so they never re-render for it.
  const homeFocused = currentPage === PAGER_HOME_INDEX && isFocused;
  const shortsFocused = currentPage === PAGER_SHORTS_INDEX && isFocused;
  const viewerFocused = currentPage === PAGER_SHOWS_FROM_SHORTS_INDEX && isFocused;
  const matchingFocused = currentPage === PAGER_MATCHING_INDEX && isFocused;
  const profileFocused = currentPage === PAGER_PROFILE_INDEX && isFocused;
  const homeEl = useMemo(
    () => (
      <Home
        route={route}
        pagerProgress={pagerProgress}
        onSetPage={onSetPage}
        isFocusedPage={homeFocused}
        sharedTab={tab}
        sharedTabNames={enabledTopics}
        sharedElectionId={electionId}
        sharedTag={feedTag}
        feedFilters={feedFilters}
      />
    ),
    [route, pagerProgress, onSetPage, homeFocused, tab, enabledTopics, electionId, feedTag, feedFilters],
  );
  const shortsEl = useMemo(
    () => (
      <Shorts
        pagerProgress={pagerProgress}
        onSetPage={onSetPage}
        isFocusedPage={shortsFocused}
        sharedTab={tab}
        animateHeader={animateHeader}
      />
    ),
    [pagerProgress, onSetPage, shortsFocused, tab, animateHeader],
  );
  const viewerEl = useMemo(
    () => <ViewerWatchScreen isFocusedPage={viewerFocused} suppressOverlay />,
    [viewerFocused],
  );
  const matchingEl = useMemo(
    () => <BandMateMatching isFocusedPage={matchingFocused} />,
    [matchingFocused],
  );
  const jobsEl = useMemo(
    () => <JobMarketplace onLocationPress={openLocationModal} />,
    [openLocationModal],
  );
  const eventsEl = useMemo(() => <Event />, []);
  const showsEl = useMemo(
    () => <Shows topics={enabledTopics} onAddTopicPress={openTopicSheet} />,
    [enabledTopics, openTopicSheet],
  );
  const profileEl = useMemo(
    () => <Profile isFocusedPage={profileFocused} />,
    [profileFocused],
  );

  const renderPageHeader = () => (
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 10,
          opacity: headerAnim,
          paddingTop: insets.top,
          pointerEvents: "box-none",
        }}
        pointerEvents={isHeaderVisible && !headerHiddenByPage ? "box-none" : "none"}
      >
        {/* Figma Header: progressive background blur 16 → 0, a frosted
            overlay — only while the feed sits under it. Deliberately NOT
            transformed: a UIVisualEffectView that carries a gradient mask
            loses its blur while any ancestor is being translated (that was
            the "content behind the header shows sometimes" bug). */}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { opacity: bgOpacity }]}
        >
          {/* two fixed-height blurs, swapped (never faded) half-way through
              the Feed/Shorts row collapse: full header while the row shows,
              ending at the chips once it's gone. A resized masked blur lags
              (JS layout round-trip) and a part-transparent one drops its
              blur, so each keeps a static frame and an opacity of 0 or 1. */}
          <Animated.View
            style={[StyleSheet.absoluteFill, { opacity: feedBlurFull }]}
          >
            <HeaderProgressiveBlur visible={feedHeaderBlur} />
          </Animated.View>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              { bottom: FEED_HEADER_COLLAPSE, opacity: feedBlurShort },
            ]}
          >
            <HeaderProgressiveBlur visible={feedHeaderBlur} />
          </Animated.View>
        </Animated.View>
        <FeedHeader
          isShort={currentPage === PAGER_SHORTS_INDEX}
          isLive={
            currentPage === PAGER_SHOWS_FROM_SHORTS_INDEX ||
            currentPage === PAGER_SHOWS_INDEX
          }
          pagerProgress={pagerProgress}
          pagerNative={pagerNative}
          onSetPage={onSetPage}
          tab={tab}
          setTab={setTab}
          tabNames={enabledTopics}
          feedRowAnim={headerRowAnim}
          onLocationPress={openLocationModal}
          onAddTopicPress={openTopicSheet}
          onFilterPress={openFilterSheet}
          onLanguagePress={openLanguageSheet}
          elections={elections}
          electionId={electionId}
          onElectionPress={pickElection}
          feedTags={feedTags}
          activeTag={feedTag}
          onTagPress={pickFeedTag}
          onTagRemove={dropFeedTag}
        />
      </Animated.View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AnimatedPagerView
        ref={attachPagerRef}
        style={[styles.pager, { backgroundColor: PAGE_BACKDROP }]}
        initialPage={HOME_PAGE_INDEX}
        // constant native gutter between pages (UIPageViewController
        // inter-page spacing), painted by the pager's black backdrop
        pageMargin={PAGE_GAP * 2}
        offscreenPageLimit={2}
        overScrollMode="never"
        scrollEnabled={pagerScrollEnabled}
        onPageSelected={handlePageChange}
        onPageScroll={onPageScrollNative}
        onPageScrollStateChanged={handlePageScrollStateChanged}
      >
        {/* Page 0 - Camera (full-bleed: no status-bar shift) */}
        <View key="camera" style={styles.pagerPage} collapsable={false}>
          {/* makeitanimated "X Drawer" (client): the camera is the drawer
              behind the feed — it fades in with a gentle vertical slide
              while a dim overlay lifts in step with the swipe; the feed
              page itself rounds its corners (PagerPage chrome) */}
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: cameraDrawerOpacity,
                transform: [{ translateY: cameraDrawerTranslateY }],
              },
            ]}
          >
            <CameraScreen
              navigation={navigation}
              isCameraActive={isCameraActive}
              onClose={closeCamera}
            />
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: PAGE_BACKDROP, opacity: cameraDrawerDim },
            ]}
          />
        </View>

        {/* Page 1 - Home */}
        <PagerPage
          key="home"
          index={1}
          pageScroll={pageScroll}
          pagerChrome={pagerChrome}
          pagerDrag={pagerDrag}
        >
          {homeEl}
        </PagerPage>

        {/* Page 2 - Shorts */}
        {/* full-bleed (Figma Shorts 2214:12368): without bleedTop the page
            was shifted one status-bar inset down and its footer (input +
            progress) sat below the screen edge */}
        <PagerPage
          key="shorts"
          index={2}
          bleedTop
          mounted={mountedPages.has(2)}
          pageScroll={pageScroll}
          pagerChrome={pagerChrome}
          pagerDrag={pagerDrag}
        >
          {shortsEl}
        </PagerPage>

        {/* Page 3 - Live from Shorts (tab bar hidden, header hidden) */}
        <PagerPage
          key="shows-from-shorts"
          index={3}
          mounted={mountedPages.has(3)}
          pageScroll={pageScroll}
          pagerChrome={pagerChrome}
          pagerDrag={pagerDrag}
        >
          {viewerEl}
        </PagerPage>

        {/* Page 4 - Matching */}
        <PagerPage
          key="matching"
          index={4}
          mounted={mountedPages.has(4)}
          bleedTop
          pageScroll={pageScroll}
          pagerChrome={pagerChrome}
          pagerDrag={pagerDrag}
        >
          {matchingEl}
        </PagerPage>

        {/* Page 5 - Jobs (job marketplace) */}
        <PagerPage
          key="jobs"
          index={5}
          mounted={mountedPages.has(5)}
          bleedTop
          pageScroll={pageScroll}
          pagerChrome={pagerChrome}
          pagerDrag={pagerDrag}
        >
          {jobsEl}
        </PagerPage>

        {/* Page 6 - Events */}
        <PagerPage
          key="events"
          index={6}
          mounted={mountedPages.has(6)}
          pageScroll={pageScroll}
          pagerChrome={pagerChrome}
          pagerDrag={pagerDrag}
        >
          {eventsEl}
        </PagerPage>

        {/* Page 7 - Shows (tab bar visible). Full-bleed: the Figma
            Show-Feed header gradient starts behind the status bar. */}
        <PagerPage
          key="shows-tab"
          index={7}
          mounted={mountedPages.has(7)}
          bleedTop
          pageScroll={pageScroll}
          pagerChrome={pagerChrome}
          pagerDrag={pagerDrag}
        >
          {showsEl}
        </PagerPage>

        {/* Page 8 - Profile */}
        {/* Full-bleed: the Profile header's tier gradient starts at the
            top of the screen, behind the status bar (Figma 375×104) */}
        <PagerPage
          key="profile"
          index={8}
          mounted={mountedPages.has(8)}
          bleedTop
          pageScroll={pageScroll}
          pagerChrome={pagerChrome}
          pagerDrag={pagerDrag}
        >
          {profileEl}
        </PagerPage>
      </AnimatedPagerView>

      {/* Client (Dec 2026): Shorts is a TAB of the Feed, like Viral's
          Reels/Live — one header stays put while the content swipes under
          it and the Feed/Shorts titles transform (FeedHeader). It only
          travels with the pages beyond that pair: towards Camera (left)
          and Shows (right). */}
      {/* plain (non-animated) gate: changes in the same mount as the
          bar-tap page jump, so the header leaves/arrives with its page */}
      <View
        pointerEvents={headerPageAllowed ? "box-none" : "none"}
        style={[StyleSheet.absoluteFill, { opacity: headerPageAllowed ? 1 : 0 }]}
      >
        <Animated.View
          pointerEvents="box-none"
          style={[StyleSheet.absoluteFill, { opacity: headerContainerOpacity, transform: [{ translateX: headerSlideX }] }]}
        >
          {renderPageHeader()}
        </Animated.View>
      </View>

      <CustomModalGooglePlaces
        isVisible={locationModalVisible}
        onClose={() => setLocationModalVisible(false)}
        onLocationSelect={handleFeedLocationSelect}
      />
      <FilterModal
        isVisible={topicSheetVisible}
        onDisable={() => setTopicSheetVisible(false)}
        title="Pick Your Interests"
        toggleMode
        filters={topicPrefs}
        enabledItems={enabledTopics}
        onToggleItem={handleTopicToggle}
        onReorder={handleTopicReorder}
      />
      <FeedFilterSheet
        visible={filterSheetVisible}
        onDismiss={() => setFilterSheetVisible(false)}
        filters={feedFilters}
        onApply={setFeedFilters}
        enabledTopics={enabledTopics}
        onToggleTopic={handleTopicToggle}
      />
      <FeedLanguageSheet
        visible={languageSheetVisible}
        onDismiss={() => setLanguageSheetVisible(false)}
        value={feedLanguage}
        onConfirm={setFeedLanguage}
      />
    </View>
  );
};

// Figma `Create` menu (FAB): top → bottom
const CREATE_MENU_ITEMS = [
  // Shows: Create An Episode (pick / create the show there) — Pro only, as Viral
  { label: "Show", icon: "live_tv", filled: true, route: "CreateEpisode", pro: true },
  { label: "Go Live", icon: "fiber_manual_record", filled: true, route: "PublishLive" },
  { label: "Story", icon: "web_stories", filled: true, route: "CameraScreen" },
  // Radio = long-format pre-recorded upload — Pro only (client); everyone
  // records an Audio Post (a vocal opinion) instead
  { label: "Radio", icon: "mic", filled: true, route: "CreateAudio", pro: true },
  { label: "Poll", icon: "ballot", filled: true, route: "CreatePost", params: { postType: "poll" } },
  { label: "Picture", icon: "photo_camera", filled: true, route: "CreatePost", params: { postType: "picture" } },
  // Figma "New-Feed-Create": Audio Post between Picture and Post
  { label: "Audio Post", icon: "mic", filled: true, route: "RecordAudioPost" },
  // Jobs module: My Job Offers (Figma Jobs Pro Management) — lists the
  // poster's offers and has the "Create +" button to publish a new one
  { label: "Job Offer", icon: "work", filled: true, route: "MyJobOffers" },
  { label: "Post", icon: "edit", filled: true, route: "CreatePost" },
];
// Figma "New-Feed-Create": 48 rows, gap 8 (56 apart), and 24 between the
// last row ("Post") and the close button. The rows are stacked 2pt apart
// (marginBottom -46) above a 20pt bottom margin, from a container 30pt above
// the FAB's bottom; these offsets lift row k to 84 + 56·(n − 1 − k) above the
// FAB's bottom, i.e. the FAB's top (60) + 24.
// With n rows: offset(k) = −34 − 54·(n − 1 − k) (row k ends 84 + 56·(n − 1 − k) up).
const createMenuOffsets = (n) =>
  Array.from({ length: n }, (_, k) => -34 - 54 * (n - 1 - k));

// Client (Nov 2026): "Don't show all options on each tab — options are based
// on the current tab the user is on". Labels of CREATE_MENU_ITEMS, top →
// bottom, per pager page; a page with no entry shows no "+" at all.
const SHORT_ITEM = {
  label: "Short",
  icon: "movie",
  filled: true,
  route: "CreateShort",
};
const EVENT_ITEM = {
  label: "Event",
  icon: "event",
  filled: true,
  route: "CreateEvent",
};
const CREATE_MENU_BY_PAGE = {
  [PAGER_HOME_INDEX]: ["Go Live", "Story", "Radio", "Poll", "Picture", "Audio Post", "Post"],
  // Figma Shorts (2214:12368): no "+" — the header camera creates, and a
  // floating "+" covered the Short's comment input
  [PAGER_SHORTS_INDEX]: [],
  [PAGER_SHOWS_FROM_SHORTS_INDEX]: ["Go Live", "Show"],
  [PAGER_MATCHING_INDEX]: [],
  [PAGER_JOBS_INDEX]: ["Job Offer"],
  [PAGER_EVENTS_INDEX]: ["Event"],
  [PAGER_SHOWS_INDEX]: ["Show", "Go Live", "Radio"],
  [PAGER_PROFILE_INDEX]: ["Story", "Poll", "Picture", "Audio Post", "Post"],
};
const CREATE_MENU_ALL = [...CREATE_MENU_ITEMS, SHORT_ITEM, EVENT_ITEM];
const createMenuItemsFor = (page) => {
  const labels = CREATE_MENU_BY_PAGE[page];
  if (!labels) return CREATE_MENU_ITEMS;
  return labels
    .map((label) => CREATE_MENU_ALL.find((it) => it.label === label))
    .filter(Boolean);
};

// Default value = no-ops, so a render that lands on a stale context (Fast
// Refresh re-creating this module) degrades gracefully instead of crashing
// with "Cannot read property 'setIsTabBarVisible' of undefined".
const noop = () => {};
const TAB_BAR_CONTEXT_DEFAULTS = {
  isTabBarVisible: true,
  setIsTabBarVisible: noop,
  headerAnim: new Animated.Value(1),
  pagerScrollEnabled: true,
  setPagerScrollEnabled: noop,
  registerPagerRef: noop,
  activePagerPage: PAGER_HOME_INDEX,
  setActivePagerPage: noop,
  pagerProgressShared: new Animated.Value(PAGER_HOME_INDEX),
  pagerPositionNative: new Animated.Value(PAGER_HOME_INDEX),
  pagerOffsetNative: new Animated.Value(0),
  headerPageGate: new Animated.Value(1),
  chipFollow: new Animated.Value(0),
  setChipFollow: noop,
  requestedPagerPage: null,
  clearRequestedPagerPage: noop,
  navigateToPagerPage: noop,
  feedRowAnim: new Animated.Value(1),
  setFeedRowVisible: noop,
  isPlusVisible: true,
  setPlusVisible: noop,
  navBlurAnim: new Animated.Value(0),
  feedHeaderBlurAnim: new Animated.Value(0),
  feedScrollY: null,
  reportPageEdges: noop,
};
const TabBarVisibilityContext = createContext(TAB_BAR_CONTEXT_DEFAULTS);
// Stable half of the context (setters, animated values): its value never
// changes, so the pages and every feed PostCard that only need these no
// longer re-render on each page change / pager lock / tab-bar toggle — that
// cascade re-rendered all 8 pages and every mounted post on every swipe
// (the 2–3 s "stuck between screens" on device).
const TabBarActionsContext = createContext(TAB_BAR_CONTEXT_DEFAULTS);

// pages that report whether content sits under the feed header / nav bar
const EDGE_PAGE_BY_NAME = {
  Home: PAGER_HOME_INDEX,
  Shorts: PAGER_SHORTS_INDEX,
  Matching: PAGER_MATCHING_INDEX,
  Jobs: PAGER_JOBS_INDEX,
  Events: PAGER_EVENTS_INDEX,
  Shows: PAGER_SHOWS_INDEX,
  Profile: PAGER_PROFILE_INDEX,
};
const EDGE_FADE_MS = 180;

export const useTabBarVisibility = () => useContext(TabBarVisibilityContext);
export const useTabBarActions = () => useContext(TabBarActionsContext);

// Lets screens outside the tab stack (MainStack: Search, UserProfile, …) open
// a bottom-bar tab: they pop back to TabStack, then call this to move the
// pager to that tab's page. Set by TabBarVisibilityProvider while mounted.
const pagerNavigatorRef = { current: null };
export const openPagerTab = (routeName) => {
  const pageIndex = TAB_TO_PAGER[routeName];
  if (pageIndex === undefined) return;
  pagerNavigatorRef.current?.(pageIndex);
};

export const TabBarVisibilityProvider = ({ children }) => {
  const [isTabBarVisible, setIsTabBarVisibleState] = useState(true);
  const [pagerScrollEnabled, setPagerScrollEnabledState] = useState(true);
  const headerAnim = useRef(new Animated.Value(1)).current;
  const pagerRefHolder = useRef(null);
  const pagerLockedRef = useRef(false);
  const isTabBarVisibleRef = useRef(true);
  const pendingPagerPageRef = useRef(null);
  const dispatch = useDispatch();

  const [activePagerPage, setActivePagerPageState] = useState(PAGER_HOME_INDEX);
  // last rendered active page + a bar-tap jump waiting for its commit
  const renderedActivePageRef = useRef(PAGER_HOME_INDEX);
  renderedActivePageRef.current = activePagerPage;
  const pendingJumpRef = useRef(null);

  const pagerProgressShared = useRef(
    new Animated.Value(PAGER_HOME_INDEX),
  ).current;
  // native mirrors of the pager scroll (position + offset) and a 0/1 switch:
  // 1 = the tab chip follows the swipe, 0 = it runs its own tap spring
  const pagerPositionNative = useRef(
    new Animated.Value(PAGER_HOME_INDEX),
  ).current;
  const pagerOffsetNative = useRef(new Animated.Value(0)).current;
  // Feed/Shorts header page gate (1 on Feed / Shorts / their neighbour)
  const headerPageGate = useRef(new Animated.Value(1)).current;
  const chipFollow = useRef(new Animated.Value(0)).current;
  const chipFollowRef = useRef(0);
  const setChipFollow = useCallback(
    (v) => {
      if (chipFollowRef.current === v) return;
      chipFollowRef.current = v;
      chipFollow.setValue(v);
    },
    [chipFollow],
  );

  const [requestedPagerPage, setRequestedPagerPage] = useState(null);

  // Figma Home-Feed: the Feed/Shorts row collapses on scroll (Pinterest-style)
  // Feed/Shorts row: collapses as the feed scrolls up, returns on scroll down.
  // Entirely on the native thread (diffClamp of the feed's native-driven
  // scroll offset) so it moves in step with the posts, no JS-thread stutter.
  // 1 = shown, 0 = collapsed.
  // module singleton: the bottom nav and the radio mini player read the
  // same offset natively (utils/navBarMotion)
  const feedScrollY = FEED_SCROLL_Y;
  const feedRowAnim = useMemo(() => {
    const offset = feedScrollY.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 1],
      extrapolateLeft: "clamp",
    });
    return Animated.diffClamp(offset, 0, FEED_HEADER_COLLAPSE).interpolate({
      inputRange: [0, FEED_HEADER_COLLAPSE],
      outputRange: [1, 0],
      extrapolate: "clamp",
    });
  }, [feedScrollY]);
  // kept for callers that used to force the row; the scroll offset now owns it
  const setFeedRowVisible = useCallback(() => {}, []);

  // Threads-style "+" button — hidden at the top of the feed, shows on scroll
  const [isPlusVisible, setIsPlusVisibleState] = useState(false);
  const setPlusVisible = useCallback((visible) => {
    setIsPlusVisibleState((prev) => (prev === visible ? prev : visible));
  }, []);

  // the feed-scroll-driven nav hide only applies while the Home page shows
  useEffect(() => {
    setHomeNavGate(activePagerPage === PAGER_HOME_INDEX);
    // the other pages' scroll-driven hide starts over on every page change
    // (the bar comes back with the new page)
    resetPageNavHide();
  }, [activePagerPage]);

  const setActivePagerPage = useCallback((page) => {
    if (
      pendingPagerPageRef.current !== null &&
      pendingPagerPageRef.current !== page
    ) {
      return;
    }

    if (pendingPagerPageRef.current === page) {
      pendingPagerPageRef.current = null;
    }

    setActivePagerPageState((prevPage) =>
      prevPage === page ? prevPage : page,
    );
  }, []);

  // Client rule: the feed header and the bottom-nav container blur only while
  // content sits under them. Each page reports its own state; the one on
  // screen drives the shared header / nav blur.
  const navBlurAnim = useRef(new Animated.Value(0)).current;
  const feedHeaderBlurAnim = useRef(new Animated.Value(0)).current;
  // Home feed's vertical offset (JS-driven Animated.event in Home): the Feed
  // header blur is an interpolation of it — on as soon as posts slide under
  // the header, off at the top — with no state to fall out of sync
  const pageEdgesRef = useRef({});
  const appliedEdgesRef = useRef({ header: false, footer: false });
  const applyEdges = useCallback(
    (edges) => {
      const header = !!edges?.header;
      const footer = !!edges?.footer;
      if (appliedEdgesRef.current.header !== header) {
        Animated.timing(feedHeaderBlurAnim, {
          toValue: header ? 1 : 0,
          duration: EDGE_FADE_MS,
          useNativeDriver: true,
        }).start();
      }
      if (appliedEdgesRef.current.footer !== footer) {
        Animated.timing(navBlurAnim, {
          toValue: footer ? 1 : 0,
          duration: EDGE_FADE_MS,
          useNativeDriver: true,
        }).start();
      }
      appliedEdgesRef.current = { header, footer };
    },
    [feedHeaderBlurAnim, navBlurAnim],
  );
  const activePagerPageRef = useRef(PAGER_HOME_INDEX);
  useEffect(() => {
    activePagerPageRef.current = activePagerPage;
    applyEdges(pageEdgesRef.current[activePagerPage]);
  }, [activePagerPage, applyEdges]);
  const reportPageEdges = useCallback(
    (pageName, edges) => {
      const page = EDGE_PAGE_BY_NAME[pageName];
      if (page === undefined) return;
      pageEdgesRef.current[page] = edges;
      if (page === activePagerPageRef.current) applyEdges(edges);
    },
    [applyEdges],
  );

  const clearRequestedPagerPage = useCallback(() => {
    setRequestedPagerPage((prevPage) => (prevPage === null ? prevPage : null));
  }, []);

  const setIsTabBarVisible = useCallback(
    (visible) => {
      if (isTabBarVisibleRef.current === visible) return;
      isTabBarVisibleRef.current = visible;
      setIsTabBarVisibleState(visible);
      dispatch(setReduxTabBarVisible(visible));
    },
    [dispatch],
  );

  const isTabStackFocused = useIsFocused();

  useEffect(() => {
    dispatch(setReduxTabBarVisible(isTabStackFocused));
  }, [isTabStackFocused, dispatch]);

  const registerPagerRef = useCallback((ref) => {
    pagerRefHolder.current = ref;
  }, []);

  const setPagerScrollEnabled = useCallback((enabled) => {
    // Only the `scrollEnabled` PROP is used: pager-view 6 declares the
    // imperative setScrollEnabled command in JS but its iOS Fabric view
    // never implements it — every call crashed the app with
    // doesNotRecognizeSelector (all four Nov 22 .ips crash reports:
    // post media carousel / Matching card pans locking the pager).
    if (enabled) {
      if (!pagerLockedRef.current) return;
      pagerLockedRef.current = false;
      setPagerScrollEnabledState(true);
    } else {
      if (pagerLockedRef.current) return;
      pagerLockedRef.current = true;
      setPagerScrollEnabledState(false);
    }
  }, []);

  const navigateToPagerPage = useCallback((pageIndex) => {
    pendingPagerPageRef.current = pageIndex;
    // the Feed/Shorts header follows activePagerPage from TabStack's layout
    // effect (see there): right after this render's commit, in step with the
    // page swap — not here (a turn too early) and not in onPageSelected
    // (seconds late while the JS thread is busy)
    // Dec 10: the jump itself is sent from the layout effect below, right
    // after the commit that hides / shows the Feed header — sent here, before
    // that commit, the two reached the screen at different times
    if (pagerRefHolder.current && renderedActivePageRef.current !== pageIndex) {
      pendingJumpRef.current = pageIndex;
      setActivePagerPageState((prevPage) =>
        prevPage === pageIndex ? prevPage : pageIndex,
      );
      // safety net: never leave a tap without its jump
      setTimeout(() => {
        if (pendingJumpRef.current !== pageIndex) return;
        pendingJumpRef.current = null;
        pagerRefHolder.current?.setPageWithoutAnimation(pageIndex);
      }, 600);
      return;
    }
    setActivePagerPageState((prevPage) =>
      prevPage === pageIndex ? prevPage : pageIndex,
    );

    if (pagerRefHolder.current) {
      pagerRefHolder.current.setPageWithoutAnimation(pageIndex);
      return;
    }

    setRequestedPagerPage(pageIndex);
  }, []);

  useLayoutEffect(() => {
    const jump = pendingJumpRef.current;
    if (jump === null || jump !== activePagerPage) return;
    pendingJumpRef.current = null;
    pagerRefHolder.current?.setPageWithoutAnimation(jump);
  }, [activePagerPage]);

  useEffect(() => {
    pagerNavigatorRef.current = navigateToPagerPage;
    return () => {
      if (pagerNavigatorRef.current === navigateToPagerPage) {
        pagerNavigatorRef.current = null;
      }
    };
  }, [navigateToPagerPage]);

  const value = useMemo(
    () => ({
      isTabBarVisible,
      setIsTabBarVisible,
      headerAnim,
      pagerScrollEnabled,
      setPagerScrollEnabled,
      registerPagerRef,
      activePagerPage,
      setActivePagerPage,
      pagerProgressShared,
      pagerPositionNative,
      pagerOffsetNative,
      headerPageGate,
      chipFollow,
      setChipFollow,
      requestedPagerPage,
      clearRequestedPagerPage,
      navigateToPagerPage,
      feedRowAnim,
      setFeedRowVisible,
      isPlusVisible,
      setPlusVisible,
      navBlurAnim,
      feedHeaderBlurAnim,
      reportPageEdges,
      feedScrollY,
    }),
    [
      feedScrollY,
      navBlurAnim,
      feedHeaderBlurAnim,
      reportPageEdges,
      isTabBarVisible,
      setIsTabBarVisible,
      headerAnim,
      pagerScrollEnabled,
      setPagerScrollEnabled,
      registerPagerRef,
      activePagerPage,
      setActivePagerPage,
      pagerProgressShared,
      pagerPositionNative,
      pagerOffsetNative,
      headerPageGate,
      chipFollow,
      setChipFollow,
      requestedPagerPage,
      clearRequestedPagerPage,
      navigateToPagerPage,
      feedRowAnim,
      setFeedRowVisible,
      isPlusVisible,
      setPlusVisible,
    ],
  );

  // only stable members (useCallback / refs / module singletons)
  const actionsValue = useMemo(
    () => ({
      setIsTabBarVisible,
      headerAnim,
      setPagerScrollEnabled,
      registerPagerRef,
      setActivePagerPage,
      pagerProgressShared,
      pagerPositionNative,
      pagerOffsetNative,
      chipFollow,
      setChipFollow,
      clearRequestedPagerPage,
      navigateToPagerPage,
      feedRowAnim,
      setFeedRowVisible,
      setPlusVisible,
      navBlurAnim,
      feedHeaderBlurAnim,
      reportPageEdges,
      feedScrollY,
    }),
    [
      setIsTabBarVisible,
      headerAnim,
      setPagerScrollEnabled,
      registerPagerRef,
      setActivePagerPage,
      pagerProgressShared,
      pagerPositionNative,
      pagerOffsetNative,
      chipFollow,
      setChipFollow,
      clearRequestedPagerPage,
      navigateToPagerPage,
      feedRowAnim,
      setFeedRowVisible,
      setPlusVisible,
      navBlurAnim,
      feedHeaderBlurAnim,
      reportPageEdges,
      feedScrollY,
    ],
  );

  return (
    <TabBarActionsContext.Provider value={actionsValue}>
      <TabBarVisibilityContext.Provider value={value}>
        {children}
      </TabBarVisibilityContext.Provider>
    </TabBarActionsContext.Provider>
  );
};

const CustomTabBarButton = memo(({ onPress, isActive }) => {
  const userData = useSelector((state) => state.users.userData);
  const { themeMode } = useTheme();

  return (
    <TouchableOpacity
      style={styles.customButtonContainer}
      onPress={onPress}
      activeOpacity={1}
    >
      {!userData?.profile?.avatar ? (
        <View
          style={[
            styles.buzz,
            {
              backgroundColor: userData?.profile?.profileColor,
            },
          ]}
        />
      ) : (
        <ImageFast
          source={{ uri: userData.profile.avatar }}
          style={styles.buzz}
        />
      )}
    </TouchableOpacity>
  );
});

const PagerTabBarItem = memo(
  ({
    routeName,
    routeKey,
    isFocused,
    navigation,
    navigateToPagerPage,
    toggleLeftMenu,
    setLeftSelectedFeedType,
  }) => {
    const { colors, themeMode } = useTheme();
    const onPress = useCallback(() => {
      const event = navigation.emit({
        type: "tabPress",
        target: routeKey,
        canPreventDefault: true,
      });

      if (routeName === "Home") {
        if (isFocused) {
          if (!event.defaultPrevented) {
            toggleLeftMenu();
          }
        } else if (!event.defaultPrevented) {
          setLeftSelectedFeedType("social");
          navigation.navigate(routeName, { feedType: "social" });
          navigateToPagerPage(PAGER_HOME_INDEX);
        }
      } else if (
        routeName === "Matching" ||
        routeName === "Jobs" ||
        routeName === "Events" ||
        routeName === "Shows" ||
        routeName === "Profile"
      ) {
        if (!event.defaultPrevented) {
          navigation.navigate("Home");
          navigateToPagerPage(TAB_TO_PAGER[routeName]);
        }
      } else if (!isFocused && !event.defaultPrevented) {
        navigation.navigate(routeName);
      }
    }, [
      isFocused,
      navigateToPagerPage,
      navigation,
      routeKey,
      routeName,
      setLeftSelectedFeedType,
      toggleLeftMenu,
    ]);

    if (routeName === "Profile") {
      return <CustomTabBarButton onPress={onPress} isActive={isFocused} />;
    }

    const IconComponent = TAB_ICON_BY_ROUTE[routeName];

    return (
      <TouchableOpacity
        style={styles.iconMainContainer}
        activeOpacity={1}
        onPress={onPress}
      >
        {/* Active icon on the sliding chip — also tone-adaptive (iOS 26
            TabView: icons turn dark while light media is behind the glass) */}
        {IconComponent && isFocused && NATIVE_GLASS && (
          <Icons
            family="MaterialSymbolsRoundedFilled"
            name={IconComponent}
            size={28}
            color={TAB_ICON_ACTIVE}
          />
        )}
        {IconComponent && !isFocused && NATIVE_GLASS && (
          <View style={styles.glassMutedIcon}>
            <Icons
              family="MaterialSymbolsRoundedFilled"
              name={IconComponent}
              size={28}
              color={GLASS_LABEL}
            />
          </View>
        )}
        {IconComponent && isFocused && !NATIVE_GLASS && (
          <Icons
            family="MaterialSymbolsRoundedFilled"
            name={IconComponent}
            size={28}
            color={TAB_ICON_ACTIVE}
          />
        )}
        {IconComponent && !isFocused && !NATIVE_GLASS && (
          // iOS 26-style adaptive icon: cross-fades to dark while light media
          // is behind the glass bar (utils/navTone)
          <View style={styles.toneIconBox}>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                styles.toneIconLayer,
                {
                  opacity: navToneAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0],
                  }),
                },
              ]}
            >
              <Icons
                family="MaterialSymbolsRoundedFilled"
                name={IconComponent}
                size={28}
                color={themeMode === "light" ? COLORS.white : TAB_ICON_INACTIVE}
              />
            </Animated.View>
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                styles.toneIconLayer,
                { opacity: navToneAnim },
              ]}
            >
              <Icons
                family="MaterialSymbolsRoundedFilled"
                name={IconComponent}
                size={28}
                color="#121212"
              />
            </Animated.View>
          </View>
        )}
      </TouchableOpacity>
    );
  },
);

// Viral (assets/images/tabsIcons/*): the active tab icon is filled with the
// accent as a diagonal gradient, accent → generateAccentColor(accent)
// (saturation +45, lightness +7). PSC accent #A19375 → #DAB158.
const TAB_ACCENT = COLORS.buttonColor;
const TAB_ACCENT_2 = "#DAB158";
// The gold glyph is rendered with no fixed-size box around it, exactly like
// the inactive icons (a 26 box clamped the font's taller text box and pushed
// the glyph ~3pt down). The #DAB158 copy is laid over it in a layer the same
// size as that glyph, faded in through a diagonal mask → Viral's gradient.
const GradientTabIcon = ({ name, size = 28 }) => (
  <View>
    <Icons
      family="MaterialSymbolsRoundedFilled"
      name={name}
      size={size}
      color={TAB_ACCENT}
    />
    <MaskedView
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      maskElement={
        <LinearGradient
          colors={["rgba(0, 0, 0, 0)", "#000000"]}
          start={{ x: 0.14, y: 0.14 }}
          end={{ x: 0.52, y: 0.87 }}
          style={StyleSheet.absoluteFill}
        />
      }
    >
      <Icons
        family="MaterialSymbolsRoundedFilled"
        name={name}
        size={size}
        color={TAB_ACCENT_2}
      />
    </MaskedView>
  </View>
);

// Selected-tab chip: iOS 26 / Reddit selection bubble. It is built from
// three opaque parts (two half-circle caps + a middle bar, so it can stretch
// with native transforms) and faded as one group — inside the native glass a
// system grey that follows the glass (lighter on light media, darker on
// dark), outside it the iOS fill grey at 24%.
// Figma: the active chip is solid #080808 (r100) on every platform — also
// inside the iOS 26 glass, where only the inactive icons adapt
const TAB_CHIP_FILL = "#080808";
const TAB_CHIP_OPACITY = 1;

const BarShell = NATIVE_GLASS ? LiquidGlassView : View;

const CustomTabBar = ({ state, navigation }) => {
  const insets = useSafeAreaInsets();
  // Viral (app/(tabs)/index.tsx): bar bottom = max(12, safe area − 4)
  const tabBarBottomOffset = Math.max(12, (insets.bottom ?? 0) - 4);
  // the bar's progressive blur (32pt band above it) frosted the lowest menu
  // item ("Social Feed" cut off): lift both menus clear of the band
  const MENU_LIFT = 24;
  const { colors, themeMode } = useTheme();
  const {
    isTabBarVisible,
    activePagerPage,
    navigateToPagerPage,
    pagerPositionNative,
    pagerOffsetNative,
    chipFollow,
    setChipFollow,
    navBlurAnim,
  } = useTabBarVisibility();
  const [optimisticActivePage, setOptimisticActivePage] =
    useState(activePagerPage);
  const [menuOpen, setMenuOpen] = useState(false);
  const [leftMenuOpen, setLeftMenuOpen] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [leftSelectedFeedType, setLeftSelectedFeedType] = useState("social");
  // Pro = Pro subscription or a Pro (individual / company) account
  const menuUser = useSelector((state) => state.users.userData);
  const isProAccount =
    !!menuUser?.profile?.isPro ||
    menuUser?.role === "individual" ||
    menuUser?.role === "company";

  const tabTranslateY = useRef(new Animated.Value(0)).current;
  const tabBarPillRef = useRef(null);


  // client: "the options and the bottom nav never together" — the bar
  // slides away while the create menu is open and returns when it closes
  const barHiddenByState = !isTabBarVisible || menuOpen;
  useEffect(() => {
    Animated.timing(tabTranslateY, {
      toValue: barHiddenByState ? 300 : 0,
      // snappy: the client wants the bar to react at once, not after a
      // long slide (the Home feed drives it natively on top — see
      // utils/navBarMotion)
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [barHiddenByState, tabTranslateY]);
  // The camera is pager page 0: the bar (and the floating "+") slide away
  // WITH the swipe towards it, natively, and are gone when the camera
  // arrives. They used to wait for onPageSelected — late or never on iOS
  // (pager-view Fabric) — so the bar sat over the camera for seconds
  // (client recording, Dec 11). 1 on the camera … 0 from the Feed on.
  const cameraHide = useMemo(
    () =>
      Animated.add(pagerPositionNative, pagerOffsetNative).interpolate({
        inputRange: [0, 1],
        outputRange: [1, 0],
        extrapolate: "clamp",
      }),
    [pagerPositionNative, pagerOffsetNative],
  );
  const plusCameraGate = useMemo(
    () =>
      Animated.add(pagerPositionNative, pagerOffsetNative).interpolate({
        inputRange: [0.5, 1],
        outputRange: [0, 1],
        extrapolate: "clamp",
      }),
    [pagerPositionNative, pagerOffsetNative],
  );
  // 0 shown … 1 hidden, from any source (JS state, the feed scroll, the
  // swipe to the camera)
  const navHide = useMemo(
    () =>
      Animated.add(
        combineNavHide(
          tabTranslateY.interpolate({
            inputRange: [0, 300],
            outputRange: [0, 1],
            extrapolate: "clamp",
          }),
        ),
        cameraHide,
      ).interpolate({
        inputRange: [0, 1],
        outputRange: [0, 1],
        extrapolate: "clamp",
      }),
    [tabTranslateY, cameraHide],
  );
  const navTranslateY = useMemo(
    () =>
      navHide.interpolate({
        inputRange: [0, 1],
        // just past the container (70 + offset) and its glass shadow. It
        // used to travel 300pt over the 56pt hide distance — 5× the finger
        // speed on the Home feed, which read as a jerk / pop.
        outputRange: [0, 70 + tabBarBottomOffset + 16],
      }),
    [navHide, tabBarBottomOffset],
  );

  // Threads-style "+" on the Home feed: hidden by default; when you scroll
  // down and the bar slides away, the "+" pops in as a floating button; when
  // you scroll back up and the bar returns, it hides again. Other pages keep
  // it with the bar as before, and it stays while the create menu is open.
  // Threads behaviour on every tab: the "+" is hidden while the bar is
  // visible and floats in when the bar hides on scroll
  // never on the camera page (pager page 0): the bar is hidden there and
  // the floating "+" sat on top of the shutter row (client screenshot)
  // Client: the create options depend on the tab the user is on — a page
  // with nothing to create (Matching) has no "+" at all
  const menuItems = useMemo(
    () => createMenuItemsFor(activePagerPage),
    [activePagerPage],
  );
  const menuOffsets = useMemo(
    () => createMenuOffsets(menuItems.length),
    [menuItems.length],
  );
  const plusVisibleEffective =
    (menuOpen || !isTabBarVisible) &&
    activePagerPage !== 0 &&
    menuItems.length > 0;
  const plusAnimState = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(plusAnimState, {
      toValue: plusVisibleEffective ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [plusVisibleEffective, plusAnimState]);
  // on the Home feed the "+" pops in natively as the bar slides away
  // (same scroll value), so it is there the instant the bar is gone
  const plusAnim = useMemo(
    () =>
      Animated.multiply(
        menuItems.length > 0 && activePagerPage !== 0
          ? combineNavHide(plusAnimState)
          : plusAnimState,
        // never over the camera, not even mid-swipe (the bar state flips
        // at half way — see TabStack handlePageScroll — so the "+" stays
        // out until the Feed is more than half on screen)
        plusCameraGate,
      ),
    [plusAnimState, menuItems.length, activePagerPage, plusCameraGate],
  );
  // Liquid Glass drops out of a layer that is faded, so with native glass
  // the "+" is hidden by scaling to 0 only; the fallback keeps the fade
  const plusScale = plusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [NATIVE_GLASS ? 0 : 0.5, 1],
  });

  // client (Nov 2026): the bottom progressive blur also stays on while the
  // floating "+" is on — it no longer lives inside the bar container (which
  // slides away on scroll); it shows while the bar OR the "+" is up, and
  // still only while content sits under it (navBlurAnim)
  const barShownAnim = navHide.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });
  const navBlurGate = Animated.add(barShownAnim, plusAnim).interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const navBlurOpacity = Animated.multiply(navBlurAnim, navBlurGate);

  useEffect(() => {
    setOptimisticActivePage(activePagerPage);
  }, [activePagerPage]);

  const handleNavigateToPagerPage = useCallback(
    (pageIndex) => {
      // tap → the chip springs from the tab it's on (Viral), not the pager
      // (tapX / lastTabRef are declared further down; read at call time)
      tapX.setValue(lastTabRef.current);
      setChipFollow(0);
      setOptimisticActivePage(pageIndex);
      navigateToPagerPage(pageIndex);
    },
    [navigateToPagerPage, setChipFollow],
  );

  // Animation values for right menu
  const rotateAnim = useRef(new Animated.Value(0)).current;
  // one value per possible row (the longest menu); a page uses the first n
  const menuScale = useRef(
    CREATE_MENU_ITEMS.map(() => new Animated.Value(0)),
  ).current;
  const menuTranslate = useRef(
    CREATE_MENU_ITEMS.map(() => new Animated.Value(0)),
  ).current;

  const overlayOpacity = useRef(new Animated.Value(0)).current;

  // Animation values for left menu
  const leftScaleAnim1 = useRef(new Animated.Value(0)).current;
  const leftScaleAnim2 = useRef(new Animated.Value(0)).current;
  const leftScaleAnim3 = useRef(new Animated.Value(0)).current;

  const leftTranslateY1 = useRef(new Animated.Value(0)).current;
  const leftTranslateY2 = useRef(new Animated.Value(0)).current;
  const leftTranslateY3 = useRef(new Animated.Value(0)).current;

  const leftOverlayOpacity = useRef(new Animated.Value(0)).current;

  const toggleMenu = useCallback(() => {
    if (!menuOpen) {
      setMenuOpen(true);
      Animated.parallel([
        Animated.spring(rotateAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        ...menuItems.flatMap((_, idx) => {
          const delay = (menuItems.length - 1 - idx) * 40;
          return [
            Animated.spring(menuScale[idx], {
              toValue: 1,
              delay,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
            Animated.spring(menuTranslate[idx], {
              toValue: menuOffsets[idx],
              delay,
              useNativeDriver: true,
              tension: 100,
              friction: 8,
            }),
          ];
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.spring(rotateAnim, {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        ...menuItems.flatMap((_, idx) => [
          Animated.spring(menuScale[idx], {
            toValue: 0,
            useNativeDriver: true,
            tension: 100,
            friction: 8,
          }),
          Animated.spring(menuTranslate[idx], {
            toValue: 0,
            useNativeDriver: true,
            tension: 100,
            friction: 8,
          }),
        ]),
      ]).start(() => setMenuOpen(false));
    }
  }, [
    menuOpen,
    menuItems,
    menuOffsets,
    overlayOpacity,
    rotateAnim,
    menuScale,
    menuTranslate,
  ]);

  const toggleLeftMenu = useCallback(() => {
    if (!leftMenuOpen) {
      setLeftMenuOpen(true);
      Animated.parallel([
        Animated.timing(leftOverlayOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(leftScaleAnim1, {
          toValue: 1,
          delay: 100,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(leftTranslateY1, {
          toValue: -130,
          delay: 100,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(leftScaleAnim2, {
          toValue: 1,
          delay: 50,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(leftTranslateY2, {
          toValue: -70,
          delay: 50,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(leftScaleAnim3, {
          toValue: 1,
          delay: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(leftTranslateY3, {
          toValue: -10,
          delay: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(leftOverlayOpacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(leftScaleAnim1, {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(leftTranslateY1, {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(leftScaleAnim2, {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(leftTranslateY2, {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(leftScaleAnim3, {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(leftTranslateY3, {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
      ]).start(() => setLeftMenuOpen(false));
    }
  }, [
    leftMenuOpen,
    leftOverlayOpacity,
    leftScaleAnim1,
    leftScaleAnim2,
    leftScaleAnim3,
    leftTranslateY1,
    leftTranslateY2,
    leftTranslateY3,
  ]);

  const handleOptionPress = (route, params) => {
    Animated.parallel([
      Animated.spring(rotateAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      ...menuItems.flatMap((_, idx) => [
        Animated.spring(menuScale[idx], {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(menuTranslate[idx], {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
      ]),
    ]).start(() => {
      setMenuOpen(false);
      navigation.navigate(route, params);
    });
  };

  const handleProGatedPress = (route, params) => {
    Animated.parallel([
      Animated.spring(rotateAnim, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      ...menuItems.flatMap((_, idx) => [
        Animated.spring(menuScale[idx], {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.spring(menuTranslate[idx], {
          toValue: 0,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
      ]),
    ]).start(() => {
      setMenuOpen(false);
      if (isProAccount) navigation.navigate(route, params);
      else setShowUpgradeModal(true);
    });
  };

  const handleLeftOptionPress = (route, params) => {
    Animated.parallel([
      Animated.timing(leftOverlayOpacity, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(leftScaleAnim1, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.spring(leftTranslateY1, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.spring(leftScaleAnim2, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.spring(leftTranslateY2, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.spring(leftScaleAnim3, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
      Animated.spring(leftTranslateY3, {
        toValue: 0,
        useNativeDriver: true,
        tension: 100,
        friction: 8,
      }),
    ]).start(() => {
      setLeftMenuOpen(false);

      if (route === "Home") {
        const type = params?.feedType || "social";
        setLeftSelectedFeedType(type);
      }

      navigation.navigate(route, params);
    });
  };

  const rotation = useMemo(
    () =>
      rotateAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ["0deg", "135deg"],
      }),
    [rotateAnim],
  );

  // Simple active state check — no animation, instant highlight
  const isTabPagerActive = useCallback(
    (routeName) => optimisticActivePage === TAB_TO_PAGER[routeName],
    [optimisticActivePage],
  );

  // Viral PagerTabBar: the active chip slides between equal slots and ticks
  // a selection haptic when the tab changes.
  const [barWidth, setBarWidth] = useState(
    Dimensions.get("window").width - NAV_BAR_INSET * 2,
  );
  const rowPad = NATIVE_GLASS ? NAV_BAR_PAD : NAV_BAR_PAD - 1;
  const slotWidth = Math.max(
    1,
    (barWidth - rowPad * 2 - NAV_CHIP_WIDTH) / (TAB_ROUTE_ORDER.length - 1),
  );
  const activeTabIndex = Math.max(
    0,
    TAB_ROUTE_ORDER.findIndex((name) => isTabPagerActive(name)),
  );
  // Native-driven chip (Viral PagerTabBar / SlidingTabIndicator).
  // While the screens are dragged it follows the pager on the UI thread
  // (pages: camera / home / shorts / live = Home, then Matching, Events,
  // Shows, Profile); a tab tap springs it from the previous tab instead.
  const tapX = useRef(new Animated.Value(activeTabIndex)).current;
  const lastTabRef = useRef(activeTabIndex);
  const pagerTab = useMemo(
    () =>
      Animated.add(pagerPositionNative, pagerOffsetNative).interpolate({
        inputRange: [0, 3, PAGER_PROFILE_INDEX],
        outputRange: [0, 0, TAB_ROUTE_ORDER.length - 1],
        extrapolate: "clamp",
      }),
    [pagerPositionNative, pagerOffsetNative],
  );
  const chipPosFollow = useMemo(
    () =>
      Animated.add(
        Animated.multiply(pagerTab, chipFollow),
        Animated.multiply(tapX, Animated.subtract(1, chipFollow)),
      ),
    [pagerTab, chipFollow, tapX],
  );
  // Viral PagerTabBar `tabSwipe` (client: "swipe through the tabs on the
  // bar"): a horizontal drag across the bar scrubs the chip under the
  // finger (native-driven x) and switches to the tab it's dropped on.
  const barDrag = useRef(new Animated.Value(0)).current;
  const barDragX = useRef(new Animated.Value(0)).current;
  const lastTab = TAB_ROUTE_ORDER.length - 1;
  const firstCentre = rowPad + NAV_CHIP_WIDTH / 2;
  const barDragIndex = useMemo(
    () =>
      barDragX.interpolate({
        inputRange: [firstCentre, firstCentre + slotWidth * lastTab],
        outputRange: [0, lastTab],
        extrapolate: "clamp",
      }),
    [barDragX, firstCentre, slotWidth, lastTab],
  );
  const chipPos = useMemo(
    () =>
      Animated.add(
        Animated.multiply(chipPosFollow, Animated.subtract(1, barDrag)),
        Animated.multiply(barDragIndex, barDrag),
      ),
    [chipPosFollow, barDragIndex, barDrag],
  );
  const onBarDrag = useMemo(
    () =>
      Animated.event([{ nativeEvent: { x: barDragX } }], {
        useNativeDriver: true,
      }),
    [barDragX],
  );
  const barDragTickRef = useRef(-1);
  const barDragIndexFromX = useCallback(
    (x) =>
      Math.max(0, Math.min(lastTab, (x - firstCentre) / slotWidth)),
    [firstCentre, slotWidth, lastTab],
  );
  const onBarDragState = useCallback(
    (e) => {
      const { state, x, velocityX } = e.nativeEvent;
      if (state === GestureState.ACTIVE) {
        barDragX.setValue(x);
        barDrag.setValue(1);
        barDragTickRef.current = Math.round(barDragIndexFromX(x));
      } else if (
        state === GestureState.END ||
        state === GestureState.CANCELLED ||
        state === GestureState.FAILED
      ) {
        if (state !== GestureState.END) {
          barDrag.setValue(0);
          return;
        }
        let target = Math.round(barDragIndexFromX(x));
        if (velocityX > 900) target += 1;
        if (velocityX < -900) target -= 1;
        target = Math.max(0, Math.min(lastTab, target));
        // hand over to the tap spring from where the finger left the chip
        tapX.setValue(barDragIndexFromX(x));
        lastTabRef.current = target;
        setChipFollow(0);
        barDrag.setValue(0);
        const pageIndex = TAB_TO_PAGER[TAB_ROUTE_ORDER[target]];
        setOptimisticActivePage(pageIndex);
        navigateToPagerPage(pageIndex);
      }
    },
    [barDrag, barDragX, barDragIndexFromX, lastTab, tapX, setChipFollow, navigateToPagerPage],
  );
  useEffect(() => {
    Animated.spring(tapX, {
      toValue: activeTabIndex,
      useNativeDriver: true,
      ...NAV_TAB_SPRING,
    }).start();
    if (lastTabRef.current !== activeTabIndex) {
      lastTabRef.current = activeTabIndex;
      ReactNativeHapticFeedback.trigger("selection", {
        enableVibrateFallback: false,
        ignoreAndroidSystemSettings: false,
      });
    }
  }, [activeTabIndex, tapX]);
  // Viral SlidingTabIndicator: mid-travel the pill stretches by
  // 4·t·(1−t)·0.42 of a slot (t = progress between two tabs), centred on
  // the travelling position. Width can't be animated natively, so the caps
  // slide apart and the middle bar scales.
  const chipStretch = useMemo(() => {
    const max = slotWidth * 0.42;
    const inputRange = [];
    const outputRange = [];
    for (let i = 0; i < TAB_ROUTE_ORDER.length - 1; i += 1) {
      [0, 0.25, 0.5, 0.75].forEach((t) => {
        inputRange.push(i + t);
        outputRange.push(4 * t * (1 - t) * max);
      });
    }
    inputRange.push(TAB_ROUTE_ORDER.length - 1);
    outputRange.push(0);
    return chipPos.interpolate({ inputRange, outputRange, extrapolate: "clamp" });
  }, [chipPos, slotWidth]);
  const chipBase = Animated.multiply(chipPos, slotWidth);
  const chipHalfStretch = Animated.multiply(chipStretch, 0.5);
  const chipMidWidth = Math.max(1, NAV_CHIP_WIDTH - NAV_TAB_HEIGHT) + 2;
  const chipLeftX = Animated.subtract(chipBase, chipHalfStretch);
  const chipRightX = Animated.add(
    Animated.add(chipBase, NAV_CHIP_WIDTH - NAV_TAB_HEIGHT / 2),
    chipHalfStretch,
  );
  const chipMidX = Animated.add(chipBase, NAV_TAB_HEIGHT / 2 - 1);
  const chipMidScale = Animated.add(
    1,
    Animated.multiply(chipStretch, 1 / chipMidWidth),
  );

  return (
    <>
      {/* Right Menu Overlay */}
      {menuOpen && (
        <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
          <LinearGradient
            colors={[`${colors.background}B3`, `${COLORS.buttonColor}`]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFillObject}
          />
          <TouchableOpacity
            style={StyleSheet.absoluteFillObject}
            activeOpacity={1}
            onPress={toggleMenu}
          />
        </Animated.View>
      )}

      {/* Left Menu Overlay */}
      {leftMenuOpen && (
        <Animated.View
          style={[styles.overlay, { opacity: leftOverlayOpacity }]}
        >
          <LinearGradient
            colors={[`${colors.background}B3`, `${COLORS.buttonColor}`]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFillObject}
          />
          <TouchableOpacity
            style={StyleSheet.absoluteFillObject}
            activeOpacity={1}
            onPress={toggleLeftMenu}
          />
        </Animated.View>
      )}

      {/* Floating Right Menu Options — Figma create menu: 6 items, 48px gold circles, 24 SemiBold labels, gap 10 */}
      {menuOpen && (
        <View
          style={[styles.menuContainer, { bottom: 30 + MENU_LIFT + tabBarBottomOffset }]}
        >
          {menuItems.map((menuItem, idx) => (
            <Animated.View
              key={menuItem.label}
              style={[
                styles.menuOptionWrapper,
                {
                  marginBottom: idx === menuItems.length - 1 ? 20 : -46,
                  transform: [
                    { translateY: menuTranslate[idx] },
                    { scale: menuScale[idx] },
                  ],
                },
              ]}
            >
              <TouchableOpacity
                style={styles.menuOption}
                activeOpacity={0.8}
                onPress={() =>
                  menuItem.pro
                    ? handleProGatedPress(menuItem.route, menuItem.params)
                    : handleOptionPress(menuItem.route, menuItem.params)
                }
              >
                <CustomText
                  label={menuItem.label}
                  fontSize={24}
                  fontFamily={fonts.semiBold}
                  letterSpacing={-0.5}
                  // Figma: label → circle 16
                  marginRight={16}
                  color={COLORS.white}
                />
                <View style={styles.menuButton}>
                  <Icons
                    family={
                      menuItem.filled
                        ? "MaterialSymbolsRoundedFilled"
                        : "MaterialSymbolsRounded"
                    }
                    name={menuItem.icon}
                    size={24}
                    color={COLORS.white}
                  />
                </View>
              </TouchableOpacity>
            </Animated.View>
          ))}
        </View>
      )}

      {/* Floating Left Menu Options */}
      {leftMenuOpen && (
        <View
          style={[styles.leftMenuContainer, { bottom: 30 + MENU_LIFT + tabBarBottomOffset }]}
        >
          <Animated.View
            style={[
              styles.menuOptionWrapper,
              {
                marginBottom: -46,
                transform: [
                  { translateY: leftTranslateY1 },
                  { scale: leftScaleAnim1 },
                ],
              },
            ]}
          >
            <TouchableOpacity
              style={styles.leftMenuOption}
              activeOpacity={0.8}
              onPress={() =>
                handleLeftOptionPress("Home", { feedType: "favourite" })
              }
            >
              <View style={styles.menuButton}>
                <Icons
                  family="MaterialSymbolsRoundedFilled"
                  name="stars"
                  size={24}
                  color={COLORS.white}
                />
              </View>
              <CustomText
                label="Favorites"
                fontSize={24}
                fontFamily={fonts.semiBold}
                letterSpacing={-0.5}
                marginLeft={10}
                marginRight={12}
                color={
                  leftSelectedFeedType === "favourite"
                    ? COLORS.white
                    : "#A19375"
                }
              />
            </TouchableOpacity>
          </Animated.View>

          <Animated.View
            style={[
              styles.menuOptionWrapper,
              {
                marginBottom: -46,
                transform: [
                  { translateY: leftTranslateY2 },
                  { scale: leftScaleAnim2 },
                ],
              },
            ]}
          >
            <TouchableOpacity
              style={styles.leftMenuOption}
              activeOpacity={0.8}
              onPress={() =>
                handleLeftOptionPress("Home", { feedType: "friends" })
              }
            >
              <View style={styles.menuButton}>
                <Icons
                  family="MaterialSymbolsRoundedFilled"
                  name="groups"
                  size={24}
                  color={COLORS.white}
                />
              </View>
              <CustomText
                label="Friends"
                fontSize={24}
                fontFamily={fonts.semiBold}
                letterSpacing={-0.5}
                marginLeft={10}
                marginRight={12}
                color={
                  leftSelectedFeedType === "friends" ? COLORS.white : "#A19375"
                }
              />
            </TouchableOpacity>
          </Animated.View>

          <Animated.View
            style={[
              styles.menuOptionWrapper,
              {
                marginBottom: 20,
                transform: [
                  { translateY: leftTranslateY3 },
                  { scale: leftScaleAnim3 },
                ],
              },
            ]}
          >
            <TouchableOpacity
              style={styles.leftMenuOption}
              activeOpacity={0.8}
              onPress={() =>
                handleLeftOptionPress("Home", { feedType: "social" })
              }
            >
              <View style={styles.menuButton}>
                <Icons
                  family="MaterialSymbolsRoundedFilled"
                  name="rss_feed"
                  size={24}
                  color={COLORS.white}
                />
              </View>
              <CustomText
                label="Social Feed"
                fontSize={24}
                fontFamily={fonts.semiBold}
                letterSpacing={-0.5}
                marginLeft={10}
                marginRight={12}
                color={
                  leftSelectedFeedType === "social" ? COLORS.white : "#A19375"
                }
              />
            </TouchableOpacity>
          </Animated.View>
        </View>
      )}

      {/* Figma nav container (Home-Feed 7981:4119): progressive background
          blur (0 → 16 across the 32pt band above the bar, full under it)
          + one linear #121212 0% (band top) → 100% (screen bottom)
          — a frosted overlay over the content, and only while the page's
          content sits under it (client rule). Drawn OUTSIDE the sliding bar
          container so it also stays while the floating "+" is on (client,
          Nov 2026).
          Under the iOS 26 glass the dark fill is left out and the blur uses
          the near-tint-free ultra-thin material: UIGlassEffect picks light
          / dark from the luminance of the pixels behind it, and a dark
          fill there kept it reading "dark" over light media. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.navProgressive,
          {
            // bar top = 50 + offset above the screen bottom (container
            // 70 + offset, bar drawn 20 below its top): end the blur there
            height: NAV_PROGRESSIVE_HEIGHT + tabBarBottomOffset - 10,
            zIndex: 998,
            opacity: navBlurOpacity,
          },
        ]}
      >
        <FooterProgressiveBlur
          // the blur eases in across most of the container (iOS): a full-
          // strength slab behind the bar with a 32pt ramp on top read as a
          // straight line once the bar slid away and only the "+" stayed
          fade={Math.round(
            (NAV_PROGRESSIVE_HEIGHT + tabBarBottomOffset - 10) *
              NAV_PROGRESSIVE_RAMP,
          )}
          overhang={0}
          tintMode="linear"
          // frosted, never a solid hide (client): the blur carries the bar,
          // the fill only steadies it — 100% read as a dark colour blob over
          // the cards above the bar
          fillAlpha={0.64}
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.tabMainContainer,
          {
            // Viral: bar bottom edge max(12, safe area − 4) above the screen
            // bottom (was 20 + safe area, 24pt higher on Face ID phones);
            // 10 top margin + 60 bar + that offset
            height: 70 + tabBarBottomOffset,
            transform: [{ translateY: navTranslateY }],
          },
        ]}
      >
        <BarShell
          style={[
            styles.tabContentContainer,
            NATIVE_GLASS && styles.tabGlass,
          ]}
          {...(NATIVE_GLASS
            ? { effect: "regular", colorScheme: "system" }
            : null)}
          collapsable={false}
          ref={(node) => {
            tabBarPillRef.current = node;
          }}
          onLayout={() => {
            // window rect of the glass pill → navTone probe line
            requestAnimationFrame(() =>
              tabBarPillRef.current?.measureInWindow?.((x, y, w, h) => {
                if (h > 0) setNavRect({ y, height: h });
              }),
            );
          }}
        >
          {/* Fallback chrome (Android / iOS < 26): blur + 64% black (dark)
              or 64% white (light) */}
          {!NATIVE_GLASS && (
          <BlurView
            style={[StyleSheet.absoluteFillObject, styles.navChrome]}
            blurType={themeMode === "light" ? "light" : "dark"}
            // Figma nav "Overlay+Shadow+OverlayBlur" (7465:9737) is GLASS:
            // frost 4, no material tint — the rim / depth come from
            // GlassEffect below
            blurAmount={4}
            tintFree
            overlayColor="transparent"
            reducedTransparencyFallbackColor={
              themeMode === "light" ? "#FFFFFFA3" : "#000000A3"
            }
          />
          )}
          {/* tint follows the media behind the bar (iOS 26 glass): the
              64% black layer fades out and a 64% white one fades in as
              `navToneAnim` goes 0 → 1, together with the icon cross-fade */}
          {!NATIVE_GLASS && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.default,
              styles.navChrome,
              {
                backgroundColor:
                  themeMode === "light"
                    ? "rgba(255, 255, 255, 0.64)"
                    : "rgba(30, 30, 30, 0.64)",
                opacity:
                  themeMode === "light"
                    ? 1
                    : navToneAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 0],
                      }),
              },
            ]}
          />
          )}
          {!NATIVE_GLASS && themeMode !== "light" && (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.default,
                styles.navChrome,
                {
                  backgroundColor: "rgba(255, 255, 255, 0.64)",
                  opacity: navToneAnim,
                },
              ]}
            />
          )}
          {!NATIVE_GLASS && (
            <View pointerEvents="none" style={[StyleSheet.absoluteFillObject, styles.navChrome]}>
              <GlassEffect borderRadius={NAV_BAR_HEIGHT / 2} />
            </View>
          )}
          {/* sliding active chip (Viral SlidingTabIndicator) */}
          <View
            pointerEvents="none"
            needsOffscreenAlphaCompositing
            style={[
              styles.navChip,
              NATIVE_GLASS && styles.navChipGlass,
              { width: barWidth, opacity: TAB_CHIP_OPACITY },
            ]}
          >
            <Animated.View
              style={[
                styles.chipCap,
                { transform: [{ translateX: chipLeftX }] },
              ]}
            >
              <View style={[styles.chipCapCircle, { left: 0 }]} />
            </Animated.View>
            <Animated.View
              style={[
                styles.chipMid,
                {
                  width: chipMidWidth,
                  transform: [
                    { translateX: chipMidX },
                    { scaleX: chipMidScale },
                  ],
                },
              ]}
            />
            <Animated.View
              style={[
                styles.chipCap,
                { transform: [{ translateX: chipRightX }] },
              ]}
            >
              <View
                style={[styles.chipCapCircle, { left: -NAV_TAB_HEIGHT / 2 }]}
              />
            </Animated.View>
          </View>

          <PanGestureHandler
            activeOffsetX={[-6, 6]}
            failOffsetY={[-28, 28]}
            onGestureEvent={onBarDrag}
            onHandlerStateChange={onBarDragState}
          >
          <Animated.View
            onLayout={(e) => {
              const w = e?.nativeEvent?.layout?.width;
              if (w && Math.abs(w - barWidth) > 1) setBarWidth(w);
            }}
            style={[styles.navRow, NATIVE_GLASS && styles.navRowGlass]}
          >
            {state.routes.map((route, index) => (
              <View
                key={route.key}
                style={{
                  width: NAV_CHIP_WIDTH,
                  // Figma -8 gap: slots overlap so each icon centre sits on
                  // the chip centre at every bar width
                  marginLeft: index === 0 ? 0 : slotWidth - NAV_CHIP_WIDTH,
                }}
              >
              <PagerTabBarItem
                key={route.key}
                routeName={route.name}
                routeKey={route.key}
                isFocused={isTabPagerActive(route.name)}
                navigation={navigation}
                navigateToPagerPage={handleNavigateToPagerPage}
                toggleLeftMenu={toggleLeftMenu}
                setLeftSelectedFeedType={setLeftSelectedFeedType}
              />
              </View>
            ))}
          </Animated.View>
          </PanGestureHandler>
        </BarShell>
      </Animated.View>

      {/* Animated Plus Button */}
      <Animated.View
        pointerEvents={
          // every page with a create menu: the "+" grows in with the scroll
          // (scale 0 while the bar is up, so it can't be hit then)
          plusVisibleEffective ||
          (activePagerPage !== 0 && menuItems.length > 0)
            ? "auto"
            : "none"
        }
        style={[
          styles.plusButton,
          NATIVE_GLASS && styles.plusButtonGlass,
          {
            // Outside the sliding bar, so it stays put (floating) when the
            // bar hides on scroll down and the bar returns around it on
            // scroll up — Threads behaviour.
            zIndex: 1000,
            // FAB shares the bar's bottom line
            bottom: tabBarBottomOffset,
            // native glass must not be clipped by its parent or it doesn't
            // render; the LiquidGlassView carries its own 30pt radius
            overflow: NATIVE_GLASS ? "visible" : "hidden",
            opacity: NATIVE_GLASS ? 1 : plusAnim,
            transform: [{ scale: plusScale }],
            // backgroundColor: menuOpen
            //   ? themeMode === "dark"
            //     ? COLORS.white
            //     : COLORS.black
            //   : themeMode === "dark"
            //   ? "#FFFFFF35"
            //   : "rgba(0, 0, 0, 0.35)",
          },
        ]}
      >
        {NATIVE_GLASS ? (
          // same Liquid Glass as the bar — the system tints the circle and
          // the icon from the content behind it
          <LiquidGlassView
            style={[StyleSheet.absoluteFill, { borderRadius: FAB_SIZE / 2 }]}
            effect="regular"
            interactive
            colorScheme="dark"
            // Figma: #1E1E1E 64% — plain glass has no contrast on #121212
            // or on white media, the tint keeps the "+" readable everywhere
            tintColor="rgba(30, 30, 30, 0.64)"
          />
        ) : (
          <BlurView
            style={StyleSheet.absoluteFill}
            blurType={themeMode === "light" ? "light" : "dark"}
            blurAmount={16}
            reducedTransparencyFallbackColor="#1E1E1E"
          />
        )}
        <TouchableOpacity
          style={[styles.plusButtonTouchable, {}]}
          activeOpacity={0.7}
          onPress={toggleMenu}
        >
          <Animated.View style={{ transform: [{ rotate: rotation }] }}>
            <Icons
              family="MaterialSymbolsRounded"
              name="add"
              size={28}
              color={COLORS.white}
            />
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>

      {/* store-review prompt after 2 weeks of use (Figma 8877:9593) */}
      <ReviewPrompt />

      <CustomModal
        isBlur
        isVisible={showUpgradeModal}
        onDisable={() => setShowUpgradeModal(false)}
        reducedTransparencyFallbackColor="rgba(0,0,0,0.1)"
      >
        <View
          style={{
            margin: 10,
            borderRadius: 32,
            padding: 4,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: colors.surfaceAlt,
          }}
        >
          <BlurView
            blurType={themeMode === "dark" ? "light" : "dark"}
            blurAmount={10}
            reducedTransparencyFallbackColor="#FFFFFF29"
            style={[StyleSheet.absoluteFillObject, { borderRadius: 26 }]}
          />
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 28,
              width: "100%",
              alignSelf: "center",
              padding: 18,
              alignItems: "center",
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                width: "100%",
                marginBottom: 20,
              }}
            >
              <CustomText
                label="Upgrade to Pro"
                fontFamily={fonts.semiBold}
                fontSize={20}
                color={colors.text}
              />
              {/* Close-Small-Button: 32 glass, close 16 (same as every sheet) */}
              <GlassBackButton
                icon="close"
                size={32}
                iconSize={16}
                onPress={() => setShowUpgradeModal(false)}
                accessibilityLabel="Close"
              />
            </View>

            <CustomText
              label="Create Events and Reels to grow your audience and connect with your community."
              fontFamily={fonts.medium}
              fontSize={15}
              color={colors.textSecondary}
              textAlign="center"
              lineHeight={22}
              marginBottom={30}
            />

            <CustomButton
              onPress={() => {
                setShowUpgradeModal(false);
                navigation.navigate("PlansViral");
              }}
              title="Go Pro"
            />
          </View>
        </View>
      </CustomModal>
    </>
  );
};

const TabStackContent = () => {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeWithCameraPager}
        screenOptions={{
          tabBarStyle: { display: "none" },
          swipeEnabled: true,
          animationEnabled: true,
        }}
      />
      <Tab.Screen name="Matching" component={BandMateMatching} />
      <Tab.Screen name="Jobs" component={JobMarketplace} />
      <Tab.Screen name="Events" component={Event} />
      <Tab.Screen name="Shows" component={Shows} />
      <Tab.Screen name="Profile" component={Profile} />
    </Tab.Navigator>
  );
};

const TabStack = () => {
  return (
    <TabBarVisibilityProvider>
      <TabStackContent />
    </TabBarVisibilityProvider>
  );
};

export default TabStack;

const styles = StyleSheet.create({
  icon: {
    width: 30,
    height: 30,
    resizeMode: "contain",
  },
  buzz: {
    width: 28,
    height: 28,
    borderRadius: 99,
  },
  customButtonContainer: {
    width: NAV_CHIP_WIDTH,
    height: NAV_TAB_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  iconMainContainer: {
    width: NAV_CHIP_WIDTH,
    height: NAV_TAB_HEIGHT,
    justifyContent: "center",
    alignItems: "center",
  },
  // Figma "Bottom nav": 335 × 60, r999, pad 4, 1px white 16% stroke
  tabContentContainer: {
    borderRadius: NAV_BAR_HEIGHT / 2,
    alignSelf: "stretch",
    marginTop: 10,
    marginHorizontal: NAV_BAR_INSET,
    height: NAV_BAR_HEIGHT,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    overflow: "hidden",
  },
  // native Liquid Glass draws its own capsule + edge highlight
  tabGlass: { borderWidth: 0, overflow: "visible" },
  glassMutedIcon: { opacity: 0.48 },
  // the blur / tint layers get the same radius so no square corner can
  // bleed through the 1px stroke on iOS
  navChrome: { borderRadius: NAV_BAR_HEIGHT / 2, overflow: "hidden" },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    height: NAV_BAR_HEIGHT - 2,
    paddingHorizontal: NAV_BAR_PAD - 1,
  },
  // no 1px stroke inside the native glass → full 60 / pad 4
  navRowGlass: { height: NAV_BAR_HEIGHT, paddingHorizontal: NAV_BAR_PAD },
  navChipGlass: { top: NAV_BAR_PAD, left: NAV_BAR_PAD },
  navChip: {
    position: "absolute",
    top: NAV_BAR_PAD - 1,
    left: NAV_BAR_PAD - 1,
    height: NAV_TAB_HEIGHT,
  },
  chipCap: {
    position: "absolute",
    top: 0,
    left: 0,
    width: NAV_TAB_HEIGHT / 2,
    height: NAV_TAB_HEIGHT,
    overflow: "hidden",
  },
  chipCapCircle: {
    position: "absolute",
    top: 0,
    width: NAV_TAB_HEIGHT,
    height: NAV_TAB_HEIGHT,
    borderRadius: NAV_TAB_HEIGHT / 2,
    backgroundColor: TAB_CHIP_FILL,
  },
  chipMid: {
    position: "absolute",
    top: 0,
    left: 0,
    height: NAV_TAB_HEIGHT,
    backgroundColor: TAB_CHIP_FILL,
  },
  navProgressive: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  tabMainContainer: {
    paddingTop: 10,
    width: "100%",
    position: "absolute",
    zIndex: 999,
    bottom: 0,
  },
  plusButton: {
    position: "absolute",
    right: 12,
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(30, 30, 30, 0.64)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
  },
  // glass draws the lens; keep Figma's 1px white 8% stroke for the edge on
  // dark backgrounds
  plusButtonGlass: { backgroundColor: "transparent" },
  toneIconBox: { width: 28, height: 28 },
  toneIconLayer: { alignItems: "center", justifyContent: "center" },
  plusButtonTouchable: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  tabBG: {
    width: "100%",
    height: "100%",
    position: "absolute",
    bottom: 0,
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 998,
  },
  menuContainer: {
    position: "absolute",
    // Figma: menu circles share the close button's centre line
    // (FAB right 12 + 60/2 = 42 → 48 circle's right edge at 18)
    right: 18,
    zIndex: 999,
    alignItems: "flex-end",
  },
  leftMenuContainer: {
    position: "absolute",
    left: 20,
    zIndex: 999,
    alignItems: "flex-start",
  },
  menuOptionWrapper: {
    marginBottom: 16,
  },
  menuOption: {
    flexDirection: "row",
    alignItems: "center",
    // backgroundColor: "red",
  },
  leftMenuOption: {
    flexDirection: "row",
    alignItems: "center",
  },
  menuButton: {
    width: 48,
    height: 48,
    borderRadius: 99,
    backgroundColor: COLORS.buttonColor,
    justifyContent: "center",
    alignItems: "center",
  },
  gradient: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  icons: {
    height: 24,
    width: 24,
  },
  iconLeft: {
    height: 24,
    width: 24,
  },
  pager: {
    flex: 1,
  },
  pagerPage: {
    flex: 1,
  },
  tabRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    paddingHorizontal: 12,
    gap: 6,
    paddingBottom: 10,
  },
  default: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
