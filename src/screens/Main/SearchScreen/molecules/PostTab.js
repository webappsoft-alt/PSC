import { PSC_TOPIC_NAMES } from "../../../../utils/feedTopics";
import { useNavigation } from "@react-navigation/native";
import moment from "moment";
import { useCallback, useEffect, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import LinearGradient from "react-native-linear-gradient";
import Svg, {
  Defs,
  LinearGradient as SvgGradient,
  Path,
  Stop,
} from "react-native-svg";
import fonts from "../../../../assets/fonts";
import { Images } from "../../../../assets/images";
import CustomText from "../../../../components/CustomText";
import { renderRichText } from "../../../../components/RichCaption";
import {
  ScreenHeaderSpacer,
  useScreenHeaderInset,
  ScreenScrollView,
} from "../../../../components/ScreenWrapper";
import Icons from "../../../../components/Icons";
import ImageFast from "../../../../components/ImageFast";
import { get } from "../../../../services/ApiRequest";
import AnimatedListItem from "../../../../utils/AnimatedListItem";
import SearchCardSkeleton from "./SearchCardSkeleton";
import { Bone, SkeletonGroup } from "../../../../components/Skeleton";
import { liveMarketItem, marketFor, SPARK_DOWN, SPARK_UP } from "./marketTicker";
import { compactCount } from "./TagRow";

export const TAB_NAMES = PSC_TOPIC_NAMES;

// topic → last live ticker strip (session cache)
const LIVE_MARKET = {};
const X = (fs) => Math.round(fs * 0.35 * 10) / 10;
const INK = "#121212";
const PAGE = "#262626";
const W4 = "rgba(255, 255, 255, 0.04)";
const W48 = "rgba(255, 255, 255, 0.48)";
const W64 = "rgba(255, 255, 255, 0.64)";
const RED = "#EE1045";
const GREEN = "#37B874";
const MS = "MaterialSymbolsRounded";
// client: Latest Trends shows the 5 latest tags only
const TRENDS_LIMIT = 5;

// Figma texts are cap-trimmed: CustomText's 1.4× line box minus 0.35 × fs per side
const T = ({ fs, ls = 0, ff = fonts.regular, color = "#FFFFFF", ...rest }) => (
  <CustomText
    fontSize={fs}
    letterSpacing={ls}
    fontFamily={ff}
    color={color}
    marginTop={-X(fs)}
    marginBottom={-X(fs)}
    {...rest}
  />
);

/** Figma chart-graphic 56 × 22: gradient area (colour 32% → 0) + 2pt line */
const Sparkline = ({ up, paths }) => {
  // live data: the line follows the real evolution; Figma vectors otherwise
  const s = paths || (up ? SPARK_UP : SPARK_DOWN);
  const color = up ? GREEN : RED;
  const id = up ? "sparkUp" : "sparkDown";
  return (
    <View style={styles.spark}>
      <Svg
        width={56}
        height={22}
        viewBox="0 0 56 22"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <SvgGradient
            id={id}
            x1="28"
            y1="0"
            x2="28"
            y2="22"
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={color} stopOpacity={0.32} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </SvgGradient>
        </Defs>
        <Path d={s.area} fill={`url(#${id})`} />
      </Svg>
      <Svg
        width={s.lineBox.width}
        height={s.lineBox.height}
        viewBox={`0 0 ${s.lineBox.width} ${s.lineBox.height}`}
        style={styles.sparkLine}
      >
        <Path d={s.line} stroke={color} strokeWidth={2} fill="none" />
      </Svg>
    </View>
  );
};

/**
 * Figma ticker item (8515:12238): gap 8 — column 56 (sparkline 22, gap 4,
 * change % SemiBold 10 −4% right-aligned) · column gap 4: logo 10 r2 + 2 +
 * symbol SemiBold 12 −4% · price SemiBold 12 −4% · market cap Medium 12
 * −4% (red / green with the change).
 */
/**
 * Ticker skeleton: the item's own boxes (text heights = trimmed 0.7 × size)
 * while the live feed loads — the Figma sample figures looked like real
 * prices that couldn't be opened (client, Dec 2).
 */
const TickerSkeleton = () => (
  <SkeletonGroup>
    <View style={styles.tickerRowSk}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={styles.tickerCell}>
          {i > 0 && <View style={styles.tickerRule} />}
          <View style={styles.tickerItem}>
            <View style={styles.sparkCol}>
              <Bone width={56} height={22} />
              <Bone width={30} height={7} style={styles.selfEnd} />
            </View>
            <View style={styles.tickerText}>
              <View style={styles.symbolRow}>
                <Bone width={10} height={10} radius={2} />
                <Bone width={34} height={8.4} />
              </View>
              <Bone width={52} height={8.4} />
              <Bone width={42} height={8.4} />
            </View>
          </View>
        </View>
      ))}
    </View>
  </SkeletonGroup>
);

const TickerItem = ({ item }) => {
  const up = item.change >= 0;
  const color = up ? GREEN : RED;
  return (
    <View style={styles.tickerItem}>
      <View style={styles.sparkCol}>
        <Sparkline up={up} paths={item.spark} />
        <T
          fs={10}
          ls={-0.4}
          ff={fonts.semiBold}
          color={color}
          label={`${up ? "+" : ""}${item.change.toFixed(2)}%`}
          textAlign="right"
          alignSelf="flex-end"
        />
      </View>
      <View style={styles.tickerText}>
        <View style={styles.symbolRow}>
          {item.logo ? (
            <ImageFast source={{ uri: item.logo }} style={styles.logo} />
          ) : (
            // every symbol gets a picture: its initial on a 10 r2 tile
            // until the provider has a logo for it
            <View style={[styles.logo, styles.logoFallback]}>
              <T fs={7} ff={fonts.semiBold} label={(item.symbol || "?").charAt(0)} />
            </View>
          )}
          <T fs={12} ls={-0.48} ff={fonts.semiBold} label={item.symbol} />
        </View>
        <T fs={12} ls={-0.48} ff={fonts.semiBold} label={item.price} />
        <T
          fs={12}
          ls={-0.48}
          ff={fonts.medium}
          color={color}
          label={item.cap}
        />
      </View>
    </View>
  );
};

/**
 * Figma Search-Posts-Topic-Active (8508:11725, gap 1 on #262626): ticker
 * block (#121212, padding 6 / 12) · "As of" block (#121212, padding 6 / 12)
 * · #1 trending post · Latest Trends (#121212, padding 16 / 12, gap 16).
 */
const PostTab = ({ isActive, topic }) => {
  const headerInset = useScreenHeaderInset();
  const navigation = useNavigation();
  const topicName = topic || TAB_NAMES[0];
  const [trendingPost, setTrendingPost] = useState(null);
  const [latestTrends, setLatestTrends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  // Ticker strip: live Twelve Data feed from the backend (first 12 of the
  // topic, client test feed gated by MARKET_TICKER_ENABLED); the Figma
  // sample figures only while the feed is off / unreachable
  // the last live strip per topic is kept for the session, so reopening
  // Search shows (and opens) the real companies at once instead of the
  // untappable Figma sample while the feed reloads (Dec 2 recording)
  const [liveMarket, setLiveMarket] = useState(() => LIVE_MARKET[topicName] || null);
  // "loading" → skeleton · "live" · "sample" (feed switched off, or still
  // unreachable after the retries) → the Figma sample strip
  const [marketState, setMarketState] = useState(() => (LIVE_MARKET[topicName] ? "live" : "loading"));
  useEffect(() => {
    let alive = true;
    let timer = null;
    let tries = 0;
    let fails = 0;
    setLiveMarket(LIVE_MARKET[topicName] || null);
    setMarketState(LIVE_MARKET[topicName] ? "live" : "loading");
    const failed = () => {
      if (!alive) return;
      if (LIVE_MARKET[topicName]) return;
      if (fails < 3) {
        fails += 1;
        timer = setTimeout(load, 4000 * fails);
      } else setMarketState("sample");
    };
    const load = () => {
      get(`career/market?topic=${encodeURIComponent(topicName)}`)
        .then((res) => {
          const d = res?.data?.data || res?.data;
          if (!alive) return;
          if (d && d.enabled === false) {
            setMarketState("sample");
            return;
          }
          if (!d?.enabled) return failed();
          if (!d.items?.length) failed();
          else setMarketState("live");
          if (Array.isArray(d.items) && d.items.length) {
            setLiveMarket((LIVE_MARKET[topicName] = {
              live: true,
              asOf: d.asOf ? moment(d.asOf).format("D MMM YYYY, HH:mm") : moment().format("D MMM YYYY"),
              source: d.source?.name || "Twelve Data",
              items: d.items.map(liveMarketItem),
            }));
          }
          // the provider's per-minute limit can leave the strip partly filled:
          // ask again shortly so the remaining companies appear
          if (d.partial && tries < 5) {
            tries += 1;
            timer = setTimeout(load, 20000);
          }
        })
        .catch(failed);
    };
    load();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [topicName]);
  const market = liveMarket || marketFor(topicName);

  const fetchTrendingPosts = useCallback(async () => {
    try {
      const response = await get(
        `posts/trending?limit=10&timeRange=30&topic=${topicName}`,
      );
      if (response?.data?.success) {
        const data = response.data.data;
        setTrendingPost(data && data.length > 0 ? data[0] : null);
      }
    } catch (error) {
      console.error("fetchTrendingPosts error", error);
    }
  }, [topicName]);

  const fetchHashtagTrends = useCallback(async () => {
    try {
      const response = await get(
        `hashtag/top?topic=${topicName}&limit=${TRENDS_LIMIT}&today=1`,
      );
      if (response?.data?.success) {
        const hashtags = response.data.data?.hashtags || [];
        setLatestTrends(
          hashtags.slice(0, TRENDS_LIMIT).map((hashtag) => ({
            _id: hashtag._id,
            tag: hashtag.tag,
            posts: Math.max(hashtag.postIds?.length || 0, hashtag.count || 0),
            today: hashtag.today || 0,
            image: hashtag.image || null,
          })),
        );
      } else {
        setLatestTrends([]);
      }
    } catch (error) {
      console.error("fetchHashtagTrends error", error);
      setLatestTrends([]);
    }
  }, [topicName]);

  useEffect(() => {
    if (isActive) {
      setLoading(true);
      Promise.all([fetchTrendingPosts(), fetchHashtagTrends()]).finally(() => {
        setLoading(false);
      });
    }
  }, [isActive, fetchTrendingPosts, fetchHashtagTrends]);

  const author = trendingPost?.author || {};
  const displayName =
    `${author.firstName || ""} ${author.lastName || ""}`.trim() ||
    author.username ||
    "";
  const description = Array.isArray(trendingPost?.description)
    ? trendingPost.description[0]
    : trendingPost?.description || "";

  return (
    <ScreenScrollView
      showsVerticalScrollIndicator={false}
      style={styles.page}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await Promise.all([fetchTrendingPosts(), fetchHashtagTrends()]);
            setRefreshing(false);
          }}
          progressViewOffset={headerInset}
          tintColor="#FFFFFF"
        />
      }
    >
      {/* starts below the floating blurred header */}
      <ScreenHeaderSpacer />
      {/* Figma: header ends at 144, ticker starts at 145 — 1pt #262626 line */}
      <View style={styles.gap} />

      {/* ticker — live feed when enabled on the backend, Figma sample otherwise */}
      <View style={styles.tickerBlock}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tickerBleed}
          contentContainerStyle={styles.tickerRow}
          scrollEnabled={marketState !== "loading"}
        >
          {marketState === "loading" ? <TickerSkeleton /> : null}
          {(marketState === "loading" ? [] : market.items).map((item, i) => (
            <View key={item.symbol} style={styles.tickerCell}>
              {i > 0 && <View style={styles.tickerRule} />}
              {/* a company opens its stock detail (Figma Search-Stock-Detail)
                  — only live items: the Figma sample cards have no data */}
              <TouchableOpacity
                activeOpacity={0.7}
                disabled={!market.live}
                onPress={() =>
                  navigation.navigate("StockDetail", {
                    symbol: item.symbol,
                    logo: item.logo,
                    name: item.name,
                  })
                }
              >
                <TickerItem item={item} />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      </View>
      <View style={styles.gap} />
      {/* "ⓘ As of 18 Nov 2026." · "Source: …" — Regular 10 −3% white 48% */}
      <View style={styles.infoBlock}>
        {marketState === "loading" ? (
          <SkeletonGroup>
            <View style={styles.infoRow}>
              <Bone width={96} height={7} />
              <View style={styles.grow} />
              <Bone width={110} height={7} />
            </View>
          </SkeletonGroup>
        ) : (
        <View style={styles.infoRow}>
          <Icons family={MS} name="info" size={10} color={W48} />
          <T
            fs={10}
            ls={-0.3}
            color={W48}
            label={`As of ${market.asOf}.`}
            containerStyle={styles.grow}
            numberOfLines={1}
          />
          <T
            fs={10}
            ls={-0.3}
            color={W48}
            label={`Source: ${market.source}`}
            textAlign="right"
            containerStyle={styles.grow}
            numberOfLines={1}
          />
        </View>
        )}
      </View>

      <View style={styles.gap} />
      {loading && !trendingPost ? (
        // skeleton in the hero's own layout (caption lines · footer row)
        <SkeletonGroup>
          <View style={styles.hero}>
            <View style={styles.heroText}>
              <Bone width="92%" height={13} />
              <Bone width="84%" height={13} style={styles.boneGap} />
              <Bone width="60%" height={13} style={styles.boneGap} />
            </View>
            <View style={[styles.heroFooter, styles.heroFooterSkeleton]}>
              <Bone width={36} height={36} radius={12} />
              <View style={styles.heroCol}>
                <Bone width={170} height={10} />
                <Bone width={110} height={10} />
              </View>
            </View>
          </View>
        </SkeletonGroup>
      ) : trendingPost ? (
        <AnimatedListItem index={0} delay={1}>
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() =>
              navigation.navigate("CommentScreen", {
                item: trendingPost,
                postData: {
                  displayName,
                  username: author.username,
                  description,
                  likesCount: trendingPost.stats?.upvotes || 0,
                  commentsCount: trendingPost.stats?.comments || 0,
                  repostsCount: trendingPost.stats?.reposts || 0,
                  images: trendingPost.images || [],
                },
              })
            }
          >
            {/* Figma Post-No-Image 375 × 228: image + #121212 64% veil */}
            <ImageFast
              source={
                trendingPost.images?.[0]
                  ? { uri: trendingPost.images[0] }
                  : Images.dotBg
              }
              style={styles.hero}
            >
              <View style={styles.veil} />
              {/* caption: padding 16 / 12, Medium 18 / 120% / −4%, 3 lines */}
              <View style={styles.heroText}>
                {/* caption effects as text styles (bold, italic, …), never the
                    raw markers; the 120% line box is the Figma one */}
                <CustomText
                  fontSize={18}
                  lineHeight={18 * 1.2}
                  letterSpacing={-0.72}
                  fontFamily={fonts.medium}
                  color="#FFFFFF"
                  numberOfLines={3}
                  marginTop={-(18 * 1.2 - 18 * 0.7) / 2}
                >
                  {renderRichText(description, {
                    textStyle: { fontSize: 18, letterSpacing: -0.72, fontFamily: fonts.medium, color: "#FFFFFF" },
                  })}
                </CustomText>
              </View>
            </ImageFast>
            {/* footer 60: gold gradient 0 → 100%, padding 12 — avatar 36 r12
                · 8 · column gap 8 (Medium 14 −4% white 64% · "By" Regular
                14 white 64% + 2 + name SemiBold 14) · `chevron_right` 24 */}
            <View style={styles.heroFooter}>
              {/* the gradient is a background layer: padding on the native
                  gradient view inset and clipped the footer (Nov 20 test) */}
              <LinearGradient
                colors={["#A1937500", "#A19375"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              <ImageFast
                source={
                  author.profile?.avatar
                    ? { uri: author.profile.avatar }
                    : Images.searchPlaceholder
                }
                style={styles.heroAvatar}
              />
              <View style={styles.heroCol}>
                <T
                  fs={14}
                  ls={-0.56}
                  ff={fonts.medium}
                  color={W64}
                  numberOfLines={1}
                  label={`#1 TRENDING IN ${topicName.toUpperCase()}`}
                />
                <T fs={14} ls={-0.56} color={W64} numberOfLines={1}>
                  <Text>{"By "}</Text>
                  <Text
                    style={{ fontFamily: fonts.semiBold, color: "#FFFFFF" }}
                  >
                    {displayName}
                  </Text>
                </T>
              </View>
              <Icons family={MS} name="chevron_right" size={24} color={W64} />
            </View>
          </TouchableOpacity>
        </AnimatedListItem>
      ) : null}
      {trendingPost || loading ? <View style={styles.gap} /> : null}

      <View style={styles.trends}>
        <T fs={16} ls={-0.08} ff={fonts.medium} label="Latest Trends" />
        {loading && latestTrends.length === 0 ? (
          <View>
            {Array.from({ length: TRENDS_LIMIT }).map((_, i) => (
              <SearchCardSkeleton key={`skeleton-${i}`} />
            ))}
          </View>
        ) : latestTrends.length === 0 ? (
          // app empty-state pattern (Jobs / Events / profile tabs):
          // 80 filled icon · 32 BoldItalic title · Medium W48 subtitle
          <View style={styles.empty}>
            <Icons family="MaterialSymbolsRoundedFilled" name="trending_up" size={80} color={W48} />
            <CustomText
              label="No Trends"
              fontSize={32}
              fontFamily={fonts.BoldItalic}
              fontStyle="italic"
              color="#FFFFFF"
              marginTop={12}
              textAlign="center"
            />
            <CustomText
              label={`There are no trends in ${topicName} today.`}
              fontFamily={fonts.medium}
              color={W48}
              textAlign="center"
            />
          </View>
        ) : (
          <View style={styles.trendList}>
            {latestTrends.map((item, index) => (
              <AnimatedListItem key={item._id} index={index} delay={20}>
                {index > 0 && <View style={styles.trendRule} />}
                {/* Figma row 68: 56 r12 picture · 12 · column gap 12 —
                    "#tag" Medium 16 · "12.5K posts" / "128 today" Regular 12
                    white 64% (gap 8) · 8 · `chevron_right` 24 white 64% */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  style={styles.trendRow}
                  onPress={() =>
                    navigation.navigate("PostFilter", { hashtag: item?.tag })
                  }
                >
                  <ImageFast
                    source={item.image ? { uri: item.image } : Images.PostDemo}
                    style={styles.trendImage}
                  />
                  <View style={styles.trendCol}>
                    <T
                      fs={16}
                      ff={fonts.medium}
                      numberOfLines={1}
                      label={`#${item.tag}`}
                    />
                    <View style={styles.trendStats}>
                      <T
                        fs={12}
                        color={W64}
                        label={`${compactCount(item.posts)} posts`}
                      />
                      <T
                        fs={12}
                        color={W64}
                        label={`${compactCount(item.today)} today`}
                      />
                    </View>
                  </View>
                  <Icons
                    family={MS}
                    name="chevron_right"
                    size={24}
                    color={W64}
                  />
                </TouchableOpacity>
              </AnimatedListItem>
            ))}
          </View>
        )}
      </View>
    </ScreenScrollView>
  );
};

export default PostTab;

const styles = StyleSheet.create({
  // #121212 behind the floating header (Figma Header fill); the 1pt
  // #262626 lines between the blocks are drawn as `gap`
  page: { backgroundColor: INK },
  empty: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  gap: { height: 1, backgroundColor: PAGE },
  grow: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center" },
  // vertical padding lives inside the horizontal scroll: a ScrollView clips
  // to its bounds, and the last text line was cut at the bottom
  tickerBlock: { backgroundColor: INK, paddingHorizontal: 12 },
  tickerBleed: { marginHorizontal: -12 },
  tickerRow: { paddingHorizontal: 12, paddingVertical: 6, gap: 8 },
  tickerCell: { flexDirection: "row", gap: 8 },
  tickerRule: { width: 1, height: 34, backgroundColor: W4 },
  tickerItem: { flexDirection: "row", gap: 8, minHeight: 34 },
  tickerRowSk: { flexDirection: "row", gap: 8 },
  selfEnd: { alignSelf: "flex-end" },
  sparkCol: { width: 56, gap: 4, paddingTop: 1 },
  spark: { width: 56, height: 22 },
  sparkLine: { position: "absolute", left: 0, top: 0 },
  tickerText: { gap: 4 },
  symbolRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  logo: { width: 10, height: 10, borderRadius: 2 },
  logoFallback: {
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  infoBlock: {
    backgroundColor: INK,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  hero: { width: "100%", height: 228, backgroundColor: INK },
  veil: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(18, 18, 18, 0.64)",
  },
  heroText: { paddingVertical: 16, paddingHorizontal: 12 },
  heroFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 60,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  boneGap: { marginTop: 9 },
  heroFooterSkeleton: { backgroundColor: "transparent" },
  heroAvatar: { width: 36, height: 36, borderRadius: 12 },
  heroCol: { flex: 1, gap: 8 },
  trends: {
    backgroundColor: INK,
    paddingVertical: 16,
    paddingHorizontal: 12,
    gap: 16,
  },
  trendList: { gap: 0 },
  trendRule: { height: 1, backgroundColor: W4, marginVertical: 4 },
  trendRow: { height: 68, flexDirection: "row", alignItems: "center", gap: 8 },
  trendImage: { width: 56, height: 56, borderRadius: 12, marginRight: 4 },
  trendCol: { flex: 1, gap: 12 },
  trendStats: { gap: 8 },
});
