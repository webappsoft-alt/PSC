import { StackActions, useNavigation } from "@react-navigation/native";
import moment from "moment";
import { useRef, useState } from "react";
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
import Video from "react-native-video";
import fonts from "../../../../assets/fonts";
import Blur from "../../../../components/Blur";
import CustomText from "../../../../components/CustomText";
import Icons from "../../../../components/Icons";
import ImageFast from "../../../../components/ImageFast";
import { useTheme } from "../../../../contexts/ThemeContext";
import { ToastMessage } from "../../../../utils/ToastMessage";
import { translateText } from "../../../../utils/translate";
import MeetingCard from "../meeting/MeetingCard";
import AudioPlayer from "./AudioPlayer";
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
  onSave, // received: bookmark_add circle
  senderSelfName, // my first name (meta above my meeting card)
  meetingWith, // { name, picture, color } — who the meeting is with
}) => {
  const { colors, isDark } = useTheme();
  const navigation = useNavigation();
  const styles = createStyles(colors, isDark);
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

  const media = isMedia && (item.attachment?.url || item.attachment?.uri) && (
    <View style={styles.mediaBox}>
      {sentGradient}
      {item?.type === "image" ? (
        <ImageFast isView source={{ uri: item.attachment.url || item.attachment.uri }} style={styles.media} />
      ) : (
        <Video
          source={{ uri: item.attachment.url || item.attachment.uri }}
          style={styles.media}
          resizeMode="cover"
          controls
          muted
          playInBackground={false}
          playWhenInactive={false}
        />
      )}
      {/* client: media picked from the gallery (not just shot) says so */}
      {item.attachment?.source === "gallery" && (
        <View pointerEvents="none" style={styles.galleryTagWrap}>
          <View style={styles.galleryTag}>
            <CustomText label="From the gallery" fontSize={10} fontFamily={fonts.medium} color="#FFFFFF" />
          </View>
        </View>
      )}
      {item.status === "sending" && (
        <View style={styles.mediaLoading}>
          <ActivityIndicator color="#FFFFFF" size="small" />
        </View>
      )}
    </View>
  );

  const body = isMeeting ? (
    <View style={[styles.meetingWrap, !isSender && { alignItems: "flex-start" }]}>
      <MeetingCard item={item} isSender={isSender} onStatusChange={onMeetingStatus} withWho={meetingWith} />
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
          {isSender && !themeColor && <Blur blurType={isDark ? "dark" : "xlight"} blurAmount={32} borderRadius={20} />}
          {isSender && !themeColor && sentGradient}
          {repliedToMessage && (
            <View style={[styles.quote, { borderLeftColor: isSender ? "#A19375" : "#121212" }]}>
              <CustomText label={repliedToMessage.senderName || "User"} fontSize={12} fontFamily={fonts.medium} color={isSender ? "#A19375" : "#121212"} />
              <CustomText label={repliedToMessage.content || "📷 Media"} fontSize={12} color={isSender ? tint(0.64) : "rgba(18, 18, 18, 0.64)"} numberOfLines={2} />
            </View>
          )}
          <CustomText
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
          </CustomText>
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
    <PanGestureHandler onGestureEvent={handlePanGesture} onHandlerStateChange={handlePanStateChange} activeOffsetX={[-20, 20]}>
      <Animated.View style={[styles.wrap, isSender ? styles.sent : styles.received, { transform: [{ translateX }] }]}>
        {!isSender && !!senderName && (
          <View style={[styles.nameChip, { backgroundColor: tint(0.04) }]}>
            <View style={[styles.dot, { backgroundColor: senderColor || "#397050" }]} />
            <CustomText label={senderName} fontSize={12} letterSpacing={-0.24} color={colors.text} />
          </View>
        )}

        <TouchableOpacity activeOpacity={0.9} onPress={() => onSelect?.(item)} disabled={isMeeting} style={isSender ? styles.sentGroup : styles.receivedGroup}>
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
              {action("add_reaction", 28, () => onReact && onReact(item._id, "❤️"), isLiked, "React", "MaterialSymbolsRoundedFilled")}
              {allowCopy && item?.type !== "voice" && action("content_copy", 30, copy, false, "Copy")}
              {action("bookmark_add", 28, () => onSave?.(item), false, "Save")}
              {action("reply", 30, () => onReply && onReply(item), false, "Reply", "MaterialIcons")}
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
            <CustomText label={translated ? "Show original" : "Translate"} fontSize={12} fontFamily={fonts.medium} letterSpacing={-0.24} color="#007BFF" />
            {!!translated && <CustomText label="translated by" fontSize={10} letterSpacing={-0.2} color={tint(0.48)} />}
            {!!translated && <CustomText label="Google" fontSize={12} letterSpacing={-0.24} color={tint(0.48)} />}
            {translating && <ActivityIndicator size="small" color={tint(0.48)} />}
          </TouchableOpacity>
        )}
      </Animated.View>
    </PanGestureHandler>
  );
};

export default ChatBubble;

const createStyles = (colors, isDark) =>
  StyleSheet.create({
    wrap: {
      marginBottom: 20, // Figma: messages 20 apart
    },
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
    meta: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 6,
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
    translatedRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 8,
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
