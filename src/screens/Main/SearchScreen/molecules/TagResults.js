import { useNavigation } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";

import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import EmptyState from "../../../../components/EmptyState";
import {
  ScreenFlatList,
  ScreenHeaderSpacer,
} from "../../../../components/ScreenWrapper";
import { get } from "../../../../services/ApiRequest";
import { addFeedTag, removeFeedTag, useFeedTags } from "../../../../utils/feedTags";
import { ToastMessage } from "../../../../utils/ToastMessage";
import TagRow from "./TagRow";

const INK = "#121212";
const W4 = "rgba(255, 255, 255, 0.04)";
const W64 = "rgba(255, 255, 255, 0.64)";

/**
 * #tags matching the typed query. The query itself, as a tag ("Viktor Sola"
 * → #viktorsola), is always the first row — even before anyone used it —
 * then the existing tags that contain it. Shared by the Posts tab (this
 * list) and the People tab (first row only, above the people).
 */
export const useTagMatches = (tagQuery, isActive = true) => {
  const [matches, setMatches] = useState([]);
  const req = useRef(0);
  useEffect(() => {
    if (!isActive || !tagQuery) {
      setMatches([]);
      return undefined;
    }
    const id = ++req.current;
    const t = setTimeout(async () => {
      try {
        const r = await get(`hashtag/top?search=${encodeURIComponent(tagQuery)}&limit=20`);
        if (id !== req.current) return;
        setMatches(r?.data?.data?.hashtags || []);
      } catch (e) {
        if (id === req.current) setMatches([]);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [tagQuery, isActive]);

  const exact = matches.find((h) => h.tag === tagQuery);
  const top = tagQuery
    ? {
        tag: tagQuery,
        followers: exact?.followersCount || 0,
        posts: Math.max(exact?.postIds?.length || 0, exact?.count || 0),
      }
    : null;
  const others = matches
    .filter((h) => h.tag && h.tag !== tagQuery)
    .map((h) => ({
      tag: h.tag,
      followers: h.followersCount || 0,
      posts: Math.max(h.postIds?.length || 0, h.count || 0),
    }));
  return { top, others };
};

/** one #tag row wired to the feed tags ("+" adds, "check" removes) */
export const FeedTagRow = ({ item }) => {
  const navigation = useNavigation();
  const feedTags = useFeedTags();
  const added = feedTags.includes(item.tag);
  const [delta, setDelta] = useState(0);
  return (
    <TagRow
      tag={item.tag}
      followers={Math.max(0, item.followers + delta)}
      posts={item.posts}
      added={added}
      onPress={() => {
        // client: "the search tag" — a tag opened from Search joins the
        // feed chips on its own, like Viral's search-history chips
        if (!added) addFeedTag(item.tag);
        navigation.navigate("PostFilter", { hashtag: item.tag });
      }}
      onToggle={() => {
        if (added) {
          removeFeedTag(item.tag);
          setDelta((d) => d - 1);
        } else {
          addFeedTag(item.tag);
          setDelta((d) => d + 1);
          ToastMessage("Added to your feed", "success");
        }
      }}
    />
  );
};

const TagResults = ({ query, isActive }) => {
  const { top, others } = useTagMatches(query, isActive);
  const data = top ? [top, ...others] : [];
  return (
    <ScreenFlatList
      data={data}
      keyExtractor={(h) => h.tag}
      // #121212 behind the floating header (Figma Header fill)
      ListHeaderComponent={
        <View style={styles.cell}>
          <ScreenHeaderSpacer />
        </View>
      }
      renderItem={({ item, index }) => (
        <View style={styles.cell}>
          {index > 0 && <View style={styles.rule} />}
          <FeedTagRow item={item} />
        </View>
      )}
      ListEmptyComponent={
        <EmptyState icon="tag" title="No Tags" subtitle="No tag matches this search." />
      }
      style={styles.list}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    />
  );
};

export default TagResults;

const styles = StyleSheet.create({
  list: { backgroundColor: "#262626" },
  content: { flexGrow: 1 },
  cell: { backgroundColor: INK },
  // Figma: 1px white 4% between the rows (full width)
  rule: { height: 1, backgroundColor: W4 },
  empty: { paddingVertical: 60, alignItems: "center" },
});
