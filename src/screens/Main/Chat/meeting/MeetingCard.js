import moment from "moment";
import { useState } from "react";
import { Linking, StyleSheet, TouchableOpacity, View } from "react-native";
import FastImage from "react-native-fast-image";
import LinearGradient from "react-native-linear-gradient";
import Svg, { Path } from "react-native-svg";
import { useSelector } from "react-redux";
import fonts from "../../../../assets/fonts";
import { BlurView } from "@react-native-community/blur";
import CustomText from "../../../../components/CustomText";
import TrimText from "../../../../components/TrimText";
import Icons from "../../../../components/Icons";
import { useTheme } from "../../../../contexts/ThemeContext";
import { respondToMeeting } from "../../../../services/ChatService";
import { ToastMessage } from "../../../../utils/ToastMessage";

/**
 * Meeting message in a chat — Figma Inbox_General-Default 2212:6975
 * (8524:12906, the client's reference chat): frame 212 × 248, r20, pad 4,
 * white 4% → 20% (top to bottom) around the card 204 × 240, r16: the
 * proposer's photo (FILL) under #121212 20% → #000 48%, pad 8/8/12/8,
 * space-between; date badge 39×44 r8 (white 4% → 20%, 1pt white 16%
 * inside, blur 32: "Jan" Regular 12 / "18" SemiBold 20, #EBEAEC); bottom
 * block (gap 10): name Medium 16 white · [schedule 12 white · 4 · "6:00PM"
 * Regular 12 #EBEAEC] · [place Regular 12 #EBEAEC (2 lines) ·
 * calendar_add_on 24 @64% = add to my calendar].
 * Under a received card, 8 below: Accept 144×32 r20 (white 4% → 20% + 1pt
 * white 4%, Regular 14 white) · 4 · ✕ 64×32 r20 #EE1045 48% (close 16).
 * After a reply: the status.
 */
// Figma glyphs (exact vectors)
const CLOCK_D =
  "M5.995 1C3.235 1 1 3.24 1 6C1 8.76 3.235 11 5.995 11C8.76 11 11 8.76 11 6C11 3.24 8.76 1 5.995 1ZM6 10C3.79 10 2 8.21 2 6C2 3.79 3.79 2 6 2C8.21 2 10 3.79 10 6C10 8.21 8.21 10 6 10ZM5.89 3.5H5.86C5.66 3.5 5.5 3.66 5.5 3.86V6.22C5.5 6.395 5.59 6.56 5.745 6.65L7.82 7.895C7.99 7.995 8.21 7.945 8.31 7.775C8.415 7.605 8.36 7.38 8.185 7.28L6.25 6.13V3.86C6.25 3.66 6.09 3.5 5.89 3.5Z";
const CAL_ADD_D =
  "M17 19H15C14.7167 19 14.4792 18.9042 14.2875 18.7125C14.0958 18.5208 14 18.2833 14 18C14 17.7167 14.0958 17.4792 14.2875 17.2875C14.4792 17.0958 14.7167 17 15 17H17V15C17 14.7167 17.0958 14.4792 17.2875 14.2875C17.4792 14.0958 17.7167 14 18 14C18.2833 14 18.5208 14.0958 18.7125 14.2875C18.9042 14.4792 19 14.7167 19 15V17H21C21.2833 17 21.5208 17.0958 21.7125 17.2875C21.9042 17.4792 22 17.7167 22 18C22 18.2833 21.9042 18.5208 21.7125 18.7125C21.5208 18.9042 21.2833 19 21 19H19V21C19 21.2833 18.9042 21.5208 18.7125 21.7125C18.5208 21.9042 18.2833 22 18 22C17.7167 22 17.4792 21.9042 17.2875 21.7125C17.0958 21.5208 17 21.2833 17 21V19ZM5 20C4.45 20 3.97917 19.8042 3.5875 19.4125C3.19583 19.0208 3 18.55 3 18V6C3 5.45 3.19583 4.97917 3.5875 4.5875C3.97917 4.19583 4.45 4 5 4H6V3C6 2.71667 6.09583 2.47917 6.2875 2.2875C6.47917 2.09583 6.71667 2 7 2C7.28333 2 7.52083 2.09583 7.7125 2.2875C7.90417 2.47917 8 2.71667 8 3V4H14V3C14 2.71667 14.0958 2.47917 14.2875 2.2875C14.4792 2.09583 14.7167 2 15 2C15.2833 2 15.5208 2.09583 15.7125 2.2875C15.9042 2.47917 16 2.71667 16 3V4H17C17.55 4 18.0208 4.19583 18.4125 4.5875C18.8042 4.97917 19 5.45 19 6V11C19 11.2833 18.9042 11.5208 18.7125 11.7125C18.5208 11.9042 18.2833 12 18 12C17.7167 12 17.4792 11.9042 17.2875 11.7125C17.0958 11.5208 17 11.2833 17 11V10H5V18H11C11.2833 18 11.5208 18.0958 11.7125 18.2875C11.9042 18.4792 12 18.7167 12 19C12 19.2833 11.9042 19.5208 11.7125 19.7125C11.5208 19.9042 11.2833 20 11 20H5ZM5 8H17V6H5V8Z";

// Poppins in a 1.4em RN line box: the cap starts 0.353em below the box top
const capTop = (fs) => fs * 0.353;
const box = (fs) => fs * 1.4;

const MeetingCard = ({ item, isSender, onStatusChange, withWho, onLongPress }) => {
  const { colors } = useTheme();
  const me = useSelector((st) => st.users?.userData);
  const m = item?.meeting || {};
  // Figma 2212:6628: meta "TRAVIS 3:02 PM" (sender) above, card shows "Anto"
  // = who you are meeting. 1 on 1 → the other person; group → the group.
  // `withWho` = { name, picture, color } from the chat screen.
  const sender =
    typeof item?.senderId === "object" && item?.senderId?.firstName
      ? item.senderId
      : isSender
      ? me
      : null;
  const photo = withWho ? withWho.picture : sender?.profile?.avatar;
  const proposer =
    (withWho ? withWho.name : sender?.firstName) || m.title || "Meeting";
  const fallbackColor =
    (withWho ? withWho.color : sender?.profile?.profileColor) || "#262626";
  const [busy, setBusy] = useState(false);
  const when = m.startsAt ? moment(m.startsAt) : null;
  const status = m.status || "pending";
  const place = m.online
    ? m.platform || "Online meeting"
    : m.location?.address || "";

  const respond = async (accept) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await respondToMeeting(item._id, accept);
      if (!res?.data?.success) throw new Error("failed");
      onStatusChange?.(item._id, res.data.data.meeting);
      ToastMessage(accept ? "Meeting accepted" : "Meeting declined");
    } catch (e) {
      ToastMessage("Could not send your answer", "error");
    } finally {
      setBusy(false);
    }
  };

  const addToCalendar = () => {
    if (!when) return;
    const fmt = (d) => d.clone().utc().format("YYYYMMDDTHHmmss[Z]");
    const url =
      "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      `&text=${encodeURIComponent(m.title || `Meeting with ${proposer}`)}` +
      `&dates=${fmt(when)}/${fmt(when.clone().add(1, "hour"))}` +
      `&details=${encodeURIComponent(
        [m.note, m.online ? m.link : null].filter(Boolean).join("\n"),
      )}` +
      `&location=${encodeURIComponent(place)}`;
    Linking.openURL(url).catch(() =>
      ToastMessage("Could not open your calendar", "error"),
    );
  };

  const open = () => {
    if (m.online && m.link) Linking.openURL(m.link).catch(() => {});
    else if (m.location?.address) {
      const q = encodeURIComponent(m.location.address);
      Linking.openURL(`https://maps.apple.com/?q=${q}`).catch(() => {});
    }
  };

  const statusLabel =
    status === "accepted"
      ? "Accepted"
      : status === "declined"
      ? "Declined"
      : null; // pending: nothing (Figma)
  const statusColor =
    status === "accepted"
      ? "#64CD75"
      : status === "declined"
      ? "#EE1045"
      : "rgba(255, 255, 255, 0.64)";

  return (
    <View style={styles.wrap}>
      <View style={styles.frame}>
      <LinearGradient pointerEvents="none" colors={["rgba(255, 255, 255, 0.04)", "rgba(255, 255, 255, 0.2)"]} style={StyleSheet.absoluteFill} />
      <TouchableOpacity activeOpacity={0.85} onPress={open} onLongPress={onLongPress} delayLongPress={280} style={styles.card}>
        {photo ? (
          <FastImage
            source={{ uri: photo }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        ) : (
          <View
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: fallbackColor },
            ]}
          />
        )}
        <LinearGradient
          colors={["rgba(18, 18, 18, 0.2)", "rgba(0, 0, 0, 0.48)"]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.badge}>
          {/* Figma: plain background blur 32 (no material tint) under the
              white 4% → 20% gradient — the dark material made it too dark */}
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={32} tintFree overlayColor="transparent" />
          <LinearGradient pointerEvents="none" colors={["rgba(255, 255, 255, 0.04)", "rgba(255, 255, 255, 0.2)"]} style={StyleSheet.absoluteFill} />
          <View pointerEvents="none" style={styles.badgeStroke} />
          {/* Figma: "Jan" cap 8 from the badge top, "18" cap at 22 */}
          <CustomText
            label={when ? when.format("MMM") : "—"}
            fontSize={12}
            color="#EBEAEC"
            marginTop={8 - capTop(12)}
          />
          <CustomText
            label={when ? when.format("D") : "—"}
            fontSize={20}
            fontFamily={fonts.semiBold}
            color="#EBEAEC"
            marginTop={22 - capTop(20) - (8 - capTop(12) + box(12))}
          />
        </View>
        {/* Figma 8524:12926: bottom block (gap 10) sits on the card's 12
            bottom padding (space-between) and grows upwards — a two-line
            place pushes the name up, as in Figma. Texts are cap-trimmed
            (TrimText) so the Figma gaps apply as they are. */}
        <View style={styles.bottom}>
          <TrimText
            label={proposer}
            fontSize={16}
            fontFamily={fonts.medium}
            color="#FFFFFF"
            numberOfLines={1}
          />
          {/* icon 12 · 4 · time, centred on each other (Figma ca CENTER) */}
          <View style={styles.timeRow}>
            {/* Figma 8524:12929 vector (Material Icons Round schedule) */}
            <Svg width={12} height={12} viewBox="0 0 12 12">
              <Path d={CLOCK_D} fill="#FFFFFF" />
            </Svg>
            <TrimText label={when ? when.format("h:mmA") : ""} fontSize={12} color="#EBEAEC" />
          </View>
          <View style={styles.placeRow}>
            <TrimText
              label={place}
              fontSize={12}
              color="#EBEAEC"
              numberOfLines={2}
              containerStyle={styles.place}
            />
            <TouchableOpacity onPress={addToCalendar} hitSlop={8} style={styles.iconBox}>
              {/* Figma 8524:12935 vector (calendar_add_on) */}
              <Svg width={24} height={24} viewBox="0 0 24 24">
                <Path d={CAL_ADD_D} fill="rgba(255, 255, 255, 0.64)" />
              </Svg>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
      </View>

      {status === "pending" && !isSender ? (
        <View style={styles.actions}>
          <TouchableOpacity
            activeOpacity={0.7}
            disabled={busy}
            onPress={() => respond(true)}
            style={[styles.action, styles.accept]}
          >
            <LinearGradient pointerEvents="none" colors={["rgba(255, 255, 255, 0.04)", "rgba(255, 255, 255, 0.2)"]} style={StyleSheet.absoluteFill} />
            {/* Figma: 1pt white 4% stroke INSIDE, drawn over the fill. As a
                borderWidth it sat outside the gradient, so the bright bottom
                got a dark 1pt ring that read as a cut edge. */}
            <View pointerEvents="none" style={styles.acceptStroke} />
            <CustomText label="Accept" fontSize={14} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            disabled={busy}
            onPress={() => respond(false)}
            style={[styles.action, styles.decline]}
          >
            <Icons
              family="MaterialSymbolsRounded"
              name="close"
              size={16}
              color="#FFFFFF"
            />
          </TouchableOpacity>
        </View>
      ) : statusLabel ? (
        <CustomText
          label={statusLabel}
          fontSize={12}
          fontFamily={fonts.medium}
          color={statusColor}
          textAlign="right"
        />
      ) : null}
    </View>
  );
};

export default MeetingCard;

const styles = StyleSheet.create({
  wrap: {
    width: 212,
    gap: 8,
  },
  frame: {
    borderRadius: 20,
    padding: 4,
    overflow: "hidden",
  },
  card: {
    height: 240,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#1C1C1C",
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  badge: {
    width: 39,
    height: 44,
    borderRadius: 8,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "flex-start",
  },
  badgeStroke: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
  },
  // Figma: pad 8 / 8 / 12 / 8, block at the bottom, rows 10 apart. One
  // line of place → name cap at 161 of 240 (Figma).
  bottom: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 12,
    gap: 10,
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  // icon 24 top-aligned with the place's first cap line; no fixed height,
  // so a second line is laid out instead of cut to one line with "…"
  placeRow: {
    minHeight: 24,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  place: {
    flexShrink: 1,
  },
  iconBox: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  shrink: { flexShrink: 1 },
  actions: {
    flexDirection: "row",
    gap: 4,
  },
  action: {
    height: 32,
    // Figma r20 on a 32-tall pill renders as 16 (clamped). Passing 20 with
    // a border made iOS draw flat, cut-looking sides on Accept.
    borderRadius: 16,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  accept: {
    width: 144,
  },
  acceptStroke: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.04)",
  },
  decline: { width: 64, backgroundColor: "rgba(238, 16, 69, 0.48)" },
});
