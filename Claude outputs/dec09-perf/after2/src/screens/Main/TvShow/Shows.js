import { useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useMemo, useRef, useState, memo } from "react";
import {
  Animated,
  FlatList,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import fonts from "../../../assets/fonts";
import { ShowsSvg } from "../../../assets/svgs";
import CustomText from "../../../components/CustomText";
import {
  getNavBarClearance,
  openPagerTab,
  useTabBarActions,
} from "../../../navigation/TabStack";
import { fetchShowsFeed, setShowsSeeMore } from "../../../services/showApi";
import { PSC_TOPICS } from "../../../utils/feedTopics";
import { ToastMessage } from "../../../utils/ToastMessage";
import { resetPageNavHide, trackPageNavScroll } from "../../../utils/navBarMotion";
import { usePageFocusEffect } from "../../../utils/pagerFocus";

// this screen's page in the tab pager (TabStack PAGER_SHOWS_INDEX)
const SHOWS_PAGER_INDEX = 7;
// a return to the tab reloads quietly only if the catalogue is older than this
const TAB_REFRESH_MS = 60 * 1000;
import FamousCreators from "./molecules/FamousCreators";
import {
  LargeShowCard,
  PosterShowCard,
  ShortCard,
  RankedShowCard,
  RoundelShowCard,
  SquareShowCard,
} from "./molecules/ShowCards";
import ShowsFeedSkeleton from "./molecules/ShowsFeedSkeleton";
import { HowItWorks, SeeMore } from "./molecules/ShowsPromoBlocks";
import ShowsHeader, { SHOWS_HEADER_GAP, SHOWS_HEADER_ROW1, showsHeaderHeight } from "./molecules/ShowsHeader";
import GlassBackButton from "../../../components/GlassBackButton";
import { PULL_TINT, PullRefreshSlot, usePscPullRefresh } from "../../../components/PullRefreshIndicator";

const FLOAT_COLLAPSE = SHOWS_HEADER_ROW1 + SHOWS_HEADER_GAP;
import ShowsSectionHeader, { PlayAll } from "./molecules/ShowsSectionHeader";
import {
  SECTION_GAP,
  SECTION_PAD_BOTTOM,
  SECTION_PAD_H,
  SECTION_PAD_TOP,
  SECTION_SEPARATOR,
  SHOWS,
} from "./molecules/showsLayout";

import useScrollEdgeBlur from "../../../hooks/useScrollEdgeBlur";
/**
 * Figma › Shows › "Show-Feed" (3738:2915 / search state 3746:2248).
 * #262626 page, #121212 sections stacked 1pt apart under a fixed blurred
 * gradient header. Sections come from GET /shows/feed (empty ones are left
 * out by the server). Each section maps to the Figma header copy + card type.
 */
const ALL_TOPICS = PSC_TOPICS.map((t) => t.name);
const SEARCH_DEBOUNCE_MS = 350;

const muted = SHOWS.white64;
const gold = SHOWS.gold;

const sectionConfig = (section) => {
  const p = section.params || {};
  switch (section.key) {
    case "topShows":
      return {
        card: "large",
        lines: [
          { size: 12, text: `Best Of ${p.year || new Date().getFullYear()}`, color: muted },
          {
            size: 18,
            parts: [
              { text: "Top" },
              { text: "Shows", weight: "semiBold", color: gold, gold: true, gap: 4 },
            ],
          },
        ],
      };
    case "top10":
      return {
        card: "ranked",
        icon: true,
        lines: [
          { size: 12, text: "Top 10 In", color: muted },
          { size: 18, text: p.region || "" },
        ],
      };
    case "dailyUpdate":
      return {
        card: "square",
        lines: [
          { size: 14, text: "Your Daily Update" },
          { size: 14, text: "About", color: muted },
          { size: 18, text: p.topic || "" },
        ],
      };
    case "newShows":
      return { card: "roundel", icon: true, lines: [{ size: 18, text: "New Shows" }] };
    case "fromFeed":
      return { card: "short", icon: true, play: true, lines: [{ size: 18, text: "From The Feed" }] };
    case "essentials":
      return { card: "poster", icon: true, lines: [{ size: 18, text: "Essentials" }] };
    case "onlyOnPsc":
      return { card: "tall", icon: true, lines: [{ size: 18, text: "Only On PSC" }] };
    case "notToMiss":
      return {
        card: "large",
        icon: true,
        lines: [
          { size: 18, text: "Shows" },
          { size: 12, text: "You Would Not Like To Miss!", color: muted },
        ],
      };
    case "peopleFrom":
      return {
        card: "large",
        icon: true,
        lines: [
          {
            size: 12,
            inline: true,
            parts: [
              { text: "People From ", color: muted },
              { text: p.region || "", weight: "semiBold" },
            ],
          },
          { size: 18, text: "Love These" },
        ],
      };
    case "friendsWatched":
      return {
        card: "large",
        singleHeight: 16,
        lines: [{ size: 18, text: "Your Friends Have Watched" }],
      };
    case "exclusive":
      return {
        card: "large",
        lines: [
          { size: 12, text: "Exclusive Shows In", color: muted },
          { size: 18, text: p.topic || "" },
        ],
      };
    case "drivenByMen":
    case "drivenByWomen":
      return {
        card: "large",
        lines: [
          { size: 12, text: "Shows Driven By", color: muted },
          { size: 18, text: p.gender || "" },
        ],
      };
    case "watchedBy":
      return {
        card: "large",
        lines: [
          { size: 12, text: "Shows Watched By", color: muted },
          {
            size: 18,
            text: p.others ? `${p.name} & ${p.others} Others` : p.name || "",
          },
        ],
      };
    default:
      return null;
  }
};

const RANK_BLEED = 12;

// Figma list gaps: ranked / roundel rows 16, the others 8
const CARD_GAP = { large: 8, ranked: 16, square: 8, roundel: 16, poster: 8, tall: 8, short: 8 };
// card widths (ranked = 24 number + 8 + 240 card) → carousels snap card by card
const CARD_WIDTH = { large: 240, ranked: 272, square: 140, roundel: 96, poster: 108, tall: 160, short: 160 };

const renderCard = (card, show, onPress) => {
  switch (card) {
    case "ranked":
      return <RankedShowCard show={show} onPress={onPress} />;
    case "square":
      return <SquareShowCard show={show} onPress={onPress} />;
    case "roundel":
      return <RoundelShowCard show={show} onPress={onPress} />;
    case "poster":
      return <PosterShowCard show={show} onPress={onPress} />;
    case "tall":
      return <PosterShowCard show={show} onPress={onPress} tall />;
    case "short":
      return <ShortCard short={show} onPress={onPress} />;
    default:
      return <LargeShowCard show={show} onPress={onPress} />;
  }
};

// memo: a tab switch used to flip a focus prop on the page and re-rendered
// every rail (all carousels, every card) — measured ~550 ms on the JS thread
// per switch. The rails only depend on their section data and two stable
// callbacks now.
const ShowsSection = memo(({ section, onPressShow, onPressShort }) => {
  const config = sectionConfig(section);
  const press = (item) => (item?.short ? onPressShort?.(item) : onPressShow?.(item));
  if (!config) return null;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <ShowsSectionHeader
          lines={config.lines}
          icon={config.icon}
          singleHeight={config.singleHeight}
          action={
            config.play ? (
              <PlayAll onPress={section.items?.[0] ? () => onPressShort?.(section.items[0]) : undefined} />
            ) : undefined
          }
        />
      </View>
      <FlatList
        horizontal
        data={section.items}
        keyExtractor={(item, index) => String(item?._id || index)}
        renderItem={({ item }) =>
          renderCard(config.card, item, () => press(item))
        }
        showsHorizontalScrollIndicator={false}
        // client: carousels scroll and snap — each swipe settles with a card
        // on the 12pt left margin
        snapToInterval={(CARD_WIDTH[config.card] ?? 240) + (CARD_GAP[config.card] ?? 8)}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        // a horizontal list clips at its own edges; the ranked row's big
        // numbers rise above the cards (Figma), so that row's list starts
        // RANK_BLEED higher and pads its content back down by the same amount
        style={config.card === "ranked" ? { marginTop: -RANK_BLEED } : null}
        contentContainerStyle={[
          styles.rowContent,
          { gap: CARD_GAP[config.card] ?? 8 },
          config.card === "ranked" ? { paddingTop: RANK_BLEED } : null,
        ]}
      />
    </View>
  );
});

const Shows = ({ topics, onAddTopicPress }) => {
  // when the catalogue was last requested (focus reloads are rate-limited)
  const lastLoadAtRef = useRef(0);
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  // only the id is needed (a whole-object subscription re-rendered the page
  // on every profile refresh)
  const myUserId = useSelector((state) => state.users.userData?._id);
  const { setIsTabBarVisible, reportPageEdges } = useTabBarActions();
  // bottom-nav blur only while the shows sit under it
  const edge = useScrollEdgeBlur({
    onChange: (edges) => reportPageEdges?.("Shows", edges),
  });

  const [topic, setTopic] = useState(null);
  const [searching, setSearching] = useState(false);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [feed, setFeed] = useState({ sections: [], newTopics: [], seeMore: "" });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const requestId = useRef(0);
  const loadedOnce = useRef(false);

  const chipTopics = topics?.length ? topics : ALL_TOPICS;

  // debounce the search field → query
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(
    async ({ silent } = {}) => {
      lastLoadAtRef.current = Date.now();
      const id = ++requestId.current;
      if (!silent) setLoading(true);
      try {
        const res = await fetchShowsFeed({ topic, search: query });
        if (id !== requestId.current) return;
        if (res?.data?.success) {
          const next = {
            sections: res.data.data?.sections || [],
            newTopics: res.data.data?.newTopics || [],
            seeMore: res.data.data?.seeMore || "",
          };
          // a silent refresh that brings back the same catalogue keeps the
          // objects on screen: new section objects re-rendered every rail
          // (~700 ms on the JS thread) on each return to the tab
          setFeed((prev) => {
            try {
              if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
            } catch (e) {
              /* not comparable — replace */
            }
            return next;
          });
        }
      } catch (e) {
        console.log("Shows feed failed:", e?.message || e);
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setRefreshing(false);
          loadedOnce.current = true;
        }
      }
    },
    [topic, query],
  );

  // topic chip / search → skeleton + reload
  useEffect(() => {
    load();
  }, [load]);

  // page focus without a re-render (utils/pagerFocus): back on the tab
  // (e.g. after publishing an episode) → refresh quietly; the scroll
  // handler and the nav-hide reset read the same flag
  const focusedRef = useRef(false);
  const lastY = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  // Client rule (Dec 7): the tab keeps its catalogue and refreshes quietly
  // about once a minute — not on every visit
  usePageFocusEffect(SHOWS_PAGER_INDEX, (focused) => {
    focusedRef.current = focused;
    if (focused) {
      if (
        loadedOnce.current &&
        Date.now() - lastLoadAtRef.current >= TAB_REFRESH_MS
      ) {
        lastLoadAtRef.current = Date.now();
        loadRef.current({ silent: true });
      }
      resetPageNavHide(lastY.current);
    }
  });

  // the selected chip must stay visible in the user's chip list
  useEffect(() => {
    if (topic && !chipTopics.includes(topic)) setTopic(null);
  }, [chipTopics, topic]);

  // header: Figma purple gradient + blur at the top; turns into the solid
  // PSC header (progressive edge) once the feed scrolls under it
  const scrollY = useRef(new Animated.Value(0)).current;

  // client (Dec 2): same bar / "+" motion as the Home feed — the bar follows
  // the finger and the "+" grows in with it, finishing when the scroll stops
  // client screenshot (Dec 2026, kept by movebysola): once the "Shows" row has
  // slid away, a floating search + tune pair sits above the bottom bar.
  // Same rule as the header row (diffClamp of the offset, ShowsHeader).
  const clampY = useRef(0);
  const [floatShown, setFloatShown] = useState(false);
  const scrollRef = useRef(null);
  // iOS: PSC pull-to-refresh (Figma 56pt pull, traced loader)
  const pullRefresh = useCallback(() => {
    setRefreshing(true);
    load({ silent: true });
  }, [load]);
  const pr = usePscPullRefresh({ refreshing, onRefresh: pullRefresh });
  const setScrollRef = useCallback(
    (r) => {
      scrollRef.current = r;
      pr.setScroller(r);
    },
    [pr.setScroller],
  );
  const onScroll = useCallback(
    (e) => {
      if (!focusedRef.current) return;
      const y = e.nativeEvent.contentOffset.y;
      const prev = lastY.current;
      lastY.current = Math.max(0, y);
      trackPageNavScroll(y);
      clampY.current = Math.min(FLOAT_COLLAPSE, Math.max(0, clampY.current + (lastY.current - prev)));
      const hidden = clampY.current * Math.min(1, lastY.current / FLOAT_COLLAPSE);
      const show = hidden >= FLOAT_COLLAPSE * 0.6;
      setFloatShown((v) => (v === show ? v : show));
    },
    [],
  );
  const floatAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(floatAnim, { toValue: floatShown ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [floatShown, floatAnim]);

  const onPressShow = useCallback(
    (show) => {
      if (show?._id) navigation.navigate("ShowDetail", { showId: show._id });
    },
    [navigation],
  );
  const onPressShort = useCallback(
    (short) => {
      if (short?._id) navigation.navigate("ShortWithId", { postId: short._id });
    },
    [navigation],
  );

  const onPressCreator = (creator) => {
    if (!creator?._id) return;
    if (creator._id === myUserId) {
      openPagerTab("Profile");
      return;
    }
    navigation.navigate("UserProfile", { userId: creator._id });
  };

  const headerHeight = showsHeaderHeight(insets.top);

  // "What Would Like To See More?" → saved on the account, feed re-ranks
  const onSeeMore = async (choice) => {
    const next = feed.seeMore === choice ? "" : choice;
    setFeed((f) => ({ ...f, seeMore: next }));
    try {
      await setShowsSeeMore(next);
      load({ silent: true });
    } catch (e) {
      ToastMessage(e?.message || "Could not save your choice", "error");
    }
  };

  // Figma Show-Feed order: "How Does It Work" sits after Only On PSC and
  // "What Would Like To See More?" after Shows Driven By Men
  const sections = useMemo(() => {
    const list = [...(feed.sections || [])];
    if (!list.length) return list;
    const IMAGE_BLOCKS = ["howItWorks", "seeMore", "famousCreators"];
    const after = (key, fallbackIndex) => {
      const i = list.findIndex((s) => s.key === key);
      return i >= 0 ? i + 1 : fallbackIndex;
    };
    // never put two image-background blocks next to each other — with a
    // small catalogue the Figma neighbours may be missing, so slide the
    // block up until it sits between card sections (or leave it out)
    const insert = (key, index) => {
      let i = Math.min(index, list.length);
      const touches = (at) =>
        IMAGE_BLOCKS.includes(list[at - 1]?.key) || IMAGE_BLOCKS.includes(list[at]?.key);
      while (i > 1 && touches(i)) i -= 1;
      if (!touches(i) && i > 0) list.splice(i, 0, { key });
    };
    insert("howItWorks", after("onlyOnPsc", Math.min(3, list.length)));
    insert("seeMore", after("drivenByMen", list.length));
    return list;
  }, [feed.sections]);

  return (
    <View style={styles.page}>
      <Animated.ScrollView
        {...edge.scrollProps()}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          {
            // native: the header blur follows the scroll on the UI thread —
            // JS-driven, it faded in only when the JS thread got to it
            // (seconds late while the rails render, client screenshot)
            useNativeDriver: true,
            listener: (e) => {
              edge.onScroll(e);
              onScroll(e);
              pr.track(e);
            },
          },
        )}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: headerHeight + SECTION_SEPARATOR,
          paddingBottom: getNavBarClearance(insets.bottom) + 24,
          gap: SECTION_SEPARATOR,
          flexGrow: 1,
        }}
        ref={setScrollRef}
        {...pr.insetProps}
        onScrollBeginDrag={pr.onBeginDrag}
        onScrollEndDrag={pr.onEndDrag}
        refreshControl={
          pr.active ? undefined : (
          <RefreshControl
            refreshing={refreshing}
            // iOS: the PSC loader below the header instead of the spinner
            tintColor={Platform.OS === "ios" ? PULL_TINT : SHOWS.white}
            progressViewOffset={headerHeight}
            onRefresh={() => {
              setRefreshing(true);
              load({ silent: true });
            }}
          />
          )
        }
      >
        {loading ? (
          <ShowsFeedSkeleton />
        ) : sections.length === 0 ? (
          <View style={styles.empty}>
            <ShowsSvg height={80} width={80} color={SHOWS.white48} />
            <CustomText
              label={query ? "No Results" : "No Shows"}
              fontSize={32}
              fontFamily={fonts.BoldItalic}
              fontStyle="italic"
              color={SHOWS.white}
              marginTop={12}
            />
            <CustomText
              label={
                query
                  ? `No shows match “${query}”.`
                  : topic
                  ? `There are no ${topic} shows yet.`
                  : "There are no shows right now."
              }
              fontFamily={fonts.medium}
              color={SHOWS.white48}
              textAlign="center"
            />
          </View>
        ) : (
          sections.map((section) =>
            section.key === "howItWorks" ? (
              <HowItWorks key={section.key} />
            ) : section.key === "seeMore" ? (
              <SeeMore
                key={section.key}
                value={feed.seeMore}
                onChange={onSeeMore}
                onSomethingElse={onAddTopicPress}
              />
            ) : section.key === "famousCreators" ? (
              <FamousCreators
                key={section.key}
                creators={section.items}
                onPressCreator={onPressCreator}
              />
            ) : (
              <ShowsSection
                key={section.key}
                section={section}
                onPressShow={onPressShow}
                onPressShort={onPressShort}
              />
            ),
          )
        )}
      </Animated.ScrollView>

      {/* shared PSC pull loader, on the screen's own native offset */}
      <PullRefreshSlot pull={{ ...pr, pullY: scrollY }} top={headerHeight + SECTION_SEPARATOR} />

      {/* floating search + tune (see floatShown) */}
      <Animated.View
        pointerEvents={floatShown ? "box-none" : "none"}
        style={[
          styles.floatRow,
          {
            bottom: getNavBarClearance(insets.bottom) + 8,
            opacity: floatAnim,
            transform: [{ translateY: floatAnim.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
          },
        ]}
      >
        <GlassBackButton
          icon="search"
          size={SHOWS_HEADER_ROW1}
          iconSize={22}
          accessibilityLabel="Search shows"
          onPress={() => {
            scrollRef.current?.scrollTo?.({ y: 0, animated: true });
            setSearching(true);
          }}
        />
        <GlassBackButton icon="tune" size={SHOWS_HEADER_ROW1} iconSize={22} accessibilityLabel="Pick topics" onPress={onAddTopicPress} />
      </Animated.View>

      <ShowsHeader
        scrollY={scrollY}
        topics={chipTopics}
        topic={topic}
        onTopicChange={setTopic}
        newTopics={feed.newTopics}
        onAddTopicPress={onAddTopicPress}
        searching={searching}
        onSearchOpen={() => setSearching(true)}
        onSearchClose={() => {
          setSearching(false);
          setSearch("");
        }}
        search={search}
        onSearchChange={setSearch}
      />
    </View>
  );
};

// memo: every page of the tab pager stays mounted, so a TabStack state
// change (page swipe, chips…) used to re-render all of them — the swipe lag
export default memo(Shows);

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: SHOWS.page,
  },
  section: {
    backgroundColor: SHOWS.section,
    paddingTop: SECTION_PAD_TOP,
    paddingBottom: SECTION_PAD_BOTTOM,
    gap: SECTION_GAP,
  },
  sectionHeader: {
    paddingHorizontal: SECTION_PAD_H,
  },
  rowContent: {
    paddingHorizontal: SECTION_PAD_H,
    alignItems: "flex-start",
  },
  floatRow: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    gap: 8,
  },
  empty: {
    flex: 1,
    minHeight: 420,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    backgroundColor: SHOWS.section,
  },
});
