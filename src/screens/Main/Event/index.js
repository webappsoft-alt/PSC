import { PSC_TOPIC_NAMES } from "../../../utils/feedTopics";
import { useNavigation } from "@react-navigation/native";
import moment from "moment";
import { useMemo, useEffect, useRef, useState, memo } from "react";
import {
  Animated,
  Dimensions,
  FlatList,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSelector } from "react-redux";
import fonts from "../../../assets/fonts";
import { Images } from "../../../assets/images";
import { Movie, ShowsSvg } from "../../../assets/svgs";
import CustomText from "../../../components/CustomText";
import Icons from "../../../components/Icons";
import ScreenWrapper, {
  ScreenHeaderInsetConsumer,
  ScreenHeaderSpacer,
  ScreenFlatList,
} from "../../../components/ScreenWrapper";
import GlassBackButton from "../../../components/GlassBackButton";
import SearchInput from "../../../components/SearchInput";
import Svg, { Path } from "react-native-svg";
import TopicChips from "../SearchScreen/molecules/TopicChips";
import TopTab from "../../../components/TopTab";
import { getNavBarClearance, useTabBarActions } from "../../../navigation/TabStack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { get } from "../../../services/ApiRequest";
import { COLORS } from "../../../utils/COLORS";
import { trackPageNavScroll } from "../../../utils/navBarMotion";
import { useTheme } from "../../../contexts/ThemeContext";
import { getLocationWithPermission } from "../../../utils/LocationUtils";
import EventDetailCard from "./molecules/EventDetailCard";
import EventDetailCardSkeleton from "./molecules/EventDetailCardSkeleton";
import FilterModal from "./molecules/FilterModal";


// Figma 8204:5610 vector (Material Icons Round confirmation_number), in its
// 40-box coordinates (viewBox 10 10 20 20)
const TICKET_D =
  "M28.3334 17.1168V15.0002C28.3334 14.0835 27.5834 13.3335 26.6667 13.3335H13.3334C12.4167 13.3335 11.6751 14.0752 11.6751 15.0002V17.1168C11.6751 17.6918 11.9501 18.2585 12.4584 18.5252C12.9834 18.8168 13.3334 19.3668 13.3334 20.0002C13.3334 20.6335 12.9751 21.1918 12.4501 21.4668C11.9501 21.7418 11.6667 22.3085 11.6667 22.8835V25.0002C11.6667 25.9168 12.4167 26.6668 13.3334 26.6668H26.6667C27.5834 26.6668 28.3334 25.9168 28.3334 25.0002V22.8835C28.3334 22.3085 28.0501 21.7418 27.5501 21.4668C27.0251 21.1835 26.6667 20.6335 26.6667 20.0002C26.6667 19.3668 27.0251 18.8168 27.5501 18.5335C28.0501 18.2585 28.3334 17.6918 28.3334 17.1168ZM20.8334 24.5835H19.1667V22.9168H20.8334V24.5835ZM20.8334 20.8335H19.1667V19.1668H20.8334V20.8335ZM20.8334 17.0835H19.1667V15.4168H20.8334V17.0835Z";
const TAB_NAMES = PSC_TOPIC_NAMES;

const SORT_LABELS = {
  latest: "Latest",
  priceLowToHigh: "Lowest → Highest",
  priceHighToLow: "Highest → Lowest",
};

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

// Map date option label → offset in days
const DATE_OFFSET_DAYS = {
  "Within A Day": 1,
  "Within 3 Days": 3,
  "Within 7 Days": 7,
  "Within 2 Weeks": 14,
  "Within A Month": 30,
};

// Returns { startDateFrom, startDateTo } as ISO 8601 strings
const getDateRange = (option) => {
  const days = DATE_OFFSET_DAYS[option];
  if (!days) return null;
  const from = new Date();
  const to = new Date();
  to.setDate(to.getDate() + days);
  return {
    startDateFrom: from.toISOString().split("T")[0],
    startDateTo: to.toISOString().split("T")[0],
  };
};

const Event = () => {
  const insets = useSafeAreaInsets();
  const emptyRef = useRef(null);
  const [emptyOverflow, setEmptyOverflow] = useState(0);
  const navigation = useNavigation();
  const userData = useSelector((state) => state.users.userData);
  const { colors, isDark } = useTheme();
  // styles built once per theme (StyleSheet.create ran on every render)
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [openFilter, setOpenFilter] = useState(false);
  const [tab, setTab] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  // header search (the backend's `search` on GET events); debounced
  const [search, setSearch] = useState("");
  const searchRef = useRef("");
  // Active filter state
  const [activeFilters, setActiveFilters] = useState({
    sortBy: null,
    distanceRange: null,
    date: null,
  });

  // console.log("userData?.location--", userData?.location);

  const isFilterActive =
    activeFilters.sortBy !== null ||
    activeFilters.distanceRange !== null ||
    activeFilters.date !== null;

  const getEvents = async (
    selectedTab = null,
    filters = activeFilters,
    isRefreshing = false,
  ) => {
    if (!isRefreshing) {
      setEvents([]);
      setLoading(true);
    }
    try {
      // client (Nov 27): passed events don't belong in the Events list
      const params = ["upcoming=true"];
      const q = searchRef.current.trim();
      if (q) params.push(`search=${encodeURIComponent(q)}`);

      if (selectedTab !== null) {
        params.push(`category=${TAB_NAMES[selectedTab]}`);
      }

      // Sort By
      if (filters?.sortBy) {
        params.push(`sortBy=${filters.sortBy}`);
      }

      // Distance with lat / lng from user location
      if (filters?.distanceRange) {
        const [min, max] = filters.distanceRange;
        params.push(`minDistance=${min}&maxDistance=${max}`);
        let lat = userData?.location?.coordinates?.[0];
        let lng = userData?.location?.coordinates?.[1];

        if (!lat || !lng) {
          try {
            const loc = await getLocationWithPermission();
            lat = loc?.latitude;
            lng = loc?.longitude;
          } catch (e) {
            console.warn("Fallback location fetch failed:", e);
          }
        }

        if (lat !== undefined && lng !== undefined) {
          params.push(`lat=${lat}&lng=${lng}`);
        }
      }

      // Date → ISO 8601
      if (filters?.date) {
        const range = getDateRange(filters.date);
        if (range) {
          params.push(
            `startDateFrom=${encodeURIComponent(
              range.startDateFrom,
            )}&startDateTo=${encodeURIComponent(range.startDateTo)}`,
          );
        }
      }

      const endpoint =
        params.length > 0 ? `events?${params.join("&")}` : "events";

      console.log("endpoint======>", endpoint);

      const response = await get(endpoint);
      if (response.data?.success) {
        // same rule on the client, for a backend that ignores `upcoming`
        const today = moment().startOf("day");
        setEvents(
          (response.data.data || []).filter((e) => {
            const end = e?.endDate || e?.startDate;
            return !end || moment(end).isSameOrAfter(today);
          }),
        );
      }
    } catch (error) {
      console.error("Error fetching events:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    getEvents(tab, activeFilters);
  }, [tab]);

  // typing re-queries after a short pause (skeleton while it loads)
  const searchMounted = useRef(false);
  useEffect(() => {
    searchRef.current = search;
    if (!searchMounted.current) {
      searchMounted.current = true;
      return undefined;
    }
    const t = setTimeout(() => getEvents(tab, activeFilters), 300);
    return () => clearTimeout(t);
  }, [search]);

  const handleApplyFilters = (filters) => {
    setActiveFilters(filters);
    getEvents(tab, filters);
  };

  const clearSingleFilter = (key) => {
    const newFilters = { ...activeFilters, [key]: null };
    setActiveFilters(newFilters);
    getEvents(tab, newFilters, true);
  };

  const { setIsTabBarVisible, reportPageEdges } = useTabBarActions();
  const scrollY = useRef(new Animated.Value(0)).current;
  const lastContentOffset = useRef(0);

  useEffect(() => {
    // client (Dec 2): same bar / "+" motion as the Home feed — follows
    // the finger, finishes when the scroll stops (utils/navBarMotion)
    const listener = scrollY.addListener(({ value }) => {
      lastContentOffset.current = Math.max(0, value);
      trackPageNavScroll(value);
    });
    return () => {
      scrollY.removeListener(listener);
    };
  }, [scrollY, setIsTabBarVisible]);

  const onScroll = Animated.event(
    [{ nativeEvent: { contentOffset: { y: scrollY } } }],
    { useNativeDriver: false },
  );

  return (
    <ScreenWrapper
        // bottom-nav blur only while content sits under it
        onScrollEdgeChange={(edges) => reportPageEdges?.("Events", edges)}
      paddingHorizontal={0.1}
      paddingBottom={0.1}
      translucent
      headerBlur
      headerUnScrollable={() => (
        <View style={{ paddingHorizontal: 12 }}>
          {/* Search bar with filter badge */}
          <View>
            {/* Figma Events (7989:6494): search pill 40 + the filter as the
                shared glass circle (40, white 4% + blur, `tune` 20 @64%) —
                it works, so it is never drawn in a disabled grey (client) */}
            <SearchInput
              placeholder={"Search event..."}
              value={search}
              onChangeText={setSearch}
              rightAccessory={
                // Figma Select-Location (8204:5601): search · 8 · tickets
                // (40 glass, confirmation_number 20 @64%) · 8 · filters
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <GlassBackButton
                    iconSize={20}
                    onPress={() => navigation.navigate("MyTickets")}
                    accessibilityLabel="My tickets"
                    glyph={
                      <Svg width={20} height={20} viewBox="10 10 20 20">
                        <Path d={TICKET_D} fill="#FFFFFF" />
                      </Svg>
                    }
                  />
                  <GlassBackButton
                    icon="tune"
                    iconSize={20}
                    onPress={() => setOpenFilter(true)}
                    accessibilityLabel="Filters"
                  />
                </View>
              }
            />
            {isFilterActive && (
              <View style={styles.filterBadge} pointerEvents="none" />
            )}
          </View>

          {/* Active filter chips */}
          {isFilterActive && (
            <View style={styles.activeFiltersRow}>
              {activeFilters.sortBy && (
                <TouchableOpacity
                  style={styles.filterChip}
                  activeOpacity={0.8}
                  onPress={() => clearSingleFilter("sortBy")}
                >
                  <CustomText
                    label={
                      SORT_LABELS[activeFilters.sortBy] || activeFilters.sortBy
                    }
                    fontSize={10}
                    fontFamily={fonts.medium}
                    color={COLORS.white}
                  />
                  <Icons
                    family="Ionicons"
                    name="close"
                    size={10}
                    color={COLORS.white}
                  />
                </TouchableOpacity>
              )}
              {activeFilters.distanceRange && (
                <TouchableOpacity
                  style={styles.filterChip}
                  activeOpacity={0.8}
                  onPress={() => clearSingleFilter("distanceRange")}
                >
                  <CustomText
                    label={`${activeFilters.distanceRange[0]}-${activeFilters.distanceRange[1]} km`}
                    fontSize={10}
                    fontFamily={fonts.medium}
                    color={COLORS.white}
                  />
                  <Icons
                    family="Ionicons"
                    name="close"
                    size={10}
                    color={COLORS.white}
                  />
                </TouchableOpacity>
              )}
              {activeFilters.date && (
                <TouchableOpacity
                  style={styles.filterChip}
                  activeOpacity={0.8}
                  onPress={() => clearSingleFilter("date")}
                >
                  <CustomText
                    label={activeFilters.date}
                    fontSize={10}
                    fontFamily={fonts.medium}
                    color={COLORS.white}
                  />
                  <Icons
                    family="Ionicons"
                    name="close"
                    size={10}
                    color={COLORS.white}
                  />
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* client: "Tabs use now the same as Feed across all the app" —
              the shared Feed chips (For You pill + uppercase italic topics),
              bleeding to the screen edge like the Feed's chip row */}
          <TopicChips
            topics={TAB_NAMES}
            value={tab === null ? null : TAB_NAMES[tab]}
            onChange={(t) => setTab(t == null ? null : TAB_NAMES.indexOf(t))}
            style={styles.chipsRow}
          />
        </View>
      )}
    >
      <ScreenHeaderInsetConsumer>
        {(headerInset) => (
      <ScreenFlatList
        data={loading ? [1, 2, 3, 4, 5] : events || []}
        // list starts below the floating blurred header, scrolls under it
        ListHeaderComponent={<ScreenHeaderSpacer />}
        keyExtractor={(item, index) =>
          loading ? index.toString() : item._id || index.toString()
        }
        renderItem={({ item, index }) =>
          loading ? (
            // client: 1px between the header and every section
            <EventDetailCardSkeleton borderTopWidth={1} />
          ) : (
            <EventDetailCard
              item={item}
              borderTopWidth={1}
              onCardPress={() =>
                navigation.navigate("EventDetail", { id: item._id })
              }
              onInfoPress={() =>
                navigation.navigate("EventDetail", { id: item._id })
              }
              marginBottom={index === events.length - 1 ? 120 : 0}
            />
          )
        }
        ListEmptyComponent={
          !loading && (
            // centred in the visible gap: the floating tab bar covers the
            // bottom of the list, so leave its height out (client: it sat low)
            // The list's empty element stretches to the list's full height
            // (contentContainer flexGrow), and the pager page runs past the
            // screen bottom. Measure where it ends on screen and leave that
            // overflow plus the floating bar out, so the empty state is
            // centred in the visible gap between the chips and the bar.
            <View
              ref={emptyRef}
              onLayout={() =>
                emptyRef.current?.measureInWindow((x, y, w, h) => {
                  const over = Math.max(0, Math.round(y + h - SCREEN_HEIGHT));
                  setEmptyOverflow((p) => (p === over ? p : over));
                })
              }
              style={{ flex: 1, paddingBottom: emptyOverflow + getNavBarClearance(insets.bottom) }}
            >
            <View style={styles.noDataContainer}>
              <ShowsSvg
                height={80}
                width={80}
                color={colors.iconMuted}
                marginBottom={10}
              />
              <CustomText
                label="No Events"
                fontSize={32}
                fontFamily={fonts.BoldItalic}
                color={colors.text}
                marginTop={12}
                fontStyle={"italic"}
              />
              <CustomText
                label="There are no events right now."
                fontFamily={fonts.medium}
                color={colors.iconMuted}
              />
              {/* <CustomButton
                title={"create new event"}
                onPress={() => navigation.navigate("CreateEvent")}
                width={"60%"}
              /> */}
            </View>
            </View>
          )
        }
        onScroll={onScroll}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={loading && events.length > 0}
            progressViewOffset={headerInset}
            onRefresh={() => getEvents(tab, activeFilters, true)}
          />
        }
        // no events: the empty state fills the screen and the list doesn't
        // scroll or rubber-band at all (client recording: the blank page
        // could be dragged on and on, hiding "No Events" and the tab bar)
        contentContainerStyle={
          !loading && events?.length === 0 ? { flexGrow: 1 } : {}
        }
        alwaysBounceVertical={!(!loading && events?.length === 0)}
        showsVerticalScrollIndicator={false}
      />
        )}
      </ScreenHeaderInsetConsumer>

      {/* <View style={{ height: 120 }} /> */}

      <FilterModal
        isVisible={openFilter}
        onModalClose={() => setOpenFilter(false)}
        onApplyFilters={handleApplyFilters}
        activeFilters={activeFilters}
      />
    </ScreenWrapper>
  );
};

// memo: every page of the tab pager stays mounted, so a TabStack state
// change (page swipe, chips…) used to re-render all of them — the swipe lag
export default memo(Event);

const createStyles = (colors, isDark) =>
  StyleSheet.create({
    noDataContainer: {
      // exactly the visible gap between the header and the tab bar (was 2/3
      // of the screen on top of the header spacer — taller than the screen,
      // so it scrolled — and centred too low behind the floating bar)
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      paddingHorizontal: 20,
    },
    filterBadge: {
      position: "absolute",
      top: 8,
      right: 8,
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: COLORS.buttonColor,
      zIndex: 10,
      borderWidth: 1.5,
      borderColor: isDark ? COLORS.black : colors.background,
    },
    chipsRow: {
      marginHorizontal: -12,
      paddingVertical: 12,
      flexGrow: 0,
    },
    activeFiltersRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 6,
    },
    filterChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 99,
      backgroundColor: COLORS.buttonColor,
    },
  });
