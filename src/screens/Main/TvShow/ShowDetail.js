import { useNavigation, useRoute } from "@react-navigation/native";
import moment from "moment";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  Pressable,
} from "react-native";
import FastImage from "react-native-fast-image";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import Svg, { Path } from "react-native-svg";

import fonts from "../../../assets/fonts";
import CustomText from "../../../components/CustomText";
import FlagImage from "../../../components/FlagImage";
import FloatingSheet from "../../../components/FloatingSheet";
import GlassBackButton from "../../../components/GlassBackButton";
import { BlurView } from "@react-native-community/blur";
import { EdgeProgressiveBlur } from "../../../components/HeaderProgressiveBlur";
import { PSC_STAR_80 } from "../../../components/PscBrand";
import UserBadge from "../../../components/UserBadge";
import { openPagerTab } from "../../../navigation/TabStack";
import { fetchShow, saveWatchProgress } from "../../../services/showApi";
import { COUNTRIES } from "../../../utils/COUNTRIES";
import { findCurrency, useDisplayMoney } from "../../../utils/currencies";
import { ToastMessage } from "../../../utils/ToastMessage";
import { SheetAction } from "../Home/molecules/RepostModal";
import EpisodeOverlay from "./molecules/EpisodeOverlay";
import { Avatar, ImageLabels, SaveButton } from "./molecules/ShowCards";
import ShowDetailSkeleton from "./molecules/ShowDetailSkeleton";
import useEpisodePurchase from "./molecules/useEpisodePurchase";
import {
  GlassFill,
  Glyph,
  SHOWS,
  baseline,
  capTop,
} from "./molecules/showsLayout";

/**
 * Figma › Shows › "Detail-Page-Episodes" (8855:7378), "Detail-Page-About"
 * (8882:11878), "Detail-Page-More-Like-This" (8882:12512) — client, Dec 3:
 * "make the show detail screen like that". Every value is the inspect value:
 *  · page #121212
 *  · hero 375 × 480: show image + #121212 0 % (64 %) → 64 % (100 %), stroke
 *    1 white 16 % inside, bottom radii 32, pad 24 / 12 / 24 / 12; centred
 *    column at the bottom: rank / views pills (28, gap 6) · 12 · production
 *    line (24) · 12 · title SemiBold 40 −8 % · 16 · chips row (16, gap 4)
 *  · body: white 4 %, top radii 32, pad 6 / 6 / 34 / 6, gap 4 — creator row
 *    52 (r32 #121212 pad 6, avatar 40, SemiBold 16 + badge 16) · Watch Now /
 *    Get PSC+ (48, gap 8) · tab bar 48 (#121212 r100 pad 8 gap 4, three
 *    113 × 32 tabs) · the tab's blocks (#121212 r24)
 *  · header 144: pad 52 / 12 / 52 / 12 — back 40 · title SemiBold 20 −4 %
 *    centred · more 40; gold #A19375 0 → 100 % at 32 % + progressive blur.
 * Owner (8839:5432): Edit Show / Manage instead of Watch Now / Get PSC+.
 * Owner without episodes (8845:11487): "Welcome to PSC for Creators!".
 */
const MS = "MaterialSymbolsRounded";
const MSF = "MaterialSymbolsRoundedFilled";
const W64 = SHOWS.white64;
const W48 = SHOWS.white48;
const BLUE = "#007BFF";
const CHROME = [
  "#F4F4F6",
  "#9A9AA2",
  "#E6E6EA",
  "#55555C",
  "#D2D2D8",
  "#6E6E76",
  "#F4F4F6",
];
const TABS = ["Episodes", "About", "More Like This"];
const SORTS = ["Most recent", "Oldest"];

/** a Figma text layer with vertical trim (box = cap height → baseline) */
const T = ({
  fs,
  ls = 0,
  ff = fonts.medium,
  color = SHOWS.white,
  style,
  ...rest
}) => (
  <CustomText
    fontSize={fs}
    letterSpacing={ls}
    fontFamily={ff}
    color={color}
    marginTop={capTop(fs)}
    marginBottom={baseline(fs)}
    containerStyle={style}
    {...rest}
  />
);

const priceLabel = (price) => {
  const amount = Number(price?.amount) || 0;
  if (amount <= 0) return "";
  const cur = findCurrency(price?.currency);
  return `${cur?.symbol || "$"}${amount.toFixed(2)}`;
};
const duration = (seconds) => {
  const s = Math.round(Number(seconds) || 0);
  if (!s) return "";
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h} hr${m ? ` ${m} min` : ""}` : `${Math.max(m, 1)} min`;
};
const compact = (n) =>
  n >= 1000000
    ? `${(n / 1000000).toFixed(1).replace(/\.0$/, "")}M`
    : n >= 1000
    ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`
    : String(n || 0);
const country = (value) => {
  const v = String(value || "").trim();
  if (!v) return null;
  const hit = /^[A-Za-z]{2}$/.test(v)
    ? COUNTRIES.find((c) => c.code?.toUpperCase() === v.toUpperCase())
    : COUNTRIES.find((c) => c.name?.toLowerCase() === v.toLowerCase());
  return { code: hit?.code || (v.length === 2 ? v : ""), name: hit?.name || v };
};

/* Figma "Subtract" 18 × 16 (4K) — not a Material Symbol */
const FOUR_K =
  "M14 0C16.2091 0 18 1.79086 18 4V12C18 14.2091 16.2091 16 14 16H4C1.79086 16 0 14.2091 0 12V4C0 1.79086 1.79086 0 4 0H14ZM6.67871 4.5L3.5 9.0498V10.1191H6.90234V11.5H8.26367V10.1191H9.11914V8.93359H8.26367V4.5H6.67871ZM9.12109 4.71387V11.5H10.4814V8.47656L12.9512 11.5H14.6719L11.7939 8.07812L14.5947 4.71387H12.9512L10.4814 7.75684V4.71387H9.12109ZM6.99023 8.93359H4.99707L6.99023 5.95801V8.93359Z";

/* ───────────────────────────── pieces ───────────────────────────── */

/** Figma "fill + background blur" with no tint of its own (the app's GlassFill
 *  adds a dark tint, which read as solid grey over the hero image) */
const Frost = ({ fill, blur, radius }) => (
  <View
    pointerEvents="none"
    style={[
      StyleSheet.absoluteFill,
      { borderRadius: radius, overflow: "hidden" },
    ]}
  >
    <BlurView
      style={StyleSheet.absoluteFill}
      blurType="light"
      blurAmount={blur}
      tintFree
      overlayColor="transparent"
    />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: fill }]} />
  </View>
);

/** 28 pill: pad 2.625 / 10.5 / 2.625 / 8.75, gap 1.75, white 16 % + blur 28, icon 12, SemiBold 12 −2 % */
const HeroPill = ({ icon, label }) => (
  <View style={styles.heroPill}>
    <Frost fill={SHOWS.white16} blur={28} radius={87.5} />
    <Glyph family={MSF} name={icon} size={12} color={SHOWS.white} />
    <T fs={12} ls={-0.24} ff={fonts.semiBold} label={label} />
  </View>
);

/** 16 chip: pad 0 / 4, r4 — white 16 % (+ blur); the age chip white 4 % + stroke 1 white 16 % */
const HeroChip = ({ label, outlined }) => (
  <View style={[styles.heroChip, outlined && styles.heroChipOutline]}>
    <Frost
      fill={outlined ? SHOWS.white04 : SHOWS.white16}
      blur={16}
      radius={4}
    />
    <T fs={10} ff={fonts.semiBold} color={W64} label={label} />
  </View>
);

const Dot3 = () => <View style={styles.dot3} />;

/** NEW · TOPIC · S1, E1 · 1 hr 44 min (or ◷ 44 min left) */
const MetaRow = ({ episode, topic }) => {
  const prog = episode?.watchProgress;
  const left =
    prog &&
    prog.durationSeconds &&
    prog.positionSeconds < prog.durationSeconds - 5
      ? Math.max(
          1,
          Math.round((prog.durationSeconds - prog.positionSeconds) / 60)
        )
      : 0;
  const parts = [
    topic ? { t: String(topic).toUpperCase(), ls: -0.05 } : null,
    episode
      ? { t: `S${episode.seasonNumber}, E${episode.episodeNumber}`, ls: -0.4 }
      : null,
    left
      ? { t: `${left} min left`, ls: -0.4, icon: "schedule" }
      : duration(episode?.durationSeconds)
      ? { t: duration(episode.durationSeconds), ls: -0.4 }
      : null,
  ].filter(Boolean);
  return (
    <View style={styles.metaRow}>
      {episode?.isNew ? (
        <View style={styles.newTag}>
          <T
            fs={10}
            ls={-0.05}
            ff={fonts.semiBoldItalic}
            fontStyle="italic"
            color={SHOWS.green}
            label="NEW"
          />
        </View>
      ) : null}
      {parts.map((p, i) => (
        <View key={i} style={styles.metaItem}>
          {i > 0 || episode?.isNew ? <Dot3 /> : null}
          {p.icon ? (
            <Glyph family={MSF} name={p.icon} size={10} color={W64} />
          ) : null}
          <T
            fs={10}
            ls={p.ls}
            ff={fonts.semiBold}
            color={W64}
            label={p.t}
            numberOfLines={1}
          />
        </View>
      ))}
    </View>
  );
};

/** All Episodes card (component 7987:6357) inside its own #121212 r24 block (pad 12 / 12 / 16 / 12) */
const EpisodeBlock = ({ show, episode, match, onPlay }) => {
  const money = useDisplayMoney();
  // Settings › Preferred Currency: shown in the user's currency
  const price =
    Number(episode?.price?.amount) > 0
      ? money(episode.price.amount, episode.price.currency)
      : priceLabel(episode?.price);
  return (
    <View style={styles.episodeBlock}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={onPlay}
        style={styles.epImage}
      >
        {episode?.cover || show?.coverImage ? (
          <FastImage
            source={{ uri: episode?.cover || show?.coverImage }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View style={styles.epImageTop}>
          <Avatar
            uri={show?.userId?.profile?.avatar}
            color={show?.userId?.profile?.profileColor}
            size={20}
          />
          <SaveButton show={show} />
        </View>
        <View style={styles.epImageBottom}>
          <View style={styles.grow}>
            <ImageLabels discount={show?.discountPercent} />
          </View>
          {price && !episode?.isPurchased ? (
            <View style={styles.pricePill}>
              <T fs={12} ff={fonts.semiBold} label={price} />
            </View>
          ) : null}
        </View>
      </TouchableOpacity>
      <View style={styles.textBlock}>
        <MetaRow episode={episode} topic={show?.topic} />
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={onPlay}
          style={styles.titleRow}
        >
          {!episode?.watchProgress ? <View style={styles.unseen} /> : null}
          <T
            fs={16}
            ls={-0.16}
            label={episode?.title}
            numberOfLines={1}
            style={styles.shrink}
          />
        </TouchableOpacity>
        {episode?.synopsis ? (
          <T fs={12} color={W64} label={episode.synopsis} numberOfLines={3} />
        ) : null}
        {match ? (
          <View style={styles.match}>
            <T
              fs={12}
              ls={-0.06}
              ff={fonts.semiBold}
              color={SHOWS.green}
              label={`${match}% MATCH`}
            />
          </View>
        ) : null}
        {episode?.watchedBy ? (
          <View style={styles.watchedRow}>
            <Avatar
              uri={episode.watchedBy.avatar}
              color={episode.watchedBy.profileColor}
              size={12}
            />
            <CustomText
              fontSize={12}
              fontFamily={fonts.regular}
              letterSpacing={-0.06}
              color={W64}
              numberOfLines={1}
              marginTop={capTop(12)}
              marginBottom={baseline(12)}
              containerStyle={styles.shrink}
            >
              {"Watched by "}
              <Text style={styles.watchedName}>{episode.watchedBy.name}</Text>
              {episode.watchedBy.others > 0
                ? ` & ${episode.watchedBy.others} other${
                    episode.watchedBy.others > 1 ? "s" : ""
                  }`
                : ""}
            </CustomText>
          </View>
        ) : null}
      </View>
    </View>
  );
};

/** 32 dropdown (Season 1 ▾ / Most recent ▾): white 8 % + blur 32, pad 8 / 8 / 8 / 10, gap 4 */
const DropChip = ({ label, onPress }) => (
  <TouchableOpacity
    activeOpacity={0.7}
    onPress={onPress}
    style={styles.dropChip}
  >
    <GlassFill fill={SHOWS.white08} />
    <T fs={14} label={label} />
    <Glyph family={MS} name="keyboard_arrow_down" size={12} color={W64} />
  </TouchableOpacity>
);

/** About blocks (8882:11984 …): r24 #121212 pad 12 — icon 20 @64 % · 6 · SemiBold 16 · chevron 24 @64 % */
const Collapsible = ({ icon, title, gap = 12, children }) => {
  const [open, setOpen] = useState(true);
  return (
    <View style={[styles.aboutBlock, { gap }]}>
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setOpen((v) => !v)}
        style={styles.aboutHead}
      >
        <View style={styles.aboutTitle}>
          <Glyph family={MSF} name={icon} size={20} color={W64} />
          <T fs={16} ff={fonts.semiBold} label={title} />
        </View>
        <Glyph
          family={MS}
          name={open ? "keyboard_arrow_down" : "chevron_right"}
          size={24}
          color={W64}
        />
      </TouchableOpacity>
      {open ? children : null}
    </View>
  );
};

const DetailRow = ({ label, value, flag }) => (
  <View style={styles.detailRow}>
    <T fs={14} label={label} />
    <View style={styles.detailValue}>
      {flag ? <FlagImage code={flag} size={12} /> : null}
      <T
        fs={14}
        ff={fonts.regular}
        label={value}
        numberOfLines={1}
        style={styles.shrink}
      />
    </View>
  </View>
);

/* ────────────────────────────── screen ────────────────────────────── */

const ShowDetail = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();
  const userData = useSelector((s) => s.users.userData);
  const showId = route.params?.showId;
  const { buy } = useEpisodePurchase();

  const [show, setShow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState(TABS[0]);
  const [season, setSeason] = useState(null);
  const [sort, setSort] = useState(SORTS[0]);
  const [sheet, setSheet] = useState(null);
  const [player, setPlayer] = useState(null);

  const load = useCallback(
    async ({ silent } = {}) => {
      if (!showId) return;
      if (!silent) setLoading(true);
      setFailed(false);
      try {
        const res = await fetchShow(showId);
        const data = res?.data?.data;
        if (data) setShow(data);
        else setFailed(true);
      } catch (e) {
        setFailed(true);
        ToastMessage(e?.message || "Could not load this show", "error");
      } finally {
        setLoading(false);
      }
    },
    [showId]
  );
  useEffect(() => {
    load();
  }, [load]);

  const episodes = useMemo(
    () =>
      [...(show?.episodes || [])].sort(
        (a, b) =>
          a.seasonNumber - b.seasonNumber || a.episodeNumber - b.episodeNumber
      ),
    [show?.episodes]
  );
  const seasons = useMemo(
    () => [...new Set(episodes.map((e) => e.seasonNumber))],
    [episodes]
  );
  const currentSeason = season ?? seasons[0] ?? 1;
  const listed = useMemo(() => {
    const list = episodes.filter((e) => e.seasonNumber === currentSeason);
    return sort === SORTS[0] ? [...list].reverse() : list;
  }, [episodes, currentSeason, sort]);
  const latest = episodes.length ? episodes[episodes.length - 1] : null;
  const creator =
    show?.userId && typeof show.userId === "object" ? show.userId : null;
  const isOwner =
    !!show?.isOwner || (!!creator?._id && creator._id === userData?._id);
  const isPremium = ["premium", "premiumPlus"].includes(userData?.accountType);
  const startIndex = useMemo(() => {
    const id = show?.continueWatching?.episodeId
      ? String(show.continueWatching.episodeId)
      : null;
    const i = id ? episodes.findIndex((e) => String(e._id) === id) : -1;
    return i >= 0 ? i : 0;
  }, [episodes, show?.continueWatching?.episodeId]);

  const play = (episode) => {
    const index = episode
      ? episodes.findIndex((e) => e._id === episode._id)
      : startIndex;
    const ep = episodes[index];
    if (!ep) return;
    if (!ep.canWatch && !isOwner && ep.lockReason === "purchase") {
      buy(show._id, ep._id).then(
        (ok) =>
          ok &&
          load({ silent: true }).then(() =>
            setPlayer({ startIndex: index, origin: null })
          )
      );
      return;
    }
    setPlayer({ startIndex: index, origin: null });
  };

  const openUser = (id) => {
    if (!id) return;
    if (id === userData?._id) {
      navigation.goBack();
      openPagerTab("Profile");
      return;
    }
    navigation.navigate("UserProfile", { userId: id });
  };

  // Get PSC+ (Figma 8855:7378): viewers without a subscription only — hidden
  // for Premium / Premium+ members and on the creator's own show (owner frame
  // 8839:5432 has Edit Show / Manage instead)
  const pscPlusButton =
    !isOwner && !isPremium ? (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => navigation.navigate("Plans")}
      >
        {/* stroke 2 inside: the Figma Liquid Metal shader → chrome rim */}
        <View style={styles.chromeRim}>
          <LinearGradient
            colors={CHROME}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.chromeInner}>
            <T fs={17.14} label="Get PSC+" />
            {show?.pscPlus?.episodes ? (
              <T
                fs={12}
                ls={-0.48}
                color={W64}
                label={`Grant access to +${show.pscPlus.episodes.toLocaleString(
                  "en-US"
                )} classes${
                  show.pscPlus.price ? ` for only ${show.pscPlus.price}/mo` : ""
                }`}
                numberOfLines={1}
              />
            ) : null}
          </View>
        </View>
      </TouchableOpacity>
    ) : null;

  const headerH = insets.top + 100; // Figma 144: status 44 + pad 8 + 40 + 52

  const Header = (
    <View
      style={[styles.header, { height: headerH, paddingTop: insets.top + 8 }]}
      pointerEvents="box-none"
    >
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* Figma 8855:7613: progressive background blur, no tint, under gold
            #A19375 100 % → 0 %, paint opacity 1 % (top → bottom) */}
        <EdgeProgressiveBlur
          edge="top"
          fillAlpha={0}
          tintMode="ramp"
          overhang={0}
        />
        <LinearGradient
          colors={["rgba(161, 147, 117, 0.01)", "rgba(161, 147, 117, 0)"]}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={styles.headerRow}>
        <GlassBackButton onPress={() => navigation.goBack()} />
        <T
          fs={20}
          ls={-0.8}
          ff={fonts.semiBold}
          label={show?.showName || ""}
          numberOfLines={1}
          textAlign="center"
          style={styles.headerTitle}
        />
        <GlassBackButton
          icon="more_vert"
          iconSize={20}
          onPress={() => setSheet("more")}
          accessibilityLabel="More options"
        />
      </View>
    </View>
  );

  if (!show && loading) {
    return (
      <View style={styles.page}>
        <ShowDetailSkeleton />
        {Header}
      </View>
    );
  }
  if (!show && failed) {
    return (
      <View style={[styles.page, styles.center]}>
        <T fs={16} label="This show isn't available" />
        <T
          fs={14}
          color={SHOWS.gold}
          label="Try again"
          onPress={() => load()}
          style={{ marginTop: 16 }}
        />
        {Header}
      </View>
    );
  }

  /* owner, no episode yet (Figma 8845:11487) */
  if (isOwner && !episodes.length) {
    const Step = ({ title, body, cta, onPress, link }) => (
      <View style={styles.stepBlock}>
        <T fs={16} ls={-0.16} label={title} />
        <T fs={12} ls={-0.24} color={W64} label={body} />
        {cta ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onPress}
            style={styles.stepButton}
          >
            <T fs={14} ls={-0.28} color={SHOWS.section} label={cta} />
          </TouchableOpacity>
        ) : null}
        {link ? (
          <T
            fs={12}
            ls={-0.24}
            color={W64}
            label={link}
            onPress={onPress}
            textDecorationLine="underline"
          />
        ) : null}
      </View>
    );
    return (
      <View style={[styles.page, { backgroundColor: SHOWS.page }]}>
        <ScrollView
          contentContainerStyle={{
            paddingTop: insets.top + 60,
            paddingBottom: 8,
            gap: 1,
          }}
          showsVerticalScrollIndicator={false}
        >
          <Step
            title="Create Your First Episode"
            body="Tip: Bring your ideas to life. Start with a full episode or introduce your upcoming show with a short trailer."
            cta="Create Episode"
            onPress={() => navigation.navigate("CreateEpisode", { show })}
          />
          <Step
            title="Customize Your Show"
            body="Give your show its own identity with a distinctive title, cover artwork and description. You can refine these details at any time."
            cta="Set Up Show"
            onPress={() =>
              navigation.navigate("SelectShow", { selectedId: show._id })
            }
          />
          <Step
            title="Monetized Your Content"
            body="Discover how to generate revenue from your content and choose the monetization options that suit your goals."
            link="Explore monetization"
            onPress={() => navigation.navigate("Monetization")}
          />
          <Step
            title="Grow Your Audience !"
            body="Share your show, connect with your audience and track your performance as your content gains visibility."
          />
        </ScrollView>
        <View
          style={[
            styles.creatorHeader,
            { height: insets.top + 60, paddingTop: insets.top + 12 },
          ]}
        >
          <LinearGradient
            colors={[
              "rgba(117, 12, 115, 1)",
              "rgba(18, 18, 18, 0.64)",
              "rgba(18, 18, 18, 0.64)",
            ]}
            locations={[0, 0.48, 1]}
            style={StyleSheet.absoluteFill}
          />
          <GlassBackButton onPress={() => navigation.goBack()} />
          <View style={styles.creatorTitles}>
            <T
              fs={20}
              ls={-0.1}
              ff={fonts.semiBold}
              label="Welcome to PSC for Creators!"
              numberOfLines={1}
            />
            <T
              fs={14}
              ls={-0.28}
              color={W64}
              label="Your Journey As A Creator Starts Here."
              numberOfLines={1}
            />
          </View>
        </View>
      </View>
    );
  }

  const year = show?.createdAt ? moment(show.createdAt).format("YYYY") : "";
  const genres = (show?.genres?.length ? show.genres : [show?.topic]).filter(
    Boolean
  );
  const age = latest?.ageRating;
  const origin = country(show?.origin);
  const cardW = (W - 12 - 24 - 7) / 2; // grid 339 = 2 × 166 + 7

  return (
    <View style={styles.page}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
      >
        {/* hero 8855:7379 */}
        <View style={styles.hero}>
          {show?.coverImage || latest?.cover ? (
            <FastImage
              source={{ uri: show.coverImage || latest?.cover }}
              style={StyleSheet.absoluteFill}
            />
          ) : null}
          <LinearGradient
            colors={["rgba(18, 18, 18, 0)", "rgba(18, 18, 18, 0.64)"]}
            locations={[0.64, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroStroke} pointerEvents="none" />
          <View style={styles.heroContent}>
            <View style={styles.heroCol}>
              {show?.rank || show?.stats?.views ? (
                <View style={styles.heroPills}>
                  {show?.rank ? (
                    <HeroPill icon="emoji_events" label={`#${show.rank}`} />
                  ) : null}
                  {show?.stats?.views ? (
                    <HeroPill
                      icon="visibility"
                      label={compact(show.stats.views)}
                    />
                  ) : null}
                </View>
              ) : null}
              <View style={styles.production}>
                {show?.worldLogo ? (
                  <FastImage
                    source={{ uri: show.worldLogo }}
                    style={styles.worldLogo}
                    resizeMode="contain"
                  />
                ) : (
                  <Svg width={24} height={24} viewBox="0 0 80 80">
                    <Path d={PSC_STAR_80} fill={SHOWS.gold} />
                  </Svg>
                )}
                <T
                  fs={14}
                  ls={-0.28}
                  ff={fonts.semiBoldItalic}
                  fontStyle="italic"
                  label={`A ${(creator
                    ? `${creator.firstName || ""} ${
                        creator.lastName || ""
                      }`.trim() ||
                      creator.username ||
                      "PSC"
                    : "PSC"
                  ).toUpperCase()} PRODUCTION`}
                  numberOfLines={1}
                />
              </View>
              {/* −8 % tracking: iOS sizes a shrink-wrapped Text without the last
                  glyph's overhang and clipped it ("Lupine" lost its e). The
                  line now spans the hero width (centred), so nothing clips. */}
              <T
                fs={40}
                ls={-3.2}
                ff={fonts.semiBold}
                label={show?.showName}
                numberOfLines={2}
                textAlign="center"
                style={styles.heroTitle}
              />
            </View>
            <View style={styles.heroChips}>
              {/* Figma's 4K mark only when the episode is flagged as 4K (no quality data yet) */}
              {latest?.is4k ? (
                <Svg width={18} height={16} viewBox="0 0 18 16">
                  <Path d={FOUR_K} fill={W64} fillRule="evenodd" />
                </Svg>
              ) : null}
              {age ? <HeroChip outlined label={`+${age}`} /> : null}
              {year ? <HeroChip label={year} /> : null}
              {seasons.length ? (
                <HeroChip
                  label={`${seasons.length} SEASON${
                    seasons.length > 1 ? "S" : ""
                  }`}
                />
              ) : null}
              {genres.slice(0, 3).map((g) => (
                <HeroChip key={g} label={String(g).toUpperCase()} />
              ))}
            </View>
          </View>
        </View>

        {/* body 8855:7415 */}
        <View style={styles.body}>
          {creator ? (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => openUser(creator._id)}
              style={styles.creatorRow}
            >
              <Avatar
                uri={creator.profile?.avatar}
                color={creator.profile?.profileColor}
                size={40}
              />
              <View style={styles.creatorName}>
                <T
                  fs={16}
                  ff={fonts.semiBold}
                  label={
                    `${creator.firstName || ""} ${
                      creator.lastName || ""
                    }`.trim() || creator.username
                  }
                  numberOfLines={1}
                  style={styles.shrink}
                />
                <UserBadge user={creator} size={16} showUnverified={false} />
              </View>
            </TouchableOpacity>
          ) : null}

          {isOwner ? (
            <View style={styles.buttons}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() =>
                  navigation.navigate("SelectShow", { selectedId: show._id })
                }
                style={styles.bigButton}
              >
                <GlassFill fill={SHOWS.white04} />
                <T fs={17.14} label="Edit Show" />
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => navigation.navigate("CreateEpisode", { show })}
                style={[styles.bigButton, styles.outline]}
              >
                <T fs={17.14} label="Manage" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.buttons}>
              {episodes.length ? (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => play()}
                  style={[styles.bigButton, styles.white]}
                >
                  <T fs={17.14} color={SHOWS.section} label="Watch Now" />
                </TouchableOpacity>
              ) : null}
              {pscPlusButton}
            </View>
          )}

          {/* tab bar 8855:7430 */}
          <View style={styles.tabBar}>
            {TABS.map((t) => {
              const on = tab === t;
              return (
                // Pressable, not TouchableOpacity: on Fabric the press fade
                // stayed at 0.8 when the tab turned active in the same tap, so
                // the white pill read grey ("More Like This", Dec 3)
                <Pressable
                  key={t}
                  onPress={() => setTab(t)}
                  style={({ pressed }) => [
                    styles.tab,
                    on ? styles.tabOn : styles.tabOff,
                    pressed && !on ? styles.tabPressed : null,
                  ]}
                >
                  <T
                    fs={14}
                    color={on ? SHOWS.section : W64}
                    label={t}
                    numberOfLines={1}
                  />
                </Pressable>
              );
            })}
          </View>

          {tab === "Episodes" ? (
            <>
              <View style={styles.allBlock}>
                <View style={styles.countRow}>
                  <T
                    fs={24}
                    ls={-0.48}
                    ff={fonts.semiBold}
                    label="All Episodes"
                  />
                  <T
                    fs={24}
                    ls={-0.48}
                    ff={fonts.semiBold}
                    color={W64}
                    label={String(listed.length)}
                  />
                </View>
                <View style={styles.dropRow}>
                  <DropChip
                    label={`Season ${currentSeason}`}
                    onPress={() => setSheet("season")}
                  />
                  <DropChip label={sort} onPress={() => setSheet("sort")} />
                </View>
              </View>
              {listed.map((ep) => (
                <EpisodeBlock
                  key={ep._id}
                  show={show}
                  episode={ep}
                  match={show?.match}
                  onPlay={() => play(ep)}
                />
              ))}
            </>
          ) : null}

          {tab === "About" ? (
            <>
              {/* 8882:12500 */}
              <View style={styles.crossBlock}>
                <T
                  fs={16}
                  ff={fonts.semiBold}
                  label="Available In Cross-Play"
                />
                <View style={styles.crossRow}>
                  {[
                    { icon: "smartphone", label: "SMARTPHONES" },
                    { icon: "tablet", label: "TABLETS" },
                  ].map((d) => (
                    <View key={d.label} style={styles.crossCard}>
                      <Glyph
                        family={MS}
                        name={d.icon}
                        size={24}
                        color={SHOWS.white}
                      />
                      <T fs={12} ls={-0.24} color={W48} label={d.label} />
                    </View>
                  ))}
                </View>
              </View>
              {show?.synopsis ? (
                <Collapsible icon="article" title="Synopsis">
                  <T fs={14} color={W64} label={show.synopsis} />
                </Collapsible>
              ) : null}
              {show?.participants?.length ? (
                <Collapsible icon="groups" title="Cast" gap={20}>
                  <FlatList
                    horizontal
                    data={show.participants}
                    keyExtractor={(p) => String(p._id)}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.castList}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => openUser(item._id)}
                        style={styles.castItem}
                      >
                        <Avatar
                          uri={item.avatar}
                          color={item.profileColor}
                          size={102}
                        />
                        <View style={styles.castText}>
                          <T
                            fs={12}
                            ls={-0.24}
                            label={item.name}
                            numberOfLines={1}
                            textAlign="center"
                          />
                          <View style={styles.castCount}>
                            <Glyph
                              family={MSF}
                              name="person"
                              size={12}
                              color={W64}
                            />
                            <T
                              fs={12}
                              ls={-0.24}
                              color={W64}
                              label={compact(item.followers)}
                            />
                          </View>
                        </View>
                      </TouchableOpacity>
                    )}
                  />
                </Collapsible>
              ) : null}
              <Collapsible icon="document_scanner" title="Details">
                <View style={styles.detailsCard}>
                  {[
                    origin
                      ? {
                          label: "Origin",
                          value: origin.name,
                          flag: origin.code,
                        }
                      : null,
                    show?.topic
                      ? { label: "Category", value: show.topic }
                      : null,
                    age ? { label: "Age Rating", value: `+${age}` } : null,
                    show?.createdAt
                      ? {
                          label: "Release Date",
                          value: moment(show.createdAt).format("MMM D, YYYY"),
                        }
                      : null,
                  ]
                    .filter(Boolean)
                    .map((r, i) => (
                      <View key={r.label} style={styles.detailsGap}>
                        {i > 0 ? <View style={styles.detailSep} /> : null}
                        <DetailRow {...r} />
                      </View>
                    ))}
                </View>
              </Collapsible>
            </>
          ) : null}

          {tab === "More Like This" ? (
            <View style={styles.similarBlock}>
              <T
                fs={20}
                ls={-0.4}
                ff={fonts.BoldItalic}
                fontStyle="italic"
                label="SIMILAR SHOWS"
              />
              {show?.similar?.length ? (
                <View style={styles.grid}>
                  {show.similar.map((s) => (
                    <TouchableOpacity
                      key={s._id}
                      activeOpacity={0.9}
                      onPress={() =>
                        navigation.push("ShowDetail", { showId: s._id })
                      }
                      style={[styles.poster, { width: cardW }]}
                    >
                      {s.cover ? (
                        <FastImage
                          source={{ uri: s.cover }}
                          style={StyleSheet.absoluteFill}
                        />
                      ) : null}
                      <View style={styles.posterTop}>
                        <HeroPill icon="visibility" label={compact(s.views)} />
                      </View>
                      {s.worldLogo ? (
                        <FastImage
                          source={{ uri: s.worldLogo }}
                          style={styles.posterLogo}
                          resizeMode="contain"
                        />
                      ) : (
                        <T
                          fs={20}
                          ff={fonts.semiBold}
                          label={s.showName}
                          numberOfLines={2}
                          textAlign="center"
                        />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <T fs={14} color={W48} label="No similar shows yet." />
              )}
            </View>
          ) : null}
        </View>
      </ScrollView>
      {Header}

      <FloatingSheet
        visible={sheet === "season"}
        onDismiss={() => setSheet(null)}
        title="Season"
        titleSize="sm"
      >
        <View style={styles.sheetRow}>
          {seasons.map((n) => (
            <SheetAction
              key={n}
              icon={n === currentSeason ? "check_circle" : "movie"}
              label={`Season ${n}`}
              onPress={() => {
                setSeason(n);
                setSheet(null);
              }}
            />
          ))}
        </View>
      </FloatingSheet>
      <FloatingSheet
        visible={sheet === "sort"}
        onDismiss={() => setSheet(null)}
        title="Sort By"
        titleSize="sm"
      >
        <View style={styles.sheetRow}>
          {SORTS.map((s) => (
            <SheetAction
              key={s}
              icon={
                s === sort
                  ? "check_circle"
                  : s === SORTS[0]
                  ? "arrow_downward"
                  : "arrow_upward"
              }
              label={s}
              onPress={() => {
                setSort(s);
                setSheet(null);
              }}
            />
          ))}
        </View>
      </FloatingSheet>
      <FloatingSheet
        visible={sheet === "more"}
        onDismiss={() => setSheet(null)}
        title={show?.showName || "Show"}
        titleSize="sm"
      >
        <View style={styles.sheetRow}>
          <SheetAction
            icon="check_circle"
            label="Mark Watched"
            onPress={async () => {
              setSheet(null);
              if (!latest) return;
              try {
                const d = Math.max(1, Math.round(latest.durationSeconds || 1));
                await saveWatchProgress({
                  showId: show._id,
                  episodeId: latest._id,
                  positionSeconds: d,
                  durationSeconds: d,
                });
                ToastMessage("Marked as watched", "success");
                load({ silent: true });
              } catch (e) {
                ToastMessage(
                  e?.message || "Could not update this show",
                  "error"
                );
              }
            }}
          />
          {creator ? (
            <SheetAction
              icon="person"
              label="View Creator"
              onPress={() => {
                setSheet(null);
                openUser(creator._id);
              }}
            />
          ) : null}
        </View>
      </FloatingSheet>

      {player ? (
        <EpisodeOverlay
          episodes={episodes}
          startIndex={player.startIndex}
          origin={player.origin}
          show={show}
          initialThumbnailUri={
            episodes[player.startIndex]?.cover || show?.coverImage
          }
          onClose={() => {
            setPlayer(null);
            load({ silent: true });
          }}
          onEpisodeUnlocked={() => load({ silent: true })}
        />
      ) : null}
    </View>
  );
};

export default ShowDetail;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: SHOWS.section },
  center: { alignItems: "center", justifyContent: "center" },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  scroll: { paddingBottom: 0 },
  // header 144
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
  },
  headerRow: { height: 40, flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { flex: 1 },
  // hero 480
  hero: {
    height: 480,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: "hidden",
    backgroundColor: SHOWS.white08,
    justifyContent: "flex-end",
    paddingTop: 24,
    paddingBottom: 24,
    paddingHorizontal: 12,
  },
  heroStroke: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 1,
    borderColor: SHOWS.white16,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  heroContent: { alignItems: "center", gap: 16 },
  heroCol: { alignSelf: "stretch", alignItems: "center", gap: 12 },
  heroPills: { flexDirection: "row", gap: 6 },
  heroPill: {
    height: 28,
    paddingTop: 2.625,
    paddingBottom: 2.625,
    paddingLeft: 8.75,
    paddingRight: 10.5,
    borderRadius: 87.5,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    gap: 1.75,
  },
  heroTitle: { alignSelf: "stretch", paddingHorizontal: 8 },
  production: {
    height: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  worldLogo: { width: 24, height: 24 },
  heroChips: { height: 16, flexDirection: "row", alignItems: "center", gap: 4 },
  heroChip: {
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 4,
    overflow: "hidden",
    justifyContent: "center",
  },
  heroChipOutline: { borderWidth: 1, borderColor: SHOWS.white16 },
  // body
  body: {
    backgroundColor: SHOWS.white04,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 6,
    paddingHorizontal: 6,
    paddingBottom: 34,
    gap: 4,
  },
  creatorRow: {
    height: 52,
    borderRadius: 32,
    backgroundColor: SHOWS.section,
    padding: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  creatorName: { flex: 1, flexDirection: "row", alignItems: "center", gap: 2 },
  buttons: { gap: 8 },
  bigButton: {
    height: 48,
    borderRadius: 100,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  white: { backgroundColor: SHOWS.white },
  outline: { borderWidth: 1, borderColor: SHOWS.white04 },
  chromeRim: { height: 48, borderRadius: 100, overflow: "hidden", padding: 2 },
  chromeInner: {
    flex: 1,
    borderRadius: 100,
    backgroundColor: SHOWS.section,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  tabBar: {
    height: 48,
    borderRadius: 100,
    backgroundColor: SHOWS.section,
    padding: 8,
    flexDirection: "row",
    gap: 4,
  },
  // Figma 113 × 32 tabs (pad 0 / 12 — "More Like This" overflows its padding)
  tab: {
    flex: 1,
    height: 32,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  tabOn: { backgroundColor: SHOWS.white },
  tabOff: { backgroundColor: SHOWS.white04 },
  tabPressed: { opacity: 0.8 },
  // Episodes
  allBlock: {
    borderRadius: 24,
    backgroundColor: SHOWS.section,
    padding: 12,
    gap: 12,
  },
  countRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  dropRow: { flexDirection: "row", justifyContent: "space-between", gap: 2 },
  dropChip: {
    height: 32,
    paddingLeft: 10,
    paddingRight: 8,
    borderRadius: 100,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  episodeBlock: {
    borderRadius: 24,
    backgroundColor: SHOWS.section,
    paddingTop: 12,
    paddingHorizontal: 12,
    paddingBottom: 16,
    gap: 8,
  },
  epImage: {
    height: 197,
    borderRadius: 12,
    overflow: "hidden",
    padding: 8,
    backgroundColor: SHOWS.white08,
    justifyContent: "space-between",
  },
  epImageTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  epImageBottom: { flexDirection: "row", alignItems: "center" },
  pricePill: {
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 6,
    backgroundColor: SHOWS.green,
    justifyContent: "center",
  },
  textBlock: { gap: 8 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 12,
    overflow: "hidden",
  },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  newTag: {
    height: 12,
    paddingHorizontal: 3,
    borderRadius: 2,
    backgroundColor: SHOWS.greenSoft,
    justifyContent: "center",
  },
  dot3: {
    width: 3,
    height: 3,
    borderRadius: 100,
    backgroundColor: SHOWS.white16,
  },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  unseen: { width: 6, height: 6, borderRadius: 100, backgroundColor: BLUE },
  match: {
    alignSelf: "flex-start",
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 4,
    backgroundColor: SHOWS.greenSoft,
    justifyContent: "center",
  },
  watchedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 12,
  },
  watchedName: { fontFamily: fonts.medium, color: SHOWS.white },
  // About
  crossBlock: {
    borderRadius: 24,
    backgroundColor: SHOWS.section,
    padding: 12,
    gap: 12,
  },
  crossRow: { flexDirection: "row", gap: 8 },
  crossCard: {
    flex: 1,
    height: 68,
    borderRadius: 12,
    backgroundColor: SHOWS.white04,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 12,
  },
  aboutBlock: { borderRadius: 24, backgroundColor: SHOWS.section, padding: 12 },
  aboutHead: {
    height: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  aboutTitle: { flexDirection: "row", alignItems: "center", gap: 6 },
  castList: { gap: 6 },
  castItem: { width: 102, gap: 16, alignItems: "center" },
  castText: { width: 102, gap: 8, alignItems: "center" },
  castCount: { height: 12, flexDirection: "row", alignItems: "center", gap: 2 },
  detailsCard: {
    borderRadius: 12,
    backgroundColor: SHOWS.white04,
    paddingVertical: 16,
    paddingHorizontal: 12,
    gap: 16,
  },
  detailsGap: { gap: 16 },
  detailSep: { height: 1, backgroundColor: SHOWS.white04 },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  detailValue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  // More Like This
  similarBlock: {
    borderRadius: 24,
    backgroundColor: SHOWS.section,
    paddingTop: 16,
    paddingBottom: 16,
    paddingHorizontal: 12,
    gap: 16,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", columnGap: 7, rowGap: 9 },
  poster: {
    height: 285,
    borderRadius: 20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.12)",
    backgroundColor: SHOWS.white08,
    paddingTop: 16,
    paddingBottom: 16,
    paddingHorizontal: 12,
    justifyContent: "space-between",
    alignItems: "center",
  },
  posterTop: { alignSelf: "stretch", flexDirection: "row" },
  posterLogo: { width: "80%", height: 40 },
  // creator, no episode
  stepBlock: {
    backgroundColor: SHOWS.section,
    paddingTop: 16,
    paddingBottom: 16,
    paddingHorizontal: 12,
    gap: 16,
  },
  stepButton: {
    alignSelf: "flex-start",
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 100,
    backgroundColor: SHOWS.white,
    justifyContent: "center",
  },
  creatorHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
    overflow: "hidden",
  },
  creatorTitles: { flex: 1, gap: 8 },
  sheetRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "center",
  },
});
