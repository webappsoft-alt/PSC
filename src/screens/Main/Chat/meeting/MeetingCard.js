import moment from "moment";
import { useState } from "react";
import { Linking, StyleSheet, TouchableOpacity, View } from "react-native";
import FastImage from "react-native-fast-image";
import LinearGradient from "react-native-linear-gradient";
import { useSelector } from "react-redux";
import fonts from "../../../../assets/fonts";
import Blur from "../../../../components/Blur";
import CustomText from "../../../../components/CustomText";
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
// Poppins in a 1.4em RN line box: the cap starts 0.353em below the box top
const capTop = (fs) => fs * 0.353;
const box = (fs) => fs * 1.4;

const MeetingCard = ({ item, isSender, onStatusChange, withWho }) => {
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
      <TouchableOpacity activeOpacity={0.85} onPress={open} style={styles.card}>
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
          <Blur blurType="dark" blurAmount={32} borderRadius={8} />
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
        {/* Figma 8524:12926: name cap at 161 of 240; rows 10 apart */}
        <View style={styles.bottom}>
          <CustomText
            label={proposer}
            fontSize={16}
            fontFamily={fonts.medium}
            color="#FFFFFF"
            numberOfLines={1}
          />
          <View style={styles.timeRow}>
            <Icons family="MaterialIcons" name="schedule" size={12} color="#FFFFFF" />
            <CustomText label={when ? when.format("h:mmA") : ""} fontSize={12} color="#EBEAEC" />
          </View>
          <View style={styles.placeRow}>
            <CustomText
              label={place}
              fontSize={12}
              color="#EBEAEC"
              numberOfLines={2}
              containerStyle={styles.place}
            />
            <TouchableOpacity onPress={addToCalendar} hitSlop={8} style={styles.iconBox}>
              <Icons size={24} name="calendar_add_on" family="MaterialSymbolsRounded" color="rgba(255, 255, 255, 0.64)" />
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
  // name box top = cap 161 − 0.353em
  bottom: {
    position: "absolute",
    left: 8,
    right: 8,
    top: 161 - capTop(16),
  },
  // name caps 0…11 → time row at 21 (name box ends 16.75 below the caps…)
  timeRow: {
    height: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 21 - (box(16) - capTop(16)),
  },
  // time row ends at 33 → place row at 43, 24 tall (icon top-aligned)
  placeRow: {
    height: 24,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
    overflow: "visible",
  },
  // first line's caps at the row top
  place: {
    flexShrink: 1,
    marginTop: -capTop(12),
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
    borderRadius: 20,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  accept: {
    width: 144,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.04)",
  },
  decline: { width: 64, backgroundColor: "rgba(238, 16, 69, 0.48)" },
});
