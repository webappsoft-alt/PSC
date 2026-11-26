import { BlurView } from "@react-native-community/blur";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import GlassBackButton, { GlassSurface } from "../../../../components/GlassBackButton";
import Icons from "../../../../components/Icons";
import ImageFast from "../../../../components/ImageFast";
import MetalButton from "../../../../components/MetalButton";
import { useTheme } from "../../../../contexts/ThemeContext";
import AudioRecorder from "./AudioRecorder";
import MentionCard from "../../../../components/MentionCard";
import { mentionSegments, readMentionQuery } from "../../../../utils/mentions";

/**
 * Figma Chat page "Inbox_General-Default" 2212:6975 (the client's reference
 * chat) footer 8714:10824 — bar #121212 @64% + blur 32, pad 8/12/34/12,
 * gap 8, every control 40 tall with the Figma GLASS effect on #121212 @20%:
 *  idle:   photo_camera 20 @64% · input (pad 0/16, "Type message..."
 *          Regular 16 −1% @64%) · [new gallery photo: pad 4, photo 32 r100
 *          + 2pt inside stroke white 64%] · mic 20 @64%
 *  typing (2212:6826): input (pad 0/12/0/16, Medium 14 white) · send =
 *          MetalButton (Liquid Metal shader fill 32% + animated 1pt
 *          outline) + arrow_forward 22 white
 * Floating over the messages: "Marcus is typing..." chip 24 (r100, white
 * 4% + 1pt white 4% + blur 16, pad 6/8, dot 12, Regular 12 −2%) 16 above
 * the bar, 12 from the left; the Scroll-Down glass 40 (white 4%,
 * expand_more 20 white) 4 above it, 12 from the right.
 */
const FIELD_FILL = "rgba(18, 18, 18, 0.2)";
const SIZE = 40;

const ChatFooter = ({
  inputText,
  setInputText,
  sendMessage,
  showChatFeatures = true,
  replyMessage,
  onClearReply,
  recipientName,
  otherUserTyping,
  typingName,
  typingColor, // dot of the typing chip (the person's colour)
  onCameraPress,
  recentMedia, // { uri } — newest gallery photo (last 10 min), or null
  onRecentMediaPress,
  onSendAudio,
  showScrollDown,
  onScrollDown,
  recordSignal, // bump to start a voice recording (voice reply chip)
  mentionRanges = [], // "@" mentions in the text: [{ user, offset, length }]
  onPickMention, // (user) => insert the picked person
  mentionPeople, // conversation members — always-available "@" candidates
}) => {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
  const [isRecording, setIsRecording] = useState(false);
  const [keyboardShown, setKeyboardShown] = useState(false);
  const [focused, setFocused] = useState(false);
  const keyboardHeight = useRef(new Animated.Value(0)).current;
  const audioRecorderRef = useRef(null);
  const scrollFade = useRef(new Animated.Value(showScrollDown ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(scrollFade, { toValue: showScrollDown ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [showScrollDown, scrollFade]);
  const inputRef = useRef(null);

  useEffect(() => {
    if (recordSignal) setIsRecording(true);
  }, [recordSignal]);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvent, (event) => {
      setKeyboardShown(true);
      if (Platform.OS === "ios") {
        Animated.timing(keyboardHeight, { duration: event.duration, toValue: event.endCoordinates.height, useNativeDriver: false }).start();
      } else {
        keyboardHeight.setValue(event.endCoordinates.height);
      }
    });
    const hide = Keyboard.addListener(hideEvent, (event) => {
      setKeyboardShown(false);
      if (Platform.OS === "ios") {
        Animated.timing(keyboardHeight, { duration: event.duration, toValue: 0, useNativeDriver: false }).start();
      } else {
        keyboardHeight.setValue(0);
      }
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Figma pad 8 top / 34 bottom (home indicator); 8 above the keyboard
  const bottomPad = keyboardShown ? 8 : Math.max(insets.bottom, 34);
  const hasText = !!inputText && inputText.trim() !== "";
  const state = isRecording ? "recording" : hasText ? "typing" : "idle";
  // "@…" at the end of the text → people picker above the bar (post form's)
  const typedQuery = focused && onPickMention ? readMentionQuery(inputText) : null;
  // closing the card hides it until this "@…" is finished / a new one starts
  const [mentionClosed, setMentionClosed] = useState(false);
  useEffect(() => {
    if (typedQuery === null) setMentionClosed(false);
  }, [typedQuery]);
  const mentionQuery = mentionClosed ? null : typedQuery;
  const hasMentions = mentionRanges.length > 0;

  // glass 40 circle: Figma Input frames (fill #121212 20%, GLASS, icon 20
  // @64% idle → white while pressed)
  // photo_camera / mic: Symbols OUTLINE (matched to the Figma vectors)
  const circle = (icon, onPress, label) => (
    <GlassBackButton
      onPress={onPress}
      icon={icon}
      iconFamily="MaterialSymbolsRounded"
      iconSize={20}
      size={SIZE}
      fill={FIELD_FILL}
      accessibilityLabel={label}
    />
  );

  const input = (
    // plain `value` normally; once a person is mentioned, styled children so
    // the name is Medium (Figma 8428:6550). Same line height either way so
    // the field never jumps while typing.
    <TextInput
      ref={inputRef}
      {...(hasMentions ? {} : { value: inputText })}
      style={[
        styles.textInput,
        hasText
          ? { fontFamily: fonts.medium, fontSize: 14, letterSpacing: 0, lineHeight: 20 }
          : { fontFamily: fonts.regular, fontSize: 16, letterSpacing: -0.16, lineHeight: 20 },
        { color: colors.text },
      ]}
      placeholder="Type message..."
      placeholderTextColor={tint(0.64)}
      selectionColor="#A19375"
      onFocus={() => setFocused(true)}
      // let a tap on the mic / camera land before the bar switches back
      onBlur={() => setTimeout(() => setFocused(false), 200)}
      onChangeText={setInputText}
      multiline
    >
      {hasMentions
        ? mentionSegments(inputText, mentionRanges).map((seg, i) => (
            <Text key={i} style={seg.mention ? styles.mentionInput : null}>
              {seg.text}
            </Text>
          ))
        : null}
    </TextInput>
  );

  return (
    <View>
      {showChatFeatures && (
        // floats over the messages, anchored to the top of the footer block
        <View pointerEvents="box-none" style={styles.floating}>
          {/* always mounted (glass already laid out), faded in / out — a
              fresh mount each time flashed the button without its rim */}
          <Animated.View
            pointerEvents={showScrollDown ? "box-none" : "none"}
            style={[styles.scrollRow, { opacity: scrollFade, transform: [{ scale: scrollFade.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) }] }]}
          >
            <GlassBackButton
              onPress={onScrollDown}
              icon="expand_more"
              iconSize={20}
              size={SIZE}
              fullOpacity
              accessibilityLabel="Scroll to the latest message"
            />
          </Animated.View>
          <View pointerEvents="none" style={styles.typingRow}>
            {otherUserTyping ? (
              <View style={styles.typingChip}>
                <BlurView
                  style={StyleSheet.absoluteFill}
                  blurType={isDark ? "dark" : "xlight"}
                  blurAmount={16}
                  overlayColor="transparent"
                  reducedTransparencyFallbackColor={isDark ? "#1A1A1A" : "#F2F2F2"}
                />
                <View style={[StyleSheet.absoluteFill, styles.typingFill, { backgroundColor: tint(0.04), borderColor: tint(0.04) }]} />
                <View style={[styles.typingDot, { backgroundColor: typingColor || "#A19375" }]} />
                <CustomText label={`${typingName || recipientName} is typing...`} fontSize={12} letterSpacing={-0.24} color={colors.text} />
              </View>
            ) : null}
          </View>
        </View>
      )}

      {replyMessage && (
        <View style={[styles.reply, { backgroundColor: tint(0.04), borderLeftColor: "#A19375" }]}>
          <View style={styles.flex}>
            <CustomText
              label={`Replying to ${replyMessage?.type === "text" ? recipientName : replyMessage?.type === "image" ? "Image" : replyMessage?.type === "voice" ? "Voice" : "Video"}`}
              fontSize={12}
              fontFamily={fonts.medium}
              color={colors.text}
            />
            <CustomText
              label={replyMessage?.type === "text" ? replyMessage.content : replyMessage?.type === "image" ? "Image" : replyMessage?.type === "voice" ? "Voice message" : "Video"}
              fontSize={12}
              color={tint(0.64)}
              numberOfLines={1}
            />
          </View>
          <TouchableOpacity onPress={onClearReply} hitSlop={8}>
            <Icons family="MaterialSymbolsRounded" name="close" size={16} color={tint(0.64)} />
          </TouchableOpacity>
        </View>
      )}

      {mentionQuery !== null && (
        // no Figma frame for it: the floating-modal card (FloatingSheet:
        // 12 side margin, glass r32 pad 4 white 16% + 1px white 16% + blur,
        // inner #121212 r28 pad 12), floating 8 above the chat bar
        <MentionCard
          style={styles.mentionCard}
          extraPeople={mentionPeople}
          query={mentionQuery}
          onSelect={(u) => {
            onPickMention?.(u);
            inputRef.current?.focus();
          }}
          onClose={() => setMentionClosed(true)}
          maxVisibleRows={keyboardShown ? 3 : 5}
        />
      )}

      <Animated.View
        style={[
          styles.footer,
          {
            paddingBottom: bottomPad,
            marginBottom: Platform.OS === "android" && Platform.Version < 35 ? 0 : keyboardHeight,
          },
        ]}
      >
        {/* Figma: #121212 64% + background blur 32 — plain blur, no iOS
            material tint (that lifted the bar to a lighter grey) */}
        <BlurView
          style={StyleSheet.absoluteFill}
          blurType={isDark ? "dark" : "xlight"}
          blurAmount={32}
          tintFree
          overlayColor="transparent"
          reducedTransparencyFallbackColor={isDark ? "#121212" : "#FFFFFF"}
        />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? "rgba(18, 18, 18, 0.64)" : "rgba(255, 255, 255, 0.64)" }]} />

        {state === "recording" ? (
          <View style={[styles.field, styles.fieldRecording]}>
            <GlassSurface fill={FIELD_FILL} />
            <AudioRecorder
              ref={audioRecorderRef}
              onSend={async (path, duration, size) => {
                setIsRecording(false);
                onSendAudio?.(path, duration, size);
              }}
              onCancel={() => setIsRecording(false)}
            />
          </View>
        ) : null}

        {state === "idle" ? circle("photo_camera", onCameraPress, "Camera") : null}
        {/* one field for idle / typing: the TextInput is never re-mounted, so
            it keeps focus and every keystroke while the bar changes around it
            (hidden, not removed, while recording) */}
        <View style={[styles.field, hasText ? styles.fieldTyping : styles.fieldIdle, state === "recording" && styles.hidden]}>
          <GlassSurface fill={FIELD_FILL} />
          {input}
        </View>

        {state === "idle" && !!recentMedia?.uri ? (
          // Viral: a photo added to the gallery in the last 10 minutes shows
          // up here — one tap opens it in the sharing preview
          <TouchableOpacity activeOpacity={0.8} onPress={onRecentMediaPress} style={styles.recent} accessibilityLabel="Send your latest photo">
            <GlassSurface fill={FIELD_FILL} />
            <View style={styles.recentPhoto}>
              <ImageFast source={{ uri: recentMedia.uri }} style={styles.recentImage} removeLoading />
              <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.recentStroke]} />
            </View>
          </TouchableOpacity>
        ) : null}
        {state === "idle" ? circle("mic", () => setIsRecording(true), "Record a voice message") : null}
        {state === "recording" ? (
          <MetalButton size={SIZE} onPress={() => audioRecorderRef.current?.stopAndSend?.()} accessibilityLabel="Send voice message">
            <Icons family="MaterialSymbolsRounded" name="arrow_upward" size={22} color="#FFFFFF" />
          </MetalButton>
        ) : null}
        {state === "typing" ? (
          <MetalButton size={SIZE} onPress={sendMessage}>
            <Icons family="MaterialSymbolsRounded" name="arrow_forward" size={22} color="#FFFFFF" />
          </MetalButton>
        ) : null}
      </Animated.View>
    </View>
  );
};

export default ChatFooter;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // above the footer block: scroll-down (right 12) · 4 · typing chip (left
  // 12) · 16 · bar — fixed slots, so the button never jumps when the chip
  // comes and goes
  floating: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: "100%",
    zIndex: 10,
  },
  scrollRow: {
    height: SIZE,
    marginBottom: 4,
    paddingHorizontal: 12,
    alignItems: "flex-end",
  },
  typingRow: {
    height: 24,
    marginBottom: 16,
    paddingHorizontal: 12,
    alignItems: "flex-start",
  },
  typingChip: {
    height: 24,
    borderRadius: 100,
    overflow: "hidden",
    paddingLeft: 6,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  typingFill: {
    borderRadius: 100,
    borderWidth: 1,
  },
  typingDot: {
    width: 12,
    height: 12,
    borderRadius: 100,
  },
  reply: {
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    borderLeftWidth: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  footer: {
    paddingTop: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    overflow: "hidden",
  },
  field: {
    flex: 1,
    minHeight: SIZE,
    borderRadius: 100,
    flexDirection: "row",
    alignItems: "center",
  },
  fieldIdle: {
    paddingHorizontal: 16,
  },
  fieldRecording: {
    paddingLeft: 12,
    paddingRight: 16,
    gap: 8,
  },
  fieldTyping: {
    paddingLeft: 16,
    paddingRight: 12,
  },
  recent: {
    width: SIZE,
    height: SIZE,
    borderRadius: 100,
    padding: 4,
  },
  recentPhoto: {
    width: 32,
    height: 32,
    borderRadius: 100,
    overflow: "hidden",
  },
  recentImage: {
    width: 32,
    height: 32,
  },
  recentStroke: {
    borderRadius: 100,
    borderWidth: 2,
    borderColor: "rgba(255, 255, 255, 0.64)",
  },
  mentionInput: {
    fontFamily: fonts.medium,
  },
  mentionCard: {
    marginHorizontal: 12,
    marginBottom: 8,
  },
  hidden: { display: "none" },
  textInput: {
    flex: 1,
    paddingTop: 10,
    paddingBottom: 10,
    maxHeight: 116,
  },
});
