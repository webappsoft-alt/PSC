import {
  useFocusEffect,
  useIsFocused,
  useNavigation,
} from "@react-navigation/native";
import moment from "moment";
import { startTransition, useCallback, useEffect, useRef, useState, memo } from "react";
import {
  Animated,
  Dimensions,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useDispatch, useSelector } from "react-redux";
import fonts from "../../../assets/fonts";
import CustomText from "../../../components/CustomText";
import Divider from "../../../components/Divider";
import ScreenWrapper from "../../../components/ScreenWrapper";
import TopTab from "../../../components/TopTab";
import { useTheme } from "../../../contexts/ThemeContext";
import { useTabBarActions } from "../../../navigation/TabStack";
import { del, get } from "../../../services/ApiRequest";
import { COLORS } from "../../../utils/COLORS";
import Icons from "../../../components/Icons";
import { resetPageNavHide, trackPageNavScroll } from "../../../utils/navBarMotion";
import { ToastMessage } from "../../../utils/ToastMessage";
import FeedPostItem from "../Home/molecules/FeedPostItem";
import PostCardSkeleton from "../Home/molecules/PostCardSkeleton";
import BannerModal from "./molecules/BannerModal";
import TabEmptyState from "./molecules/TabEmptyState";
import DelImagesModal from "./molecules/DelImagesModal";
import FinalizeProfile from "./molecules/FinalizeProfile";
import MediaGrid, { MediaGridSkeleton } from "./molecules/MediaGrid";
import CareerTab from "./molecules/CareerTab";
import ProfileCard, { getProfileCardLayout } from "./molecules/ProfileCard";
import ProfileHeader from "./molecules/ProfileHeader";
import ProfileCompactHeader, { CollapsingSortRow, ProfileSortRow } from "./molecules/ProfileCompactHeader";
import PostsGrid from "./molecules/PostsGrid";
import useCompactProfileHeader from "./molecules/useCompactProfileHeader";
import useProfileTabPager, { ProfileTabPage } from "./molecules/useProfileTabPager";
import { GestureDetector } from "react-native-gesture-handler";
import StoreTab from "./molecules/StoreTab";
import { isProAccount } from "../../../utils/political";
import { getProfile } from "../../../utils/constants";
import { accentA, getProfileAccent } from "../../../utils/profileTier";
import { post } from "../../../services/ApiRequest";
import BirthdaySheet, { useBirthdayGreeting } from "../../../components/BirthdaySheet";

// Figma Profile tabs: Posts · Career · Reposts · Mentions · Media · Replies ·
// Liked · Saved (Career = the Jobs module's experience / education / skills)
const CAREER_TAB = 1;
// own profile: quiet re-download of the profile at most this often
const PROFILE_REFRESH_MS = 60 * 1000;
const MEDIA_TAB = 4;

const OWN_TABS = ["Posts", "Career", "Reposts", "Mentions", "Media", "Replies", "Liked", "Saved"];
// Pro accounts manage their storefront from their own profile (appended so
// the index-based tab constants above keep their values)
const STORE_TAB_NAME = "Store";
// tabs served by posts/user (sortable) · tabs shown as a post list (grid-able)
const SORTABLE_TABS = [0, 2, 3, 5, 6];
const LIST_TABS = [0, 2, 3, 5, 6, 7];

const Profile = ({ isFocusedPage }) => {
  const isFocus = useIsFocused();
  // pending follow requests (client, Dec 7): the row only shows when there
  // are some, with the count in a red badge in front, like the chat cards
  const [requestCount, setRequestCount] = useState(0);
  useEffect(() => {
    if (!isFocus) return;
    let alive = true;
    get("relationships/requests")
      .then((res) => {
        const users = res?.data?.data?.users;
        if (alive) setRequestCount(Array.isArray(users) ? users.length : 0);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isFocus]);
  // The Profile is one page of the always-mounted tab pager, so the tab
  // screen is "focused" even while the Feed page is shown — a profile video
  // used to keep playing (with sound) under the Feed. Play only while this
  // page is the visible one.
  const pageActive = isFocusedPage !== undefined ? !!isFocusedPage && isFocus : isFocus;
  const userDataForBirthday = useSelector((state) => state.users.userData);
  // client: confetti + greeting the first time I open my profile on my birthday
  const [birthdayVisible, closeBirthday] = useBirthdayGreeting(
    userDataForBirthday,
    !!isFocusedPage && isFocus,
  );
  const navigation = useNavigation();
  const { colors } = useTheme();
  const userData = useSelector((state) => state.users.userData);

  const [tab, setTabNow] = useState(0);
  // a tab switch renders a whole new list: let the tab bar animate first and
  // build the content as a transition, so the switch never freezes the
  // screen (client recording, Dec 1: "it is going to stuck there")
  const setTab = useCallback((t) => {
    startTransition(() => setTabNow(t));
  }, []);
  // compact header sort row: "recent" | "popular", layout "list" | "grid"
  const [sortKey, setSortKey] = useState("recent");
  const [postLayout, setPostLayout] = useState("list");
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [bannerModal, setBannerModal] = useState(false);
  const [showDelModal, setShowDelModal] = useState(false);
  const [isMediaEditMode, setIsMediaEditMode] = useState(false);
  const [mediaSelectedCount, setMediaSelectedCount] = useState(0);
  const [selectedPostsForDel, setSelectedPostsForDel] = useState([]);
  const [mediaDeleteHandler, setMediaDeleteHandler] = useState(null);
  const [viewablePostId, setViewablePostId] = useState(null);
  const [loadedTabs, setLoadedTabs] = useState([]);
  // last fetched list per tab: the neighbour page shows it while the content
  // is swiped, and a switch back shows it at once (not the previous tab's)
  const postsCache = useRef({});
  const tabRef = useRef(0);

  const { setIsTabBarVisible, reportPageEdges, setPagerScrollEnabled } = useTabBarActions();
  const dispatch = useDispatch();
  const scrollY = useRef(new Animated.Value(0)).current;
  const lastContentOffset = useRef(0);

  const tabBarVisibleRef = useRef(true);

  // client (Dec 2): same bar / "+" motion as the Home feed — the bar
  // follows the finger and the floating "+" grows in / shrinks away with it,
  // finishing when the scroll stops (utils/navBarMotion)
  const pageActiveRef = useRef(pageActive);
  pageActiveRef.current = pageActive;
  useEffect(() => {
    const listener = scrollY.addListener(({ value }) => {
      lastContentOffset.current = Math.max(0, value);
      if (pageActiveRef.current) trackPageNavScroll(value);
    });

    return () => {
      scrollY.removeListener(listener);
    };
  }, [scrollY]);

  useFocusEffect(
    useCallback(() => {
      // only the visible pager page may show the bar: coming back from a
      // pushed screen (e.g. Create Short) re-focuses every mounted page, and
      // this showed the bar over the full-bleed Shorts page
      if (isFocusedPage === false) return;
      tabBarVisibleRef.current = true;
      setIsTabBarVisible(true);
      resetPageNavHide(lastContentOffset.current);
    }, [isFocusedPage]),
  );

  useEffect(() => {
    if (pageActive) resetPageNavHide(lastContentOffset.current);
  }, [pageActive]);

  // the ScrollView's native-driven scroll value (ScreenWrapper hands it over
  // from its sticky header) → the compact header animates on the UI thread
  const [stickyScroll, setStickyScroll] = useState(null);
  const compact = useCompactProfileHeader(stickyScroll);
  tabRef.current = tab;

  const tabNames = isProAccount(userData) ? [...OWN_TABS, STORE_TAB_NAME] : OWN_TABS;
  // client (Dec 1): the tab content swipes between tabs, and the tab bars
  // follow it (Viral's profile)
  const pager = useProfileTabPager({
    count: tabNames.length,
    tab,
    pageWidth: Dimensions.get("window").width,
    onChangeTab: setTab,
    setPagerScrollEnabled,
  });

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: false },
  );

  // Perf: this used to run on every focus flip (also when the tab LOST
  // focus) and re-download the profile each time. Fetch only while focused,
  // refresh the profile at most once a minute, and keep the current list
  // object when the server sends back the same posts (no list re-render).
  const lastProfileAtRef = useRef(0);
  useEffect(() => {
    if (!isFocus) return;
    fetchPosts();
    if (Date.now() - lastProfileAtRef.current >= PROFILE_REFRESH_MS) {
      lastProfileAtRef.current = Date.now();
      dispatch(getProfile());
    }
  }, [isFocus, tab, sortKey]);

  const keepIfSamePosts = (prev, next) => {
    if (prev === next) return prev;
    if (!Array.isArray(prev) || !Array.isArray(next)) return next;
    if (prev.length !== next.length) return next;
    try {
      return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
    } catch (e) {
      return next;
    }
  };

  const fetchPosts = async (isRefreshing = false) => {
    try {
      if (isRefreshing) {
        setRefreshing(true);
      } else if (postsCache.current[tab]) {
        setPosts(postsCache.current[tab]);
      } else if (!loadedTabs.includes(tab)) {
        setPosts([]);
        setLoading(true);
      }
      setError(null);

      if (!userData?._id) {
        console.log("User ID not found in Redux");
        setLoading(false);
        setRefreshing(false);
        return;
      }

      let queryParams = "type=post";
      let endpoint = `posts/user/${userData?._id}`;

      // Career (CAREER_TAB) / Store have their own data — nothing to fetch here
      if (tab === CAREER_TAB || tab > 7) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (tab === 2) queryParams = "reposts=true";
      else if (tab === 3) queryParams = "mentions=true";
      else if (tab === 5) queryParams = "comments=true";
      else if (tab === 6) queryParams = "likes=true";
      else if (tab === 7) {
        endpoint = "saved";
        queryParams = "page=1&limit=10";
      } else if (tab === MEDIA_TAB) {
        endpoint = "posts/media";
        queryParams = "page=1&limit=20";
      }

      if (sortKey === "popular" && SORTABLE_TABS.includes(tab)) queryParams += "&sortBy=popular";

      const response = await get(`${endpoint}?${queryParams}`);

      if (response?.data?.success) {
        let resultData = response.data.data;
        if (tab === MEDIA_TAB) {
          // Transform media response for MediaGrid
          resultData = resultData.map((item, index) => ({
            ...item,
            id: item.media, // Using media URL as unique ID for grid selection
            uri: item.media,
            dateLabel: moment(item.createdAt).format("DD MMM, YYYY"),
            isMediaTab: true,
          }));
        }
        resultData = keepIfSamePosts(postsCache.current[tab], resultData);
        postsCache.current[tab] = resultData;
        // a slow answer for a tab I already left must not replace this one
        if (tabRef.current === tab) {
          setPosts((prev) => keepIfSamePosts(prev, resultData));
        }
      } else {
        setError("Failed to fetch posts");
      }
    } catch (err) {
      console.error("Error fetching posts:", err);
      setError(err?.message || "Something went wrong");
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadedTabs((prev) => (prev.includes(tab) ? prev : [...prev, tab]));
    }
  };

  const onRefresh = () => {
    fetchPosts(true);
  };

  // Format time ago
  const getTimeAgo = useCallback((dateString) => {
    if (!dateString) return "Just now";
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now - date) / 1000);

    if (seconds < 60) return "Just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
    return `${Math.floor(seconds / 604800)} weeks ago`;
  }, []);

  // Format numbers (1000 -> 1k, 1000000 -> 1M)
  const formatCount = useCallback((count) => {
    if (!count || count === 0) return "0";
    if (count < 1000) return count.toString();
    if (count < 1000000) return `${(count / 1000).toFixed(1)}k`;
    return `${(count / 1000000).toFixed(1)}M`;
  }, []);

  const renderListEmpty = (t = tab) => {
    if (t === tab && (loading || !loadedTabs.includes(tab))) return null; // loading/skeleton is handled in the main render block

    if (t === tab && error) return <TabEmptyState tabKey={OWN_TABS[t]} text={error} />;

    return <TabEmptyState tabKey={OWN_TABS[t]} />;
  };

  const deletePost = async (postId) => {
    try {
      console.log("postId---==-=", postId);

      const response = await del(`posts/${postId}`);
      if (response?.data?.success) {
        ToastMessage("Post Deleted Successfully", "success");
        fetchPosts();
      }
    } catch (error) {
      console.error("Error deleting post:", error);
    }
  };

  const handleEditPost = (item) => {
    navigation.navigate("CreatePost", {
      editMode: true,
      postData: {
        ...item,
        id: item._id,
      },
    });
  };

  const handleDeleteSelectedPosts = (selectedPosts) => {
    setSelectedPostsForDel(selectedPosts);
    setShowDelModal(true);
  };

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems && viewableItems.length > 0) {
      const firstViewable = viewableItems[0];
      setViewablePostId(firstViewable.item?._id);
    }
  }).current;

  // one stable handler per tab; only the tab on screen picks the playing post
  const viewableHandlers = useRef({});
  const viewableFor = (t) => {
    if (!viewableHandlers.current[t]) {
      viewableHandlers.current[t] = (info) => {
        if (tabRef.current === t) onViewableItemsChanged(info);
      };
    }
    return viewableHandlers.current[t];
  };

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50, // Emit when 50% of the post is visible
  }).current;

  const confirmDeletePosts = async () => {
    try {
      setIsDeleting(true);
      if (tab === MEDIA_TAB) {
        // Group by postId for media deletion
        const groupedDeletes = selectedPostsForDel.reduce((acc, current) => {
          const existing = acc.find((item) => item.postId === current.postId);
          if (existing) {
            existing.imageUrls.push(current.media);
          } else {
            acc.push({
              postId: current.postId,
              imageUrls: [current.media],
            });
          }
          return acc;
        }, []);

        const payload = { data: groupedDeletes };
        await del("posts/media", payload);
      } else {
        for (const postItem of selectedPostsForDel) {
          await del(`posts/${postItem._id}`);
        }
      }
      ToastMessage("Media Deleted Successfully", "success");
      setShowDelModal(false);
      setSelectedPostsForDel([]);
      fetchPosts();
    } catch (error) {
      console.error("Error deleting posts:", error);
      ToastMessage("Failed to delete posts", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const openComments = useCallback(
    (item, postData) =>
      navigation.navigate("DetailPage", { item, focusComments: true }),
    [navigation],
  );

  const hidePost = useCallback(async (postId) => {
    try {
      const response = await post("hide/post", { postId });
      if (response?.data?.success) {
        ToastMessage("Post hidden successfully", "success");
        setPosts((prev) => prev.filter((p) => p._id !== postId));
        const c = postsCache.current;
        Object.keys(c).forEach((k) => {
          c[k] = c[k].filter((p) => p._id !== postId);
        });
      }
    } catch (e) {
      console.log("hidePost error", e);
    }
  }, []);

  const hideUserPosts = useCallback(async (authorId) => {
    try {
      const response = await post("hide/post", { authorId });
      if (response?.data?.success) {
        ToastMessage("User posts hidden successfully", "success");
        setPosts((prev) => prev.filter((p) => p.author?._id !== authorId));
        const c = postsCache.current;
        Object.keys(c).forEach((k) => {
          c[k] = c[k].filter((p) => p.author?._id !== authorId);
        });
      }
    } catch (e) {
      console.log("hideUserPosts error", e);
    }
  }, []);

  // Same post rendering as the Home feed (FeedPostItem)
  // the post allowed to play: the viewable one while this page is shown.
  // Folded into one value so a tab switch with no video on screen does not
  // change renderItem (which re-rendered every cell of the list)
  const playingPostId = pageActive ? viewablePostId : null;
  const renderItem = useCallback(
    ({ item }) => (
      <FeedPostItem
        post={item}
        shouldPlay={item?._id === playingPostId}
        formatCount={formatCount}
        onOpenComments={openComments}
        onDeletePress={deletePost}
        onEditPress={handleEditPost}
        onHidePost={hidePost}
        onHideUserPosts={hideUserPosts}
      />
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playingPostId, formatCount, openComments, hidePost, hideUserPosts],
  );
  // the swiped-in neighbour's posts: same cards, nothing plays
  const renderIdleItem = useCallback(
    ({ item }) => (
      <FeedPostItem
        post={item}
        shouldPlay={false}
        formatCount={formatCount}
        onOpenComments={openComments}
        onDeletePress={deletePost}
        onEditPress={handleEditPost}
        onHidePost={hidePost}
        onHideUserPosts={hideUserPosts}
      />
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [formatCount, openComments, hidePost, hideUserPosts],
  );

  // one tab's content: the active tab from the live state, the neighbour
  // (mounted only while swiping / sliding) from its last fetched list
  const renderTabBody = (t, active) => {
    const data = active ? posts : postsCache.current[t];
    const pending = active ? loading || !loadedTabs.includes(t) : !data;
    const skeleton = (
      <View style={{ flex: 1 }}>
        {[1, 2, 3].map((_, index) => (
          <PostCardSkeleton key={index} />
        ))}
      </View>
    );
    const body = (
      <>
        {t === OWN_TABS.length ? (
          <StoreTab userId={userData?._id} viewingSelf />
        ) : t === CAREER_TAB ? (
          <CareerTab userId={userData?._id} isOwner viewerId={userData?._id} />
        ) : t === MEDIA_TAB ? (
          // skeleton until this tab's answer is in — never "No Media" first
          pending && !(data && data.length) ? (
            <MediaGridSkeleton />
          ) : (
            <MediaGrid
              mediaData={data || []}
              onDeletePress={handleDeleteSelectedPosts}
              marginBottom={80}
              onEditModeChange={(editMode) => active && setIsMediaEditMode(editMode)}
              onSelectionChange={(selectedItems, deleteHandler) => {
                if (!active) return;
                setMediaSelectedCount(selectedItems.length);
                setMediaDeleteHandler(() => deleteHandler);
              }}
            />
          )
        ) : pending ? (
          skeleton
        ) : postLayout === "grid" && LIST_TABS.includes(t) ? (
          <PostsGrid posts={data} ListEmptyComponent={renderListEmpty(t)} />
        ) : (
          <FlatList
            data={data}
            renderItem={active ? renderItem : renderIdleItem}
            keyExtractor={(item, i) => String(item?._id ?? item?.id ?? i)}
            scrollEnabled={false}
            ListEmptyComponent={renderListEmpty(t)}
            contentContainerStyle={{ paddingBottom: 100 }}
            removeClippedSubviews={true}
            maxToRenderPerBatch={5}
            updateCellsBatchingPeriod={50}
            initialNumToRender={5}
            windowSize={10}
            // FlatList can't take these on/off once mounted (a neighbour page
            // becomes the active one): always set, ignored while inactive
            viewabilityConfig={viewabilityConfig}
            onViewableItemsChanged={viewableFor(t)}
          />
        )}
      </>
    );
    // no sort row over an empty (or still unknown) list: every tab's empty
    // state then starts at the same top (client, Dec 2)
    if (!SORTABLE_TABS.includes(t) || !(data && data.length)) return body;
    // the compact scrolled header carries its own sort row: this one fades
    // and the posts slide up over it — "Most Recent" never twice, no gap
    return (
      <CollapsingSortRow
        collapse={compact.anim?.sortCollapse}
        sortKey={sortKey}
        onSort={() => setSortKey((k) => (k === "recent" ? "popular" : "recent"))}
        layout={postLayout}
        onLayoutToggle={() => setPostLayout((l) => (l === "list" ? "grid" : "list"))}
      >
        {body}
      </CollapsingSortRow>
    );
  };

  const accent = getProfileAccent(userData);
  const cardLayout = getProfileCardLayout(userData, false);

  return (
    <View style={{ flex: 1 }}>
      <BirthdaySheet visible={birthdayVisible} onClose={closeBirthday} user={userData} />
      <ScreenWrapper
        // bottom-nav blur only while content sits under it
        onScrollEdgeChange={(edges) => reportPageEdges?.("Profile", edges)}
        paddingHorizontal={0.1}
        scrollEnabled
        onScroll={onScroll}
        scrollEventThrottle={16}
        translucent
        stickyHeaderIndices={[1]}
        onStickyScrollValue={setStickyScroll}
        // the banner header floats and the profile scrolls under it (its
        // own Figma background: banner, tier gradient, or #121212 64% + blur
        // 32); the tabs stick right below it
        headerBlur
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["red"]}
          />
        }
        headerUnScrollable={() => (
          <>
            <ProfileHeader
              contentOpacity={compact.anim?.bigHeaderOpacity}
              isUser
              user={userData}
              name={`${userData?.firstName || ""} ${userData?.lastName || ""}`}
              onBannerPress={() => setBannerModal(true)}
              coverImage={
                userData?.profile?.hideCover === false
                  ? null
                  : userData?.profile?.cover
              }
            />
            {/* client (Dec 1): the 2pt divider under the header stays put
                (it used to scroll and show through the header behind the
                text); it fades out over the first 16pt of scroll, as the
                header's blur comes in */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.sectionGap,
                stickyScroll && {
                  opacity: stickyScroll.interpolate({ inputRange: [0, 16], outputRange: [1, 0], extrapolate: "clamp" }),
                },
              ]}
            />
          </>
        )}
      >
        <View onLayout={compact.onCardLayout}>
        <ProfileCard
          tab={tab}
          setTab={pager.slideToTab}
          name={`${userData?.firstName} ${userData?.lastName}`}
          jobTitle={userData?.occupation?.jobTitle}
          company={userData?.occupation?.company}
          location={
            userData?.location?.city &&
            `${userData?.location?.city}, ${userData?.location?.country}`
          }
          followersCount={userData?.followersCount}
          followingCount={userData?.followingCount}
          postsCount={userData?.postsCount}
          showTopTab={false}
        />
        </View>

        {/* Figma "Profile": tabs close the info block — 20 above, 16 below,
            32pt chips, padding 14, Medium 16 / −0.5, accent text */}
        <Animated.View
          style={{
            backgroundColor: colors.background,
            paddingTop: cardLayout.outerGap,
            paddingBottom: cardLayout.padTop,
            paddingHorizontal: 12,
            // hands over to the compact header's icon tabs
            opacity: compact.anim ? compact.anim.textTabsOpacity : 1,
          }}
        >
          <TopTab
            rounded
            tab={tab}
            oval
            setTab={pager.slideToTab}
            tabNames={tabNames}
            // Figma Profile-Premium+ tabs: 32 r100 pad 0/12, gap 6, GLASS;
            // idle #121212 64%, active accent 8%; label Medium 14 / −0.5px accent
            glass
            paddingHorizontal={12}
            height={32}
            borderWidth={0}
            activeColor={accentA(accent, 0.08)}
            ovalBg={"rgba(18, 18, 18, 0.64)"}
            textColor={accentA(accent, 1)}
            textFontSize={14}
            textLetterSpacing={-0.5}
          />
        </Animated.View>

        {/* at least a screen tall: switching to a short tab while the compact
            header is showing keeps the page pinned instead of jumping up */}
        <GestureDetector gesture={pager.panGesture}>
        <View style={{ minHeight: Dimensions.get("window").height }}>
        <View style={styles.sectionGap} />
        {requestCount > 0 ? (
          <>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => navigation.navigate("RequestsScreen")}
              style={styles.requestsRow}
            >
              <View style={styles.requestsBadge}>
                <CustomText
                  label={requestCount > 99 ? "99+" : String(requestCount)}
                  fontSize={12}
                  letterSpacing={-0.5}
                  numberOfLines={1}
                  color={COLORS.white}
                  fontFamily={fonts.semiBold}
                />
              </View>
              <CustomText
                label="Follow Requests"
                color={colors.textSecondary}
                fontFamily={fonts.medium}
                fontSize={16}
                containerStyle={{ flex: 1 }}
              />
              <Icons
                family="MaterialSymbolsRounded"
                name="chevron_right"
                size={24}
                color="rgba(255, 255, 255, 0.64)"
              />
            </TouchableOpacity>
            <View style={styles.sectionGap} />
          </>
        ) : null}

        <FinalizeProfile />

        <View style={styles.pagerFrame}>
          {pager.mounted.map((t) => (
            <ProfileTabPage
              key={t}
              index={t}
              isActive={t === tab}
              restIndex={pager.restIndex}
              dragX={pager.dragX}
              width={pager.width}
            >
              {renderTabBody(t, t === tab)}
            </ProfileTabPage>
          ))}
        </View>
        </View>
        </GestureDetector>

        <DelImagesModal
          isVisible={showDelModal}
          onClose={() => setShowDelModal(false)}
          selectedPosts={selectedPostsForDel}
          onDelete={confirmDeletePosts}
          onCancel={() => setShowDelModal(false)}
          loading={isDeleting}
        />
      </ScreenWrapper>

      {/* Fixed Delete Button - Outside ScreenWrapper */}
      {tab === MEDIA_TAB && isMediaEditMode && mediaSelectedCount > 0 && (
        <TouchableOpacity
          style={[
            styles.fixedDeleteButton,
            { backgroundColor: colors.iconMuted },
          ]}
          onPress={() => mediaDeleteHandler?.()}
        >
          <View style={[styles.deleteInner, { backgroundColor: colors.card }]}>
            <Image
              source={require("../../../assets/images/trash.png")}
              style={styles.deleteIcon}
            />
          </View>
        </TouchableOpacity>
      )}

      {/* Figma "Header-When-Scrolling-Instagram-Inspired" */}
      <ProfileCompactHeader
        user={userData}
        isOwn
        anim={compact.anim}
        interactive={compact.interactive}
        tabNames={tabNames}
        tab={tab}
        onTab={pager.slideToTab}
        position={pager.position}
        setPagerScrollEnabled={setPagerScrollEnabled}
        showSort={SORTABLE_TABS.includes(tab)}
        sortKey={sortKey}
        onSort={() => setSortKey((k) => (k === "recent" ? "popular" : "recent"))}
        layout={postLayout}
        onLayoutToggle={() => setPostLayout((l) => (l === "list" ? "grid" : "list"))}
      />

      <BannerModal
        isVisible={bannerModal}
        onClose={() => setBannerModal(false)}
        user={userData}
      />
    </View>
  );
};

// memo: every page of the tab pager stays mounted, so a TabStack state
// change (page swipe, chips…) used to re-render all of them — the swipe lag
export default memo(Profile);

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 40,
    minHeight: 200,
  },
  fixedDeleteButton: {
    position: "absolute",
    bottom: 120,
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    height: 52,
    width: 52,
    borderRadius: 99,
  },
  deleteInner: {
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    width: 40,
    borderRadius: 99,
  },
  deleteIcon: {
    width: 20,
    height: 20,
    tintColor: COLORS.red1 || "#FF3B30",
  },
  forwardIcon: { width: 20, height: 20 },
  sectionGap: { height: 2, backgroundColor: COLORS.authHeader },
  requestsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    height: 50,
  },
  // same badge as the conversation cards' unread count
  requestsBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 100,
    paddingHorizontal: 4,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.red1,
  },
  // the swiped pages slide side by side; the neighbour is clipped here
  pagerFrame: { overflow: "hidden" },
});
