import { useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, StatusBar, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import fonts from "../../../assets/fonts";
import CustomText from "../../../components/CustomText";
import GlassBackButton from "../../../components/GlassBackButton";
import { PromoModal } from "../../../components/ReviewPrompt";
import { get } from "../../../services/ApiRequest";
import FeedPostItem from "../../Main/Home/molecules/FeedPostItem";
import PostCardSkeleton from "../../Main/Home/molecules/PostCardSkeleton";

/**
 * Onboarding › "Take a quick tour" (client, Dec 2026): a guest scrolls the
 * real feed (public posts, backend `posts/tour`) without an account. Posts
 * are look-only — any tap, and scrolling past a few posts, opens the sign-up
 * prompt (the app's promo modal) → Sign in with Sola / create an account.
 */
const SHOW_AFTER = 4; // posts scrolled past before the prompt
const formatCount = (count) => {
  if (!count) return "0";
  if (count < 1000) return String(count);
  if (count < 1000000) return `${(count / 1000).toFixed(1)}k`;
  return `${(count / 1000000).toFixed(1)}M`;
};

const TourFeed = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const [posts, setPosts] = useState(null);
  const [prompt, setPrompt] = useState(false);
  const shown = useRef(false);
  const headerH = insets.top + 56;

  useEffect(() => {
    let alive = true;
    get("posts/tour")
      .then((r) => alive && setPosts(r?.data?.data || []))
      .catch(() => alive && setPosts([]));
    return () => {
      alive = false;
    };
  }, []);

  const ask = useCallback(() => {
    shown.current = true;
    setPrompt(true);
  }, []);
  const onViewable = useRef(({ viewableItems }) => {
    const last = Math.max(-1, ...viewableItems.map((v) => v.index ?? -1));
    if (!shown.current && last >= SHOW_AFTER) {
      shown.current = true;
      setPrompt(true);
    }
  }).current;

  const go = (route) => {
    setPrompt(false);
    navigation.navigate(route);
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <FlatList
        data={posts || []}
        keyExtractor={(p, i) => p?._id || String(i)}
        renderItem={({ item }) => (
          // look-only: the whole card hands its touches to the prompt
          <Pressable onPress={ask}>
            <View pointerEvents="none">
              <FeedPostItem post={item} shouldPlay={false} formatCount={formatCount} showFollowButton={false} />
            </View>
          </Pressable>
        )}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        contentContainerStyle={{ paddingTop: headerH, paddingBottom: insets.bottom + 24 }}
        ListEmptyComponent={
          posts ? (
            <CustomText label="No posts to show right now." fontFamily={fonts.medium} color="rgba(255,255,255,0.48)" textAlign="center" marginTop={40} />
          ) : (
            <View>
              <PostCardSkeleton />
              <PostCardSkeleton />
            </View>
          )
        }
        showsVerticalScrollIndicator={false}
      />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <GlassBackButton onPress={() => navigation.goBack()} accessibilityLabel="Back" />
        <CustomText label="Feed" fontSize={32} letterSpacing={-1.9} fontFamily={fonts.semiBoldItalic} fontStyle="italic" color="#FFFFFF" />
      </View>
      <PromoModal
        visible={prompt}
        title="Join PSC To Keep Going"
        body="Create your account to like, comment, follow people and see everything on PSC."
        cta="Create An Account"
        onCta={() => go("SignUpScreens")}
        secondary="Sign in with Sola"
        onSecondary={() => go("Login")}
        onClose={() => setPrompt(false)}
      />
    </View>
  );
};

export default TourFeed;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#121212" },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
    backgroundColor: "#121212",
  },
});
