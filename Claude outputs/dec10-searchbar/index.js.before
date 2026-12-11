import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import ScreenWrapper from "../../../components/ScreenWrapper";
import GlassBackButton from "../../../components/GlassBackButton";
import { SearchPill } from "../Career/molecules/CareerUI";
import TopTab from "../../../components/TopTab";
import PeopleSearchList from "./molecules/PeopleSearchList";
import PeopleTab from "./molecules/PeopleTab";
import PostTab, { TAB_NAMES } from "./molecules/PostTab";
import TagResults from "./molecules/TagResults";
import TopicChips from "./molecules/TopicChips";
import { useNavigation } from "@react-navigation/native";
import { get } from "../../../services/ApiRequest";
import { normalizeTag } from "../../../utils/feedTags";

const W48 = "rgba(255, 255, 255, 0.48)";
// the header reshape, same timing as the chat composer's bar
const SHAPE_MS = 200;
const shapeLayout = LinearTransition.duration(SHAPE_MS);
const W64 = "rgba(255, 255, 255, 0.64)";
// client: the election chip's travelling outline, in white 4% — a white
// glint runs around the 4% line
const SEARCH_OUTLINE = [
  "rgba(255, 255, 255, 0.04)",
  "#FFFFFF",
  "rgba(255, 255, 255, 0.04)",
];

/**
 * Rotating search suggestions for the picked topic (client, Nov 23):
 * "whatever is currently happening" — Elon Musk, French election… — i.e.
 * the topic's trending #tags, the active elections and upcoming events,
 * never the topic's sub-categories ("UI/UX"). When the backend has nothing
 * (or is unreachable) a small set of current-affairs examples per topic is
 * shown instead, so the pill never reads like a skills field.
 */
const FALLBACK_SUGGESTIONS = {
  Technology: ["Elon Musk", "Nvidia", "OpenAI", "iPhone"],
  Politics: ["French election", "Emmanuel Macron", "Donald Trump", "European Union"],
  Finance: ["Nasdaq", "Bitcoin", "Federal Reserve", "Wall Street"],
  Travel: ["Paris", "Tokyo", "Dubai", "New York"],
  Sports: ["Champions League", "NBA", "Formula 1", "Roland-Garros"],
  Automotive: ["Tesla", "Ferrari", "Porsche", "Formula 1"],
  Music: ["Taylor Swift", "Coachella", "Drake", "Grammy Awards"],
  Entertainment: ["Netflix", "Cannes Festival", "Marvel", "Oscars"],
  Fashion: ["Paris Fashion Week", "Louis Vuitton", "Zara", "Met Gala"],
  Animals: ["Wildlife", "Dogs", "Cats", "Zoo"],
  Food: ["Michelin", "Street food", "Vegan", "Sushi"],
  Gaming: ["GTA VI", "PlayStation", "Nintendo", "Esports"],
  Education: ["Harvard", "Scholarships", "Erasmus", "AI courses"],
  Health: ["Mental health", "WHO", "Fitness", "Nutrition"],
};
const GENERIC_SUGGESTIONS = ["Elon Musk", "French election", "Champions League", "Nvidia"];

const useSearchSuggestions = (topic) => {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let alive = true;
    const t = encodeURIComponent(topic || "");
    const fallback = FALLBACK_SUGGESTIONS[topic] || GENERIC_SUGGESTIONS;
    setItems(fallback);
    Promise.all([
      get(`hashtag/top?limit=6${topic ? `&topic=${t}` : ""}`).catch(() => null),
      get("elections/active").catch(() => null),
      get(`events?limit=6${topic ? `&category=${t}` : ""}`).catch(() => null),
    ]).then(([tags, elections, events]) => {
      if (!alive) return;
      const trends = (tags?.data?.data?.hashtags || [])
        .map((h) => (h?.tag ? `#${h.tag}` : null))
        .filter(Boolean);
      const electionList = Array.isArray(elections?.data?.data) ? elections.data.data : [];
      const electionNames = electionList
        .map((e) => e?.shortTitle || e?.title)
        .filter(Boolean);
      const eventList = Array.isArray(events?.data?.data) ? events.data.data : [];
      const eventNames = eventList.map((e) => e?.eventName || e?.title).filter(Boolean);
      const lists = [trends, electionNames, eventNames];
      const mixed = [];
      for (let i = 0; i < 6; i += 1) {
        lists.forEach((l) => {
          if (l[i]) mixed.push(l[i]);
        });
      }
      const live = [...new Set(mixed)];
      setItems(live.length ? live : fallback);
    });
    return () => {
      alive = false;
    };
  }, [topic]);
  return items;
};

/**
 * Figma close glyph (Search-Posts / Search-People "Frame 209"): Material
 * Icons Round `close`, 20 box — heavier than the Material Symbols `close`
 * the shared button draws, so the Figma vector is used as is.
 */
const CloseGlyph = ({ color }) => (
  <Svg width={20} height={20} viewBox="0 0 20 20">
    <Path
      d="M15.25 4.75794C14.925 4.43294 14.4 4.43294 14.075 4.75794L10 8.82461L5.92501 4.74961C5.60001 4.42461 5.07501 4.42461 4.75001 4.74961C4.42501 5.07461 4.42501 5.59961 4.75001 5.92461L8.82501 9.99961L4.75001 14.0746C4.42501 14.3996 4.42501 14.9246 4.75001 15.2496C5.07501 15.5746 5.60001 15.5746 5.92501 15.2496L10 11.1746L14.075 15.2496C14.4 15.5746 14.925 15.5746 15.25 15.2496C15.575 14.9246 15.575 14.3996 15.25 14.0746L11.175 9.99961L15.25 5.92461C15.5667 5.60794 15.5667 5.07461 15.25 4.75794Z"
      fill={color}
    />
  </Svg>
);

const SearchScreen = ({ route }) => {
  const activeTab = route.params?.tab;
  // Opened from another user's profile → only their Followers / Following
  const targetUserId = route.params?.userId;
  const [tab, setTab] = useState(
    activeTab == "people" || targetUserId ? 1 : 0,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [topic, setTopic] = useState(null);
  // Search-Posts (empty input): one topic is always picked, TECHNOLOGY first
  const [postTopic, setPostTopic] = useState(TAB_NAMES[0]);
  // global people search (Figma Search-People); a user's Followers /
  // Following or my own lists (opened with peopleTab) keep PeopleTab
  const globalPeople = !targetUserId && !route.params?.peopleTab;
  const navigation = useNavigation();
  const suggestions = useSearchSuggestions(postTopic);

  const typed = searchQuery.trim().length > 0;
  // client: no Posts / People tabs while the input is empty (Figma
  // Search-Posts); the global search shows the explore content instead
  const explore = globalPeople && !typed;
  const tagQuery = useMemo(() => normalizeTag(searchQuery), [searchQuery]);

  // Raycast "home → search" transition (client reference): on open the pill
  // grows from the 40 search circle of the header it came from to the full
  // row while the close button and the chips settle in; explore ↔ typing
  // reshapes the pill smoothly instead of snapping
  // Reanimated (UI thread): the RN Animated width sometimes stayed at its
  // first frame on the new architecture after a re-render — the "circle"
  // the pill got stuck as (Dec 2)
  const open = useSharedValue(0);
  // the row is the screen minus the header's 12 + 12 padding (it used to be
  // measured with onLayout; a too-narrow first measure kept the circle)
  const { width: winW } = useWindowDimensions();
  const fullW = Math.max(44, winW - 24 - 48);
  useEffect(() => {
    open.value = withTiming(1, { duration: 420, easing: Easing.bezier(0.22, 1, 0.36, 1) });
  }, [open]);
  // explore ↔ typing: the pill reshapes itself (SearchPill — the icon and
  // the clear button pop, the height eases, like the chat composer's
  // field) and the chips / tabs row cross-fades while the header eases to
  // its new gap (client, Dec 7/9: this used to snap; RN LayoutAnimation
  // did nothing for it on the new architecture)
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
  }, []);
  const rowIn = mounted.current ? FadeIn.duration(SHAPE_MS) : undefined;
  const rowOut = FadeOut.duration(SHAPE_MS - 60);
  const pillStyle = useAnimatedStyle(() => ({ width: 44 + (fullW - 44) * open.value }));
  const closeStyle = useAnimatedStyle(() => ({ opacity: open.value, transform: [{ scale: open.value }] }));
  const settle = useAnimatedStyle(() => ({
    opacity: open.value,
    transform: [{ translateY: 8 * (1 - open.value) }],
  }));

  return (
    <ScreenWrapper
      paddingHorizontal={0.1}
      scrollEnabled={false}
      headerBlur
      headerUnScrollable={() => (
        // Figma Search-Posts header (8508:11725): padding 52/12/8/12, gap 12
        // — search pill 44 (padding L12 R16, gap 10, `search` 24, Medium 16
        // white 48%, `cancel` 22) + 40 close circle (`close` 20 white 48%) ·
        // topic chips (gap 3). Typing (Search-People 8574:5589): gap 8 —
        // pill 40 (padding L16 R10, gap 4, no icon, Medium 14 −4%, `cancel`
        // 20 white 64%) · close (white 64%) · Posts / People
        <Animated.View layout={shapeLayout} style={[styles.header, { gap: explore ? 12 : 8 }]}>
          <Animated.View layout={shapeLayout} style={styles.fieldRow}>
            <Animated.View style={[styles.pill, pillStyle]}>
              {/* one element for both states: swapping it would remount
                  the TextInput and drop the keyboard on the first letter */}
              <SearchPill
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search"
                suggestions={globalPeople ? suggestions : undefined}
                outline={globalPeople ? SEARCH_OUTLINE : undefined}
                height={explore ? 44 : 40}
                showIcon={explore}
                iconSize={24}
                iconColor={W48}
                fontSize={explore ? 16 : 14}
                letterSpacing={explore ? 0 : -0.56}
                placeholderColor={W48}
                paddingLeft={explore ? 12 : 16}
                paddingRight={explore ? 16 : 10}
                gap={explore ? 10 : 4}
                clearSize={explore ? 22 : 20}
                clearColor={explore ? W48 : W64}
              />
            </Animated.View>
            <Animated.View style={closeStyle}>
            <GlassBackButton
              icon="close"
              iconSize={20}
              glyph={<CloseGlyph color="#FFFFFF" />}
              color={explore ? W48 : W64}
              onPress={() => navigation.goBack()}
              accessibilityLabel="Close"
            />
            </Animated.View>
          </Animated.View>
          {explore ? (
            <Animated.View key="chips" entering={rowIn} exiting={rowOut} layout={shapeLayout}>
            <Animated.View style={settle}>
            <TopicChips
              topics={TAB_NAMES}
              value={postTopic}
              onChange={(t) => t && setPostTopic(t)}
              showForYou={false}
              gap={3}
              paddingHorizontal={12}
              style={styles.chipsBleed}
            />
            </Animated.View>
            </Animated.View>
          ) : (
            !targetUserId && (
              <Animated.View key="tabs" entering={rowIn} exiting={rowOut} layout={shapeLayout}>
              <TopTab
                rounded
                oval
                tab={tab}
                setTab={setTab}
                tabNames={["Posts", "People"]}
                marginTop={0}
                marginBottom={0}
                activeColor="#A1937514"
                ovalBg="#A1937500"
                borderWidth={1}
                borderColor="#A193750A"
                paddingHorizontal={14}
              />
              </Animated.View>
            )
          )}
        </Animated.View>
      )}
    >
      {explore ? (
        <View style={styles.grow}>
          <PostTab isActive topic={postTopic} />
        </View>
      ) : (
        <>
          <View style={{ flex: 1, display: tab == 0 ? "flex" : "none" }}>
            {globalPeople ? (
              <TagResults isActive={tab == 0} query={tagQuery} />
            ) : (
              <PostTab isActive={tab == 0} topic={postTopic} />
            )}
          </View>
          <View style={{ flex: 1, display: tab == 1 ? "flex" : "none" }}>
            {globalPeople ? (
              <PeopleSearchList
                isActive={tab == 1}
                query={searchQuery}
                tagQuery={tagQuery}
                topic={topic}
                onTopic={setTopic}
              />
            ) : (
              <PeopleTab
                isActive={tab == 1}
                activeTab={activeTab}
                initialPeopleTab={route.params?.peopleTab}
                targetUserId={targetUserId}
                searchQuery={searchQuery}
              />
            )}
          </View>
        </>
      )}
    </ScreenWrapper>
  );
};

export default SearchScreen;

const styles = StyleSheet.create({
  // no fill: the shared progressive-blur header (headerBlur) shows through, as on other screens
  header: { paddingTop: 8, paddingHorizontal: 12, paddingBottom: 8 },
  fieldRow: { flexDirection: "row", alignItems: "center", gap: 8, height: 40 },
  grow: { flex: 1 },
  pill: { flexShrink: 0 },
  // chips scroll edge to edge; the first one starts at the 12pt header inset
  chipsBleed: { marginHorizontal: -12, flexGrow: 0 },
});
