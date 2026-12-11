import PscSpinner from "../../../../components/PscSpinner";
import PscLoader from "../../../../components/PscLoader";
import { StackActions, useNavigation } from "@react-navigation/native";
import moment from "moment";
import { memo, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Clipboard,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { PanGestureHandler, State } from "react-native-gesture-handler";
import LinearGradient from "react-native-linear-gradient";
import fonts from "../../../../assets/fonts";
import { BlurView } from "@react-native-community/blur";
import CustomText from "../../../../components/CustomText";
import TrimText from "../../../../components/TrimText";
import Icons from "../../../../components/Icons";
import Svg, { Path } from "react-native-svg";
import ImageFast from "../../../../components/ImageFast";
import { useTheme } from "../../../../contexts/ThemeContext";
import { ToastMessage } from "../../../../utils/ToastMessage";
import { translateText } from "../../../../utils/translate";
import MeetingCard from "../meeting/MeetingCard";
import AudioPlayer from "./AudioPlayer";
import ChatVideoCard from "./ChatVideoCard";
import InitialsFill from "../../../../components/InitialsFill";
import { openPagerTab } from "../../../../navigation/TabStack";
import { MENTION_COLOR, mentionSegments } from "../../../../utils/mentions";

/**
 * Figma Chat page "Inbox_General-Default" 2212:6975 (the client's reference
 * chat) messages, 20 apart, 16 from the screen edges:
 *  received — name chip 24 (r100 white 4%, pad 6/8, dot 12 · 4 · Regular 12
 *  −2%) · 8 · bubble ≤280 (r20, pad 14/12, white 4%, Medium 14 −2% lh125%
 *  white @64%) · 6 · actions 28: add_reaction · content_copy · bookmark_add
 *  · reply circles (28/30 × 28, r100 white 4%, icon 14 @64%, gap 4) [· 8 ·
 *  reactions] … report circle 28 (error 14 @64%) · 8 · "Translate" Medium
 *  12 −2% #007BFF ("translated by" Regular 10 @48% · "Google" Regular 12).
 *  sent — bubble ≤280 (r20, pad 14/12, white 4% → 20% top-to-bottom + blur
 *  32, white text); picture 160 (r20, pad 4, same gradient, photo 152 r16)
 *  · 6 · meta 12: done_all 12 (#007BFF read) · time Regular 12 −2% @48%
 *  (@64% under a picture) · 1×12 white 16% · lock 12.
 */
const MAX_W = 280;

// Figma 8813:4940 — record_voice_over (Material Icons Round), 14 box
const VOICE_A = "M5.24999 7.58341C6.53865 7.58341 7.58332 6.53875 7.58332 5.25008C7.58332 3.96142 6.53865 2.91675 5.24999 2.91675C3.96133 2.91675 2.91666 3.96142 2.91666 5.25008C2.91666 6.53875 3.96133 7.58341 5.24999 7.58341Z";
const VOICE_B = "M5.25001 8.7501C3.69251 8.7501 0.583344 9.53177 0.583344 11.0834V11.6668C0.583344 11.9876 0.845843 12.2501 1.16668 12.2501H9.33334C9.65418 12.2501 9.91668 11.9876 9.91668 11.6668V11.0834C9.91668 9.53177 6.80751 8.7501 5.25001 8.7501ZM9.02418 4.5326C9.21084 4.99344 9.21084 5.50677 9.02418 5.9676C8.91334 6.24177 8.96001 6.55094 9.17001 6.76094L9.18751 6.77844C9.52584 7.11677 10.1033 7.04677 10.325 6.62094C10.7683 5.7751 10.7683 4.78344 10.3133 3.9026C10.0917 3.47094 9.50834 3.38927 9.16418 3.73344L9.15834 3.73927C8.96001 3.94344 8.91334 4.25844 9.02418 4.5326ZM11.1883 1.68594C10.955 1.91927 10.92 2.28094 11.1125 2.54927C12.2617 4.1476 12.2558 6.28844 11.095 7.9451C10.9083 8.2076 10.9492 8.56927 11.1767 8.79677L11.1942 8.81427C11.48 9.1001 11.9642 9.07677 12.2092 8.75594C13.8133 6.69094 13.8192 3.87344 12.2092 1.74427C11.9642 1.42344 11.4742 1.4001 11.1883 1.68594Z";

const ChatBubble = ({
  isSender,
  item,
  onReply,
  onReact,
  repliedToMessage,
  userId,
  onMeetingStatus,
  allowCopy = true, // conversation settings › "Block copying"
  themeColor, // conversation settings › Theme (chat skin) for my bubbles
  senderName, // received: chip above the first message of a run
  senderColor,
  showActions = true, // received: Like / Reply / Copy row
  onSelect,
  onReport, // received: the 25 circle (report this message)
  onVoiceReply, // received: reply with a voice note
  onSave, // (no longer shown — client Nov 27 action set)
  onListen, // received: audio-reading circle (record_voice_over)
  listening, // this message is being read aloud (icon white)
  listenLoading, // the AI voice is being prepared
  // long-press on my own message → (item, { x, y, width, height }) of the
  // bubble + meta in the window (Edit / Delete overlay)
  onLongPress,
  // the overlay's copy of the bubble: no swipe-to-reply, no long-press
  frozen,
  senderSelfName, // my first name (meta above my meeting card)
  meetingWith, // { name, picture, color } — who the meeting is with
}) => {
  const { colors, isDark } = useTheme();
  const wrapRef = useRef(null);
  // long-press menu only on my own, already-sent messages (Figma
  // Hold-on-message-options 8844:11451 / -image-options 8844:11396)
  const canHold =
    !frozen &&
    !!onLongPress &&
    isSender &&
    item?.status !== "sending" &&
    !String(item?._id || "").startsWith("temp");
  const hold = () => {
    wrapRef.current?.measureInWindow?.((x, y, width, height) =>
      onLongPress(item, { x, y, width, height }),
    );
  };

  const navigation = useNavigation();
  // styles built once per theme (StyleSheet.create ran on every render)
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
  const isLiked = item?.reactions?.["❤️"]?.[userId];
  const translateX = useRef(new Animated.Value(0)).current;
  const [translated, setTranslated] = useState(null);
  const [translating, setTranslating] = useState(false);
  const isMedia = ["image", "file", "video"].includes(item?.type);
  const isMeeting = item?.type === "meeting";
  const when = moment(item?.createdAt || item?.timestamp);

  const openMention = (u) => {
    if (!u?._id) return;
    if (String(u._id) === String(userId)) {
      // my own name → the Profile tab, not a second copy of my profile
      navigation.dispatch(StackActions.popTo("TabStack"));
      openPagerTab("Profile");
      return;
    }
    navigation.navigate("UserProfile", { userId: u._id });
  };

  const handlePanGesture = (event) => {
    const { translationX } = event.nativeEvent;
    if (translationX > 50) {
      onReply && onReply(item);
      Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
    } else if (translationX > 0) {
      translateX.setValue(translationX);
    }
  };
  const handlePanStateChange = (event) => {
    if (event.nativeEvent.oldState === State.ACTIVE) {
      Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
    }
  };

  const copy = () => {
    if (item?.content) {
      Clipboard.setString(item.content);
      ToastMessage("Message copied to clipboard", "success");
    }
  };

  const translate = async () => {
    if (translated) {
      setTranslated(null);
      return;
    }
    if (!item?.content || translating) return;
    setTranslating(true);
    try {
      const t = await translateText(item.content);
      if (!t) throw new Error();
      setTranslated(t);
    } catch (e) {
      ToastMessage("Could not translate this message", "error");
    } finally {
      setTranslating(false);
    }
  };

  const textColor = isSender ? (themeColor ? "#FFFFFF" : colors.text) : tint(0.64);
  const bubbleBg = isSender ? themeColor || "transparent" : tint(0.04);
  // Figma sent bubble / picture frame: white 4% → 20%, top to bottom
  const sentGradient = <LinearGradient pointerEvents="none" colors={[tint(0.04), tint(0.2)]} style={StyleSheet.absoluteFill} />;

  // client: media picked from the gallery (not just shot) says so
  const galleryTag = item.attachment?.source === "gallery" ? (
    <View style={styles.galleryTag}>
      <CustomText label="From the gallery" fontSize={10} fontFamily={fonts.medium} color="#FFFFFF" />
    </View>
  ) : null;
  const isVideo = isMedia && item?.type !== "image";
  const media = isVideo && (item.attachment?.url || item.attachment?.uri) ? (
    // Figma video card: 16:9 / 9:16 sizes, inline play + volume, PSC loader
    <ChatVideoCard
      uri={item.attachment.url || item.attachment.uri}
      dimensions={item.attachment?.dimensions}
      duration={item.attachment?.duration}
      sending={item.status === "sending"}
      gradientColors={[tint(0.04), tint(0.2)]}
      galleryTag={galleryTag}
      onLongPress={canHold ? hold : undefined}
    />
  ) : isMedia && (item.attachment?.url || item.attachment?.uri) && (
    <View style={styles.mediaBox}>
      {sentGradient}
      <ImageFast isView onLongPress={canHold ? hold : undefined} source={{ uri: item.attachment.url || item.attachment.uri }} style={styles.media} />
      {galleryTag ? (
        <View pointerEvents="none" style={styles.galleryTagWrap}>
          {galleryTag}
        </View>
      ) : null}
      {item.status === "sending" && (
        <View style={styles.mediaLoading}>
          <PscSpinner color="#FFFFFF" size="small" />
        </View>
      )}
    </View>
  );

  const body = isMeeting ? (
    <View style={[styles.meetingWrap, !isSender && { alignItems: "flex-start" }]}>
      <MeetingCard onLongPress={canHold ? hold : undefined} item={item} isSender={isSender} onStatusChange={onMeetingStatus} withWho={meetingWith} />
    </View>
  ) : (
    <>
      {media}
      {item?.type === "voice" && (
        <AudioPlayer
          audioUri={item.attachment?.url}
          duration={item.attachment?.duration || 0}
          isPending={item.status === "sending"}
          isSender={isSender}
        />
      )}
      {(item?.type === "text" || (item?.type !== "voice" && !!item?.content)) && (
        <View style={[styles.bubble, { backgroundColor: bubbleBg }]}>
          {/* Figma: a plain background blur 32 (no material tint) under the
              white 4% → 20% gradient — the dark material washed the bubble
              flat grey and hid the gradient (client, Dec 1) */}
          {isSender && !themeColor && (
            <BlurView
              pointerEvents="none"
              style={StyleSheet.absoluteFill}
              blurType={isDark ? "dark" : "xlight"}
              blurAmount={32}
              tintFree
              overlayColor="transparent"
            />
          )}
          {isSender && !themeColor && sentGradient}
          {/* both bubbles are dark now (received white 4%): same quote */}
          {repliedToMessage && (
            <View style={[styles.quote, { borderLeftColor: "#A19375" }]}>
              <CustomText label={repliedToMessage.senderName || "User"} fontSize={12} fontFamily={fonts.medium} color="#A19375" />
              <CustomText label={repliedToMessage.content || "📷 Media"} fontSize={12} color={tint(0.64)} numberOfLines={2} />
            </View>
          )}
          <TrimText
            label={translated || !item?.mentions?.length ? translated || item?.content : undefined}
            fontSize={14}
            fontFamily={fonts.medium}
            letterSpacing={-0.28}
            color={textColor}
          >
            {/* "@" mentions: photo 14 r2 · 4 · name one weight up (SemiBold)
                in the mention blue, no "@"; tap → their profile */}
            {!translated && item?.mentions?.length
              ? mentionSegments(item.content, item.mentions).map((seg, i) => {
                  const u = seg.mention?.user;
                  if (!seg.mention || !u?._id) return <Text key={i}>{seg.text}</Text>;
                  return (
                    <Text key={i} suppressHighlighting onPress={() => openMention(u)}>
                      <View style={styles.mentionPhoto}>
                        {u?.profile?.avatar ? (
                          <ImageFast source={{ uri: u.profile.avatar }} style={styles.mentionPhotoImg} />
                        ) : (
                          <InitialsFill user={u} size={14} />
                        )}
                      </View>
                      {/* 4pt gap: margins on inline views are ignored */}
                      <Text style={styles.mentionGap}>{" "}</Text>
                      <Text style={styles.mentionName}>{seg.text}</Text>
                    </Text>
                  );
                })
              : null}
          </TrimText>
        </View>
      )}
      {/* Figma 8980:4623: "Edited" Regular 10 −2% @48% · 2 · edit 12 @64%,
          a 12 row 6 under the bubble (above the time) */}
      {!!item?.editedAt && item?.type === "text" && (
        <View style={styles.edited}>
          <CustomText label="Edited" fontSize={10} letterSpacing={-0.2} color={tint(0.48)} />
          <Icons family="MaterialSymbolsRoundedFilled" name="edit" size={12} color={tint(0.64)} />
        </View>
      )}
    </>
  );

  // meta under a picture is @64%, under text @48% (Figma 8524:12895 / 8517:12715)
  const metaColor = isMedia || isMeeting ? tint(0.64) : tint(0.48);
  const reactionKeys = item?.reactions && typeof item.reactions === "object" ? Object.keys(item.reactions) : [];
  // Figma action circle: 28 tall, icon 14 @64% (white when active)
  // icon families matched to the Figma vectors glyph-by-glyph (IoU vs the
  // 3× exports): add_reaction = Symbols filled, content_copy / bookmark_add /
  // report = Symbols outline, reply = classic Material Icons (solid arrow)
  const action = (icon, width, onPress, active, label, family = "MaterialSymbolsRounded") => (
    <TouchableOpacity
      key={icon}
      activeOpacity={0.7}
      onPress={onPress}
      accessibilityLabel={label}
      style={[styles.action, { width, backgroundColor: tint(0.04) }]}
    >
      <Icons family={family} name={icon} size={14} color={active ? colors.text : tint(0.64)} />
    </TouchableOpacity>
  );

  return (
    <PanGestureHandler
      enabled={!frozen}
      onGestureEvent={handlePanGesture}
      onHandlerStateChange={handlePanStateChange}
      activeOffsetX={[-20, 20]}
    >
      <Animated.View
        ref={wrapRef}
        collapsable={false}
        style={[
          styles.wrap,
          isSender ? styles.sent : styles.received,
          // the last line of the message decides the gap to the next one
          isSender ? styles.wrapMeta : item?.type === "text" ? styles.wrapText : null,
          { transform: [{ translateX }] },
          // the overlay copy sits exactly on the measured box
          frozen && styles.frozen,
        ]}
      >
        {!isSender && !!senderName && (
          <View style={[styles.nameChip, { backgroundColor: tint(0.04) }]}>
            <View style={[styles.dot, { backgroundColor: senderColor || "#397050" }]} />
            <CustomText label={senderName} fontSize={12} letterSpacing={-0.24} color={colors.text} />
          </View>
        )}

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => onSelect?.(item)}
          onLongPress={canHold ? hold : undefined}
          delayLongPress={280}
          disabled={(isMeeting && !canHold) || frozen}
          style={isSender ? styles.sentGroup : styles.receivedGroup}
        >
          {body}
        </TouchableOpacity>

        {/* Figma 2212:6975: the meta row sits under every sent message,
            meeting card included */}
        {isSender && (
          <View style={styles.meta}>
            {item.status === "sending" ? (
              <Icons family="MaterialSymbolsRounded" name="schedule" size={12} color={metaColor} />
            ) : (
              <Icons
                family="MaterialSymbolsRounded"
                name={item?.deliveryStatus?.delivered || item?.deliveryStatus?.read ? "done_all" : "done"}
                size={12}
                color={item?.deliveryStatus?.read ? "#007BFF" : metaColor}
              />
            )}
            <CustomText label={`${when.format("hh:mm a")} - ${when.format("MMM D, YYYY")}`} fontSize={12} letterSpacing={-0.24} color={metaColor} />
            <View style={[styles.sep, { backgroundColor: tint(0.16) }]} />
            <Icons family="MaterialSymbolsRounded" name="lock" size={12} color={metaColor} />
          </View>
        )}

        {!isSender && !isMeeting && showActions && (
          <View style={styles.actions}>
            <View style={styles.chips}>
              {/* client (Nov 27): Reaction · Copy text · Reply · Audio reading
                  (accessibility) — Figma 8813:4926, every circle 28 */}
              {action("add_reaction", 28, () => onReact && onReact(item._id, "❤️"), isLiked, "React", "MaterialSymbolsRoundedFilled")}
              {allowCopy && item?.type !== "voice" && action("content_copy", 28, copy, false, "Copy")}
              {action("reply", 28, () => onReply && onReply(item), false, "Reply", "MaterialIcons")}
              {item?.type === "text" && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => onListen?.(item)}
                  accessibilityLabel={listening ? "Stop reading" : "Read aloud"}
                  style={[styles.action, { width: 28, backgroundColor: tint(0.04) }]}
                >
                  {/* Figma vector (Material Icons Round record_voice_over) */}
                  {listenLoading ? (
                    <PscSpinner size="small" color={colors.text} style={{ transform: [{ scale: 0.6 }] }} />
                  ) : (
                    <Svg width={14} height={14} viewBox="0 0 14 14">
                      <Path d={VOICE_A} fill={listening ? colors.text : tint(0.64)} />
                      <Path d={VOICE_B} fill={listening ? colors.text : tint(0.64)} />
                    </Svg>
                  )}
                </TouchableOpacity>
              )}
              {reactionKeys.length > 0 && (
                <View style={styles.reactions}>
                  {reactionKeys.map((emoji) => (
                    <CustomText key={emoji} label={emoji} fontSize={12} />
                  ))}
                </View>
              )}
            </View>
            <TouchableOpacity activeOpacity={0.7} onPress={() => onReport?.(item)} accessibilityLabel="Report" style={[styles.seen, { backgroundColor: tint(0.04) }]}>
              <Icons family="MaterialSymbolsRounded" name="report" size={14} color={tint(0.64)} />
            </TouchableOpacity>
          </View>
        )}

        {!isSender && item?.type === "text" && (
          <TouchableOpacity activeOpacity={0.7} onPress={translate} disabled={translating} style={styles.translatedRow}>
            {/* loading: the PSC loader at the text height, in the text blue */}
            {translating && <PscLoader size={12} color="#007BFF" />}
            <CustomText label={translated ? "Show original" : "Translate"} fontSize={12} fontFamily={fonts.medium} letterSpacing={-0.24} color="#007BFF" />
            {!!translated && <CustomText label="translated by" fontSize={10} letterSpacing={-0.2} color={tint(0.48)} />}
            {!!translated && <CustomText label="Google" fontSize={12} letterSpacing={-0.24} color={tint(0.48)} />}
          </TouchableOpacity>
        )}
      </Animated.View>
    </PanGestureHandler>
  );
};

// Perf: the conversation screen re-renders on every keystroke (its input
// text is screen state) and on every socket event; without this every
// visible bubble re-rendered each time (typing lag in long chats). The
// callbacks are re-created per render by the list's renderItem and only
// close over the bubble's own message plus stable setters, so they are
// ignored here; everything else (incl. the small meetingWith / replied-to
// objects, compared by value) must be equal for the bubble to be skipped.
const shallowEq = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.is(a[k], b[k]));
};
const BY_VALUE = new Set(["meetingWith", "repliedToMessage"]);
const bubblePropsEqual = (prev, next) => {
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  for (const k of keys) {
    const a = prev[k];
    const b = next[k];
    if (typeof a === "function" && typeof b === "function") continue;
    if (BY_VALUE.has(k)) {
      if (!shallowEq(a, b)) return false;
      continue;
    }
    if (!Object.is(a, b)) return false;
  }
  return true;
};

export default memo(ChatBubble, bubblePropsEqual);

const createStyles = (colors, isDark) =>
  StyleSheet.create({
    wrap: {
      marginBottom: 20, // Figma: messages 20 apart
    },
    frozen: { marginBottom: 0, marginTop: 0 },
    // Figma 8428:6553: photo 14 × 14 (round per client), 4 before the name
    // inline views sit on the baseline: move the photo down so its centre
    // meets the centre of the capitals (Poppins cap ≈ 0.7 × 14)
    mentionPhoto: {
      width: 14,
      height: 14,
      borderRadius: 7, // round (client)
      overflow: "hidden",
      transform: [{ translateY: 2 }],
    },
    mentionGap: {
      fontSize: 14,
      letterSpacing: 0,
    },
    mentionPhotoImg: {
      width: 14,
      height: 14,
    },
    mentionName: {
      fontFamily: fonts.semiBold,
      color: MENTION_COLOR,
    },
    sent: {
      alignItems: "flex-end",
    },
    received: {
      alignItems: "flex-start",
    },
    sentGroup: {
      alignItems: "flex-end",
      gap: 6,
    },
    receivedGroup: {
      alignItems: "flex-start",
      gap: 8,
    },
    nameChip: {
      height: 24,
      borderRadius: 100,
      paddingLeft: 6,
      paddingRight: 8,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginBottom: 8,
    },
    dot: {
      width: 12,
      height: 12,
      borderRadius: 100,
    },
    bubble: {
      maxWidth: MAX_W,
      borderRadius: 20,
      paddingVertical: 14,
      paddingHorizontal: 12,
      overflow: "hidden",
    },
    quote: {
      borderLeftWidth: 2,
      paddingLeft: 8,
      marginBottom: 8,
      gap: 2,
    },
    mediaBox: {
      width: 160,
      height: 160,
      borderRadius: 20,
      padding: 4,
      overflow: "hidden",
    },
    media: {
      width: 152,
      height: 152,
      borderRadius: 16,
      overflow: "hidden",
    },
    galleryTagWrap: { position: "absolute", top: 8, left: 0, right: 0, alignItems: "center" },
    edited: {
      height: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
    },
  galleryTag: {
    height: 20,
    paddingHorizontal: 8,
    borderRadius: 100,
    justifyContent: "center",
    backgroundColor: "rgba(18, 18, 18, 0.56)",
  },
  mediaLoading: {
      ...StyleSheet.absoluteFillObject,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(0, 0, 0, 0.3)",
    },
    // Figma row 12, 6 under the bubble; the 12pt text box is 16.8 (2.4
    // over / under the 12 row) — taken off both gaps (see wrapMeta)
    meta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 6 - 2.4,
    },
    wrapMeta: {
      marginBottom: 20 - 2.4,
    },
    sep: {
      width: 1,
      height: 12,
    },
    actions: {
      width: MAX_W,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 5,
      marginTop: 6,
    },
    chips: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      flexShrink: 1,
    },
    chip: {
      height: 25,
      borderRadius: 100,
      paddingHorizontal: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    chipIcon: {
      paddingHorizontal: 8,
    },
    action: {
      height: 28,
      borderRadius: 100,
      alignItems: "center",
      justifyContent: "center",
    },
    seen: {
      width: 28,
      height: 28,
      borderRadius: 100,
      alignItems: "center",
      justifyContent: "center",
    },
    // Figma: caps 8 under the actions. The 12pt text box (16.8) is kept
    // whole — the row must not let glyphs hang outside the message (the
    // list clipped them): its 4.2 above the caps comes off the gap here and
    // the 4.2 under the baseline off the 20 to the next message (wrapText)
    translatedRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 8 - 0.353 * 12,
    },
    wrapText: {
      marginBottom: 20 - 0.35 * 12,
    },
    meetingWrap: {
      alignItems: "flex-end",
      gap: 8,
    },
    // Figma: 12 tall row, 8 above the card (text/icon boxes may overflow)
    meetingMeta: {
      height: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      overflow: "visible",
    },
    meetingSep: {
      width: 1,
      height: 8,
      borderRadius: 100,
      backgroundColor: "#828186",
    },
    // Figma 8517:12666: 16 after the circles, 8 apart
    reactions: {
      height: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginLeft: 4,
    },
    reaction: {
      borderRadius: 100,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
  });
