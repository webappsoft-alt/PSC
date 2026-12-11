import PscSpinner from "../../../components/PscSpinner";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  FlatList,
  Linking,
  PanResponder,
  Platform,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { BlurView } from "@react-native-community/blur";
import MaskedView from "@react-native-masked-view/masked-view";
import { useNavigation, useRoute } from "@react-navigation/native";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import RNFS from "react-native-fs";
import Svg, { Path } from "react-native-svg";
import moment from "moment";
import { useSelector } from "react-redux";

import fonts from "../../../assets/fonts";
import EmptyState from "../../../components/EmptyState";
import GlassBackButton, { GlassSurface } from "../../../components/GlassBackButton";
import Icons from "../../../components/Icons";
import ImageFast from "../../../components/ImageFast";
import PscChannelLogo from "../../../components/PscChannelLogo";
import PscQRCode from "../../../components/PscQRCode";
import TrimText from "../../../components/TrimText";
import { get, post } from "../../../services/ApiRequest";
import { endPoints } from "../../../services/ENV";
import { ToastMessage } from "../../../utils/ToastMessage";

/**
 * Figma Events › "Ticket-Preview" — one ticket (8819:9246 / 8584:10112) or
 * a carousel of several (8588:10178, "Your Tickets"):
 *
 *   screen: event photo + black 100% → 64% gradient, pad 32/12/12/12,
 *           bottom-aligned, gap 8
 *   header: "Your Ticket(s)" Medium 16 · "PSC" Medium 20 −4% + 24 logo
 *   card:   351 × 528, r32, white 16% + 1pt white 16% + blur 16, pad 4;
 *           inner r28, event photo + #1A1A1D 32% → 100% (32% → 64%),
 *           pad 12/12/20/12, space-between:
 *             star 24 + "PSC" SemiBold 24 −2% · close 40 glass #121212 48%
 *             Event Name SemiBold 24 −2% / venue Medium 18 −0.5 / date
 *             Medium 14 −0.5 (8 apart, centred)
 *             QR frame 240 r40 #121212 32% + 0.76pt white 16% + blur 12,
 *             pad 12 → white 216 r28 → QR 160
 *             Property of (@64%) / Display Name SemiBold / username /
 *             email (@64%), Medium 14 −4%, 6 apart
 *           carousel cards: 274 wide, the frame scaled (pad 3.1, r25/21.9,
 *           inner pad 9.4/15.6), QR frame 188 → 164; 12 apart; dots 8,
 *           12 apart, white / white 16%, 12 under the cards
 *   swipe:  351 × 64 r100, white 4% + GLASS, pad 4/60/4/4: knob 56 white
 *           with chevron_right 32 #121212; "Swipe here to activate your
 *           ticket" Medium 16 −4% (white 16% → 100% → 16% shimmer) /
 *           "Valid for 15min." Regular 12 −4% @64%, 8 apart
 *   actions: 2 × 171.5 × 120 r24 white 16% + blur 16, pad 16: icon 24 white
 *           top, label Medium 16 bottom — Get Direction · Download PDF
 *
 * Client (Nov 27): the QR code only shows after the holder swipes to
 * activate, for 15 minutes (POST bookings/:id/activate returns the signed
 * code) — so a screenshot taken earlier or shared later cannot be used.
 */
const { width: SCREEN_W } = Dimensions.get("window");
const S = SCREEN_W / 375;
const CAROUSEL_W = Math.round(274 * S);
const CAROUSEL_GAP = 12;

// Figma "Star 1", 24 × 24
const STAR_D =
  "M12 0C12 0 12.6621 6.17992 15.2411 8.75891C17.8201 11.3379 24 12 24 12C24 12 17.8201 12.6621 15.2411 15.2411C12.6621 17.8201 12 24 12 24C12 24 11.3379 17.8201 8.75891 15.2411C6.17992 12.6621 0 12 0 12C0 12 6.17992 11.3379 8.75891 8.75891C11.3379 6.17992 12 0 12 0Z";

const eventCover = (event) => event?.media?.[0]?.url;
const eventDay = (event) => (event?.startDate ? moment(event.startDate).format("MMM D YYYY") : "");
const isUpcoming = (event) => {
  const end = event?.endDate || event?.startDate;
  return !end || moment(end).endOf("day").isSameOrAfter(moment());
};

const remainingMs = (exp) => (exp ? new Date(exp).getTime() - Date.now() : 0);

/* ───────────────────────── ticket card ───────────────────────── */

const TicketCard = ({ booking, holder, compact, qrValue, onClose }) => {
  const event = booking?.event || {};
  const cover = eventCover(event);
  // carousel cards are the same frame scaled to 274 (Figma 0.7806)
  const k = compact ? 274 / 351 : 1;
  const frame = compact ? 188 : 240;
  const inner = compact ? 164 : 216;
  const qr = compact ? 122 : 160;
  const name =
    `${holder?.firstName || ""} ${holder?.lastName || ""}`.trim() || holder?.username || "";

  return (
    <View
      style={[
        styles.cardOuter,
        compact
          ? { width: CAROUSEL_W, height: 449.6 * S, padding: 3.12 * k, borderRadius: 24.98 }
          : { flex: 1, maxHeight: 528, padding: 4, borderRadius: 32 },
      ]}
    >
      <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={16} tintFree overlayColor="transparent" />
      <View
        style={[
          styles.cardInner,
          compact
            ? { borderRadius: 21.86, paddingTop: 9.37, paddingHorizontal: 9.37, paddingBottom: 15.61 }
            : { borderRadius: 28, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 20 },
        ]}
      >
        {cover ? <ImageFast source={{ uri: cover }} style={StyleSheet.absoluteFill} removeLoading /> : null}
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(26, 26, 29, 0.32)", "rgba(26, 26, 29, 1)"]}
          locations={[0.32, 0.64]}
          style={StyleSheet.absoluteFill}
        />

        {/* PSC mark · close */}
        <View style={styles.cardTop}>
          <View style={styles.brand}>
            <Svg width={24} height={24} viewBox="0 0 24 24">
              <Path d={STAR_D} fill="#FFFFFF" />
            </Svg>
            <TrimText label="PSC" fontSize={24} fontFamily={fonts.semiBold} letterSpacing={-0.48} color="#FFFFFF" />
          </View>
          <GlassBackButton
            icon="close"
            iconSize={20}
            fill="rgba(18, 18, 18, 0.48)"
            color="#FFFFFF"
            fullOpacity
            onPress={onClose}
            accessibilityLabel="Close"
          />
        </View>

        {/* event */}
        <View style={styles.eventBlock}>
          <TrimText label={event.eventName || "Event"} fontSize={24} fontFamily={fonts.semiBold} letterSpacing={-0.48} color="#FFFFFF" textAlign="center" numberOfLines={2} />
          {!!event.venueName && (
            <TrimText label={event.venueName} fontSize={18} fontFamily={fonts.medium} letterSpacing={-0.5} color="#FFFFFF" textAlign="center" numberOfLines={1} containerStyle={{ marginTop: 8 }} />
          )}
          {!!eventDay(event) && (
            <TrimText label={eventDay(event)} fontSize={14} fontFamily={fonts.medium} letterSpacing={-0.5} color="#FFFFFF" textAlign="center" containerStyle={{ marginTop: 8 }} />
          )}
        </View>

        {/* QR — only once the ticket is activated */}
        <View style={[styles.qrFrame, { width: frame, height: frame }]}>
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={12} tintFree overlayColor="transparent" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(18, 18, 18, 0.32)" }]} />
          <View style={[styles.qrWhite, { width: inner, height: inner }]}>
            {qrValue ? (
              <PscQRCode value={qrValue} size={qr} borderRadius={16 * (qr / 160)} />
            ) : (
              <>
                {/* locked: a decoy pattern under frost — nothing scannable */}
                <PscQRCode value="PSC" size={qr} borderRadius={16 * (qr / 160)} />
                <BlurView style={StyleSheet.absoluteFill} blurType="light" blurAmount={18} overlayColor="rgba(255, 255, 255, 0.4)" />
                <View style={[StyleSheet.absoluteFill, styles.center]}>
                  <Icons family="MaterialSymbolsRoundedFilled" name="lock" size={compact ? 24 : 32} color="#121212" />
                </View>
              </>
            )}
          </View>
        </View>

        {/* holder */}
        <View>
          <TrimText label="Property of" fontSize={14} fontFamily={fonts.medium} letterSpacing={-0.56} color="rgba(255, 255, 255, 0.64)" />
          <TrimText label={name} fontSize={14} fontFamily={fonts.semiBold} letterSpacing={-0.56} color="#FFFFFF" numberOfLines={1} containerStyle={{ marginTop: 6 }} />
          {!!holder?.username && (
            <TrimText label={holder.username} fontSize={14} fontFamily={fonts.medium} letterSpacing={-0.56} color="#FFFFFF" numberOfLines={1} containerStyle={{ marginTop: 6 }} />
          )}
          {!!holder?.email && (
            <TrimText label={holder.email} fontSize={14} fontFamily={fonts.medium} letterSpacing={-0.56} color="rgba(255, 255, 255, 0.64)" numberOfLines={1} containerStyle={{ marginTop: 6 }} />
          )}
        </View>
      </View>
    </View>
  );
};

/* ─────────────────────── swipe to activate ─────────────────────── */

const KNOB = 56;
const PAD = 4;

const SwipeToActivate = ({ active, expiresAt, busy, onActivate }) => {
  const [trackW, setTrackW] = useState(0);
  const max = Math.max(0, trackW - PAD * 2 - KNOB);
  const x = useRef(new Animated.Value(0)).current;
  const shimmer = useRef(new Animated.Value(0)).current;
  const [left, setLeft] = useState(remainingMs(expiresAt));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(shimmer, { toValue: 1, duration: 2200, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);

  // knob rests at the end while the ticket is active, at the start otherwise
  useEffect(() => {
    Animated.spring(x, { toValue: active ? max : 0, useNativeDriver: true, bounciness: 0 }).start();
  }, [active, max, x]);

  useEffect(() => {
    if (!active) return undefined;
    setLeft(remainingMs(expiresAt));
    const t = setInterval(() => setLeft(remainingMs(expiresAt)), 1000);
    return () => clearInterval(t);
  }, [active, expiresAt]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !active && !busy,
        onMoveShouldSetPanResponder: (_, g) => !active && !busy && Math.abs(g.dx) > 4,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => x.setValue(Math.min(max, Math.max(0, g.dx))),
        onPanResponderRelease: (_, g) => {
          if (g.dx >= max * 0.85) {
            Animated.timing(x, { toValue: max, duration: 120, useNativeDriver: true }).start();
            onActivate?.();
          } else {
            Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
          }
        },
      }),
    [active, busy, max, onActivate, x],
  );

  const mm = Math.max(0, Math.floor(left / 60000));
  const ss = Math.max(0, Math.floor((left % 60000) / 1000));
  const title = active ? "Ticket activated" : "Swipe here to activate your ticket";
  const sub = active ? `Valid for ${mm}:${String(ss).padStart(2, "0")}` : "Valid for 15min.";
  const textW = trackW - PAD - KNOB - 60;
  const shimmerX = shimmer.interpolate({ inputRange: [0, 1], outputRange: [-textW, textW] });

  return (
    <View style={styles.swipe} onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}>
      <GlassSurface />
      <View style={[styles.swipeText, { left: PAD + KNOB, right: 60 }]} pointerEvents="none">
        {active ? (
          <TrimText label={title} fontSize={16} fontFamily={fonts.medium} letterSpacing={-0.64} color="#FFFFFF" textAlign="center" />
        ) : (
          <MaskedView
            style={{ alignSelf: "stretch" }}
            maskElement={
              <TrimText label={title} fontSize={16} fontFamily={fonts.medium} letterSpacing={-0.64} color="#000000" textAlign="center" numberOfLines={1} />
            }
          >
            <TrimText label={title} fontSize={16} fontFamily={fonts.medium} letterSpacing={-0.64} color="rgba(255, 255, 255, 0.16)" textAlign="center" numberOfLines={1} />
            {/* Figma text fill: white 16% → 100% → 16% (25% · 50% · 75%) */}
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: shimmerX }] }]}>
              <LinearGradient
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                colors={["rgba(255,255,255,0.16)", "rgba(255,255,255,1)", "rgba(255,255,255,0.16)"]}
                locations={[0.25, 0.5, 0.75]}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>
          </MaskedView>
        )}
        <TrimText label={sub} fontSize={12} letterSpacing={-0.48} color="rgba(255, 255, 255, 0.64)" textAlign="center" containerStyle={{ marginTop: 8 }} />
      </View>
      <Animated.View {...pan.panHandlers} style={[styles.knob, { transform: [{ translateX: x }] }]}>
        {busy ? (
          <PscSpinner color="#121212" />
        ) : (
          <Icons family="MaterialSymbolsRounded" name={active ? "check" : "chevron_right"} size={32} color="#121212" />
        )}
      </Animated.View>
    </View>
  );
};

/* ───────────────────────────── screen ───────────────────────────── */

const ActionTile = ({ icon, label, onPress, busy, iconColor = "#FFFFFF" }) => (
  <TouchableOpacity activeOpacity={0.8} onPress={onPress} disabled={busy} style={styles.tile} accessibilityLabel={label}>
    <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={16} tintFree overlayColor="transparent" />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(255, 255, 255, 0.16)" }]} />
    {busy ? <PscSpinner color="#FFFFFF" style={{ alignSelf: "flex-start" }} /> : icon(iconColor)}
    <TrimText label={label} fontSize={16} fontFamily={fonts.medium} color="#FFFFFF" />
  </TouchableOpacity>
);

const MyTickets = () => {
  const navigation = useNavigation();
  const { params } = useRoute();
  const insets = useSafeAreaInsets();
  const userData = useSelector((state) => state.users.userData);
  const [bookings, setBookings] = useState(null);
  const [index, setIndex] = useState(0);
  // { [bookingId]: { qrValue, activationExpiresAt } }
  const [activation, setActivation] = useState({});
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await get("bookings?status=confirmed&limit=50&sort=-createdAt");
      const all = (res?.data?.data || []).filter((b) => b?.event?._id && isUpcoming(b.event));
      const list = params?.eventId ? all.filter((b) => String(b.event._id) === String(params.eventId)) : all;
      list.sort((a, b) => new Date(a.event.startDate || 0) - new Date(b.event.startDate || 0));
      setBookings(list);
      // a ticket still inside its 15 minutes reopens activated
      list.forEach((b) => {
        if (remainingMs(b.activationExpiresAt) > 0) activate(b._id, true);
      });
    } catch (e) {
      setBookings([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params?.eventId]);

  useEffect(() => {
    load();
  }, [load]);

  const activate = async (id, silent) => {
    if (!silent) setBusy(true);
    try {
      const res = await post(`bookings/${id}/activate`);
      const data = res?.data?.data;
      if (data?.qrValue) setActivation((a) => ({ ...a, [id]: data }));
    } catch (e) {
      if (!silent) ToastMessage("Could not activate the ticket", "error");
    } finally {
      if (!silent) setBusy(false);
    }
  };

  // hide the code again once the 15 minutes are over
  useEffect(() => {
    const ids = Object.keys(activation);
    if (!ids.length) return undefined;
    const t = setInterval(() => {
      setActivation((a) => {
        const next = { ...a };
        let changed = false;
        Object.keys(next).forEach((id) => {
          if (remainingMs(next[id].activationExpiresAt) <= 0) {
            delete next[id];
            changed = true;
          }
        });
        return changed ? next : a;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [activation]);

  const current = bookings?.[index];
  const currentActivation = current ? activation[current._id] : null;

  const getDirection = () => {
    const event = current?.event;
    if (!event) return;
    const [lng, lat] = event.address?.location?.coordinates || [];
    const query =
      lat != null && lng != null
        ? `${lat},${lng}`
        : encodeURIComponent(
            [event.address?.address, event.address?.city, event.address?.country].filter(Boolean).join(", "),
          );
    const url = Platform.select({
      ios: `http://maps.apple.com/?daddr=${query}`,
      android: `http://maps.google.com/maps?daddr=${query}`,
    });
    Linking.openURL(url).catch(() => {});
  };

  const downloadPdf = async () => {
    if (!current || downloading) return;
    setDownloading(true);
    try {
      const token = await AsyncStorage.getItem("token");
      const dir = Platform.OS === "android" ? RNFS.DownloadDirectoryPath : RNFS.DocumentDirectoryPath;
      const path = `${dir}/PSC-ticket-${current._id}.pdf`;
      const { statusCode } = await RNFS.downloadFile({
        fromUrl: `${endPoints.BASE_URL}bookings/${current._id}/pdf`,
        toFile: path,
        headers: { Authorization: `Bearer ${token}` },
      }).promise;
      if (statusCode !== 200) throw new Error(String(statusCode));
      if (Platform.OS === "ios") {
        await Share.share({ url: `file://${path}` });
      } else {
        ToastMessage("Ticket saved to Downloads", "success");
      }
    } catch (e) {
      ToastMessage("Could not download the ticket", "error");
    } finally {
      setDownloading(false);
    }
  };

  const close = () => navigation.goBack();
  const several = (bookings?.length || 0) > 1;
  const cover = eventCover(current?.event);

  return (
    <View style={styles.page}>
      {cover ? <ImageFast source={{ uri: cover }} style={StyleSheet.absoluteFill} removeLoading /> : null}
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(0, 0, 0, 1)", "rgba(0, 0, 0, 0.64)"]}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.content, { paddingTop: insets.top + 8, justifyContent: several ? "space-between" : "flex-end" }]}>
        {/* header */}
        <View style={styles.header}>
          <TrimText label={several ? "Your Tickets" : "Your Ticket"} fontSize={16} fontFamily={fonts.medium} color="#FFFFFF" />
          <View style={styles.headerBrand}>
            <TrimText label="PSC" fontSize={20} fontFamily={fonts.medium} letterSpacing={-0.8} color="#FFFFFF" />
            <PscChannelLogo size={24} borderRadius={12} />
          </View>
        </View>

        {bookings === null ? (
          <View style={[styles.flexCenter]}>
            <PscSpinner color="#FFFFFF" />
          </View>
        ) : bookings.length === 0 ? (
          <View style={styles.flexCenter}>
            <EmptyState
              icon="confirmation_number"
              title="No Tickets"
              subtitle="Tickets you book for upcoming events show up here."
              action={{ label: "Close", onPress: close }}
            />
          </View>
        ) : (
          <View style={several ? null : styles.singleColumn}>
            {several ? (
              <View>
                <FlatList
                  data={bookings}
                  keyExtractor={(b) => b._id}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={CAROUSEL_W + CAROUSEL_GAP}
                  decelerationRate="fast"
                  contentContainerStyle={{ paddingHorizontal: (SCREEN_W - 24 - CAROUSEL_W) / 2, gap: CAROUSEL_GAP }}
                  style={{ marginHorizontal: -12 }}
                  onMomentumScrollEnd={(e) =>
                    setIndex(
                      Math.max(0, Math.min(bookings.length - 1, Math.round(e.nativeEvent.contentOffset.x / (CAROUSEL_W + CAROUSEL_GAP)))),
                    )
                  }
                  renderItem={({ item }) => (
                    <TicketCard
                      compact
                      booking={item}
                      holder={item.user || userData}
                      qrValue={activation[item._id]?.qrValue}
                      onClose={close}
                    />
                  )}
                />
                <View style={styles.dots}>
                  {bookings.map((b, i) => (
                    <View key={b._id} style={[styles.dot, { backgroundColor: i === index ? "#FFFFFF" : "rgba(255, 255, 255, 0.16)" }]} />
                  ))}
                </View>
              </View>
            ) : (
              <TicketCard
                booking={current}
                holder={current.user || userData}
                qrValue={currentActivation?.qrValue}
                onClose={close}
              />
            )}

            <View style={{ marginTop: 8 }}>
              <SwipeToActivate
                key={current?._id}
                active={!!currentActivation}
                expiresAt={currentActivation?.activationExpiresAt}
                busy={busy}
                onActivate={() => current && activate(current._id)}
              />
            </View>

            <View style={styles.actions}>
              <ActionTile
                label="Get Direction"
                onPress={getDirection}
                icon={(c) => <Icons family="MaterialSymbolsRoundedFilled" name="directions" size={24} color={c} />}
              />
              <ActionTile
                label="Download PDF"
                onPress={downloadPdf}
                busy={downloading}
                iconColor="#E3E3E3"
                icon={(c) => <Icons family="MaterialSymbolsRounded" name="download" size={24} color={c} />}
              />
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

export default MyTickets;

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#000000" },
  content: { flex: 1, paddingHorizontal: 12, paddingBottom: 12 },
  header: { height: 24, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  headerBrand: { flexDirection: "row", alignItems: "center", gap: 4 },
  flexCenter: { flex: 1, alignItems: "center", justifyContent: "center" },
  singleColumn: { flex: 1, justifyContent: "flex-end" },
  cardOuter: {
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    backgroundColor: "rgba(255, 255, 255, 0.16)",
  },
  cardInner: { flex: 1, overflow: "hidden", justifyContent: "space-between" },
  cardTop: { height: 40, flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  brand: { height: 24, flexDirection: "row", alignItems: "center", gap: 4 },
  eventBlock: { alignItems: "stretch" },
  qrFrame: {
    alignSelf: "center",
    borderRadius: 40,
    borderWidth: 0.76,
    borderColor: "rgba(255, 255, 255, 0.16)",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  qrWhite: { backgroundColor: "#FFFFFF", borderRadius: 28, overflow: "hidden", alignItems: "center", justifyContent: "center" },
  center: { alignItems: "center", justifyContent: "center" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 12, marginTop: 12 },
  dot: { width: 8, height: 8, borderRadius: 100 },
  swipe: { height: 64, borderRadius: 100, overflow: "hidden", justifyContent: "center" },
  swipeText: { position: "absolute", top: 0, bottom: 0, justifyContent: "center", alignItems: "center" },
  knob: {
    position: "absolute",
    left: PAD,
    top: PAD,
    width: KNOB,
    height: KNOB,
    borderRadius: 100,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  actions: { flexDirection: "row", gap: 8, marginTop: 8 },
  tile: {
    flex: 1,
    height: 120,
    borderRadius: 24,
    overflow: "hidden",
    padding: 16,
    justifyContent: "space-between",
  },
});
