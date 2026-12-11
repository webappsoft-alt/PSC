import { useFocusEffect, useIsFocused, useNavigation } from "@react-navigation/native";
import { useMemo, useCallback, useEffect, useRef, useState } from "react";
import { CameraRoll } from "@react-native-camera-roll/camera-roll";
import { check, PERMISSIONS, RESULTS } from "react-native-permissions";
import {
  AppState,
  FlatList,
  LayoutAnimation,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from "react-native";
import fonts from "../../../assets/fonts";
import CustomText from "../../../components/CustomText";
import Icons from "../../../components/Icons";
import { useSelector } from "react-redux";
import { Images } from "../../../assets/images";
import ScreenWrapper, {
  ScreenFlatList,
  ScreenHeaderSpacer,
} from "../../../components/ScreenWrapper";
import { useSocket } from "../../../components/SocketProvider";
import UploadImageCustom from "../../../components/UploadImageCustom";
import { deleteChatMessage, editChatMessage, getMessageSpeech, getMessages } from "../../../services/ChatService";
import Video from "react-native-video";
import MessageActionsOverlay from "./molecules/MessageActionsOverlay";
import { COLORS } from "../../../utils/COLORS";
import { ToastMessage } from "../../../utils/ToastMessage";
import { uploadAndGetUrl, uploadFileGetUrl } from "../../../utils/constants";
import {
  hasProfilePin,
  isConversationUnlocked,
} from "../../../utils/profileLock";
import ChatBubble from "./molecules/ChatBubble";
import ChatBubbleSkeleton from "./molecules/ChatBubbleSkeleton";
import ChatFooter from "./molecules/ChatFooter";
import ChatHeader from "./molecules/ChatHeader";
import GifPreviewSheet from "./molecules/GifPreviewSheet";
import PhotoSharingPreview from "./molecules/PhotoSharingPreview";
import { openCamera, openPicker } from "react-native-image-crop-picker";
import moment from "moment";
import AnimatedListItem from "../../../utils/AnimatedListItem";
import { useTheme } from "../../../contexts/ThemeContext";
import { insertMentionWithPic, mentionName, mentionRanges, stripMentionPics } from "../../../utils/mentions";
import ImageFast from "../../../components/ImageFast";
import UserBadge from "../../../components/UserBadge";
import TrimText from "../../../components/TrimText";
import InitialsFill from "../../../components/InitialsFill";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  KeyboardChatScrollView,
  KeyboardStickyView,
  useKeyboardController,
} from "react-native-keyboard-controller";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}
// the list closes / reflows smoothly when a message goes away or changes
const smoothLayout = () =>
  LayoutAnimation.configureNext(
    LayoutAnimation.create(240, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity),
  );

/**
 * Figma Inbox_General-Default 2212:6975 dividers (full screen width):
 *  left line 0.5pt white 16% · 8 · label · 8 · right line 1pt white 16% at
 *  50% layer opacity.
 *  Date: chip 20 (r100 white 4%, pad 0/8) "MAR 12, 2025" Regular 12 @64%.
 *  Info ("YOU MATCHED WITH JENSEN ON JAN 4, 2026", "CATIA IS NOT AVAILABLE
 *  AT THE MOMENT"): row 12, Regular 12 @64% uppercase (the name Medium white).
 */
const dayKey = (m) => moment(m?.createdAt || m?.timestamp).format("YYYY-MM-DD");
const dayLabel = (m) => {
  const d = moment(m?.createdAt || m?.timestamp);
  if (d.isSame(moment(), "day")) return "TODAY";
  if (d.isSame(moment().subtract(1, "day"), "day")) return "YESTERDAY";
  return d.format("MMM D, YYYY").toUpperCase();
};
const useTint = () => {
  const { isDark } = useTheme();
  return (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
};
const Lines = ({ children, height = 20, style }) => {
  const tint = useTint();
  return (
    <View style={[dividerStyles.row, { height }, style]}>
      <View style={[dividerStyles.left, { backgroundColor: tint(0.16) }]} />
      {children}
      <View style={[dividerStyles.right, { backgroundColor: tint(0.08) }]} />
    </View>
  );
};
const DateDivider = ({ label }) => {
  const tint = useTint();
  return (
    <Lines style={dividerStyles.spaced}>
      <View style={[dividerStyles.chip, { backgroundColor: tint(0.04) }]}>
        <CustomText label={label} fontSize={12} color={tint(0.64)} />
      </View>
    </Lines>
  );
};
// `parts`: [{ text, strong }] — strong = Medium white (the person's name)
const InfoDivider = ({ parts, style }) => {
  const tint = useTint();
  return (
    <Lines height={12} style={style}>
      <CustomText fontSize={12} color={tint(0.64)} textAlign="center" containerStyle={dividerStyles.text}>
        {parts.map((p, i) => (
          <Text key={i} style={p.strong ? { fontFamily: fonts.medium, color: tint(1) } : null}>
            {String(p.text || "").toUpperCase()}
          </Text>
        ))}
      </CustomText>
    </Lines>
  );
};
const dividerStyles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: -16, // full screen width (messages pad 16)
  },
  spaced: {
    marginBottom: 20,
  },
  left: {
    flex: 1,
    minWidth: 24,
    height: 0.5,
  },
  right: {
    flex: 1,
    minWidth: 24,
    height: 1,
  },
  chip: {
    height: 20,
    borderRadius: 100,
    paddingHorizontal: 8,
    justifyContent: "center",
  },
  text: {
    flexShrink: 1,
  },
});

// New gallery photo shortcut (as in Viral): photos added in the last 10 min.
const RECENT_MEDIA_WINDOW_MS = 10 * 60 * 1000;

// The socket acks a send with { success, message: <saved message> } (older
// code read `data`): take whichever holds the saved message object.
const sentMessage = (response) => {
  const m = response?.message ?? response?.data;
  return m && typeof m === "object" && m._id ? m : null;
};

const InboxScreen = ({ route }) => {
  const navigation = useNavigation();
  const { socket } = useSocket();
  const flatListRef = useRef(null);
  const users = useSelector((state) => state.users);
  const userData = users?.userData;
  const userId = userData?._id;
  const isFocus = useIsFocused();
  const { colors, isDark } = useTheme();
  // styles built once per theme (StyleSheet.create ran on every render)
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);

  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  // "@" mentions picked while typing: [{ user, name }] (ranges derive from text)
  const [inputMentions, setInputMentions] = useState([]);
  const inputRanges = mentionRanges(inputText, inputMentions);
  const [replyMessage, setReplyMessage] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [typingTimeout, setTypingTimeout] = useState(null);
  const [otherUserTyping, setOtherUserTyping] = useState(false);
  const [imageModal, setImageModal] = useState(false);
  const [imgLoading, setImgLoading] = useState(false);
  const [footerHeight, setFooterHeight] = useState(0);
  // Group / Circle welcome text, shown (centred) only to a new member
  const [welcome, setWelcome] = useState(null);
  // "Secure with PIN code": the chat stays hidden until the PIN is entered
  const [locked, setLocked] = useState(false);
  const [security, setSecurity] = useState({});
  const [themeColor, setThemeColor] = useState("");
  const [matchedAt, setMatchedAt] = useState(null);
  const [otherInfo, setOtherInfo] = useState(route?.params?.otherUser || null);
  const [recordSignal, setRecordSignal] = useState(0);
  const [scrolledUp, setScrolledUp] = useState(false);
  const [mediaPreview, setMediaPreview] = useState(null); // Photo-sharing-preview
  // long-press menu on my own message: { item, rect, isSender, render }
  const [hold, setHold] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  // audio reading: { id, loading } of the message being read aloud
  const [reading, setReading] = useState(null);
  const readingRef = useRef(null);
  const [gifPreview, setGifPreview] = useState(null); // GIF-Preview
  const comingSoon = (what) => () => ToastMessage(`${what} is coming soon`);
  const pinShown = useRef(false);
  const cameraRef = useRef(null);

  // Viral: the newest gallery photo (added in the last 10 min) shows as a
  // shortcut in the chat bar. Only read when photo access is already given —
  // this never prompts; once used it disappears.
  const [recentMedia, setRecentMedia] = useState(null); // { id, uri, node }
  const usedRecentMediaIds = useRef(new Set());
  const checkRecentMedia = useCallback(async () => {
    try {
      let allowed = false;
      if (Platform.OS === "ios") {
        const st = await check(PERMISSIONS.IOS.PHOTO_LIBRARY);
        allowed = st === RESULTS.GRANTED || st === RESULTS.LIMITED;
      } else {
        const perm =
          Platform.Version >= 33
            ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_IMAGES
            : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
        allowed = await PermissionsAndroid.check(perm);
      }
      if (!allowed) {
        setRecentMedia(null);
        return;
      }
      const page = await CameraRoll.getPhotos({ first: 1, assetType: "Photos", include: ["filename", "imageSize", "fileSize"] });
      const node = page?.edges?.[0]?.node;
      const addedAt = node ? Math.max(node.timestamp || 0, node.modificationTimestamp || 0) * 1000 : 0;
      const id = node?.id || node?.image?.uri;
      if (!node || !id || usedRecentMediaIds.current.has(id) || Date.now() - addedAt > RECENT_MEDIA_WINDOW_MS) {
        setRecentMedia(null);
        return;
      }
      // iOS gives ph:// URIs: resolve the file so it can be shown and uploaded
      let uri = node.image?.uri;
      if (Platform.OS === "ios" && node.id) {
        const full = await CameraRoll.iosGetImageDataById(node.id, { convertHeicImages: true });
        uri = full?.node?.image?.filepath || full?.node?.image?.uri || uri;
      }
      if (!uri || String(uri).startsWith("ph://")) {
        setRecentMedia(null);
        return;
      }
      setRecentMedia({ id, uri, node });
    } catch (e) {
      setRecentMedia(null);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      checkRecentMedia();
      const sub = AppState.addEventListener("change", (st) => {
        if (st === "active") checkRecentMedia();
      });
      return () => sub.remove();
    }, [checkRecentMedia]),
  );
  const openRecentMedia = () => {
    if (!recentMedia?.uri) return;
    const { id, uri, node } = recentMedia;
    usedRecentMediaIds.current.add(id);
    setRecentMedia(null);
    const path = uri.startsWith("file://") || uri.startsWith("content://") ? uri : `file://${uri}`;
    handleMediaSelect({
      path,
      mime: "image/jpeg",
      width: node?.image?.width,
      height: node?.image?.height,
      size: node?.image?.fileSize,
      filename: node?.image?.filename || path.split("/").pop(),
      source: "gallery",
    });
  };

  const otherUser = route?.params?.otherUser || null;
  // header "CEO at [logo] Nvidia": the current Career experience picked from
  // the company directory (same rule as the creator summary)
  const otherCurrentExp =
    (Array.isArray(otherInfo?.experiences) ? otherInfo.experiences : []).find(
      (e) => e?.current && e?.company,
    ) || null;
  // Figma: city only ("Los Angeles")
  const otherLocation = otherInfo?.location?.city || otherInfo?.location?.country || null;
  const recipientId = route?.params?.recipientId; // This is the user ID of the other person
  const recipientName = route?.params?.recipientName || "Chat";
  const conversationId = route?.params?.conversationId; // Optional, can be derived or passed
  // Group / Circle chat: messages go to the conversation, not one person
  const isGroup = !!route?.params?.isGroup && !!conversationId;
  const memberCount = route?.params?.memberCount;
  // "@" candidates always offered in this chat: the group's members, or the
  // 1-on-1 counterpart (the people you follow are merged in by MentionList)
  const routeMembers = route?.params?.members;
  const target = isGroup
    ? { conversation_id: conversationId }
    : { participant_id: recipientId };
  const lockKey = conversationId || recipientId;

  // Same PIN as the profile selector (client). No PIN yet → define it first.
  const requirePin = () => {
    pinShown.current = true;
    navigation.navigate("PinVerification", {
      mode: hasProfilePin(users, userId) ? "enter" : "define",
      purpose: "unlock",
      accountId: userId,
      unlockId: lockKey,
    });
  };

  useEffect(() => {
    if (!isFocus || !locked) return;
    if (isConversationUnlocked(lockKey)) setLocked(false);
    else if (pinShown.current) navigation.goBack(); // left the PIN screen
  }, [isFocus]);

  const fetchMessages = async (loading) => {
    try {
      setLoading(loading);
      const idToUse = conversationId || recipientId;
      if (!idToUse) return;

      const res = await getMessages(idToUse);
      if (res?.data?.success) {
        const next = res.data.messages || [];
        setMessages((prev) => {
          // a quiet refresh that brings back the same messages keeps the
          // list on screen (new objects re-rendered every bubble)
          if (prev.length === next.length) {
            let same = true;
            for (let i = 0; i < next.length; i++) {
              const a = prev[i];
              const b = next[i];
              if (
                a?._id !== b?._id ||
                a?.content !== b?.content ||
                a?.editedAt !== b?.editedAt ||
                a?.reactionCount !== b?.reactionCount ||
                JSON.stringify(a?.deliveryStatus) !== JSON.stringify(b?.deliveryStatus) ||
                JSON.stringify(a?.meeting) !== JSON.stringify(b?.meeting)
              ) {
                same = false;
                break;
              }
            }
            if (same) return prev;
          }
          return next;
        });
        const info = res.data.conversationInfo;
        setWelcome(info?.showWelcome ? info.initialMessage : null);
        setSecurity(info?.security || {});
        setThemeColor(info?.settings?.theme || "");
        setMatchedAt(info?.matchedAt || null);
        if (info?.other) setOtherInfo((o) => ({ ...(o || {}), ...info.other }));
        if (info?.settings?.pinLock && !isConversationUnlocked(lockKey)) {
          setLocked(true);
          if (!pinShown.current) requirePin();
        } else {
          setLocked(false);
        }

        // Emit read status for the latest message
        if (socket && res.data.messages?.length > 0) {
          socket.emit(
            "message:read",
            { messageId: res.data.messages[0]._id },
            () => {},
          );
        }
      }
    } catch (err) {
      console.error("Error fetching messages:", err);
    } finally {
      setLoading(false);
    }
  };

  // first open: skeleton; a return to the screen (profile, PIN, media
  // viewer…) keeps the messages on screen and refreshes them quietly
  const loadedOnceRef = useRef(false);
  useEffect(() => {
    if (!isFocus) return;
    fetchMessages(!loadedOnceRef.current);
    loadedOnceRef.current = true;
  }, [isFocus]);

  // --- Socket Listeners ---
  useEffect(() => {
    if (!socket) return;

    // A. New Message Received
    const onNewMessage = (data) => {
      // Check if message belongs to this conversation
      // If using conversationId check: data.conversationId === conversationId
      // Or check sender/receiver:

      const msg = data.message;
      const isForThisChat = isGroup
        ? false // groups match on conversationId below
        : (msg.senderId._id === recipientId && msg.receiverId === userId) ||
          (msg.senderId._id === userId && msg.receiverId === recipientId);

      if (
        isForThisChat ||
        (conversationId && data.conversationId === conversationId)
      ) {
        setMessages((prev) => {
          // 1. Prevent exact duplicate by ID (already handled by callback)
          if (prev.find((m) => m._id === msg._id)) return prev;

          // 2. Handle optimistic replacement for sender
          const sId =
            typeof msg.senderId === "object" ? msg.senderId._id : msg.senderId;
          if (sId === userId) {
            const placeholderIndex = prev.findIndex(
              (m) =>
                m.status === "sending" &&
                m.type === msg.type &&
                (msg.type === "text" ? m.content === msg.content : true),
            );

            if (placeholderIndex !== -1) {
              const updated = [...prev];
              updated[placeholderIndex] = msg;
              return updated;
            }
          }

          // 3. New message from other user or no placeholder found
          return [msg, ...prev];
        });
        flatListRef?.current?.scrollToOffset({ offset: 0, animated: true });

        // Mark as delivered/read immediately if we are here?
        // Let's emit 'read'
        socket.emit("message:read", { messageId: msg._id }, () => {});
      }
    };
    socket.on("new:message", onNewMessage);

    // B. Message Reaction Update
    const onReaction = (data) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === data.messageId
            ? {
                ...msg,
                reactions: data.reactions,
                reactionCount: data.reactionCount,
              }
            : msg,
        ),
      );
    };
    socket.on("message:reaction", onReaction);

    // C. Message Status Update — applied locally (this used to re-fetch the
    // whole conversation on every delivered / read event of every message)
    const onStatus = (data) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === data.messageId
            ? {
                ...msg,
                deliveryStatus: { ...msg.deliveryStatus, [data.status]: true },
              } // rudimentary status update
            : msg,
        ),
      );
    };
    socket.on("message:status", onStatus);

    // C2. Meeting accepted / declined (card updates for everyone)
    const onMeetingStatus = (data) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === data.messageId ? { ...msg, meeting: data.meeting } : msg,
        ),
      );
    };
    socket.on("meeting:status", onMeetingStatus);

    // C3. A message was deleted / edited by its sender (any device)
    const onDeleted = (data) => {
      if (data?.conversationId && conversationId && String(data.conversationId) !== String(conversationId)) return;
      smoothLayout();
      setMessages((prev) => prev.filter((m) => String(m._id) !== String(data.messageId)));
    };
    socket.on("message:deleted", onDeleted);
    const onEdited = (data) => {
      setMessages((prev) =>
        prev.map((m) =>
          String(m._id) === String(data.messageId)
            ? { ...m, content: data.content, editedAt: data.editedAt, mentions: [] }
            : m,
        ),
      );
    };
    socket.on("message:edited", onEdited);

    // D. User Typing Status
    const onTyping = (data) => {
      if (data.userId === recipientId) {
        setOtherUserTyping(data.isTyping);
      }
    };
    socket.on("user:typing", onTyping);

    // only THIS screen's handlers: `socket.off("new:message")` with no
    // handler removed every listener of the event app-wide (the inbox list
    // and the feed header's unread badge went deaf after closing a chat)
    return () => {
      socket.off("new:message", onNewMessage);
      socket.off("message:reaction", onReaction);
      socket.off("message:status", onStatus);
      socket.off("meeting:status", onMeetingStatus);
      socket.off("message:deleted", onDeleted);
      socket.off("message:edited", onEdited);
      socket.off("user:typing", onTyping);
    };
  }, [socket, recipientId, conversationId, userId]);

  // --- Keyboard ---
  // The composer and the messages ride on the keyboard together, in the
  // same frame, like WhatsApp (client, Dec 10). react-native-keyboard-
  // controller drives both from the keyboard's own native animation on the
  // UI thread (Reanimated's useAnimatedKeyboard lagged on close: the bar
  // stayed up until the keyboard had gone, then jumped):
  //  · footer: KeyboardStickyView — up by the keyboard height minus the
  //    home-indicator padding it already has (34 → 8 above the keyboard)
  //  · list: KeyboardChatScrollView (inverted) — content inset + offset by
  //    the same amount, so the latest message stays above the composer
  //    (no layout pass per frame)
  const insets = useSafeAreaInsets();
  const restPad = Math.max(insets.bottom, 34);
  const keyboardOffset = restPad - 8;
  const stickyOffset = useMemo(() => ({ closed: 0, opened: keyboardOffset }), [keyboardOffset]);
  const renderChatScroll = useCallback(
    (props) => <KeyboardChatScrollView {...props} inverted offset={keyboardOffset} />,
    [keyboardOffset],
  );
  // Android: the module is off app-wide (adjustResize elsewhere); on while
  // this chat is on screen
  const { setEnabled: setKeyboardModule } = useKeyboardController();
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "android") return undefined;
      setKeyboardModule(true);
      return () => setKeyboardModule(false);
    }, [setKeyboardModule]),
  );

  // --- Handlers ---

  const handleTyping = (text) => {
    setInputText(text);

    if (!socket) return;

    if (!isTyping) {
      setIsTyping(true);
      if (!isGroup) socket.emit("typing:start", { participant_id: recipientId });
    }

    if (typingTimeout) clearTimeout(typingTimeout);

    const timeout = setTimeout(() => {
      setIsTyping(false);
      if (!isGroup) socket.emit("typing:stop", { participant_id: recipientId });
    }, 1500);

    setTypingTimeout(timeout);
  };

  const sendMessage = (type = "text", attachment = null) => {
    if (!socket) return;
    if (type === "text" && !inputText.trim()) return;

    // the picture placeholders (em spaces) never leave the field
    const outText = type === "text" ? stripMentionPics(inputText) : inputText;
    const ranges = type === "text" ? mentionRanges(outText, inputMentions) : [];
    const payload = {
      ...target,
      content: outText,
      type: type,
      ...(ranges.length && {
        mentions: ranges.map((r) => ({ user: r.user?._id, offset: r.offset, length: r.length })),
      }),
      ...(attachment && { attachment }),
      ...(replyMessage && { replyTo: replyMessage._id }),
    };

    const tempId = Date.now().toString();
    const optimisticMsg = {
      _id: tempId,
      senderId: { _id: userId },
      receiverId: recipientId,
      content: outText,
      type: type,
      ...(ranges.length && { mentions: ranges }),
      status: "sending",
      timestamp: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      ...(attachment && { attachment }),
      ...(replyMessage && { replyTo: replyMessage }),
    };

    setMessages((prev) => [optimisticMsg, ...prev]);

    if (replyMessage) {
      socket.emit("reply:message", payload, (response) => {
        if (response?.success && sentMessage(response)) {
          setMessages((prev) =>
            prev.map((m) => (m._id === tempId ? sentMessage(response) : m)),
          );
          setReplyMessage(null);
        } else if (response && !response.success) {
          // refused (e.g. blocked link): drop the placeholder and say why
          setMessages((prev) => prev.filter((m) => m._id !== tempId));
          ToastMessage(response.error || "Message not sent", "error");
        }
      });
    } else {
      socket.emit("send:message", payload, (response) => {
        if (response?.success && sentMessage(response)) {
          setMessages((prev) =>
            prev.map((m) => (m._id === tempId ? sentMessage(response) : m)),
          );
        } else if (response && !response.success) {
          // refused (e.g. blocked link): drop the placeholder and say why
          setMessages((prev) => prev.filter((m) => m._id !== tempId));
          ToastMessage(response.error || "Message not sent", "error");
        }
      });
    }

    // Optimistic UI could be added here
    setInputText("");
    setInputMentions([]);
    setReplyMessage(null);
  };

  // Picking from the camera / library opens the Photo-sharing-preview first
  const handleMediaSelect = (result) => {
    if (!result) return;
    setImageModal(false);
    if (String(result.mime || "").includes("gif")) setGifPreview(result);
    else setMediaPreview(result);
  };

  const pickFromLibrary = async () => {
    try {
      const picked = await openPicker({ mediaType: "any", cropping: false });
      // client: label chat media "From the gallery"
      if (picked?.path) handleMediaSelect({ ...picked, source: "gallery" });
    } catch (e) {
      // cancelled
    }
  };

  // Figma: camera → Photo-sharing-preview (no intermediate sheet)
  const takePhoto = async () => {
    try {
      const shot = await openCamera({ mediaType: "any", cropping: false });
      if (shot?.path) handleMediaSelect({ ...shot, source: "camera" });
    } catch (e) {
      if (String(e?.message || "").toLowerCase().includes("permission")) {
        ToastMessage("Please allow camera access in Settings", "error");
      }
    }
  };

  const pickGif = async () => {
    try {
      const picked = await openPicker({ mediaType: "photo", cropping: false });
      if (!picked?.path) return;
      if (String(picked.mime || "").includes("gif")) setGifPreview({ ...picked, source: "gallery" });
      else ToastMessage("Please pick a GIF", "error");
    } catch (e) {
      // cancelled
    }
  };

  const sendMedia = async (result, caption = "") => {
    if (!result) return;
    setMediaPreview(null);
    setGifPreview(null);

    const isVideo = String(result.mime || "").startsWith("video");
    const tempId = Date.now().toString();
    // the chat card takes the media's shape (Figma 16:9 / 9:16 video cards)
    const dimensions =
      Number(result.width) > 0 && Number(result.height) > 0
        ? { width: Number(result.width), height: Number(result.height) }
        : undefined;
    // image-crop-picker: video duration in ms
    const durationSec = isVideo && Number(result.duration) > 0 ? Math.round(Number(result.duration) / 1000) : undefined;

    // Optimistic message
    const optimisticMsg = {
      _id: tempId,
      senderId: { _id: userId },
      receiverId: recipientId,
      content: caption,
      type: isVideo ? "file" : "image",
      attachment: { url: result.path, source: result.source, dimensions, duration: durationSec },
      status: "sending",
      timestamp: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [optimisticMsg, ...prev]);

    try {
      setImgLoading(true);
      let url = "";
      if (isVideo) {
        const res = await uploadFileGetUrl(
          { localUri: result.path, name: result.filename || "video.mp4" },
          result.mime,
        );
        url = res?.file || res?.data?.fileUrl || res?.url; // Fallback to common patterns
      } else {
        url = await uploadAndGetUrl(result);
      }

      if (url) {
        // Send actual message
        const payload = {
          ...target,
          content: caption,
          type: isVideo ? "file" : "image",
          attachment: {
            url,
            filename: result.filename || result.path.split("/").pop(),
            mimetype: result.mime,
            size: result.size,
            ...(result.source ? { source: result.source } : {}),
            ...(dimensions ? { dimensions } : {}),
            ...(durationSec ? { duration: durationSec } : {}),
          },
          ...(replyMessage && { replyTo: replyMessage._id }),
        };

        const eventName = replyMessage ? "reply:message" : "send:message";
        socket.emit(eventName, payload, (response) => {
          if (response?.success && sentMessage(response)) {
            setMessages((prev) =>
              prev.map((m) => (m._id === tempId ? sentMessage(response) : m)),
            );
            setReplyMessage(null);
          }
        });
      }
    } catch (error) {
      console.error("Media upload error:", error);
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
    } finally {
      setImgLoading(false);
    }
  };

  const handleCapture = (result) => {
    if (result) handleMediaSelect(result);
  };

  const handleAudioSend = async (audioPath, duration, size) => {
    console.log("duration---", duration);

    if (!audioPath) return;

    const tempId = Date.now().toString();
    const filename = audioPath.split("/").pop() || "audio.m4a";

    // Optimistic message
    const optimisticMsg = {
      _id: tempId,
      senderId: { _id: userId },
      receiverId: recipientId,
      content: "",
      type: "voice",
      attachment: { url: audioPath, duration },
      status: "sending",
      timestamp: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [optimisticMsg, ...prev]);

    try {
      // Upload audio file
      const res = await uploadFileGetUrl(
        { localUri: audioPath, name: filename },
        "audio/aac",
      );
      const url = res?.file || res?.data?.fileUrl || res?.url;

      if (url) {
        // Get file size if not provided
        let fileSize = size || 0;
        if (!fileSize) {
          try {
            const response = await fetch(audioPath);
            const blob = await response.blob();
            fileSize = blob.size;
          } catch (e) {
            console.log("Could not get audio file size:", e);
          }
        }

        // Send actual message
        const payload = {
          ...target,
          content: "",
          type: "voice",
          attachment: {
            url,
            filename,
            mimetype: "audio/aac",
            size: fileSize,
            duration: duration,
          },
          ...(replyMessage && { replyTo: replyMessage._id }),
        };

        const eventName = replyMessage ? "reply:message" : "send:message";
        socket.emit(eventName, payload, (response) => {
          console.log("response.success----", response);

          if (response?.success && sentMessage(response)) {
            setMessages((prev) =>
              prev.map((m) => (m._id === tempId ? sentMessage(response) : m)),
            );
            setReplyMessage(null);
          }
        });
      }
    } catch (error) {
      console.error("Audio upload error:", error);
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
    }
  };

  const handleSend = () => {
    if (editingMessage) {
      saveEdit();
      return;
    }
    sendMessage("text");
  };

  // Audio-reading button (client): the message read out by the AI voice.
  // Tap again (or on another message) to stop. Played through a hidden
  // react-native-video (the app's audio player, as the radio does) with
  // ignoreSilentSwitch="ignore": react-native-sound-player's AVPlayer kept
  // the Ambient session the muted chat videos set, so the ring/silent switch
  // swallowed the voice (spinner → white icon, but no sound).
  const stopReading = () => {
    readingRef.current = null;
    setReading(null);
  };

  const readAloud = async (msg) => {
    if (readingRef.current === msg._id) {
      stopReading();
      return;
    }
    readingRef.current = msg._id;
    setReading({ id: msg._id, loading: true, url: null });
    try {
      const res = await getMessageSpeech(msg._id);
      const url = res?.data?.data?.audioUrl;
      if (!url) throw new Error("no audio");
      if (readingRef.current !== msg._id) return; // stopped meanwhile
      // still loading until the player has the audio (onLoad)
      setReading({ id: msg._id, loading: true, url });
    } catch (e) {
      if (readingRef.current === msg._id) stopReading();
      ToastMessage("Listening is not available right now", "error");
    }
  };

  // long-press › Edit: the text goes back into the field; Send saves it
  const startEdit = (msg) => {
    setReplyMessage(null);
    setEditingMessage(msg);
    setInputText(msg.content || "");
  };
  const cancelEdit = () => {
    setEditingMessage(null);
    setInputText("");
  };
  const saveEdit = async () => {
    const msg = editingMessage;
    const text = stripMentionPics(inputText).trim();
    // nothing changed (or emptied): nothing to save — stay in edit mode
    if (!msg || !text || text === (msg.content || "").trim()) return;
    setEditingMessage(null);
    setInputText("");
    const before = messages.find((m) => m._id === msg._id);
    setMessages((prev) =>
      prev.map((m) => (m._id === msg._id ? { ...m, content: text, editedAt: new Date().toISOString(), mentions: [] } : m)),
    );
    try {
      const res = await editChatMessage(msg._id, text);
      if (!res?.data?.success) throw new Error("failed");
    } catch (e) {
      if (before) setMessages((prev) => prev.map((m) => (m._id === msg._id ? before : m)));
      ToastMessage("Could not edit the message", "error");
    }
  };

  // long-press › Delete message (client, Dec 7): gone at once, with a
  // "Message deleted · Undo" alert where the typing chip sits; one tap on
  // Undo puts it back. The server delete only runs once the alert is gone
  // (or another message is deleted / the chat is left), so Undo never needs
  // a second request.
  const UNDO_MS = 5000;
  const pendingDeleteRef = useRef(null); // { msg, index, timer }
  const [undoNotice, setUndoNotice] = useState(null);

  const commitDelete = useCallback(async (pending) => {
    if (!pending) return;
    clearTimeout(pending.timer);
    if (pendingDeleteRef.current === pending) {
      pendingDeleteRef.current = null;
      setUndoNotice(null);
    }
    try {
      const res = await deleteChatMessage(pending.msg._id);
      if (!res?.data?.success) throw new Error("failed");
    } catch (e) {
      smoothLayout();
      setMessages((prev) => {
        if (prev.some((m) => m._id === pending.msg._id)) return prev;
        const next = [...prev];
        next.splice(Math.max(0, Math.min(pending.index, next.length)), 0, pending.msg);
        return next;
      });
      ToastMessage("Could not delete the message", "error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const deleteMessage = (msg) => {
    // a previous delete still waiting → it goes through now
    if (pendingDeleteRef.current) commitDelete(pendingDeleteRef.current);
    const index = messages.findIndex((m) => m._id === msg._id);
    smoothLayout();
    setMessages((prev) => prev.filter((m) => m._id !== msg._id));
    if (editingMessage?._id === msg._id) cancelEdit();
    const pending = { msg, index };
    pending.timer = setTimeout(() => commitDelete(pending), UNDO_MS);
    pendingDeleteRef.current = pending;
    setUndoNotice("Message deleted");
  };

  const undoDelete = () => {
    const pending = pendingDeleteRef.current;
    if (!pending) return;
    clearTimeout(pending.timer);
    pendingDeleteRef.current = null;
    setUndoNotice(null);
    smoothLayout();
    setMessages((prev) => {
      if (prev.some((m) => m._id === pending.msg._id)) return prev;
      const next = [...prev];
      next.splice(Math.max(0, Math.min(pending.index, next.length)), 0, pending.msg);
      return next;
    });
  };

  // leaving the chat: a waiting delete still goes through
  useEffect(
    () => () => {
      if (pendingDeleteRef.current) commitDelete(pendingDeleteRef.current);
    },
    [commitDelete],
  );

  const handleReaction = (messageId, emoji) => {
    if (!socket) return;
    socket.emit("react:message", { messageId, emoji });
    // Optimistic reaction update could be tricky with Map structure, wait for server response usually better or simple toggle
  };

  const isUserMessage = (msg) => {
    const sender =
      typeof msg?.senderId === "object" ? msg?.senderId?._id : msg?.senderId;
    return sender === userId;
  };

  return (
    <ScreenWrapper
      // the header paints the status bar area itself (Figma: one 104 block)
      translucent
      statusBarColor="transparent"
      // client: no screen padding — the list carries the Figma 16, so the
      // divider lines run to the screen edges
      paddingHorizontal={0}
      // Figma 2212:6975: page #080808, header / footer #121212 @64% + blur
      backgroundColor={isDark ? "#080808" : undefined}
      headerBlurColor={isDark ? "#121212" : undefined}
      // header floats; messages scroll under its progressive blur
      headerBlur
      headerUnScrollable={() => (
        <ChatHeader
          title={
            isGroup
              ? recipientName
              : otherInfo?.firstName
              ? `${otherInfo.firstName}${otherInfo?.age ? `, ${otherInfo.age}` : ""}`
              : recipientName
          }
          subtitle={isGroup ? (memberCount ? `${memberCount} members` : undefined) : otherCurrentExp?.title || otherInfo?.occupation?.jobTitle}
          location={isGroup ? undefined : otherLocation}
          company={isGroup ? undefined : otherCurrentExp?.companyName}
          companyLogo={isGroup ? undefined : otherCurrentExp?.companyLogo}
          online={!isGroup && (otherInfo?.status === "online" || (otherInfo?.status === undefined && !!otherInfo?.isOnline))}
          onVoiceCall={comingSoon("Voice calling")}
          onVideoCall={comingSoon("Video calling")}
          onSettingsPress={() =>
            navigation.navigate("ConversationSettings", {
              recipientId,
              otherUser,
              conversationId: isGroup ? conversationId : undefined,
              isGroup,
              groupType: route?.params?.groupType,
              recipientName,
              groupPicture: route?.params?.groupPicture,
              memberCount,
            })
          }
        />
      )}
      footerUnScrollable={() => (
        // Figma: the footer (#121212 64% + blur 32) floats OVER the messages,
        // which scroll underneath it — measured so the list can end above it
        <KeyboardStickyView
          offset={stickyOffset}
          style={styles.floatingFooter}
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            setFooterHeight((prev) => (prev === h ? prev : h));
          }}
        >
        <ChatFooter
          // item={item}
          setInputText={handleTyping}
          mentionRanges={inputRanges}
          mentionPeople={
            isGroup
              ? (routeMembers || []).filter((m) => m?._id && String(m._id) !== String(userId))
              : otherInfo?._id
              ? [otherInfo]
              : []
          }
          onPickMention={(user) => {
            if (!user?._id) return;
            setInputText((t) => insertMentionWithPic(t, user));
            setInputMentions((prev) => [
              // the text order is the insertion order (always at the end)
              ...prev.filter((p) => mentionRanges(inputText, [p]).length),
              { user, name: mentionName(user) },
            ]);
          }}
          sendMessage={handleSend}
          inputText={inputText}
          replyMessage={replyMessage}
          onClearReply={() => setReplyMessage(null)}
          editingMessage={editingMessage}
          onCancelEdit={cancelEdit}
          recipientName={recipientName}
          otherUserTyping={otherUserTyping}
          undoNotice={undoNotice}
          onUndo={undoDelete}
          onCameraPress={takePhoto}
          recentMedia={recentMedia}
          onRecentMediaPress={openRecentMedia}
          typingName={isGroup ? "Someone" : otherInfo?.firstName || recipientName}
          typingColor={isGroup ? undefined : otherInfo?.profile?.profileColor}
          recordSignal={recordSignal}
          showScrollDown={scrolledUp}
          onScrollDown={() => flatListRef?.current?.scrollToOffset({ offset: 0, animated: true })}
          onSchedulePress={() =>
            navigation.navigate("ScheduleMeeting", { target, recipientName })
          }
          onSendAudio={handleAudioSend}
          onSendAttachment={(file, type) => {
            // Upload first
            // uploadFile(file, type).then(res => sendMessage(type, res.data))
            // This needs implementation in ChatFooter to pick file
          }}
        />
        </KeyboardStickyView>
      )}
    >
      {/* <ListHeader  title={recipientName}/> */}
      {loading || locked ? (
        <View style={{ flex: 1, paddingVertical: 14, paddingHorizontal: 16 }}>
          <ScreenHeaderSpacer />
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((_, index) => (
            <ChatBubbleSkeleton key={index} isSender={index % 2 === 0} />
          ))}
        </View>
      ) : (
        <ScreenFlatList
          inverted
          ref={flatListRef}
          data={messages}
          showsVerticalScrollIndicator={false}
          // WhatsApp / iMessage: drag the messages down to pull the keyboard
          // away with your finger (the composer follows it)
          keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "none"}
          renderScrollComponent={renderChatScroll}
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item, i) => item._id || i.toString()}
          contentContainerStyle={[
            styles.contentContainer,
            // the floating footer (keyboard included — it rises with it)
            // covers the bottom; inverted list → its paddingTop is the
            // BOTTOM edge (paddingBottom would be blank space over the
            // oldest messages)
            // Figma Messages end 64 above the footer (frame pad 146 − 82
            // footer): room for the "is typing" chip
            { paddingTop: 64 + footerHeight },
            messages.length === 0 && { flexGrow: 1 },
          ]}
          // the latest message is out of view once the list has moved ~1
          // message up (200 never triggered in short chats: their whole
          // scroll range is about that, so the button flickered at the edge)
          onScroll={(e) => {
            const next = e.nativeEvent.contentOffset.y > 60;
            setScrolledUp((prev) => (prev === next ? prev : next));
          }}
          scrollEventThrottle={100}
          // inverted list: the footer sits at the top (above the oldest
          // message), the header at the bottom (below the latest).
          // + the floating header's height at the very top (inverted → footer)
          ListFooterComponent={
            <>
            <ScreenHeaderSpacer />
            {messages.length > 0 ? (
              <View style={styles.intro}>
                {/* Figma 8524:12955: photo 92 r16 · 12 · "Jensen, 63" Medium
                    18 −3% + badges (gap 4) · 16 · matched line */}
                <View style={styles.introHead}>
                  <View style={styles.introPhoto}>
                    {(isGroup ? route?.params?.groupPicture : otherInfo?.profile?.avatar) ? (
                      <ImageFast
                        source={{ uri: isGroup ? route?.params?.groupPicture : otherInfo?.profile?.avatar }}
                        style={styles.introPhotoImg}
                      />
                    ) : (
                      <InitialsFill user={isGroup ? { firstName: recipientName } : otherInfo || { firstName: recipientName }} size={92} />
                    )}
                  </View>
                  <View style={[styles.introName, !matchedAt && styles.introNameLast]}>
                    <CustomText
                      label={
                        isGroup
                          ? recipientName
                          : otherInfo?.firstName
                          ? `${otherInfo.firstName}${otherInfo?.age ? `, ${otherInfo.age}` : ""}`
                          : recipientName
                      }
                      fontSize={18}
                      fontFamily={fonts.medium}
                      letterSpacing={-0.54}
                      color={colors.text}
                      numberOfLines={1}
                      containerStyle={styles.shrink}
                    />
                    {!isGroup && !!otherInfo && <UserBadge user={otherInfo} size={14} />}
                  </View>
                </View>
                {!!matchedAt && (
                  <InfoDivider
                    style={styles.matched}
                    parts={[
                      { text: "You matched with " },
                      { text: otherInfo?.firstName || recipientName, strong: true },
                      { text: ` on ${moment(matchedAt).format("MMM D, YYYY")}` },
                    ]}
                  />
                )}
                {!!welcome && (
                  <CustomText label={welcome} fontSize={14} fontFamily={fonts.medium} letterSpacing={-0.28} color={COLORS.gray64} textAlign="center" containerStyle={styles.welcome} />
                )}
                <DateDivider label={dayLabel(messages[messages.length - 1])} />
              </View>
            ) : null}
            </>
          }
          ListHeaderComponent={
            !isGroup && ["dnd", "idle"].includes(otherInfo?.status) ? (
              <InfoDivider parts={[{ text: `${otherInfo?.firstName || recipientName} is not available at the moment` }]} style={styles.unavailable} />
            ) : null
          }
          ListEmptyComponent={
            // inverted list flips its children — flip back so it reads normally
            <View style={styles.empty}>
              <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceAlt }]}>
                <Icons
                  family="MaterialSymbolsRoundedFilled"
                  name="waving_hand"
                  size={32}
                  color={COLORS.gray64}
                />
              </View>
              <CustomText
                label="No messages yet"
                fontSize={20}
                fontFamily={fonts.semiBold}
                letterSpacing={-0.5}
                color={colors.text}
                textAlign="center"
                marginTop={16}
              />
              <CustomText
                label={`Say hi to ${recipientName} and start the conversation.`}
                fontSize={14}
                color={COLORS.gray64}
                textAlign="center"
                marginTop={4}
              />
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  if (!socket) return;
                  socket.emit(
                    "send:message",
                    { ...target, content: "Hi 👋", type: "text" },
                    (response) => {
                      const saved = sentMessage(response);
                      if (response?.success && saved) {
                        setMessages((prev) =>
                          prev.some((m) => m._id === saved._id)
                            ? prev
                            : [saved, ...prev],
                        );
                      }
                    },
                  );
                }}
                style={[styles.sayHi, { backgroundColor: colors.surfaceAlt }]}
              >
                <CustomText
                  label="Say hi 👋"
                  fontSize={14}
                  fontFamily={fonts.medium}
                  color={colors.text}
                />
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item, index }) => {
            const getSenderName = (msg) => {
              if (!msg) return "";
              const senderId =
                typeof msg.senderId === "object"
                  ? msg.senderId._id
                  : msg.senderId;
              if (senderId === userId) return "You";
              // the replied-to message's AUTHOR, never the conversation title
              // (client, Dec 7: a reply to Usama showed "Careem Discussion")
              const named = (u) =>
                u && typeof u === "object"
                  ? u.firstName || u.displayName || u.username || ""
                  : "";
              if (named(msg.senderId)) return named(msg.senderId);
              // replyTo often carries only the sender id: find that sender
              // on any loaded message of theirs
              const known = messages.find(
                (m) => typeof m?.senderId === "object" && m.senderId?._id === senderId,
              );
              if (named(known?.senderId)) return named(known.senderId);
              if (otherUser && (!senderId || otherUser._id === senderId)) {
                return otherUser.firstName || recipientName;
              }
              return isGroup ? "Member" : recipientName;
            };
            // Name chip above the first received message of a run (list is
            // inverted → the older message is index + 1); date pill when the
            // day changes.
            const senderOf = (m) =>
              typeof m?.senderId === "object" ? m?.senderId?._id : m?.senderId;
            const older = messages[index + 1];
            const showSender = !isUserMessage(item) && senderOf(older) !== senderOf(item);
            const showDate = older && dayKey(older) !== dayKey(item);
            const sender = typeof item.senderId === "object" ? item.senderId : null;

            let repliedToMessage = null;
            if (item.replyTo && typeof item.replyTo === "object") {
              // Direct object from socket
              repliedToMessage = {
                content: item.replyTo.content,
                senderName: getSenderName(item.replyTo),
              };
            } else if (item.replyTo) {
              // ID from API or socket
              const parentMsg = messages.find((m) => m._id === item.replyTo);
              if (parentMsg) {
                repliedToMessage = {
                  content: parentMsg.content,
                  senderName: getSenderName(parentMsg),
                };
              }
            }

            const renderBubble = (extra) => (
              <ChatBubble
                item={item}
                userId={userId}
                isSender={isUserMessage(item)}
                repliedToMessage={repliedToMessage}
                onReply={(msg) => setReplyMessage(msg)}
                onVoiceReply={(msg) => {
                  setReplyMessage(msg);
                  setRecordSignal((n) => n + 1);
                }}
                onReact={handleReaction}
                onListen={readAloud}
                listening={reading?.id === item._id}
                listenLoading={reading?.id === item._id && reading?.loading}
                allowCopy={!security.blockCopying}
                themeColor={themeColor}
                senderSelfName={userData?.firstName}
                meetingWith={
                  isGroup
                    ? { name: recipientName, picture: route?.params?.groupPicture }
                    : {
                        name: otherInfo?.firstName || recipientName,
                        picture: otherInfo?.profile?.avatar,
                        color: otherInfo?.profile?.profileColor,
                      }
                }
                senderName={showSender ? (isGroup ? sender?.firstName || "Member" : otherUser?.firstName || recipientName) : null}
                senderColor={(isGroup ? sender?.profile?.profileColor : otherUser?.profile?.profileColor) || "#397050"}
                onReport={() => navigation.navigate("ReportChat", { user: sender || otherInfo, conversationId })}
                onMeetingStatus={(id, meeting) =>
                  setMessages((prev) =>
                    prev.map((m) => (m._id === id ? { ...m, meeting } : m)),
                  )
                }
                {...extra}
              />
            );
            const bubble = renderBubble({
              // one thing at a time: no long-press menu while a message is
              // being edited (finish or cancel the edit first)
              onLongPress: editingMessage ? undefined : (msg, rect) =>
                setHold({
                  item: msg,
                  rect,
                  isSender: true,
                  render: () => renderBubble({ frozen: true, showActions: false }),
                }),
            });
            return showDate ? (
              <View>
                <DateDivider label={dayLabel(item)} />
                {bubble}
              </View>
            ) : (
              bubble
            );
          }}
        />
      )}
      <PhotoSharingPreview
        media={mediaPreview}
        onCancel={() => setMediaPreview(null)}
        onReplace={(next) => setMediaPreview(next)}
        onSend={(m, caption) => sendMedia(m, caption)}
      />
      <GifPreviewSheet
        visible={!!gifPreview}
        gif={gifPreview}
        onDismiss={() => setGifPreview(null)}
        onShare={() => sendMedia(gifPreview)}
      />
      <UploadImageCustom
        imageModal={imageModal}
        setImageModal={setImageModal}
        imgLoading={imgLoading}
        handleChange={handleMediaSelect}
        handleCapture={handleCapture}
        camera={cameraRef}
      />
      <MessageActionsOverlay
        target={hold}
        onClose={() => setHold(null)}
        onEdit={startEdit}
        onDelete={deleteMessage}
        renderMessage={() => hold?.render?.()}
      />
    {reading?.url ? (
        <Video
          key={reading.id}
          source={{ uri: reading.url }}
          audioOnly
          paused={false}
          ignoreSilentSwitch="ignore"
          playInBackground={false}
          playWhenInactive={false}
          onLoad={() => setReading((r) => (r && r.url ? { ...r, loading: false } : r))}
          onEnd={stopReading}
          onError={() => {
            stopReading();
            ToastMessage("Listening is not available right now", "error");
          }}
          style={styles.readAloudPlayer}
        />
      ) : null}
      </ScreenWrapper>
  );
};

export default InboxScreen;

const createStyles = (colors, isDark) => StyleSheet.create({
  readAloudPlayer: { position: "absolute", width: 0, height: 0 },
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  // Figma: 40 under the header, 20 between items, bubbles 12 from the edges
  floatingFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  contentContainer: {
    paddingHorizontal: 16, // Figma Messages pad 16 (no screen padding)
    paddingBottom: 10,
  },
  // Figma: the photo starts 20 under the header
  intro: {
    paddingTop: 20,
  },
  introHead: {
    alignItems: "center",
  },
  introPhoto: {
    width: 92,
    height: 92,
    borderRadius: 16,
    overflow: "hidden",
  },
  introPhotoImg: {
    width: 92,
    height: 92,
  },
  // Figma: photo · 12 · name row 14 (caps 13 + badge 14, centred). The
  // Medium 18 text box is 25.2 — 5.6 more than the 14 row on each side —
  // kept whole (glyphs must not hang outside the list item) and taken off
  // the gaps instead
  introName: {
    marginTop: 12 - 5.6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    maxWidth: "100%",
  },
  // name row → first message 16
  introNameLast: {
    marginBottom: 16 - 5.6,
  },
  // name row · 16 · matched row 12 · 16
  matched: {
    marginTop: 16 - 5.6,
    marginBottom: 16,
  },
  unavailable: {
    marginBottom: 20,
  },
  shrink: {
    flexShrink: 1,
  },
  welcome: {
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    transform: [{ scaleY: -1 }],
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  sayHi: {
    marginTop: 24,
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  timeBox: {
    backgroundColor: isDark ? COLORS.primaryColor : colors.surfaceAlt,
    borderRadius: 100,
    marginBottom: 10,
    alignSelf: "center",
    paddingHorizontal: 8,
    height: 25,
    justifyContent: "center",
    alignItems: "center",
  },
});
