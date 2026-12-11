import { useNavigation } from "@react-navigation/native";
import moment from "moment";
import { useEffect, useMemo, useState } from "react";
import {
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import DatePicker from "react-native-date-picker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import fonts from "../../../../assets/fonts";
import Blur from "../../../../components/Blur";
import CustomButton from "../../../../components/CustomButton";
import CustomSwitch from "../../../../components/CustomSwitch";
import CustomText from "../../../../components/CustomText";
import FloatingSheet from "../../../../components/FloatingSheet";
import GlassBackButton from "../../../../components/GlassBackButton";
import Icons from "../../../../components/Icons";
import { useSocket } from "../../../../components/SocketProvider";
import { useTheme } from "../../../../contexts/ThemeContext";
import { COLORS } from "../../../../utils/COLORS";
import { ToastMessage } from "../../../../utils/ToastMessage";

import CustomInput from "../../../../components/CustomInput";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import ScreenFooter from "../../../../components/ScreenFooter";
import { FieldBox, HEADER_TOP_GAP, TextFieldBox, WHITE_64 } from "../../Career/molecules/CareerUI";
/**
 * Figma Chat page "Schedule-meeting-step-2" (2212:5753) → "step-3"
 * (2212:5942 in person · 2307:7913 online) → "Select-Platform" (2307:8067).
 * Opened from the chat footer's calendar action; the result is sent into the
 * chat as a `meeting` message (card with Accept / decline).
 *
 * Header (pad 72/16/12/16, gap 12, blur): back 40 (white 8%) · "Schedule A
 * Meeting" SemiBold 24 −0.5; progress 3 × 4pt bars (white / white 8%), gap 4.
 * Step 2: quick chips 28 (pad 10, white 6% / selected white, Medium 14, gap
 * 6); months "December 2024" Medium 16 −0.5 + 7-column grid of 40 circles
 * (white 4%, picked #A19375 with #000 text), gap 8.
 * Step 3: "Meeting Details" SemiBold 16; "Online meeting" row 28 + toggle;
 * 1px 4% line; fields 56 r12 white 4% (label Medium 12 @64%, value Medium 16
 * with 16 icon, gold 16% 32 circle button); info lines Regular 12 @48%;
 * WHICH DATE? · When? side by side (189 / 154); SHARE A NOTE 160 + "0/200".
 * Footer (gradient, pad 12/12/34/12): back 48 (white 8%) + Confirm / Share
 * gold 48 Medium 18; info "By pressing “Continue” you agree with PSC …".
 */
const GOLD = "#A19375";
const NOTE_MAX = 200;
const PLATFORMS = ["Zoom", "Google Meet"];
const PLATFORM_LOGOS = {
  Zoom: require("../../../../assets/images/platforms/zoom.png"),
  "Google Meet": require("../../../../assets/images/platforms/googlemeet.png"),
};

// Client (Dec 3): a pasted link must really be a link of the picked platform
// ("meeet.google.comshsh" was accepted) — WhatsApp-style detection. The
// placeholder follows the platform too.
const LINK_RULES = {
  "Google Meet": {
    re: /^https:\/\/meet\.google\.com\/(?:[a-z]{3}-[a-z]{4}-[a-z]{3}|lookup\/[a-z0-9_-]+)(?:[/?#]\S*)?$/i,
    placeholder: "https://meet.google.com/abc-defg-hij",
    error: "Paste a Google Meet link (https://meet.google.com/abc-defg-hij).",
  },
  Zoom: {
    re: /^https:\/\/(?:[a-z0-9-]+\.)*zoom\.us\/(?:j|my|w|s|wc\/join)\/\S+$/i,
    placeholder: "https://zoom.us/j/1234567890",
    error: "Paste a Zoom meeting link (https://zoom.us/j/…).",
  },
};
export const isValidMeetingLink = (platform, link) => {
  const rule = LINK_RULES[platform];
  return !!rule && rule.re.test(String(link || "").trim());
};

const weekend = (base, weeksAhead) => {
  const d = moment(base).add(weeksAhead, "weeks");
  const sat = d.clone().day(6);
  return sat.isBefore(moment(base), "day") ? sat.add(1, "week") : sat;
};

const ScheduleMeeting = ({ route }) => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { socket } = useSocket();
  const { colors, isDark } = useTheme();
  const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
  // chat target: 1 on 1 (participant_id) or Group / Circle (conversation_id)
  const target = route?.params?.target || {};
  const recipientName = route?.params?.recipientName || "";

  const [step, setStep] = useState(2); // Figma numbering: 2 = date, 3 = details
  const today = moment().startOf("day");
  const [date, setDate] = useState(today.clone());
  const [quick, setQuick] = useState("today");
  const [time, setTime] = useState(moment().add(1, "hour").startOf("hour").toDate());
  const [timeOpen, setTimeOpen] = useState(false);
  const [online, setOnline] = useState(false);
  const [platform, setPlatform] = useState("");
  const [platformOpen, setPlatformOpen] = useState(false);
  const [link, setLink] = useState("");
  const [location, setLocation] = useState(null); // { address, latitude, longitude }
  // Select-Location / Select-Pickup-On-Map hand the pick back as a param
  const pickedLocation = route?.params?.pickedLocation;
  useEffect(() => {
    if (pickedLocation?.address) setLocation(pickedLocation);
  }, [pickedLocation]);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  const quickChips = [
    { key: "today", label: "Today", date: today.clone() },
    { key: "tomorrow", label: "Tomorrow", date: today.clone().add(1, "day") },
    { key: "weekend", label: "This weekend", date: weekend(today, 0) },
    { key: "nextWeekend", label: "Next weekend", date: weekend(today, 1) },
    { key: "month", label: "This month", date: today.clone().endOf("month").startOf("day") },
    { key: "nextMonth", label: today.clone().add(1, "month").format("MMM"), date: today.clone().add(1, "month").startOf("month") },
  ];

  // Figma: two months of 7-column grids starting on the 1st (no weekday row)
  const months = useMemo(() => {
    const out = [];
    for (let m = 0; m < 2; m++) {
      const first = today.clone().add(m, "month").startOf("month");
      const days = [];
      for (let d = 0; d < first.daysInMonth(); d++) days.push(first.clone().add(d, "day"));
      // pad the last row with the first days of the next month (Figma shows them)
      while (days.length % 7) days.push(days[days.length - 1].clone().add(1, "day"));
      out.push({ label: first.format("MMM YYYY"), days, month: first.month() });
    }
    return out;
  }, []);

  const pickDate = (d, key = null) => {
    if (d.isBefore(today, "day")) return;
    setDate(d.clone());
    setQuick(key);
  };

  const startsAt = useMemo(() => {
    const t = moment(time);
    return date.clone().hour(t.hour()).minute(t.minute()).second(0);
  }, [date, time]);

  const linkTyped = !!link.trim();
  const linkValid = isValidMeetingLink(platform, link);
  const canShare = online ? !!platform && linkValid : !!location?.address;

  const share = () => {
    if (!socket || sending) return;
    if (!canShare) {
      ToastMessage(
        online
          ? !platform
            ? "Choose the meeting platform"
            : LINK_RULES[platform]?.error || "Paste the meeting link"
          : "Choose where you will meet",
        "error",
      );
      return;
    }
    if (startsAt.isBefore(moment())) {
      ToastMessage("Pick a time in the future", "error");
      return;
    }
    setSending(true);
    socket.emit(
      "send:message",
      {
        ...target,
        type: "meeting",
        content: "Meeting",
        meeting: {
          title: online ? `${platform || "Online"} meeting` : "Meeting",
          startsAt: startsAt.toISOString(),
          online,
          platform: online ? platform || undefined : undefined,
          link: online ? link.trim() : undefined,
          location: online
            ? undefined
            : { address: location.address, lat: location.latitude ?? undefined, lng: location.longitude ?? undefined },
          note: note.trim(),
        },
      },
      (response) => {
        setSending(false);
        if (response?.success) {
          ToastMessage("Meeting shared");
          navigation.goBack();
        } else {
          ToastMessage(response?.error || "Could not share the meeting", "error");
        }
      },
    );
  };

  /* ───────────────────────── pieces ───────────────────────── */

  const Field = ({ label, value, icon, onPress, style, placeholder }) => (
    <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={[styles.field, { backgroundColor: tint(0.04) }, style]}>
      <View style={styles.fieldText}>
        <CustomText label={label} fontSize={12} fontFamily={fonts.medium} color={tint(0.64)} textTransform="uppercase" />
        <View style={styles.fieldValue}>
          {!!icon && <Icons family="MaterialSymbolsRoundedFilled" name={icon} size={16} color={value ? colors.text : tint(0.48)} />}
          <CustomText
            label={value || placeholder || ""}
            fontSize={16}
            fontFamily={fonts.medium}
            color={value ? colors.text : tint(0.48)}
            numberOfLines={1}
            containerStyle={styles.shrink}
          />
        </View>
      </View>
      <View style={styles.fieldBtn}>
        <Icons family="MaterialSymbolsRoundedFilled" name={icon || "edit"} size={16} color={GOLD} />
      </View>
    </TouchableOpacity>
  );

  const Info = ({ label, color }) => (
    <View style={styles.info}>
      <Icons family="MaterialSymbolsRounded" name="info" size={12} color={color || tint(0.48)} />
      <CustomText label={label} fontSize={12} letterSpacing={-0.36} color={color || tint(0.48)} containerStyle={styles.shrink} />
    </View>
  );

  const renderDate = () => (
    <View style={styles.dateStep}>
      <View style={styles.chips}>
        {quickChips.map((c) => {
          const on = quick === c.key;
          return (
            <TouchableOpacity
              key={c.key}
              activeOpacity={0.7}
              onPress={() => pickDate(c.date, c.key)}
              style={[styles.chip, { backgroundColor: on ? (isDark ? "#FFFFFF" : "#121212") : tint(0.06) }]}
            >
              <CustomText label={c.label} fontSize={14} fontFamily={fonts.medium} color={on ? (isDark ? "#121212" : "#FFFFFF") : tint(0.64)} />
            </TouchableOpacity>
          );
        })}
      </View>
      {months.map((m) => (
        <View key={m.label} style={styles.month}>
          <CustomText label={m.label} fontSize={16} fontFamily={fonts.medium} letterSpacing={-0.5} color={colors.text} />
          <View style={styles.grid}>
            {m.days.map((d, i) => {
              const picked = d.isSame(date, "day");
              const past = d.isBefore(today, "day");
              const overflow = d.month() !== m.month;
              return (
                <TouchableOpacity
                  key={`${m.label}-${i}`}
                  activeOpacity={0.7}
                  disabled={past || overflow}
                  onPress={() => pickDate(d)}
                  style={[
                    styles.day,
                    { backgroundColor: picked ? GOLD : tint(0.04), opacity: past || overflow ? 0.32 : 1 },
                  ]}
                >
                  <CustomText label={String(d.date())} fontSize={14} fontFamily={fonts.medium} color={picked ? "#000000" : colors.text} />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );

  const renderDetails = () => (
    <View style={styles.detailsStep}>
      <CustomText label="Meeting Details" fontSize={16} fontFamily={fonts.semiBold} letterSpacing={-0.5} color={colors.text} />
      <View style={styles.toggleRow}>
        <CustomText label="Online meeting" fontSize={16} fontFamily={fonts.medium} color={isDark ? "#F8F9FB" : colors.text} />
        <CustomSwitch value={online} setValue={setOnline} bgColor={GOLD} />
      </View>
      <View style={[styles.line, { backgroundColor: tint(0.04) }]} />

      {online ? (
        <>
          {/* Figma 2307:7962 — the shared field box (client, Dec 3: "use
              the components here"): PLATFORM · logo 14 · 6 · name ·
              chevron_right 24 @64 % */}
          <FieldBox
            label="PLATFORM"
            value={platform}
            placeholder="Select a platform"
            valueLetterSpacing={0}
            valueRowGap={6}
            chevronColor={WHITE_64}
            leading={platform ? <Image source={PLATFORM_LOGOS[platform]} style={styles.platformValueLogo} /> : null}
            onPress={() => setPlatformOpen(true)}
          />
          <View style={styles.block}>
            <TextFieldBox
              label="COPY AND PASTE THE LINK"
              value={link}
              onChangeText={setLink}
              placeholder={LINK_RULES[platform]?.placeholder || "Paste the meeting link"}
              keyboardType="url"
              autoCapitalize="none"
              valueLetterSpacing={0}
            />
            {linkTyped && platform && !linkValid ? (
              <Info label={LINK_RULES[platform].error} color="#EE1045" />
            ) : (
              <Info label="You need to create the meeting prior." />
            )}
          </View>
        </>
      ) : (
        <View style={styles.block}>
          <Field
            label="Where Will You Meet?"
            value={location?.address}
            placeholder="Choose a location"
            icon="location_on"
            onPress={() => navigation.navigate("SelectLocation", { returnTo: "ScheduleMeeting" })}
          />
          <Info label="You can change the location by clicking on the input." />
        </View>
      )}

      <View style={styles.dateTimeRow}>
        <Field label="WHICH DATE?" value={date.format("MMM D, YYYY")} icon="calendar_month" onPress={() => setStep(2)} style={{ flex: 189 }} />
        <Field label="When?" value={moment(time).format("h:mm A")} icon="schedule" onPress={() => setTimeOpen(true)} style={{ flex: 154 }} />
      </View>
      <View style={[styles.line, { backgroundColor: tint(0.04) }]} />

      {/* Figma 2307:7995: the shared multi-line input (160, label → 10 →
          text) + counter. Inside ScreenWrapper's keyboard-aware scroll, so
          the field stays visible above the keyboard while typing (client,
          Dec 3: the note was hidden under the keyboard). */}
      <CustomInput
        withLabel="SHARE A NOTE"
        value={note}
        onChangeText={(t) => setNote(t.slice(0, NOTE_MAX))}
        placeholder="I will bring my guitar at the meeting!"
        multiline
        height={160}
        maxLength={NOTE_MAX}
        cardInfo={`${note.length}/${NOTE_MAX} characters.`}
        marginBottom={0}
      />
    </View>
  );

  const back = () => (step === 3 ? setStep(2) : navigation.goBack());

  return (
    <>
    {/* Client (Dec 3): the shared screen shell — ScreenWrapper's floating
        progressive-blur header and footer and its keyboard-aware scroll
        (inputs scroll above the keyboard) instead of a one-off layout */}
    <ScreenWrapper
      scrollEnabled
      paddingHorizontal={0.1}
      backgroundColor={colors.background}
      headerUnScrollable={() => (
        <View style={[styles.header, { paddingTop: HEADER_TOP_GAP }]}>
          <View style={styles.headerRow}>
            <GlassBackButton onPress={back} fill={tint(0.08)} iconSize={20} />
            <CustomText label="Schedule A Meeting" fontSize={24} fontFamily={fonts.semiBold} letterSpacing={-0.5} color={colors.text} containerStyle={styles.shrink} />
          </View>
          <View style={styles.progress}>
            {[1, 2, 3].map((n) => (
              <View key={n} style={[styles.bar, { backgroundColor: n <= step ? colors.text : tint(0.08) }]} />
            ))}
          </View>
        </View>
      )}
      footerUnScrollable={() => (
        // shared footer box (Figma pad 12 / 12 / safe-area), info 12 below
        <ScreenFooter style={{ gap: 12 }}>
          <View style={styles.buttons}>
            {/* Figma: white 8% on a 27 background blur */}
            <GlassBackButton
              onPress={back}
              fill={tint(0.08)}
              size={48}
              iconSize={27}
              backdrop={
                <Blur blurType={isDark ? "dark" : "xlight"} blurAmount={27} borderRadius={100} pointerEvents="none" />
              }
            />
            <View style={{ flex: 1 }}>
              <CustomButton
                title={step === 2 ? "Confirm" : "Share"}
                height={48}
                fontSize={18}
                loading={sending}
                disabled={sending || (step === 3 && !canShare)}
                onPress={step === 2 ? () => setStep(3) : share}
              />
            </View>
          </View>
          <View style={[styles.info, styles.infoCenter]}>
            <Icons family="MaterialSymbolsRounded" name="info" size={12} color={tint(0.48)} />
            <CustomText fontSize={12} letterSpacing={-0.36} color={tint(0.48)}>
              {"By pressing “Continue” you agree with "}
              <Text style={{ fontFamily: fonts.medium, color: colors.text }}>PSC</Text>
              {" TOS."}
            </CustomText>
          </View>
        </ScreenFooter>
      )}
    >
      <View style={styles.content}>{step === 2 ? renderDate() : renderDetails()}</View>
    </ScreenWrapper>

      {/* ───────── pickers ───────── */}
      <DatePicker
        modal
        open={timeOpen}
        date={time}
        mode="time"
        theme={isDark ? "dark" : "light"}
        buttonColor={COLORS.buttonColor}
        confirmButtonColor={COLORS.buttonColor}
        onConfirm={(d) => {
          setTime(d);
          setTimeOpen(false);
        }}
        onCancel={() => setTimeOpen(false)}
      />
      {/* Figma Select-Platform (2307:8067): full screen #262626 · header #121212
          pad 52/12/8/12: back 40 white 4% + chevron_left 24 @64% · 16 ·
          "Platform" SemiBold 20 −0.5% · block #121212 1 below: rows 64 (pad
          16): logo 20 · 8 · Medium 16 −0.5 · radio 24 (gold / @48%), 1px 4%. */}
      <Modal visible={platformOpen} animationType="slide" onRequestClose={() => setPlatformOpen(false)}>
        <View style={[styles.screen, { backgroundColor: isDark ? "#262626" : colors.surfaceAlt }]}>
          <View style={[styles.platformHeader, { paddingTop: insets.top + 8, backgroundColor: colors.background }]}>
            <GlassBackButton onPress={() => setPlatformOpen(false)} fill={tint(0.04)} />
            <CustomText label="Platform" fontSize={20} fontFamily={fonts.semiBold} letterSpacing={-0.1} color={colors.text} />
          </View>
          <View style={{ marginTop: 1, backgroundColor: colors.background }}>
            {PLATFORMS.map((p, i) => {
              const on = platform === p;
              return (
                <TouchableOpacity
                  key={p}
                  activeOpacity={0.7}
                  onPress={() => {
                    setPlatform(p);
                    setPlatformOpen(false);
                  }}
                  style={[styles.platformRow, i > 0 && { borderTopWidth: 1, borderTopColor: tint(0.04) }]}
                >
                  <Image source={PLATFORM_LOGOS[p]} style={styles.platformLogo} />
                  <CustomText label={p} fontSize={16} fontFamily={fonts.medium} letterSpacing={-0.5} color={colors.text} containerStyle={{ flex: 1 }} />
                  <Icons
                    family="MaterialSymbolsRounded"
                    name={on ? "radio_button_checked" : "radio_button_unchecked"}
                    size={24}
                    color={on ? GOLD : tint(0.48)}
                  />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </Modal>
    </>
  );
};

export default ScheduleMeeting;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 12,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  progress: {
    flexDirection: "row",
    gap: 4,
  },
  bar: {
    flex: 1,
    height: 4,
    borderRadius: 1,
  },
  shrink: { flexShrink: 1 },
  content: {
    paddingTop: 12,
    paddingHorizontal: 12,
  },
  // step 2
  dateStep: { gap: 32 },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    height: 28,
    borderRadius: 100,
    paddingHorizontal: 10,
    justifyContent: "center",
  },
  month: { gap: 16 },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  day: {
    width: 40,
    height: 40,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  // step 3
  detailsStep: { gap: 16 },
  toggleRow: {
    minHeight: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  line: { height: 1 },
  block: { gap: 8 },
  field: {
    minHeight: 56,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  fieldText: {
    flex: 1,
    gap: 4,
  },
  fieldValue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  fieldBtn: {
    width: 32,
    height: 32,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(161, 147, 117, 0.16)",
  },
  input: {
    fontSize: 16,
    fontFamily: fonts.medium,
    paddingVertical: 0,
  },
  noteField: {
    height: 160,
    alignItems: "flex-start",
  },
  noteInput: {
    flex: 1,
  },
  dateTimeRow: {
    flexDirection: "row",
    gap: 8,
  },
  info: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  infoCenter: {
    justifyContent: "center",
  },
  footer: {
    paddingTop: 12,
    paddingHorizontal: 12,
    gap: 12,
  },
  buttons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  platformHeader: {
    paddingHorizontal: 12,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  platformValue: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  // Figma 8876:8807: 14 logo, 6 before the name
  platformValueLogo: {
    width: 14,
    height: 14,
  },
  platformLogo: {
    width: 20,
    height: 20,
  },
  platformRow: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8, // logo · 8 · name (· 12 · radio: the name flexes)
  },
});
