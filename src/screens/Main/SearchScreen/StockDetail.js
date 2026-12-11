import moment from "moment";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dimensions, Linking, ScrollView, StatusBar, StyleSheet, TouchableOpacity, View } from "react-native";
import DatePicker from "react-native-date-picker";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import LinearGradient from "react-native-linear-gradient";
import Animated, {
  FadeIn,
  FadeOut,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Defs, G, Line, LinearGradient as SvgGradient, Path, Rect, Stop } from "react-native-svg";
import { useNavigation, useRoute } from "@react-navigation/native";
import { BlurView } from "@react-native-community/blur";

import fonts from "../../../assets/fonts";
import AnimatedNumber from "../../../components/AnimatedNumber";
import { GREY_LINE, ScrubDefs } from "../../../components/charts/ScrubDecor";
import TimeRangeSelector from "../../../components/charts/TimeRangeSelector";
import { N, resampleStock, stockAxisLabels } from "../../../components/charts/stockScale";
import { rangeXFormat } from "../../../components/charts/timeRanges";
import useMorph from "../../../components/charts/useMorph";
import EmptyState from "../../../components/EmptyState";
import GlassBackButton, { GlassSurface } from "../../../components/GlassBackButton";
import HeaderIconButton from "../../../components/HeaderIconButton";
import Icons from "../../../components/Icons";
import ImageFast from "../../../components/ImageFast";
import { Bone, SkeletonGroup } from "../../../components/Skeleton";
import TrimText, { ABOVE_CAP, BELOW_BASELINE } from "../../../components/TrimText";
import { useFontScale } from "../../../contexts/FontScaleContext";
import FigmaIcon from "../../../components/FigmaIcon";
import { FooterProgressiveBlur } from "../../../components/HeaderProgressiveBlur";
import { del, get, post } from "../../../services/ApiRequest";
import { COLORS } from "../../../utils/COLORS";
import { ToastMessage } from "../../../utils/ToastMessage";

/**
 * Figma Search › "Search-Stock-Detail" (8760:8480, 375 × 812). Opened from a
 * company of the Search ticker strip. Every value below is the frame's
 * inspect value (texts are Figma "cap height" trimmed → TrimText):
 *
 * Header 104 (pad 52 / 12 / 12 / 12): linear #084825 → #121212, row gap 8 —
 *   Back-button glass 40 · "CARM - Detail" SemiBold 20 −0.5 %, centred ·
 *   glass 40 with filter_list 20 @64 %.
 * Body #121212: 1pt white 4 % line, then pad 12 / 12 / 64 / 12, gap 16:
 *   · company block (gap 12):
 *     – row 32 (gap 8): logo 32 (r0) · name SemiBold 16 −4 % + exchange
 *       pill (16, pad 0/4, r4, white 4 %, Medium 10 @64 %) / gap 6 / ticker
 *       • market cap • currency Regular 12 −4 % @48 % (3pt dots white 16 %)
 *       · 32 circles white 4 % (gap 8): notifications 16, add 20 (@64 %)
 *     – price (gap 10): "$" SemiBold 24 −4 % + "198" SemiBold 40 −6 % white
 *       + ".87" @64 %, top-aligned; change row (trending_up 14 · 2 ·
 *       SemiBold 14 −4 % #37B874) top-aligned right after; "After hours …"
 *       Regular 12 @48 %
 *     – market (gap 8): pill 24 (pad 6/8/6/6, gap 2, r100, white 4 %):
 *       notifications 12 white · Medium 12 −2 % #F2F2F2; hint Regular 10
 *       −2 % @48 %
 *   · graph 320, full bleed on the left: plot 339 wide (W − 36), grid 311
 *     wide (4 dashed 9/9 lines 102 apart, #F2F2F2 20 %), line 1pt
 *     #37B874 over a 32 % → 0 area, 5 labels Medium 10 #DFDFDF at x 349
 *     (centres 15 → 300), 7 x-labels Medium 10 #BFBFBF 8.4 under the
 *     plot (x 12 → 339, space-between, 20-wide boxes)
 *   · SELECTED TIME RANGE block (left-aligned) — the shared selector
 *   · source row (gap 4): "Source: …" Regular 12 −2 % + link 12 (gap 2) ·
 *     "As of: Nov 11, 2026" Regular 12 −2 % @48 % right-aligned.
 * Scrub (Figma tooltip "Frame 102" + client scrub design): tooltip box
 * (pad 8, gap 8, r8, white 4 % + 1pt white 4 % + blur 16) · 2 · 33pt
 * connector (#F2F2F2 20 %) · 2 · 8pt dot #F2F2F2 on the point; after the
 * finger the line / area turn greyscale, a colour → transparent bar runs
 * under the point and the level line continues dashed grey.
 */
const INK = "#121212";
const W4 = "rgba(255, 255, 255, 0.04)";
const W16 = "rgba(255, 255, 255, 0.16)";
const W48 = "rgba(255, 255, 255, 0.48)";
const W64 = "rgba(255, 255, 255, 0.64)";
const F2 = "#F2F2F2";
const UP = "#37B874";
const DOWN = "#EE1045";
// Figma header gradient top colour (rising stock); the falling-stock
// variant uses the same darkening on the red
const HEAD_UP = "#084825";
const HEAD_DOWN = "#480818";

// graph geometry (Figma, 375-wide frame → relative to the screen width)
const PLOT_H = 306;
const Y_TOP = 15; // centre of the top label (40 %)
const Y_BOT = 300; // centre of the bottom label (0 %)
const GRID_Y = [0, 102, 204, 306];
const GRAPH_H = 320;
const X_LABELS = 7;
const TIP_ABOVE = 78; // box 37 + 2 + connector 33 + 2 + half the 8 dot

const SYM = { USD: "$", EUR: "€", GBP: "£", CHF: "CHF ", JPY: "¥", CAD: "C$" };
const symOf = (cur) => SYM[cur] ?? (cur ? `${cur} ` : "");
const fixed = (v) => (v == null || !Number.isFinite(Number(v)) ? null : Number(v).toFixed(2));
const signed = (v) => `${v >= 0 ? "+" : ""}${Number(v).toFixed(2)}`;
const capLabel = (cap, cur) => {
  if (!Number.isFinite(cap) || cap <= 0) return null;
  const units = [
    [1e12, "T"],
    [1e9, "B"],
    [1e6, "M"],
  ];
  const [d, u] = units.find(([n]) => cap >= n) || [1, ""];
  return `${symOf(cur)}${(cap / d).toFixed(2)}${u} MC`;
};
const countdown = (mins) => {
  const m = Math.max(0, Math.round(mins));
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  const mm = m % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${mm}min`;
  return `${mm}min`;
};


// daily ranges: the server slices them from one cached 1-year series, so
// they are fetched up front and a range switch (or knob preview) is instant
const DAILY = ["1M", "2M", "3M", "4M", "6M", "9M", "1Y", "YTD"];
const Y_GAP = 10; // plot → y labels (Figma 339 → 349)
const EDGE = 12; // y labels → screen edge (body padding)

/**
 * Rolling digits (client: "any dynamic number … charts"; X price counter)
 * laid out like TrimText (Figma cap-height trim), proportional widths so a
 * "1" doesn't open a gap.
 */
const TrimNumber = ({ fontSize, ...rest }) => {
  const { isLargeTextEnabled, fontScale } = useFontScale();
  const fs = fontSize * (fontScale ?? (isLargeTextEnabled ? 1.25 : 1));
  return (
    <View style={{ marginTop: -ABOVE_CAP * fs, marginBottom: -BELOW_BASELINE * fs }}>
      <AnimatedNumber fontSize={fontSize} proportional stagger={0} {...rest} />
    </View>
  );
};

const pathFor = (prev, next, t, plotW) => {
  "worklet";
  let d = "";
  for (let i = 0; i < N; i++) {
    const y = prev[i] + (next[i] - prev[i]) * t;
    const px = (i / (N - 1)) * plotW;
    const py = Y_TOP + (1 - y) * (Y_BOT - Y_TOP);
    d += `${i ? "L" : "M"}${px.toFixed(1)} ${py.toFixed(1)}`;
  }
  return d;
};

const mixHex = (a, b, t) => {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(", ")})`;
};

/**
 * The line + areas, morphing between ranges with rendered `d` strings
 * (useMorph). Reanimated animatedProps on these SVG paths fell back to their
 * first, flat frame whenever the screen re-rendered (scrub) — the green /
 * grey blocks under the finger (Dec 2). memo: a scrub doesn't touch them.
 */
const ChartPaths = memo(({ target, plotW }) => {
  const cur = useMorph(target);
  const ys = cur.slice(0, N);
  const upV = cur[N];
  const line = pathFor(ys, ys, 1, plotW);
  const area = `${line}L${plotW} ${PLOT_H}L0 ${PLOT_H}Z`;
  return (
    <>
      {/* both groups stay mounted; with no finger the future clip is 0 wide */}
      <G clipPath="url(#sd-past)">
        <Path d={area} fill="url(#sdUp)" opacity={upV} />
        <Path d={area} fill="url(#sdDown)" opacity={1 - upV} />
        <Path d={line} stroke={mixHex(DOWN, UP, upV)} strokeWidth={1} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      </G>
      <G clipPath="url(#sd-future)">
        <Path d={area} fill="url(#sd-grey-area)" />
        <Path d={line} stroke={GREY_LINE} strokeWidth={1} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      </G>
    </>
  );
});

const compactVotes = (n) => {
  const v = Math.max(0, Number(n) || 0);
  const f = (x, suf) => `${(Math.round(x * 10) / 10).toString().replace(/\.0$/, "")}${suf}`;
  if (v >= 1e6) return f(v / 1e6, "M");
  if (v >= 1e3) return f(v / 1e3, "k");
  return String(v);
};

/**
 * Figma Search-Stock-Detail footer (8760:8480 "Frame 48096581"): pad 8 / 12 /
 * 34 / 12, gap 8, background blur 16 — help 16 + "How do you see the stock
 * closing today?" Medium 14 / −2 % (centred) · two 48 pills, gap 6: Bearish
 * (trending_down 16 · 6 · Medium 16 / −2 %) and Bullish (Medium 16 · 6 ·
 * trending_up 16), each over "groups 12 · 4 · N votes" Medium 10 / −2 %.
 * Idle white 4 % + white text; the user's pick gold #A19375 + #121212.
 */
const SentimentFooter = ({ symbol, bottomInset }) => {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!symbol) return undefined;
    let alive = true;
    get(`career/market/${encodeURIComponent(symbol)}/sentiment`)
      .then((r) => alive && r?.data?.data && setState(r.data.data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [symbol]);

  const vote = async (side) => {
    if (busy || !symbol) return;
    const prev = state;
    // optimistic (from zero counts when the first load hasn't answered)
    {
      const next = { bearish: 0, bullish: 0, mine: null, ...(prev || {}) };
      if (prev.mine) next[prev.mine] = Math.max(0, next[prev.mine] - 1);
      if (prev.mine === side) next.mine = null;
      else {
        next[side] += 1;
        next.mine = side;
      }
      setState(next);
    }
    setBusy(true);
    try {
      const r = await post(`career/market/${encodeURIComponent(symbol)}/sentiment`, { side });
      if (r?.data?.data) setState(r.data.data);
      else throw new Error("vote failed");
    } catch (e) {
      setState(prev);
      ToastMessage("Could not save your vote", "error");
    } finally {
      setBusy(false);
    }
  };

  const Pill = ({ side, label, icon, iconFirst }) => {
    const on = state?.mine === side;
    const ink = on ? INK : "#FFFFFF";
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => vote(side)}
        style={[styles.votePill, { backgroundColor: on ? "#A19375" : W4 }]}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={label}
      >
        {!on ? <GlassSurface fill={W4} /> : null}
        <View style={styles.voteLabelRow}>
          {iconFirst ? <FigmaIcon name={icon} size={16} color={ink} /> : null}
          <TrimText fontSize={16} fontFamily={fonts.medium} letterSpacing={-0.32} color={ink} label={label} />
          {!iconFirst ? <FigmaIcon name={icon} size={16} color={ink} /> : null}
        </View>
        <View style={styles.voteCountRow}>
          <FigmaIcon name="groups_12" size={12} color={on ? INK : W64} />
          <TrimText
            fontSize={10}
            fontFamily={fonts.medium}
            letterSpacing={-0.2}
            color={ink}
            label={`${compactVotes(state?.[side] || 0)} ${(state?.[side] || 0) === 1 ? "vote" : "votes"}`}
          />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.voteFooter, { paddingBottom: Math.max(bottomInset, 12) }]}>
      <FooterProgressiveBlur />
      <View style={styles.voteQuestion}>
        <FigmaIcon name="help_bubble" size={16} color="#FFFFFF" />
        <TrimText
          fontSize={14}
          fontFamily={fonts.medium}
          letterSpacing={-0.28}
          color="#FFFFFF"
          label="How do you see the stock closing today?"
        />
      </View>
      <View style={styles.voteRow}>
        <Pill side="bearish" label="Bearish" icon="trending_down_16" iconFirst />
        <Pill side="bullish" label="Bullish" icon="trending_up_16" />
      </View>
    </View>
  );
};

const StockDetail = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const insets = useSafeAreaInsets();
  const symbol = String(route.params?.symbol || "").toUpperCase();
  const W = Dimensions.get("window").width;
  // y labels get the width they need plus a 12 margin to the screen edge
  // (Figma's 26-wide column at x 349 ran the labels into the edge)
  const [yW, setYW] = useState(26);
  const plotW = W - EDGE - Y_GAP - yW;
  const gridW = plotW - 28; // Figma 311 of 339

  const [range, setRange] = useState("6M");
  const [from, setFrom] = useState(null);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [touch, setTouch] = useState(null);
  const [tipW, setTipW] = useState(93); // Figma hug width; measured
  const [following, setFollowing] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [pending, setPending] = useState(false);
  const cache = useRef({});
  const prefetched = useRef(false);
  const req = useRef(0);
  const fetchedAt = useRef(Date.now());

  // a provider hiccup (dropped connection) is retried twice before the
  // page says the price is unavailable (it said so after one failed call)
  const load = useCallback(
    async (r, f, { force, attempt = 0 } = {}) => {
      const key = r === "custom" ? `custom:${f}` : r;
      if (!force && attempt === 0 && cache.current[key]) {
        ++req.current;
        setPending(false);
        setData(cache.current[key]);
        return;
      }
      const id = attempt === 0 ? ++req.current : req.current;
      if (attempt === 0) setPending(true);
      const giveUp = () => {
        if (id !== req.current) return;
        setPending(false);
        if (!Object.keys(cache.current).length) setFailed(true);
      };
      const retry = () => {
        if (id !== req.current) return;
        if (attempt < 2) setTimeout(() => load(r, f, { force: true, attempt: attempt + 1 }), 1500 * (attempt + 1));
        else giveUp();
      };
      try {
        const q = r === "custom" && f ? `range=custom&from=${f}` : `range=${r}`;
        const res = await get(`career/market/${encodeURIComponent(symbol)}/stock?${q}`);
        const d = res?.data?.data || null;
        if (id !== req.current) return;
        if (d?.enabled === false) return giveUp(); // feed switched off
        if (!d || d.error || !d.points?.length) return retry();
        cache.current[key] = d;
        fetchedAt.current = Date.now();
        setFailed(false);
        setPending(false);
        setData(d);
        setFollowing(!!d.company?.following);
        if (!prefetched.current) {
          prefetched.current = true;
          prefetchDaily();
        }
      } catch (e) {
        retry();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [symbol],
  );

  // quietly fill the cache with the other daily ranges (served by the
  // server from the series it just fetched — no extra provider calls)
  const prefetchDaily = async () => {
    for (const k of DAILY) {
      if (cache.current[k]) continue;
      try {
        const res = await get(`career/market/${encodeURIComponent(symbol)}/stock?range=${k}`);
        const d = res?.data?.data;
        if (d && !d.error && d.points?.length) cache.current[k] = d;
      } catch (e) {
        // a miss just means that range loads when it's picked
      }
    }
  };

  const tryAgain = () => {
    setFailed(false);
    load(range, from, { force: true });
  };

  useEffect(() => {
    load(range, from);
  }, [load, range, from]);

  // "Market re-opens in …" counts down; past zero the quote is refreshed
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  const marketMins = data?.market ? data.market.minutes - (now - fetchedAt.current) / 60000 : null;
  useEffect(() => {
    if (marketMins != null && marketMins <= 0) load(range, from, { force: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marketMins != null && marketMins <= 0]);

  // ── chart: every range resampled to N points so a range change morphs ──
  const points = data?.points || [];
  const shape = useMemo(() => resampleStock(points), [points]);
  const up = points.length > 1 ? points[points.length - 1].v >= points[0].v : (data?.change ?? 0) >= 0;
  // morph target: the N points + the up/down colour (1 = up), eased together
  const morphTarget = useMemo(
    () => (points.length ? [...shape.ys, up ? 1 : 0] : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shape],
  );


  // the chart dims while a range that isn't cached yet is loading; the old
  // line stays and morphs into the new one when it lands
  const dim = useSharedValue(1);
  useEffect(() => {
    dim.value = withTiming(pending ? 0.4 : 1, { duration: pending ? 180 : 260 });
  }, [pending, dim]);
  const dimStyle = useAnimatedStyle(() => ({ opacity: dim.value }));
  const yLabelW = useRef({});

  const yLabels = stockAxisLabels(shape);
  const xLabels = useMemo(() => {
    if (!points.length) return [];
    return Array.from({ length: X_LABELS }, (_, i) => {
      const p = points[Math.round((i / (X_LABELS - 1)) * (points.length - 1))];
      return moment(p.t).format(rangeXFormat(range));
    });
  }, [points, range]);

  // horizontal drags scrub; a vertical drag still scrolls the page
  const pan = Gesture.Pan()
    .activeOffsetX([-4, 4])
    .failOffsetY([-10, 10])
    .onBegin((e) => runOnJS(setTouch)(e.x))
    .onUpdate((e) => runOnJS(setTouch)(e.x))
    .onFinalize(() => runOnJS(setTouch)(null));

  let tip = null;
  if (touch != null && points.length) {
    const ratio = Math.max(0, Math.min(1, touch / plotW));
    const idx = Math.round(ratio * (points.length - 1));
    const p = points[idx];
    const yN = (shape.pcts[idx] - shape.lo) / (shape.hi - shape.lo || 1);
    tip = {
      idx,
      x: ratio * plotW,
      y: Y_TOP + (1 - yN) * (Y_BOT - Y_TOP),
      date: moment(p.t).format(range === "1D" || range === "3D" ? "D MMM YYYY HH:mm" : "D MMM YYYY"),
      price: `${symOf(data?.currency)}${fixed(p.v)}`,
    };
  }

  const toggleFollow = async () => {
    const uid = data?.company?.userId;
    if (!uid) {
      ToastMessage("This company isn't on PSC yet", "error");
      return;
    }
    const next = !following;
    setFollowing(next);
    try {
      if (next) await post(`relationships/follow/${uid}`);
      else await del(`relationships/unfollow/${uid}`);
    } catch (e) {
      setFollowing(!next);
      ToastMessage("Something went wrong", "error");
    }
  };

  const headerH = insets.top + 8 + 40 + 12;
  const accent = up ? UP : DOWN;
  // scrubbing: the header follows the finger — price at the point and the
  // change since the start of the range (X / Robinhood)
  const scrubP = tip ? points[tip.idx] : null;
  const base = points[0]?.v;
  // no finger: the change over the selected range (X), so the change row,
  // the chart and the header gradient always agree on up / down (it showed
  // the day's +2.70 % green over a red 6-month chart)
  const endV = scrubP ? scrubP.v : points[points.length - 1]?.v;
  const shownChange = base && endV != null ? endV - base : data?.change ?? 0;
  const shownPct = base && endV != null ? ((endV - base) / base) * 100 : data?.changePct ?? 0;
  const shownUp = shownChange >= 0;
  const price = fixed(scrubP ? scrubP.v : data?.price);
  // one direction for every part of the price ("218" + ".36") and the
  // change row, from the whole value — the parts moved opposite ways
  const lastPrice = useRef(null);
  const trend = useRef(1);
  const pv = Number(price);
  if (Number.isFinite(pv) && pv !== lastPrice.current) {
    if (lastPrice.current != null) trend.current = pv >= lastPrice.current ? 1 : -1;
    lastPrice.current = pv;
  }
  const [intPart, decPart] = price ? price.split(".") : ["", ""];
  const meta = data ? [data.ticker, capLabel(data.marketCap, data.currency), data.currency].filter(Boolean) : [];

  // gradient as an absolute background layer: as the parent of the row the
  // native gradient view drew over its children (no back button / title on
  // the device, Dec 2) and kept the padding inset
  const header = (
    <View style={[styles.header, { height: headerH, paddingTop: insets.top + 8 }]}>
      <LinearGradient
        pointerEvents="none"
        colors={[!data ? INK : up ? HEAD_UP : HEAD_DOWN, INK]}
        style={StyleSheet.absoluteFill}
      />
      <GlassBackButton onPress={() => navigation.goBack()} />
      <TrimText
        fontSize={20}
        fontFamily={fonts.semiBold}
        letterSpacing={-0.1}
        textAlign="center"
        color="#FFFFFF"
        numberOfLines={1}
        label={`${symbol} - Detail`}
        containerStyle={styles.flex}
      />
      <GlassBackButton icon="filter_list" iconSize={20} accessibilityLabel="Chart options" />
    </View>
  );

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={{ paddingTop: headerH }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topLine} />
        {failed && !data ? (
          <EmptyState
            icon="monitoring"
            title="Not Available"
            subtitle="The price of this company can't be shown right now."
            action={{ label: "Try Again", onPress: tryAgain }}
          />
        ) : !data ? (
          <DetailSkeleton plotW={plotW} />
        ) : (
          <View style={styles.body}>
            {/* company + price + market */}
            <View style={styles.companyBlock}>
              <View style={styles.idRow}>
                {data.logo || route.params?.logo ? (
                  <ImageFast source={{ uri: data.logo || route.params?.logo }} style={styles.logo} removeLoading />
                ) : (
                  <View style={[styles.logo, styles.logoFallback]}>
                    <TrimText fontSize={14} fontFamily={fonts.semiBold} color="#FFFFFF" label={symbol.charAt(0)} />
                  </View>
                )}
                <View style={styles.idText}>
                  <View style={styles.nameRow}>
                    <TrimText
                      fontSize={16}
                      fontFamily={fonts.semiBold}
                      letterSpacing={-0.64}
                      color="#FFFFFF"
                      numberOfLines={1}
                      label={data.name || route.params?.name || symbol}
                      containerStyle={styles.shrink}
                    />
                    {!!data.exchange && (
                      <View style={styles.exchangePill}>
                        <TrimText fontSize={10} fontFamily={fonts.medium} color={W64} label={data.exchange} />
                      </View>
                    )}
                  </View>
                  <View style={styles.metaRow}>
                    {meta.map((m, i) => (
                      <View key={`${m}${i}`} style={styles.metaRow}>
                        {i > 0 && <View style={styles.metaDot} />}
                        <TrimText fontSize={12} letterSpacing={-0.48} color={W48} label={m} />
                      </View>
                    ))}
                  </View>
                </View>
                <View style={styles.idActions}>
                  {/* "Set an alert" — not functional yet (client) */}
                  <HeaderIconButton
                    onPress={() => ToastMessage("Price alerts are coming soon")}
                    accessibilityLabel="Set an alert"
                    backdrop={<GlassSurface glass={false} />}
                    style={styles.circle}
                  >
                    <Icons family="MaterialSymbolsRoundedFilled" name="notifications" size={16} color="#FFFFFF" />
                  </HeaderIconButton>
                  <HeaderIconButton
                    onPress={toggleFollow}
                    accessibilityLabel={following ? "Unfollow" : "Follow"}
                    backdrop={<GlassSurface glass={false} />}
                    style={styles.circle}
                  >
                    <Icons family="MaterialSymbolsRounded" name={following ? "check" : "add"} size={20} color="#FFFFFF" />
                  </HeaderIconButton>
                </View>
              </View>

              <View style={styles.priceBlock}>
                <View style={styles.priceRow}>
                  <View style={styles.priceGroup}>
                    <TrimText fontSize={24} fontFamily={fonts.semiBold} letterSpacing={-0.96} color="#FFFFFF" label={symOf(data.currency).trim()} />
                    {/* rolling digits, proportional widths (no gap after a "1") */}
                    <TrimNumber fontSize={40} fontFamily={fonts.semiBold} letterSpacing={-2.4} color="#FFFFFF" value={intPart} trend={trend.current} />
                    <TrimNumber fontSize={40} fontFamily={fonts.semiBold} letterSpacing={-2.4} color={W64} value={`.${decPart}`} trend={trend.current} />
                  </View>
                  <View style={styles.changeRow}>
                    <Icons
                      family="MaterialSymbolsRoundedFilled"
                      name={shownUp ? "trending_up" : "trending_down"}
                      size={14}
                      color={shownUp ? UP : DOWN}
                    />
                    <TrimNumber
                      trend={trend.current}
                      fontSize={14}
                      fontFamily={fonts.semiBold}
                      letterSpacing={-0.56}
                      color={shownUp ? UP : DOWN}
                      value={`${shownUp ? "+" : "-"}${symOf(data.currency)}${fixed(Math.abs(shownChange))} (${signed(shownPct)}%)`}
                    />
                  </View>
                </View>
                {!!data.afterHours && (
                  <TrimText
                    fontSize={12}
                    color={W48}
                    label={`After hours ${symOf(data.currency)}${fixed(data.afterHours.price)} (${signed(data.afterHours.changePct ?? 0)}%)`}
                  />
                )}
              </View>

              {marketMins != null && (
                <View style={styles.marketBlock}>
                  <View style={styles.marketPill}>
                    <GlassSurface glass={false} />
                    <Icons family="MaterialSymbolsRoundedFilled" name="notifications" size={12} color="#FFFFFF" />
                    <TrimText
                      fontSize={12}
                      fontFamily={fonts.medium}
                      letterSpacing={-0.24}
                      color={F2}
                      label={`${data.market.open ? "Market closes in" : "Market re-opens in"} ${countdown(marketMins)}`}
                    />
                  </View>
                  <TrimText
                    fontSize={10}
                    letterSpacing={-0.2}
                    color={W48}
                    label="Don’t get surprised by the Market. Add an alert & get updated live."
                  />
                </View>
              )}
            </View>

            {/* graph — bleeds to the left screen edge */}
            <View style={[styles.graph, { width: W }]}>
              <GestureDetector gesture={pan}>
                <Animated.View style={[{ width: plotW, height: PLOT_H }, dimStyle]}>
                  <Svg width={plotW} height={PLOT_H}>
                    <ScrubDefs id="sd" color={accent} x={tip?.x} plotW={plotW} plotH={PLOT_H} />
                    <Defs>
                      <SvgGradient id="sdUp" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={UP} stopOpacity={0.32} />
                        <Stop offset="1" stopColor={UP} stopOpacity={0} />
                      </SvgGradient>
                      <SvgGradient id="sdDown" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={DOWN} stopOpacity={0.32} />
                        <Stop offset="1" stopColor={DOWN} stopOpacity={0} />
                      </SvgGradient>
                    </Defs>
                    {GRID_Y.map((y) => (
                      <Line
                        key={y}
                        x1={0}
                        x2={gridW}
                        y1={Math.min(PLOT_H - 0.5, y + 0.5)}
                        y2={Math.min(PLOT_H - 0.5, y + 0.5)}
                        stroke="rgba(242, 242, 242, 0.2)"
                        strokeWidth={1}
                        strokeDasharray="9 9"
                      />
                    ))}
                    {/* both groups stay mounted (a grey group mounted on touch
                        kept its first, flat path); with no finger the future
                        clip is 0 wide */}
                    {morphTarget && <ChartPaths target={morphTarget} plotW={plotW} />}
                    {tip && (
                      <G>
                        {/* colour → transparent bar under the point */}
                        <Rect x={tip.x - 1} y={tip.y + 4} width={2} height={Math.max(0, PLOT_H - tip.y - 4)} fill="url(#sd-bar)" />
                        {/* level line, dashed grey over the future */}
                        <Line x1={tip.x + 4} x2={plotW} y1={tip.y} y2={tip.y} stroke={GREY_LINE} strokeWidth={1} strokeDasharray="4 4" />
                        {/* Figma 33pt connector above the 8pt dot */}
                        <Line
                          x1={tip.x}
                          x2={tip.x}
                          y1={Math.max(0, tip.y - 4 - 2 - 33)}
                          y2={Math.max(0, tip.y - 4 - 2)}
                          stroke="rgba(242, 242, 242, 0.2)"
                          strokeWidth={1}
                        />
                        <Circle cx={tip.x} cy={tip.y} r={4} fill={F2} />
                      </G>
                    )}
                  </Svg>
                  {tip && (
                    // shadow outside, blur clipped inside (iOS clips a shadow
                    // with overflow hidden)
                    <View
                      pointerEvents="none"
                      onLayout={(e) => {
                        const w = Math.round(e.nativeEvent.layout.width);
                        if (w && w !== tipW) setTipW(w);
                      }}
                      style={[
                        styles.tipShadow,
                        {
                          top: Math.max(0, tip.y - TIP_ABOVE),
                          left: Math.max(0, Math.min(plotW - tipW, tip.x - tipW / 2)),
                        },
                      ]}
                    >
                      <View style={styles.tipBox}>
                        {/* Figma: fill white 4 % + background blur, no tint */}
                        <GlassSurface glass={false} borderRadius={8} fill={W4}>
                          <BlurView
                            style={StyleSheet.absoluteFill}
                            blurType="dark"
                            blurAmount={16}
                            tintFree
                            overlayColor="transparent"
                            reducedTransparencyFallbackColor="rgba(18, 18, 18, 0.64)"
                          />
                        </GlassSurface>
                        <TrimText fontSize={8} fontFamily={fonts.bold} color="#FFFFFF" label={tip.date} />
                        <View style={styles.tipRow}>
                          {/* Figma: "Value" sits in a 35-wide frame */}
                          <View style={styles.tipKey}>
                            <TrimText fontSize={10} fontFamily={fonts.medium} color={W64} label="Value" />
                          </View>
                          <TrimText fontSize={10} fontFamily={fonts.bold} color="#FFFFFF" label={tip.price} />
                        </View>
                      </View>
                    </View>
                  )}
                </Animated.View>
              </GestureDetector>

              {/* y labels: x 349, centres 15 → 300 */}
              <Animated.View
                key={`y-${range}-${from}`}
                entering={FadeIn.duration(320)}
                exiting={FadeOut.duration(160)}
                pointerEvents="none"
                style={[styles.yAxis, { left: plotW + Y_GAP }]}
              >
                {yLabels.map((l, i) => (
                  <View
                    key={i}
                    onLayout={(e) => {
                      yLabelW.current[i] = Math.ceil(e.nativeEvent.layout.width);
                      // only ever widens, so the plot doesn't jump back and forth
                      const w = Math.max(...Object.values(yLabelW.current));
                      if (w > yW) setYW(w);
                    }}
                    style={[styles.yLabel, { top: Y_TOP + ((Y_BOT - Y_TOP) * i) / 4 - 3.5 }]}
                  >
                    <TrimText fontSize={10} fontFamily={fonts.medium} color="#DFDFDF" label={l} />
                  </View>
                ))}
              </Animated.View>

              {/* x labels: 8.4 under the plot, x 12 → plotW, 20-wide boxes */}
              <Animated.View
                key={`x-${range}-${from}`}
                entering={FadeIn.duration(320)}
                style={[styles.xAxis, { width: plotW - 12 }]}
              >
                {xLabels.map((l, i) => (
                  <View key={i} style={styles.xLabel}>
                    <TrimText
                      fontSize={10}
                      fontFamily={fonts.medium}
                      color="#BFBFBF"
                      textAlign="center"
                      label={l}
                      containerStyle={styles.xLabelText}
                    />
                  </View>
                ))}
              </Animated.View>
            </View>

            <TimeRangeSelector
              align="left"
              value={range}
              onChange={(k, m) => {
                if (m?.preview && !cache.current[k]) return;
                setFrom(null);
                setRange(k);
              }}
              onCalendar={() => setPickOpen(true)}
              customLabel={from ? `Since ${moment(from).format("D MMM YYYY")}` : "Custom"}
            />

            <View style={styles.sourceRow}>
              <TouchableOpacity
                activeOpacity={0.7}
                style={styles.sourceLink}
                onPress={() => data.source?.url && Linking.openURL(data.source.url).catch(() => {})}
              >
                <TrimText fontSize={12} letterSpacing={-0.24} color="#FFFFFF" label={`Source: ${data.source?.name || ""}`} />
                <Icons family="MaterialSymbolsRounded" name="link" size={12} color="#FFFFFF" />
              </TouchableOpacity>
              {!!data.asOf && (
                <TrimText
                  fontSize={12}
                  letterSpacing={-0.24}
                  color={W48}
                  textAlign="right"
                  numberOfLines={1}
                  label={`As of: ${moment(data.asOf).format("MMM D, YYYY")}`}
                  containerStyle={styles.flex}
                />
              )}
            </View>
          </View>
        )}
      </ScrollView>
      {header}
      {data ? <SentimentFooter symbol={symbol} bottomInset={insets.bottom} /> : null}

      <DatePicker
        modal
        open={pickOpen}
        mode="date"
        date={from ? new Date(from) : moment().subtract(1, "month").toDate()}
        maximumDate={moment().subtract(1, "day").toDate()}
        minimumDate={moment().subtract(10, "years").toDate()}
        title="Show prices since"
        theme="dark"
        buttonColor={COLORS.buttonColor}
        confirmButtonColor={COLORS.buttonColor}
        onConfirm={(d) => {
          setPickOpen(false);
          setFrom(moment(d).format("YYYY-MM-DD"));
          setRange("custom");
        }}
        onCancel={() => setPickOpen(false)}
      />
    </View>
  );
};

/**
 * Loading: every block of the page at its Figma size and place, as bones
 * (app skeleton system) — the real dashed grid stays, only the data pulses.
 * Heights are the trimmed text heights (cap height ≈ 0.7 × size).
 */
const DetailSkeleton = ({ plotW }) => {
  const gridW = plotW - 28;
  return (
    <SkeletonGroup>
      <View style={styles.body}>
        <View style={styles.companyBlock}>
          <View style={styles.idRow}>
            <Bone width={32} height={32} radius={0} />
            <View style={styles.idText}>
              <View style={styles.nameRow}>
                <Bone width={63} height={11} />
                <Bone width={51} height={16} radius={4} />
              </View>
              <Bone width={131} height={8} />
            </View>
            <View style={styles.idActions}>
              <Bone width={32} height={32} radius={100} />
              <Bone width={32} height={32} radius={100} />
            </View>
          </View>
          <View style={styles.priceBlock}>
            <View style={styles.priceRow}>
              <Bone width={128} height={28} radius={6} />
              <Bone width={129} height={14} style={{ marginLeft: 6 }} />
            </View>
            <Bone width={170} height={8} />
          </View>
          <View style={styles.marketBlock}>
            <Bone width={177} height={24} radius={100} />
            <Bone width={300} height={7} />
          </View>
        </View>

        <View style={[styles.graph, { width: plotW + 36 }]}>
          <Svg width={plotW} height={PLOT_H} style={StyleSheet.absoluteFill}>
            {GRID_Y.map((y) => (
              <Line
                key={y}
                x1={0}
                x2={gridW}
                y1={Math.min(PLOT_H - 0.5, y + 0.5)}
                y2={Math.min(PLOT_H - 0.5, y + 0.5)}
                stroke="rgba(242, 242, 242, 0.2)"
                strokeWidth={1}
                strokeDasharray="9 9"
              />
            ))}
          </Svg>
          {/* the area under the line, as one soft bone */}
          <Bone
            width={plotW}
            height={PLOT_H - 96}
            radius={8}
            style={{ position: "absolute", left: 0, top: 96 }}
          />
          {[0, 1, 2, 3, 4].map((i) => (
            <Bone
              key={`y${i}`}
              width={22}
              height={7}
              style={{ position: "absolute", left: plotW + 10, top: Y_TOP + ((Y_BOT - Y_TOP) * i) / 4 - 3.5 }}
            />
          ))}
          <View style={[styles.xAxis, { width: plotW - 12 }]}>
            {Array.from({ length: X_LABELS }).map((_, i) => (
              <Bone key={`x${i}`} width={20} height={7} />
            ))}
          </View>
        </View>

        <View style={styles.skRange}>
          <View style={styles.skHeading}>
            <Bone width={150} height={8} />
            <Bone width={84} height={13} />
          </View>
          <View style={styles.skRangeRow}>
            <View style={styles.skChipsCol}>
              <Bone width={307} height={36} radius={100} />
              <View style={styles.skRail}>
                {Array.from({ length: 15 }).map((_, i) => (
                  <Bone key={i} width={4} height={i % 2 === 0 ? 32 : 24} radius={100} />
                ))}
              </View>
            </View>
            <Bone width={36} height={36} radius={100} />
          </View>
        </View>

        <View style={styles.sourceRow}>
          <Bone width={106} height={8} />
          <View style={styles.flex} />
          <Bone width={110} height={8} />
        </View>
      </View>
    </SkeletonGroup>
  );
};

export default StockDetail;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: INK },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  topLine: { height: 1, backgroundColor: W4 },
  body: { paddingTop: 12, paddingHorizontal: 12, paddingBottom: 64 + 114, gap: 16, backgroundColor: INK },
  voteFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  voteQuestion: { height: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  voteRow: { flexDirection: "row", gap: 6 },
  votePill: {
    flex: 1,
    height: 48,
    borderRadius: 100,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    gap: 2, // Figma: label row (16) · 2 · count row (12)
  },
  voteLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  voteCountRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  companyBlock: { gap: 12 },
  idRow: { height: 32, flexDirection: "row", alignItems: "center", gap: 8 },
  logo: { width: 32, height: 32, borderRadius: 0, overflow: "hidden" },
  logoFallback: { backgroundColor: W4, alignItems: "center", justifyContent: "center" },
  idText: { flex: 1, gap: 6, justifyContent: "center" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  exchangePill: { height: 16, paddingHorizontal: 4, borderRadius: 4, backgroundColor: W4, justifyContent: "center", alignItems: "center" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaDot: { width: 3, height: 3, borderRadius: 100, backgroundColor: W16 },
  idActions: { flexDirection: "row", gap: 8 },
  circle: { width: 32, height: 32, borderRadius: 100, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  priceBlock: { gap: 10 },
  priceRow: { flexDirection: "row", alignItems: "flex-start" },
  priceGroup: { flexDirection: "row", alignItems: "flex-start" },
  changeRow: { height: 14, flexDirection: "row", alignItems: "center", gap: 2 },
  marketBlock: { gap: 8, alignItems: "flex-start" },
  marketPill: {
    height: 24,
    paddingLeft: 6,
    paddingRight: 8,
    borderRadius: 100,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  graph: { marginHorizontal: -12, height: GRAPH_H },
  // roomy box so a label is measured at its natural width (the plot is
  // sized from that); nothing is drawn in the empty part
  yAxis: { position: "absolute", top: 0, width: 80, height: PLOT_H, overflow: "visible" },
  // hugs its text; the column is as wide as the widest label
  yLabel: { position: "absolute", left: 0 },
  xAxis: {
    position: "absolute",
    left: 12,
    top: PLOT_H + 8.4,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  // Figma 20-wide boxes; longer labels ("Aug", "12 Nov") stay centred on
  // the box and are never truncated
  xLabel: { width: 20, alignItems: "center", overflow: "visible" },
  xLabelText: { width: 56 },
  // Figma Frame 100: drop shadow 0 4 8 #000 25 % + background blur 16
  tipShadow: {
    position: "absolute",
    borderRadius: 8,
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 4, // Figma blur 8 = RN radius 4
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  tipBox: {
    padding: 8,
    gap: 8,
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: W4,
  },
  tipKey: { width: 35 },
  tipRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  sourceRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  // skeleton of the SELECTED TIME RANGE block (351 × 110, gap 12)
  skRange: { gap: 12 },
  skHeading: { gap: 4 },
  skRangeRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  skChipsCol: { flex: 1, gap: 8, alignItems: "center" },
  skRail: { height: 32, flexDirection: "row", alignItems: "center", gap: 15 },
  sourceLink: { flexDirection: "row", alignItems: "center", gap: 2 },
});
