import { useFocusEffect, useIsFocused, useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { CameraRoll } from "@react-native-camera-roll/camera-roll";
import { check, PERMISSIONS, RESULTS } from "react-native-permissions";
import {
  AppState,
  FlatList,
  Keyboard,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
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
import { getMessages } from "../../../services/ChatService";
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
import { insertMention, mentionName, mentionRanges } from "../../../utils/mentions";
import ImageFast from "../../../components/ImageFast";
import UserBadge from "../../../components/UserBadge";
import InitialsFill from "../../../components/InitialsFill";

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
  const styles = createStyles(colors, isDark);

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
  const [keyboardHeight, setKeyboardHeight] = useState(0);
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
        setMessages(res.data.messages || []); // Ensure array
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
            (res) => {
              console.log("message:read response", res);
            },
          );
        }
      }
    } catch (err) {
      console.error("Error fetching messages:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMessages(true);
  }, [isFocus]);

  // --- Socket Listeners ---
  useEffect(() => {
    if (!socket) return;

    // A. New Message Received
    socket.on("new:message", (data) => {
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
        socket.emit("message:read", { messageId: msg._id }, (res) => {
          console.log("message:read response", res);
        });
      }
    });

    // B. Message Reaction Update
    socket.on("message:reaction", (data) => {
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
    });

    // C. Message Status Update
    socket.on("message:status", (data) => {
      fetchMessages(false);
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
    });

    // C2. Meeting accepted / declined (card updates for everyone)
    socket.on("meeting:status", (data) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === data.messageId ? { ...msg, meeting: data.meeting } : msg,
        ),
      );
    });

    // D. User Typing Status
    socket.on("user:typing", (data) => {
      if (data.userId === recipientId) {
        setOtherUserTyping(data.isTyping);
      }
    });

    return () => {
      socket.off("new:message");
      socket.off("message:reaction");
      socket.off("message:status");
      socket.off("meeting:status");
      socket.off("user:typing");
    };
  }, [socket, recipientId, conversationId, userId]);

  // --- Keyboard ---
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const show = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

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

    const ranges = type === "text" ? mentionRanges(inputText, inputMentions) : [];
    const payload = {
      ...target,
      content: inputText,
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
      content: inputText,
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

    const isVideo = result.mime.startsWith("video");
    const tempId = Date.now().toString();

    // Optimistic message
    const optimisticMsg = {
      _id: tempId,
      senderId: { _id: userId },
      receiverId: recipientId,
      content: caption,
      type: isVideo ? "file" : "image",
      attachment: { url: result.path, source: result.source },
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
            ...(isVideo
              ? {}
              : { dimensions: { width: result.width, height: result.height } }),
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
    sendMessage("text");
  };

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
      paddingHorizontal={10}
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
            setInputText((t) => insertMention(t, user));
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
          recipientName={recipientName}
          otherUserTyping={otherUserTyping}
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
      )}
    >
      {/* <ListHeader  title={recipientName}/> */}
      {loading || locked ? (
        <View style={{ flex: 1, paddingVertical: 14 }}>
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
          keyExtractor={(item, i) => item._id || i.toString()}
          contentContainerStyle={[
            styles.contentContainer,
            // no keyboard padding: the footer already rises with the
            // keyboard and the list shrinks above it — and in an inverted
            // list paddingBottom sits at the TOP (blank area over the
            // oldest messages while the keyboard is open)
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
              if (isGroup && typeof msg.senderId === "object") {
                return msg.senderId.firstName || "Member";
              }
              return recipientName;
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

            const bubble = (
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
                onSave={comingSoon("Saving messages")}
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
              />
            );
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
    </ScreenWrapper>
  );
};

export default InboxScreen;

const createStyles = (colors, isDark) => StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  // Figma: 40 under the header, 20 between items, bubbles 12 from the edges
  contentContainer: {
    paddingHorizontal: 6, // + ScreenWrapper 10 = 16 (Figma Messages pad 16)
    paddingTop: 20,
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
  // photo → name caps 12 (Medium 18 box 25.2, caps 13 → 6.1 above them)
  introName: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    maxWidth: "100%",
  },
  // name caps → first message 16 (box 6.1 under the caps)
  introNameLast: {
    marginBottom: 10,
  },
  // name caps → matched caps 18.5 (row 12, caps 1.7 into it); then 16
  matched: {
    marginTop: 10.7,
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
