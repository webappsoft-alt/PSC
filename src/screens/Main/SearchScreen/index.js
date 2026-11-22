import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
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
import { normalizeTag, TOPIC_SUBCATEGORIES } from "../../../utils/feedTags";

const W48 = "rgba(255, 255, 255, 0.48)";
const W64 = "rgba(255, 255, 255, 0.64)";
// client: the election chip's travelling outline, in white 4% — a white
// glint runs around the 4% line
const SEARCH_OUTLINE = [
  "rgba(255, 255, 255, 0.04)",
  "#FFFFFF",
  "rgba(255, 255, 255, 0.04)",
];

/**
 * Rotating search suggestions for the picked topic (client): the topic's
 * latest trends (#tags), individuals, companies, events and sub-topics —
 * all from the backend, interleaved so each kind comes up in turn.
 */
const useSearchSuggestions = (topic) => {
  const [items, setItems] = useState([]);
  useEffect(() => {
    let alive = true;
    const t = encodeURIComponent(topic || "");
    Promise.all([
      get(`hashtag/top?limit=6${topic ? `&topic=${t}` : ""}`).catch(() => null),
      get(`relationships/search-people?q=&page=1&limit=20${topic ? `&topic=${t}` : ""}`).catch(() => null),
      get(`events?limit=6${topic ? `&category=${t}` : ""}`).catch(() => null),
    ]).then(([tags, people, events]) => {
      if (!alive) return;
      const trends = (tags?.data?.data?.hashtags || [])
        .map((h) => (h?.tag ? `#${h.tag}` : null))
        .filter(Boolean);
      const users = people?.data?.data?.items || [];
      const nameOf = (u) => [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username;
      const individuals = users.filter((u) => u.role !== "company").map(nameOf).filter(Boolean);
      const companies = users.filter((u) => u.role === "company").map(nameOf).filter(Boolean);
      const eventList = Array.isArray(events?.data?.data) ? events.data.data : [];
      const eventNames = eventList.map((e) => e?.eventName || e?.title).filter(Boolean);
      const subTopics = TOPIC_SUBCATEGORIES[topic] || (topic ? [topic] : []);
      const lists = [trends, individuals, companies, eventNames, subTopics];
      const mixed = [];
      for (let i = 0; i < 6; i += 1) {
        lists.forEach((l) => {
          if (l[i]) mixed.push(l[i]);
        });
      }
      setItems([...new Set(mixed)]);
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
        <View style={[styles.header, { gap: explore ? 12 : 8 }]}>
          <View style={styles.fieldRow}>
            <View style={styles.grow}>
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
            </View>
            <GlassBackButton
              icon="close"
              iconSize={20}
              glyph={<CloseGlyph color="#FFFFFF" />}
              color={explore ? W48 : W64}
              onPress={() => navigation.goBack()}
              accessibilityLabel="Close"
            />
          </View>
          {explore ? (
            <TopicChips
              topics={TAB_NAMES}
              value={postTopic}
              onChange={(t) => t && setPostTopic(t)}
              showForYou={false}
              gap={3}
              paddingHorizontal={12}
              style={styles.chipsBleed}
            />
          ) : (
            !targetUserId && (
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
            )
          )}
        </View>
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
  // chips scroll edge to edge; the first one starts at the 12pt header inset
  chipsBleed: { marginHorizontal: -12, flexGrow: 0 },
});
