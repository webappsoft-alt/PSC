import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSocket } from "../../../../components/SocketProvider";
import { getConversations } from "../../../../services/ChatService";
import {
  Animated,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSelector } from "react-redux";
import fonts from "../../../../assets/fonts";
import { COUNTRIES } from "../../../../utils/COUNTRIES";
import GradientBorder from "../../../../components/GradientBorder";
import CustomText from "../../../../components/CustomText";
import FlagImage from "../../../../components/FlagImage";
import Icons from "../../../../components/Icons";
import { useTheme } from "../../../../contexts/ThemeContext";
import { COLORS } from "../../../../utils/COLORS";
import { awaitPick } from "../../../../utils/pickerBus";
import { getFeedLanguage, setFeedLanguage } from "../../../../utils/feedLanguage";

/**
 * Figma `Home-Feed` header (375×170 @ 44pt status bar):
 * paddingTop 48 (status bar 44 + 4) · row gap 4 · paddingH 8 · paddingBottom 6
 * Row 1 (36): search · 📍 location ⌄ · bell / inbox
 * Row 2 (40): Feed (SemiBoldItalic 32) + Shorts — hides on scroll (Pinterest-style)
 * Row 3 (32): topic chips — For You (white pill) · + · TECHNOLOGY · …
 */

export const FEED_HEADER_TOP_GAP = 4;
export const FEED_HEADER_ROW1_HEIGHT = 36;
export const FEED_HEADER_ROW2_HEIGHT = 40;
export const FEED_HEADER_CHIPS_HEIGHT = 32;
export const FEED_HEADER_ROW_GAP = 4;
export const FEED_HEADER_BOTTOM_PAD = 7;

/** Height below the status-bar inset (overlay already pads insets.top). */
export const FEED_HEADER_CONTENT_HEIGHT =
  FEED_HEADER_TOP_GAP +
  FEED_HEADER_ROW1_HEIGHT +
  FEED_HEADER_ROW_GAP +
  FEED_HEADER_ROW2_HEIGHT +
  FEED_HEADER_ROW_GAP +
  FEED_HEADER_CHIPS_HEIGHT +
  FEED_HEADER_BOTTOM_PAD; // 4+36+4+40+4+32+7 = 127 → 44 (status bar) + 127 = Figma's 171

// Figma reference: paddingTop 48 = 44pt status bar + 4 → use real inset + 4 on device.
// Feed/Shorts title morph: small title = Figma 18pt over the 32pt title;
// scaled about the left end of the baseline so both keep sharing it
const TITLE_SMALL = 18 / 32;
const TITLE_ORIGIN = "0% 70%";

/** How far rows 2–3 slide up when the Feed/Shorts row hides on scroll. */
export const FEED_HEADER_COLLAPSE =
  FEED_HEADER_ROW2_HEIGHT + FEED_HEADER_ROW_GAP;

export const feedHeaderHeight = (topInset = 44) =>
  Math.max(topInset, 44) + FEED_HEADER_CONTENT_HEIGHT;

// Figma: 32 circle, 1px white 16% outline, no fill, 20 icon
const CIRCLE_BTN_SIZE = 32;

const US_STATE_ABBR = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA",
  Colorado: "CO", Connecticut: "CT", Delaware: "DE", Florida: "FL", Georgia: "GA",
  Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA",
  Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD",
  Massachusetts: "MA", Michigan: "MI", Minnesota: "MN", Mississippi: "MS",
  Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV",
  "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY",
  "North Carolina": "NC", "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK",
  Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI", "South Carolina": "SC",
  "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT",
  Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI",
  Wyoming: "WY", "District of Columbia": "DC",
};

const IconCircle = ({ name, size = 20, onPress, style, filled }) => {
  const { themeMode } = useTheme();
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[
        {
          height: CIRCLE_BTN_SIZE,
          width: CIRCLE_BTN_SIZE,
          borderRadius: 99,
          borderWidth: 1,
          borderColor:
            themeMode === "light"
              ? "rgba(18, 18, 18, 0.04)"
              : "rgba(255, 255, 255, 0.04)",
          justifyContent: "center",
          alignItems: "center",
        },
        style,
      ]}
    >
      <Icons
        family={filled ? "MaterialSymbolsRoundedFilled" : "MaterialSymbolsRounded"}
        name={name}
        size={size}
        color={COLORS.white}
      />
    </TouchableOpacity>
  );
};

const Dot = ({ top = 2, right = 2 }) => (
  <View
    style={{
      position: "absolute",
      top,
      right,
      height: 8,
      width: 8,
      borderRadius: 99,
      backgroundColor: COLORS.red1,
      zIndex: 2,
    }}
  />
);

// Client (Nov 2026): "City, CC (country code)" — e.g. "Carouge, CH", never
// the region ("Annemasse, Auvergne…"). Shared with the Jobs tab.
const countryCodeOf = (location) => {
  const code = (location?.countryCode || "").toString().trim();
  if (/^[A-Za-z]{2}$/.test(code)) return code.toUpperCase();
  const name = (location?.country || "").toString().trim().toLowerCase();
  if (!name) return "";
  const hit = COUNTRIES.find((c) => c.name.toLowerCase() === name);
  return hit?.code || "";
};
export const feedLocationLabel = (location) => {
  const cc = countryCodeOf(location);
  return location?.city
    ? `${location.city}${cc ? `, ${cc}` : ""}`
    : "Set location";
};

const FeedHeader = ({
  isShort,
  isLive,
  pagerProgress,
  // native mirror of the pager position (UI thread) for the title morph
  pagerNative,
  onSetPage,
  tab,
  setTab,
  tabNames = [],
  feedRowAnim,
  onLocationPress,
  onAddTopicPress,
  onFilterPress,
  // active elections → "🇫🇷 PRÉSIDENTIELLE 2027" chips (Figma Home-Feed)
  elections = [],
  electionId = null,
  onElectionPress,
  // feed tags (Search "+" / Pick Your Interests sub-categories) → "#tag ×"
  feedTags = [],
  activeTag = null,
  onTagPress,
  onTagRemove,
}) => {
  const navigation = useNavigation();
  const { colors, themeMode } = useTheme();
  const { notificationDot } = useSelector((state) => state.notification);
  const location = useSelector((state) => state.users.location);
  // Figma Home-Feed 7409:3523: the inbox gets the bell's 8pt red dot while
  // a chat is unread (client, Dec 1: 2 unread chats, nothing on the icon).
  // Same list call as the Inbox, on focus and on every new message.
  const myId = useSelector((state) => state.users.userData?._id);
  const { socket } = useSocket() || {};
  const [hasUnreadChats, setHasUnreadChats] = useState(false);
  const unreadReq = useRef(0);
  const refreshUnread = useCallback(async () => {
    if (!myId) return;
    const req = ++unreadReq.current;
    try {
      const res = await getConversations(myId, {});
      if (req !== unreadReq.current || !res?.data?.success) return;
      const list = res.data.data || [];
      setHasUnreadChats(list.some((c) => Number(c?.unreadCount) > 0));
    } catch (e) {
      // keep the last state
    }
  }, [myId]);
  useFocusEffect(
    useCallback(() => {
      refreshUnread();
    }, [refreshUnread]),
  );
  useEffect(() => {
    if (!socket) return undefined;
    const onNew = () => refreshUnread();
    socket.on("new:message", onNew);
    return () => socket.off("new:message", onNew);
  }, [socket, refreshUnread]);

  const locationLabel = feedLocationLabel(location);

  // Feed / Shorts cross-fade while swiping pages. Perf (measured): these
  // four were JS-driven interpolations of pagerProgress — on Fabric every
  // JS setValue on that value committed the whole tree once per attached
  // prop (~150 ms per tab tap, and per frame while swiping). They now read
  // the native pager position; gray48 is white at 48 %, so the colour fade
  // is a native opacity fade of a white title.
  const titleSrc = pagerNative || pagerProgress;
  const feedTitleOpacity = titleSrc
    ? titleSrc.interpolate({
        inputRange: [1, 2],
        outputRange: [1, 0.48],
        extrapolate: "clamp",
      })
    : isShort || isLive
    ? 0.48
    : 1;

  const shortsTitleOpacity = titleSrc
    ? titleSrc.interpolate({
        inputRange: [1, 2, 3],
        outputRange: [0.48, 1, 0.48],
        extrapolate: "clamp",
      })
    : isShort
    ? 1
    : 0.48;

  // Viral Reels/Live title morph (client, Dec 2026: "Shorts is a tab, the
  // text transforms like Viral"): both titles are laid out at Feed's 32pt
  // and scaled — the active one at 1, the other at 18/32 (Figma's 18pt
  // "Shorts") — swapping with the swipe; Shorts follows Feed's right edge.
  const [feedW, setFeedW] = useState(0);
  const feedScale = useMemo(
    () =>
      titleSrc
        ? titleSrc.interpolate({ inputRange: [1, 2], outputRange: [1, TITLE_SMALL], extrapolate: "clamp" })
        : isShort || isLive
        ? TITLE_SMALL
        : 1,
    [titleSrc, isShort, isLive],
  );
  const shortsScale = useMemo(
    () =>
      titleSrc
        ? titleSrc.interpolate({ inputRange: [1, 2], outputRange: [TITLE_SMALL, 1], extrapolate: "clamp" })
        : isShort
        ? 1
        : TITLE_SMALL,
    [titleSrc, isShort],
  );
  const shortsShift = useMemo(
    () =>
      titleSrc
        ? titleSrc.interpolate({
            inputRange: [1, 2],
            outputRange: [0, -feedW * (1 - TITLE_SMALL)],
            extrapolate: "clamp",
          })
        : isShort || isLive
        ? -feedW * (1 - TITLE_SMALL)
        : 0,
    [titleSrc, feedW, isShort, isLive],
  );

  const homeIconsOpacity = titleSrc
    ? titleSrc.interpolate({
        inputRange: [1, 1.2, 2],
        outputRange: [1, 0, 0],
        extrapolate: "clamp",
      })
    : isShort || isLive
    ? 0
    : 1;

  const shortsIconsOpacity = titleSrc
    ? titleSrc.interpolate({
        inputRange: [1, 1.8, 2],
        outputRange: [0, 0, 1],
        extrapolate: "clamp",
      })
    : isShort || isLive
    ? 1
    : 0;

  // Row 2 (Feed / Shorts) fades out on scroll down while it and the topic
  // chips slide up under row 1 (Pinterest-style); reverses on scroll up.
  // Opacity + translateY only, so it runs on the native driver — no layout
  // per frame, no jerk while the feed is scrolling/playing video.
  // gone before it slides under row 1 (no "Feed Shorts" ghost over the
  // location row while it travels)
  const row2Opacity = feedRowAnim
    ? feedRowAnim.interpolate({
        inputRange: [0, 0.5, 1],
        outputRange: [0, 0, 1],
        extrapolate: "clamp",
      })
    : 1;
  const collapseY = feedRowAnim
    ? feedRowAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [-FEED_HEADER_COLLAPSE, 0],
      })
    : 0;
  // touch-through while hidden (state flips only at the ends of the fade)
  const [row2Hidden, setRow2Hidden] = useState(false);
  useEffect(() => {
    if (!feedRowAnim) return undefined;
    const id = feedRowAnim.addListener(({ value }) => setRow2Hidden(value < 0.05));
    return () => feedRowAnim.removeListener(id);
  }, [feedRowAnim]);

  const handleFeedPress = () => {
    if (onSetPage) onSetPage(1);
  };
  const handleShortsPress = () => {
    if (onSetPage) onSetPage(2);
  };

  const isTopicActive = (index) => !electionId && !activeTag && tab === index;
  const forYouActive = tab === null && !electionId && !activeTag;

  return (
    <View style={styles.container}>
      {/* ───────── Row 1: search · location · bell / inbox ───────── */}
      <View style={styles.row1}>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => navigation.navigate("SearchScreen")}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          {/* same `search` glyph (Material Symbols Rounded 24) as the Search
              screen field — client: no outline search icon */}
          <Icons size={24} name="search" family="MaterialSymbolsRounded" color={COLORS.white} />
        </TouchableOpacity>

        {/* Location pill — centered in the free space between the icons */}
        <View style={styles.locationWrap}>
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.locationBtn}
            onPress={onLocationPress}
            disabled={!onLocationPress}
          >
            <Icons
              family="MaterialSymbolsRoundedFilled"
              name="location_on"
              size={17}
              color="#007BFF"
            />
            <CustomText
              label={locationLabel}
              fontSize={20}
              fontFamily={fonts.semiBold}
              color={COLORS.white}
              letterSpacing={-1.2}
              marginLeft={4}
              numberOfLines={1}
              containerStyle={{ flexShrink: 1 }}
            />
            <Icons
              family="MaterialSymbolsRounded"
              name="keyboard_arrow_down"
              size={18}
              color={COLORS.gray64}
              style={{ marginLeft: 2 }}
            />
          </TouchableOpacity>
        </View>

        <View style={styles.row1Right}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => navigation.navigate("Notification")}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            {/* Figma: filled bell with sound waves, 24 */}
            <Icons
              family="MaterialSymbolsRoundedFilled"
              name="notifications_active"
              size={24}
              color={COLORS.white}
            />
            {notificationDot && <Dot top={-1} right={-1} />}
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => navigation.navigate("Chat")}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          >
            {/* Figma: tray with angled sides = Feather "inbox" (Material's
                inbox is a square box); 22 fills the 24 box like the Figma glyph */}
            <Icons
              family="Feather"
              name="inbox"
              size={22}
              color={COLORS.white}
            />
            {hasUnreadChats && <Dot top={-1} right={-1} />}
          </TouchableOpacity>
        </View>
      </View>

      {/* ───────── Row 2: Feed / Shorts — collapses on scroll ───────── */}
      <Animated.View
        style={[
          styles.row2Wrap,
          { opacity: row2Opacity, transform: [{ translateY: collapseY }] },
        ]}
        pointerEvents={row2Hidden ? "none" : "auto"}
      >
        <View style={styles.row2}>
          <View style={styles.titleRow}>
            <TouchableOpacity onPress={handleFeedPress} activeOpacity={0.7}>
              <Animated.View
                onLayout={(e) => setFeedW(e.nativeEvent.layout.width)}
                style={{ transformOrigin: TITLE_ORIGIN, transform: [{ scale: feedScale }] }}
              >
              <Animated.Text
                style={{
                  fontSize: 32,
                  letterSpacing: -1.9,
                  fontFamily: fonts.semiBoldItalic,
                  fontStyle: "italic",
                  color: COLORS.white,
                  opacity: feedTitleOpacity,
                  includeFontPadding: false,
                  // the italic "d" overhangs the text box (negative tracking
                  // trims its advance) and iOS clips it — give it room
                  paddingRight: 6,
                  marginRight: -2,
                }}
              >
                Feed
              </Animated.Text>
              </Animated.View>
            </TouchableOpacity>
            <Animated.View style={{ transform: [{ translateX: shortsShift }] }}>
            <TouchableOpacity onPress={handleShortsPress} activeOpacity={0.7}>
              <Animated.View style={{ transformOrigin: TITLE_ORIGIN, transform: [{ scale: shortsScale }] }}>
              <Animated.Text
                style={{
                  // laid out at Feed's size; 18pt / −0.7 once scaled down
                  fontSize: 32,
                  letterSpacing: -0.7 / TITLE_SMALL,
                  fontFamily: fonts.semiBoldItalic,
                  fontStyle: "italic",
                  color: COLORS.white,
                  opacity: shortsTitleOpacity,
                  marginLeft: 2, // Figma: ~4pt gap after the italic "d"
                  paddingRight: 3,
                  includeFontPadding: false,
                }}
              >
                Shorts
              </Animated.Text>
              </Animated.View>
            </TouchableOpacity>
            </Animated.View>
          </View>

          <View style={styles.row2Right}>
            {/* Home-state buttons: globe + filters */}
            <Animated.View
              style={[
                styles.row,
                {
                  gap: 10,
                  position: "absolute",
                  right: 0,
                  // Figma: circles 92–124 in the 40pt row → 4 from the top,
                  // 8 above the chips (absolute children aren't centred)
                  top: (FEED_HEADER_ROW2_HEIGHT - CIRCLE_BTN_SIZE) / 2,
                  opacity: homeIconsOpacity,
                },
              ]}
              pointerEvents={isShort || isLive ? "none" : "auto"}
            >
              {/* client (Dec 7): the language translated posts are shown
                  in — the app's language list, plus "Original Language" */}
              <IconCircle
                name="language"
                size={20}
                onPress={() => {
                  awaitPick("language", (lang) =>
                    setFeedLanguage(lang?.code && lang.code !== "__original" ? lang.code : null),
                  );
                  navigation.navigate("Language", {
                    pick: true,
                    allowOriginal: true,
                    value: getFeedLanguage(),
                    title: "Translate Posts",
                    info: "Show posts in this language",
                  });
                }}
              />
              <IconCircle name="tune" size={20} onPress={onFilterPress} />
            </Animated.View>

            {/* Shorts-state button: camera */}
            <Animated.View
              style={{
                position: "absolute",
                right: 0,
                top: (FEED_HEADER_ROW2_HEIGHT - 24) / 2,
                opacity: shortsIconsOpacity,
              }}
              pointerEvents={isShort || isLive ? "auto" : "none"}
            >
              <TouchableOpacity
                onPress={() => navigation.navigate("CameraScreen")}
                activeOpacity={0.7}
              >
                <Icons
                  family="MaterialSymbolsRounded"
                  name="photo_camera"
                  size={24}
                  color={COLORS.white}
                />
              </TouchableOpacity>
            </Animated.View>
          </View>
        </View>
      </Animated.View>

      {/* ───────── Row 3: topic chips ───────── */}
      <Animated.View style={{ transform: [{ translateY: collapseY }] }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.chipsContent}
      >
        {/* For You */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => setTab && setTab(null)}
          style={[
            styles.forYouChip,
            {
              backgroundColor: forYouActive ? COLORS.white : colors.surfaceAlt,
            },
          ]}
        >
          {/* Figma: explore 16 · gap 4 · "For you" SemiBold 14, −4%,
              Title Case — upright, unlike the topic chips */}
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

        {/* + add topic */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={onAddTopicPress}
          disabled={!onAddTopicPress}
          style={[styles.plusChip, { backgroundColor: colors.surfaceAlt }]}
        >
          <Icons
            family="MaterialSymbolsRounded"
            name="add"
            size={16}
            color={COLORS.white}
          />
        </TouchableOpacity>

        {/* feed tags — Figma Home-Feed chip (8574:7064 / picked 8574:7078):
            32 r100, pad L10 R8, gap 2 — tag Medium 14 −4% (no "#"),
            `close` in a 16 box; idle white 4% / white 64%, picked white /
            #121212 */}
        {feedTags.map((t) => {
          const active = activeTag === t;
          const ink = active ? "#121212" : COLORS.gray64;
          return (
            <TouchableOpacity
              key={`tag-${t}`}
              activeOpacity={0.7}
              onPress={() => onTagPress?.(active ? null : t)}
              style={[styles.tagChip, { backgroundColor: active ? COLORS.white : colors.surfaceAlt }]}
            >
              <CustomText
                label={t}
                fontSize={14}
                letterSpacing={-0.56}
                fontFamily={fonts.medium}
                color={ink}
              />
              <TouchableOpacity
                onPress={() => onTagRemove?.(t)}
                hitSlop={8}
                activeOpacity={0.6}
                style={styles.tagRemove}
                accessibilityLabel={`Remove #${t}`}
              >
                <Icons family="MaterialSymbolsRounded" name="close" size={16} color={ink} />
              </TouchableOpacity>
            </TouchableOpacity>
          );
        })}

        {/* election chips (Figma Home-Feed): flag 14 · BoldItalic 14 −4%
            caps; idle = white 4% + 1px blue → white → red outline whose
            (solid, Figma stroke 1px inside);
            picked = white chip, #121212 text */}
        {elections.map((e) => {
          const active = electionId === e._id;
          return (
            <TouchableOpacity
              key={e._id}
              activeOpacity={0.7}
              onPress={() => onElectionPress?.(active ? null : e._id)}
              style={[styles.topicChip, styles.electionChip, { backgroundColor: active ? COLORS.white : colors.surfaceAlt }]}
            >
              {!active && (
                // fill = white 4% chip on the #121212 header, made opaque so
                // the turning gradient only shows as the 1px line
                <GradientBorder colors={["#007BFF", "#FFFFFF", "#EE1045"]} borderRadius={8} strokeWidth={1} fill="#1C1C1C" />
              )}
              <FlagImage code={e.country} size={14} />
              <CustomText
                label={String(e.title || "").toUpperCase()}
                fontSize={14}
                fontFamily={fonts.BoldItalic}
                fontStyle="italic"
                letterSpacing={-0.56}
                color={active ? "#121212" : COLORS.gray64}
                // italic overhang: the last glyph leans past its measured box
                // and the Text layer clips at its own bounds, so the room
                // must be inside the Text itself (chip padding drops to 6)
                textStyle={styles.italicRoom}
              />
            </TouchableOpacity>
          );
        })}

        {tabNames.map((name, index) => {
          const active = isTopicActive(index);
          return (
            <TouchableOpacity
              key={name}
              activeOpacity={0.7}
              onPress={() => setTab && setTab(active ? null : index)}
              style={[
                styles.topicChip,
                {
                  backgroundColor: active ? COLORS.white : colors.surfaceAlt,
                },
              ]}
            >
              <CustomText
                label={name.toUpperCase()}
                fontSize={14}
                fontFamily={fonts.BoldItalic}
                fontStyle="italic"
                letterSpacing={-0.56}
                color={active ? "#121212" : COLORS.gray64}
              />
            </TouchableOpacity>
          );
        })}
        {/* Figma: 1px #262626 section line under the chips (the list starts
            1px below the header, so the line sits in the header's last px);
            inside this wrapper so it slides up with the chips on collapse */}
      </ScrollView>
      </Animated.View>
    </View>
  );
};

// memo: the header sits in the pager container and re-rendered (~60 ms) on
// every pager render; its props are stable now (TabStack)
export default memo(FeedHeader);

const styles = StyleSheet.create({
  container: {
    paddingTop: FEED_HEADER_TOP_GAP,
    paddingBottom: FEED_HEADER_BOTTOM_PAD,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  row1: {
    // stays above rows 2–3 while they slide up underneath it
    zIndex: 2,
    height: FEED_HEADER_ROW1_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 15,
    paddingRight: 10,
    marginBottom: FEED_HEADER_ROW_GAP,
  },
  locationWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  locationBtn: {
    flexDirection: "row",
    alignItems: "center",
    maxWidth: "100%",
  },
  row1Right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  row2Wrap: {
    overflow: "hidden",
    // Figma: circles end at 124, chips start at 132
    marginBottom: FEED_HEADER_ROW_GAP,
  },
  // Figma: "Feed" glyphs sit 3pt below the circles' top edge, "Shorts"
  // shares the "Feed" baseline
  titleRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  row2: {
    height: FEED_HEADER_ROW2_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 8,
    paddingRight: 8,
  },
  row2Right: {
    width: CIRCLE_BTN_SIZE * 2 + 10,
    height: FEED_HEADER_ROW2_HEIGHT,
    justifyContent: "center",
  },
  bottomLine: {
    position: "absolute",
    left: 0,
    right: 0,
    // the chips wrapper ends FEED_HEADER_BOTTOM_PAD above the header's
    // bottom edge → place the 1px line in the header's last pixel
    bottom: -(FEED_HEADER_BOTTOM_PAD - 1),
    height: 1,
    backgroundColor: COLORS.authHeader,
  },
  chipsContent: {
    gap: 4,
    alignItems: "center",
    paddingHorizontal: 8,
  },
  forYouChip: {
    height: FEED_HEADER_CHIPS_HEIGHT,
    borderRadius: 100,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 8,
    paddingRight: 10,
  },
  plusChip: {
    height: FEED_HEADER_CHIPS_HEIGHT,
    width: FEED_HEADER_CHIPS_HEIGHT,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  tagChip: {
    height: FEED_HEADER_CHIPS_HEIGHT,
    borderRadius: 100,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 10,
    paddingRight: 8,
  },
  tagRemove: { marginLeft: 2, width: 16, height: 16, alignItems: "center", justifyContent: "center" },
  topicChip: {
    height: FEED_HEADER_CHIPS_HEIGHT,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  electionChip: { flexDirection: "row", gap: 4, paddingRight: 6, overflow: "hidden" },
  italicRoom: { paddingRight: 3 },
});
