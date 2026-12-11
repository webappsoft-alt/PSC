import { useNavigation } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { Animated, FlatList, StyleSheet, TouchableOpacity, useWindowDimensions, View } from "react-native";
import FastImage from "react-native-fast-image";
import LinearGradient from "react-native-linear-gradient";
import fonts from "../../../assets/fonts";
import CustomText from "../../../components/CustomText";
import EmptyState from "../../../components/EmptyState";
import GlassBackButton from "../../../components/GlassBackButton";
import SearchInput from "../../../components/SearchInput";
import Icons from "../../../components/Icons";
import ScreenWrapper from "../../../components/ScreenWrapper";
import { useTheme } from "../../../contexts/ThemeContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { joinCircle, searchCircles } from "../../../services/ChatService";
import { PSC_TOPICS } from "../../../utils/feedTopics";
import { ToastMessage } from "../../../utils/ToastMessage";
import CircleJoinSheet from "./molecules/CircleJoinSheet";
import ConversationBoxSkeleton from "./molecules/ConversationBoxSkeleton";
import TopicChips from "../SearchScreen/molecules/TopicChips";
import TrimText from "../../../components/TrimText";
import FigmaIcon from "../../../components/FigmaIcon";
import { getPalette } from "@somesoap/react-native-image-palette";

/**
 * Figma Chat page "Search-A-Circle" (7921:9328), from the Circles page search.
 * Header pad 56/12/8/12, gap 8: search bar 40 (r100 white 4%, pad 16/10,
 * search 20 @64%, "Search for Circles..." Medium 14 −1% @48%, cancel 20 @48%)
 * · 8 · close 40 circle white 4% (close 20 @64%); topic chips 32 (pad 8, r8,
 * white 4%, Bold Italic 14 −4% @64%; picked = white + #121212), gap 3.
 * Rows pad 16 gap 8 with 1px 4% lines: image 40 r12 · 8 · title Medium 16
 * −0.5 · 6 · topic Medium 14 @48% · dot 3 · group 16 + "1.4k members"
 * Medium 10 · forum 20 in a 40 white 4% circle; description Medium 10, 2 lines.
 * Joining shows the TOS sheet first; members open the Circle straight away.
 *
 * Empty search input (Figma "Search-A-Circle-Empty-Search-Input", node 8505):
 * no query / topic → featured Circles as square r24 cards (351 x 351 at the
 * 375pt reference width — scaled to screen width here, see cardSize), list
 * pad 12 gap 12, card pad 12 space-between, vertical gradient per topic; top
 * row = title SemiBold 24 −4% white + meta, and a 32 circle white 4% close
 * (close 16 @64%) pinned top-right · picture 112 r8 between waveform bars
 * (10 marks/side, width 2, heights 6/4/2(dot)/4/6/12/16/24/48/88 fading
 * white 16%→48% toward the picture, see WAVE) · "Join The Conversation"
 * pill 40 white (campaign 18 + Medium 16 −4% #121212, gap 4). Header has a
 * 1px #262626 line below the topic chips.
 */
// card gradients (Figma: Health #00283A → #004360, Sports green)
const CARD_GRADIENTS = {
  Health: ["#00283A", "#004360"],
  Sports: ["#0B3A1F", "#0E5E2E"],
  Technology: ["#1A1F3A", "#2B3470"],
  Politics: ["#3A1A1A", "#6B2B2B"],
  Finance: ["#1F2E1A", "#3C5A2B"],
  Travel: ["#0A3A3A", "#0F6060"],
  Automotive: ["#2A2A2A", "#4A4A4A"],
  Music: ["#2A1A3A", "#4B2B6B"],
  Entertainment: ["#3A1A2E", "#6B2B55"],
  Fashion: ["#3A2A1A", "#6B4B2B"],
  Animals: ["#2E3A1A", "#556B2B"],
  Food: ["#3A2A0A", "#6B4B0F"],
  Gaming: ["#1A2A3A", "#2B4B6B"],
  Education: ["#1A2E3A", "#2B556B"],
};
// Figma inspect (node 8505-10833, "92 Hug x 88 Hug" group, gap 8): 10 marks
// per side, each width 2, all vertically centered. Measured left->right
// (card edge -> picture) via the Layers panel, one rectangle at a time:
// H  6   4   2*  4   6   12  16  24  48  88
// O 16% 16% 16% 16% 16% 32% 32% 48% 48% 48%
// (* the resting "dot"). Opacity and height both ramp up toward the
// picture; the last bar is full height (88) right against it.
const WAVE = [
  { h: 6, o: 0.16 },
  { h: 4, o: 0.16 },
  { h: 2, o: 0.16 },
  { h: 4, o: 0.16 },
  { h: 6, o: 0.16 },
  { h: 12, o: 0.32 },
  { h: 16, o: 0.32 },
  { h: 24, o: 0.48 },
  { h: 48, o: 0.48 },
  { h: 88, o: 0.48 },
];

const formatCount = (n) =>
  n >= 1000000 ? `${(n / 1000000).toFixed(1).replace(/\.0$/, "")}m` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n || 0);

// Client (Dec 10): the card colour comes from the Circle's picture (a green
// Careem logo gave a blue card — the old per-topic table). Figma: Health
// #00283A → #004360, Sport #00562D → #006636 — the picture's dark vibrant
// tone at the bottom, a darker shade of it at the top. Cached per picture.
const paletteCache = new Map();
const hexToRgb = (hex) => {
  const m = /^#?([0-9a-f]{6})/i.exec(String(hex || ""));
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const shade = (rgb, k) => `rgb(${rgb.map((c) => Math.round(c * k)).join(", ")})`;
const useCircleGradient = (uri, topic) => {
  const fallback = CARD_GRADIENTS[topic] || CARD_GRADIENTS.Health;
  const [colors, setColors] = useState(() => (uri && paletteCache.get(uri)) || null);
  useEffect(() => {
    if (!uri) return undefined;
    if (paletteCache.has(uri)) {
      setColors(paletteCache.get(uri));
      return undefined;
    }
    let alive = true;
    getPalette(uri)
      .then((p) => {
        const rgb = hexToRgb(p?.darkVibrant) || hexToRgb(p?.vibrant) || hexToRgb(p?.darkMuted);
        if (!rgb) return;
        const value = [shade(rgb, 0.62), shade(rgb, 1)];
        paletteCache.set(uri, value);
        if (alive) setColors(value);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [uri]);
  return colors || fallback;
};

const WAVE_BARS = (keyPrefix, reversed) =>
  (reversed ? [...WAVE].reverse() : WAVE).map((b, i) => (
    <View key={`${keyPrefix}${i}`} style={[styles.bar, { height: b.h, backgroundColor: `rgba(255, 255, 255, ${b.o})` }]} />
  ));

/**
 * Figma "Search-A-Circle-Empty-Search-Input" card (7921:9328): r24, pad 12,
 * gap 20 — title SemiBold 24 / −4% + Close-Small 32 (gap 2) · 12 · TOPIC
 * Medium 12 / −1% @64% · dot · count SemiBold 12 + "members" Medium 12 @64%
 * (gap 2) · picture 112 r8 between the wave bars · forum 12 + count SemiBold
 * 12 + "contributions" Medium 12 @64% · 12 · CTA 40 white r100: "Join The
 * Conversation" (campaign 18) — a member gets "Catch Up & Discuss ✓".
 */
const FeaturedCircleCard = ({ item, width, onPress, onDismiss }) => {
  const gradient = useCircleGradient(item.picture, item.topic);
  const member = !!item.isMember;
  return (
    <TouchableOpacity activeOpacity={0.85} onPress={onPress} style={[styles.card, { width }]}>
      <LinearGradient colors={gradient} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.cardHead}>
        <View style={styles.cardTopRow}>
          <TrimText label={item.name} fontSize={24} fontFamily={fonts.semiBold} letterSpacing={-0.96} color="#FFFFFF" numberOfLines={2} containerStyle={{ flex: 1, marginTop: 7 }} />
          {/* Close-Small-Button: 32 glass, close 16 (same as every sheet) */}
          <GlassBackButton icon="close" size={32} iconSize={16} onPress={onDismiss} accessibilityLabel="Close" />
        </View>
        <View style={styles.cardMeta}>
          {!!item.topic && (
            <>
              <TrimText label={String(item.topic).toUpperCase()} fontSize={12} fontFamily={fonts.medium} letterSpacing={-0.12} color="rgba(255, 255, 255, 0.64)" />
              <View style={[styles.dot, { backgroundColor: "rgba(255, 255, 255, 0.64)" }]} />
            </>
          )}
          <View style={styles.countPair}>
            <TrimText label={formatCount(item.memberCount).toUpperCase()} fontSize={12} fontFamily={fonts.semiBold} letterSpacing={-0.12} color="#FFFFFF" />
            <TrimText label={item.memberCount === 1 ? "member" : "members"} fontSize={12} fontFamily={fonts.medium} letterSpacing={-0.12} color="rgba(255, 255, 255, 0.64)" />
          </View>
        </View>
      </View>
      <View style={styles.cardWave}>
        <View style={styles.bars}>{WAVE_BARS("l", false)}</View>
        {item.picture ? (
          <FastImage source={{ uri: item.picture }} style={styles.cardImage} />
        ) : (
          <View style={[styles.cardImage, styles.center, { backgroundColor: "rgba(255, 255, 255, 0.12)" }]}>
            <CustomText label={(item.name?.[0] || "?").toUpperCase()} fontSize={40} fontFamily={fonts.semiBold} color="#FFFFFF" />
          </View>
        )}
        <View style={styles.bars}>{WAVE_BARS("r", true)}</View>
      </View>
      <View style={styles.cardFoot}>
        <View style={styles.contribRow}>
          <FigmaIcon name="forum_12" size={12} color="#FFFFFF" />
          <View style={styles.countPair}>
            <TrimText label={formatCount(item.contributions || 0).toUpperCase()} fontSize={12} fontFamily={fonts.semiBold} letterSpacing={-0.12} color="#FFFFFF" />
            <TrimText label={item.contributions === 1 ? "contribution" : "contributions"} fontSize={12} fontFamily={fonts.medium} letterSpacing={-0.12} color="rgba(255, 255, 255, 0.64)" />
          </View>
        </View>
        <View style={styles.cardButton}>
          {member ? (
            <>
              <CustomText label="Catch Up & Discuss" fontSize={16} fontFamily={fonts.medium} letterSpacing={-0.64} color="#121212" />
              <FigmaIcon name="check_18" size={18} color="#121212" />
            </>
          ) : (
            <>
              <Icons family="MaterialSymbolsRoundedFilled" name="campaign" size={18} color="#121212" />
              <CustomText label="Join The Conversation" fontSize={16} fontFamily={fonts.medium} letterSpacing={-0.64} color="#121212" />
            </>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const SearchCircles = () => {
  const navigation = useNavigation();
  const { colors, isDark } = useTheme();
  const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Real on-screen Y where the list starts (below the floating header),
  // measured live instead of guessed — a guess here (header height + top
  // inset) was consistently off and left the cards smaller than the space
  // actually available. Falls back to an estimate for the first frame,
  // before onLayout has fired.
  const [listTop, setListTop] = useState(null);
  const headerInset = listTop ?? insets.top + 101;
  const dividerOpacity = useRef(new Animated.Value(1)).current;
  // useScrollEdgeBlur reports on EVERY scroll event, not only on a change —
  // restarting the timing each frame never let it finish, so the line crawled
  // out long after the scroll. Fade only when the state actually flips, the
  // same 180ms the header blur itself uses.
  const headerCovered = useRef(false);
  const onHeaderScrollEdgeChange = ({ header }) => {
    if (header === headerCovered.current) return;
    headerCovered.current = header;
    Animated.timing(dividerOpacity, { toValue: header ? 0 : 1, duration: 180, useNativeDriver: true }).start();
  };
  // Figma card is 351 Fill x 351 Fill inside a 375pt frame (12 list padding either
  // side), square at that reference width. Width always follows the real screen
  // width (cardSize); height instead follows how much vertical space is actually
  // left (featuredCardHeight, below) so every featured card fits on screen
  // without scrolling, on any device.
  const cardSize = windowWidth - 24;

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");
  const [circles, setCircles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [joinTarget, setJoinTarget] = useState(null);
  const [joining, setJoining] = useState(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    (async () => {
      try {
        const res = await searchCircles({ search: query, topic });
        if (requestId !== requestIdRef.current) return;
        setCircles(res?.data?.data || []);
      } catch (e) {
        console.log("Error searching circles:", e);
      } finally {
        if (requestId === requestIdRef.current) setLoading(false);
      }
    })();
  }, [query, topic]);

  const openCircle = (c) =>
    navigation.navigate("InboxScreen", {
      conversationId: c._id,
      isGroup: true,
      groupType: "circle",
      recipientName: c.name,
      groupPicture: c.picture,
      memberCount: c.memberCount,
    });

  const join = async () => {
    if (!joinTarget || joining) return;
    setJoining(true);
    try {
      const res = await joinCircle(joinTarget._id);
      const circle = res?.data?.data;
      if (!res?.data?.success || !circle) throw new Error("failed");
      setCircles((prev) => prev.map((c) => (String(c._id) === String(circle._id) ? circle : c)));
      setJoinTarget(null);
      ToastMessage(`You joined ${circle.name}`);
      openCircle(circle);
    } catch (e) {
      ToastMessage("Could not join this Circle", "error");
    } finally {
      setJoining(false);
    }
  };

  // No backend endpoint for this yet — hides the suggestion locally for this
  // session only (it will show again on the next search/refresh).
  const dismissFeatured = (item) => setCircles((prev) => prev.filter((c) => String(c._id) !== String(item._id)));

  const featured = !query && !topic;
  // Space left below the header for the featured list: screen height minus
  // the header, the bottom safe area, the trailing <View height:48/> spacer
  // below the list (line ~307), and the list's own 12+12 padding.

  const renderFeatured = ({ item }) => (
    <FeaturedCircleCard
      item={item}
      width={cardSize}
      onPress={() => (item.isMember ? openCircle(item) : setJoinTarget(item))}
      onDismiss={() => dismissFeatured(item)}
    />
  );

  const renderItem = ({ item }) => {
    const onPress = () => (item.isMember ? openCircle(item) : setJoinTarget(item));
    return (
      <TouchableOpacity activeOpacity={0.7} onPress={onPress} style={styles.row}>
        <View style={styles.rowTop}>
          {item.picture ? (
            <FastImage source={{ uri: item.picture }} style={styles.image} />
          ) : (
            <View style={[styles.image, styles.center, { backgroundColor: tint(0.08) }]}>
              <CustomText label={(item.name?.[0] || "?").toUpperCase()} fontSize={16} fontFamily={fonts.semiBold} color={colors.text} />
            </View>
          )}
          <View style={styles.texts}>
            <CustomText label={item.name} fontSize={16} fontFamily={fonts.medium} letterSpacing={-0.5} color={colors.text} numberOfLines={1} />
            <View style={styles.meta}>
              {!!item.topic && (
                <CustomText label={item.topic} fontSize={14} fontFamily={fonts.medium} letterSpacing={-0.5} color={tint(0.48)} />
              )}
              {!!item.topic && <View style={[styles.dot, { backgroundColor: tint(0.48) }]} />}
              <Icons family="MaterialSymbolsRoundedFilled" name="group" size={16} color={tint(0.48)} />
              <CustomText label={`${formatCount(item.memberCount)} ${item.memberCount === 1 ? "member" : "members"}`} fontSize={10} fontFamily={fonts.medium} letterSpacing={-0.05} color={colors.text} />
            </View>
          </View>
          <View style={[styles.action, { backgroundColor: tint(0.04) }]}>
            <Icons family="MaterialSymbolsRounded" name="forum" size={20} color={colors.text} />
          </View>
        </View>
        {!!item.description && (
          <CustomText label={item.description} fontSize={10} fontFamily={fonts.medium} letterSpacing={-0.05} color={colors.text} numberOfLines={2} />
        )}
      </TouchableOpacity>
    );
  };

  return (
    <ScreenWrapper
      paddingHorizontal={0.1}
      onScrollEdgeChange={onHeaderScrollEdgeChange}
      headerUnScrollable={() => (
        <View style={styles.header}>
          {/* the one PSC search bar (Figma Search-bar component) + Close-Big-Button */}
          <SearchInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search for Circles..."
            autoFocus
            onClose={() => navigation.goBack()}
          />
          {/* the Feed's topic chips (one component app-wide): Figma
              Search-A-Circle chips are the Search-Posts row — no For You,
              gap 3; tapping the picked topic again shows the featured cards */}
          <TopicChips
            topics={PSC_TOPICS.map((t) => t.name)}
            value={topic || null}
            onChange={(t) => setTopic(t || "")}
            showForYou={false}
            allowDeselect
            gap={3}
            paddingHorizontal={12}
            style={styles.chipsRow}
          />
          <Animated.View style={[styles.headerDivider, { opacity: dividerOpacity }]} />
        </View>
      )}
      scrollEnabled
    >
      {loading ? (
        [1, 2, 3, 4, 5].map((k) => <ConversationBoxSkeleton key={k} />)
      ) : (
        <FlatList
          data={circles}
          onLayout={featured ? (e) => setListTop(e.nativeEvent.layout.y) : undefined}
          scrollEnabled={false}
          keyExtractor={(item) => String(item._id)}
          renderItem={featured ? renderFeatured : renderItem}
          contentContainerStyle={featured ? styles.featuredList : undefined}
          ItemSeparatorComponent={featured ? undefined : () => <View style={[styles.line, { backgroundColor: tint(0.04) }]} />}
          ListEmptyComponent={
            <EmptyState
              icon="campaign"
              title={query || topic ? "No Circles Found" : "No Circles Yet"}
              subtitle="Create one from the + on the Circles tab."
            />
          }
        />
      )}
      <View style={{ height: 48 }} />
      <CircleJoinSheet
        visible={!!joinTarget}
        circle={joinTarget}
        joining={joining}
        onDismiss={() => setJoinTarget(null)}
        onJoin={join}
      />
    </ScreenWrapper>
  );
};

export default SearchCircles;

const styles = StyleSheet.create({
  header: {
    paddingTop: 12, // Figma 56 − 44pt status bar
    paddingHorizontal: 12,
    paddingBottom: 8,
    gap: 8,
  },
  // Figma: 1px #262626 line below the chips row — clear at rest, fades out
  // on scroll (dividerOpacity) instead of sitting as a hard edge over the
  // header's own progressive blur once content is behind it.
  headerDivider: {
    height: 1,
    marginHorizontal: -12, // header has paddingHorizontal 12; line is edge-to-edge
    backgroundColor: "#262626",
  },
  // edge to edge under the 12pt header padding (chips scroll to the edge)
  chipsRow: {
    marginHorizontal: -12,
    flexGrow: 0,
  },
  row: {
    padding: 16,
    gap: 8,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  image: {
    width: 40,
    height: 40,
    borderRadius: 12,
  },
  center: {
    alignItems: "center",
    justifyContent: "center",
  },
  texts: {
    flex: 1,
  },
  meta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 100,
  },
  action: {
    width: 40,
    height: 40,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  line: {
    height: 1,
  },
  // featured cards (empty search input) — card is always square: width === height,
  // computed from the screen width (see cardSize) so it fits every device.
  featuredList: { padding: 12, gap: 12 },
  card: {
    borderRadius: 24,
    padding: 12,
    gap: 20,
    overflow: "hidden",
  },
  cardTopRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 2 },
  cardHead: { gap: 12 },
  cardFoot: { gap: 12 },
  countPair: { flexDirection: "row", alignItems: "center", gap: 2 },
  contribRow: { flexDirection: "row", alignItems: "center", gap: 2, height: 12 },
  cardClose: { width: 32, height: 32, borderRadius: 100, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255, 255, 255, 0.04)" },
  cardMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  cardWave: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  bars: { width: 92, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  bar: { width: 2, borderRadius: 2 },
  cardImage: { width: 112, height: 112, borderRadius: 8 },
  cardButton: {
    height: 40,
    borderRadius: 100,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  empty: {
    alignItems: "center",
    paddingTop: 64,
    paddingHorizontal: 32,
  },
});
