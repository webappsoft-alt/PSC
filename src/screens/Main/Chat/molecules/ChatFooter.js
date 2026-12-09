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
  Dimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Reanimated, { LinearTransition, ZoomIn, ZoomOut } from "react-native-reanimated";
import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import GlassBackButton, { GlassSurface } from "../../../../components/GlassBackButton";
import Icons from "../../../../components/Icons";
import ImageFast from "../../../../components/ImageFast";
import { ALERT_PILL_STYLE, AlertPillBackground } from "../../../../components/GlobalToast";
import MetalButton from "../../../../components/MetalButton";
import { useTheme } from "../../../../contexts/ThemeContext";
import AudioRecorder from "./AudioRecorder";
import Svg, { Path } from "react-native-svg";
import MentionCard from "../../../../components/MentionCard";
import { MENTION_PIC_SPACE, mentionSegments, readMentionQuery } from "../../../../utils/mentions";

/**
 * Figma Chat page "Inbox_General-Default" 2212:6975 (the client's reference
 * chat) footer 8714:10824 — bar #121212 @64% + blur 32, pad 8/12/34/12,
 * gap 8, every control 40 tall with the Figma GLASS effect on #121212 @20%:
 *  idle:   event 20 @64% (schedule a meeting) · input (pad 0/16,
 *          "Type message..." Regular 16 −1% @64%) · new gallery photo (pad
 *          4, photo 32 r100 + 2pt inside stroke white 64%) — or, with no
 *          new photo, photo_camera 20 @64% (Frame 2085664231) · mic 20 @64%
 *  typing (2212:6826): input (pad 0/12/0/16, Medium 14 white) · send =
 *          MetalButton (Liquid Metal shader fill 32% + animated 1pt
 *          outline) + arrow_forward 22 white
 * Floating over the messages: "Marcus is typing..." chip 24 (r100, white
 * 4% + 1pt white 4% + blur 16, pad 6/8, dot 12, Regular 12 −2%) 16 above
 * the bar, 12 from the left; the Scroll-Down glass 40 (white 4%,
 * expand_more 20 white) 4 above it, 12 from the right.
 */
// Figma 8808:4910 — calendar ("event", Material Icons Round), 20 box
const EVENT_D = "M15.8333 2.50016H15V1.66683C15 1.2085 14.625 0.833496 14.1667 0.833496C13.7083 0.833496 13.3333 1.2085 13.3333 1.66683V2.50016H6.66667V1.66683C6.66667 1.2085 6.29167 0.833496 5.83333 0.833496C5.375 0.833496 5 1.2085 5 1.66683V2.50016H4.16667C3.24167 2.50016 2.50833 3.25016 2.50833 4.16683L2.5 15.8335C2.5 16.7502 3.24167 17.5002 4.16667 17.5002H15.8333C16.75 17.5002 17.5 16.7502 17.5 15.8335V4.16683C17.5 3.25016 16.75 2.50016 15.8333 2.50016ZM15 15.8335H5C4.54167 15.8335 4.16667 15.4585 4.16667 15.0002V6.66683H15.8333V15.0002C15.8333 15.4585 15.4583 15.8335 15 15.8335ZM6.66667 8.3335H9.16667C9.625 8.3335 10 8.7085 10 9.16683V11.6668C10 12.1252 9.625 12.5002 9.16667 12.5002H6.66667C6.20833 12.5002 5.83333 12.1252 5.83333 11.6668V9.16683C5.83333 8.7085 6.20833 8.3335 6.66667 8.3335Z";
const FIELD_FILL = "rgba(18, 18, 18, 0.2)";
const SIZE = 40;
// field grows with the text up to 5 whole lines (5 × 20 + 10/10 padding),
// then scrolls — 116 cut the 5th line in half (client recording, Dec 2)
const MAX_FIELD = 120;

const ChatFooter = ({
  inputText,
  setInputText,
  sendMessage,
  showChatFeatures = true,
  replyMessage,
  onClearReply,
  editingMessage, // long-press › Edit: the message being changed
  onCancelEdit,
  recipientName,
  otherUserTyping,
  // "Message deleted · Undo" pill (client, Dec 7): shown in the typing
  // chip's row, centred, one tap on Undo restores the message
  undoNotice,
  onUndo,
  typingName,
  typingColor, // dot of the typing chip (the person's colour)
  onCameraPress,
  onSchedulePress, // calendar circle → schedule a meeting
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
  // TextInput content height (incl. its 10/10 padding) → field height
  const [contentH, setContentH] = useState(0);
  // Figma 8647:5996 mention in the field: picture 14 r2 · 4 · name Medium
  // #F3F3F3. The picture sits over the em space before the name (see
  // utils/mentions insertMentionWithPic): measured like the post field.
  const [inputBox, setInputBox] = useState(null);
  const [inputScroll, setInputScroll] = useState(0);
  const [picSpots, setPicSpots] = useState({});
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

  // long-press › Edit: the text is in the field, open the keyboard on it
  useEffect(() => {
    if (editingMessage) setTimeout(() => inputRef.current?.focus(), 250);
  }, [editingMessage]);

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
  // editing with the text unchanged (or emptied): nothing to save, the
  // send button stays off — like WhatsApp
  const editUnchanged =
    !!editingMessage && (inputText || "").trim() === (editingMessage.content || "").trim();
  const state = isRecording ? "recording" : hasText ? "typing" : "idle";

  // The glass rim is an SVG of a fixed size: give it the field's size in
  // the same render as the field, never one frame late from onLayout
  // (client: "the bottom of the input is breaking" when it grows a line).
  // Width: the bar (screen − 12·2) minus the circles beside the field
  // (40 + gap 8 each); height: the text's content height, 40 … MAX_FIELD.
  const circles = state === "typing" ? 1 : 3;
  const fieldW = Dimensions.get("window").width - 24 - circles * (SIZE + 8);
  // contentH: a hidden copy of the text (below) — the TextInput's own
  // onContentSizeChange stopped after the 2nd line once its height was set
  // (client recording, Dec 1: "max contained on 2 lines")
  const fieldH = inputText ? Math.max(SIZE, Math.min(MAX_FIELD, contentH || SIZE)) : SIZE;
  // the hidden copy unmounts with an empty field: forget its last height, or
  // the next message started in the previous (tall) box for a frame (client
  // recording, Dec 2: a 3-line box around "The only way I could")
  useEffect(() => {
    if (!inputText) setContentH(0);
  }, [inputText]);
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
  // idle ↔ typing ↔ recording: the buttons beside the field pop in / out and
  // the field eases to its new width (client, Dec 7: the input's transform
  // was instant)
  const BAR_MS = 200;
  const barLayout = LinearTransition.duration(BAR_MS);
  const pop = (key, node) => (
    <Reanimated.View
      key={key}
      entering={ZoomIn.duration(BAR_MS).withInitialValues({ transform: [{ scale: 0.6 }] })}
      exiting={ZoomOut.duration(BAR_MS - 40)}
      layout={barLayout}
    >
      {node}
    </Reanimated.View>
  );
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

  // field text with the people in it: the name Medium #F3F3F3, the em space
  // before it clear and 4pt wider (the picture is drawn over it)
  const renderMentionText = (text) =>
    mentionSegments(text, mentionRanges).map((seg, i) =>
      seg.mention ? (
        <Text key={i} style={styles.mentionInput}>
          {seg.text}
        </Text>
      ) : (
        // the typed text keeps the field's own font explicitly (Regular 14,
        // Figma 2212:7256) next to the Medium name (client, Dec 2)
        <Text key={i} style={styles.typedInput}>
          {seg.text.split(MENTION_PIC_SPACE).map((part, j) => (
            <Text key={j}>
              {j > 0 ? <Text style={styles.picSpace}>{MENTION_PIC_SPACE}</Text> : null}
              {part}
            </Text>
          ))}
        </Text>
      ),
    );
  const picMentions = hasMentions
    ? mentionRanges.filter((r) => r.offset > 0 && inputText[r.offset - 1] === MENTION_PIC_SPACE)
    : [];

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
          ? // Figma 2212:7256: typed text Regular 14, the mentioned name Medium
            // 14 (client, Dec 2)
            { fontFamily: fonts.regular, fontSize: 14, letterSpacing: 0, lineHeight: 20 }
          : { fontFamily: fonts.regular, fontSize: 16, letterSpacing: -0.16, lineHeight: 20 },
        { color: colors.text },
        // The TextInput sizes itself natively to its text (no fixed height),
        // capped at MAX_FIELD, where it scrolls and keeps the caret line in
        // view. A height set from JS arrived a frame after the new line: the
        // field scrolled the line into view first (first line against the top
        // edge) and, at the cap, the caret line was hidden below the field
        // (client recording, Dec 2). The glass box (fieldH, from the hidden
        // copy) follows the same size.
        { minHeight: SIZE, maxHeight: MAX_FIELD },
      ]}
      placeholder="Type message..."
      placeholderTextColor={tint(0.64)}
      selectionColor="#A19375"
      onFocus={() => setFocused(true)}
      // let a tap on the mic / camera land before the bar switches back
      onBlur={() => setTimeout(() => setFocused(false), 200)}
      onChangeText={setInputText}
      onLayout={(e) => {
        const { x, y, width, height } = e.nativeEvent.layout;
        setInputBox((b) => (b && b.x === x && b.y === y && b.width === width && b.height === height ? b : { x, y, width, height }));
      }}
      onScroll={(e) => setInputScroll(e.nativeEvent.contentOffset?.y || 0)}
      scrollEventThrottle={16}
      multiline
    >
      {hasMentions ? renderMentionText(inputText) : null}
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
          {undoNotice ? (
            <View pointerEvents="box-none" style={[styles.typingRow, styles.undoRow]}>
              <View style={ALERT_PILL_STYLE}>
                <AlertPillBackground />
                <Icons family="MaterialSymbolsRoundedFilled" name="delete" size={16} color="rgba(255, 255, 255, 0.64)" />
                <CustomText label={undoNotice} fontSize={14} fontFamily={fonts.medium} color="#FFFFFF" numberOfLines={1} />
                <TouchableOpacity onPress={onUndo} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} activeOpacity={0.6} style={styles.undoBtn}>
                  <CustomText label="Undo" fontSize={14} fontFamily={fonts.semiBold} color="#A19375" />
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
          <View pointerEvents="none" style={[styles.typingRow, undoNotice && styles.hidden]}>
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

      {editingMessage && (
        // same strip as "Replying to" (gold edge, white 4%)
        <View style={[styles.reply, { borderLeftColor: "#A19375" }]}>
          {/* solid backing: the strip floats over the messages, which must
              not show through (client) — the bar's blur + a near-opaque
              #121212, then the white 4% tint */}
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={32} tintFree overlayColor="transparent" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? "rgba(18, 18, 18, 0.92)" : "rgba(255, 255, 255, 0.92)" }]} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: tint(0.04) }]} />
          <View style={styles.flex}>
            <CustomText label="Edit message" fontSize={12} fontFamily={fonts.medium} color={colors.text} />
            <CustomText label={editingMessage.content} fontSize={12} color={tint(0.64)} numberOfLines={1} />
          </View>
          <TouchableOpacity onPress={onCancelEdit} hitSlop={8} accessibilityLabel="Cancel editing">
            <Icons family="MaterialSymbolsRounded" name="close" size={16} color={tint(0.64)} />
          </TouchableOpacity>
        </View>
      )}

      {replyMessage && !editingMessage && (
        <View style={[styles.reply, { borderLeftColor: "#A19375" }]}>
          {/* solid backing: the strip floats over the messages, which must
              not show through (client) — the bar's blur + a near-opaque
              #121212, then the white 4% tint */}
          <BlurView style={StyleSheet.absoluteFill} blurType="dark" blurAmount={32} tintFree overlayColor="transparent" />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? "rgba(18, 18, 18, 0.92)" : "rgba(255, 255, 255, 0.92)" }]} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: tint(0.04) }]} />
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

        {state === "idle" ? (
          <GlassBackButton
            onPress={onSchedulePress}
            iconSize={20}
            size={SIZE}
            fill={FIELD_FILL}
            accessibilityLabel="Schedule a meeting"
            // Figma 8808:4910 vector (Material Icons Round "event")
            glyph={
              <Svg width={20} height={20} viewBox="0 0 20 20">
                <Path d={EVENT_D} fill={isDark ? "#FFFFFF" : "#121212"} />
              </Svg>
            }
          />
        ) : null}
        {/* one field for idle / typing: the TextInput is never re-mounted, so
            it keeps focus and every keystroke while the bar changes around it
            (hidden, not removed, while recording) */}
        <Reanimated.View layout={barLayout} style={[styles.field, { height: fieldH }, hasText ? styles.fieldTyping : styles.fieldIdle, state === "recording" && styles.hidden]}>
          {/* r20: a pill at one line (40 tall), a rounded box once it grows
              — a pill radius cut into the text corners (client, WhatsApp) */}
          <GlassSurface fill={FIELD_FILL} width={fieldW} height={fieldH} borderRadius={FIELD_RADIUS} />
          {input}
          {inputBox && !!inputText ? (
            <View pointerEvents="none" style={[styles.picMeasure, { width: inputBox.width }]}>
              <Text
                style={[styles.textInput, styles.measureFont, { flex: 0, height: undefined, maxHeight: undefined, paddingTop: 0, paddingBottom: 0 }]}
                onLayout={(ev) => {
                  // + the input's 10/10 padding
                  const h = Math.ceil(ev.nativeEvent.layout.height) + 20;
                  setContentH((p) => (p === h ? p : h));
                }}
              >
                {renderMentionText(inputText)}
                {/* a trailing new line still takes a line */}
                {inputText.endsWith("\n") ? "\u200b" : null}
              </Text>
            </View>
          ) : null}
          {picMentions.length && inputBox
            ? picMentions.map((r, i) => (
                <View key={`pm${i}`} pointerEvents="none" style={[styles.picMeasure, { width: inputBox.width }]}>
                  <Text
                    style={[styles.textInput, styles.measureFont, { height: undefined, maxHeight: undefined, paddingTop: 0, paddingBottom: 0 }]}
                    onTextLayout={(ev) => {
                      const lines = ev.nativeEvent.lines || [];
                      const last = lines[lines.length - 1];
                      if (!last) return;
                      const spot = { x: last.x + last.width, y: last.y, h: last.height, at: r.offset };
                      setPicSpots((p) => {
                        const c = p[i];
                        if (c && c.at === spot.at && Math.abs(c.x - spot.x) < 0.5 && Math.abs(c.y - spot.y) < 0.5) return p;
                        return { ...p, [i]: spot };
                      });
                    }}
                  >
                    {renderMentionText(inputText.slice(0, r.offset - 1))}
                    {r.offset - 1 === 0 ? "\u200b" : null}
                  </Text>
                </View>
              ))
            : null}
          {picMentions.length && inputBox
            ? picMentions.map((r, i) => {
                const spot = picSpots[i];
                if (!spot || spot.at !== r.offset) return null;
                const u = r.user || {};
                const x = inputBox.x + (r.offset - 1 === 0 ? 0 : spot.x);
                const y = inputBox.y + 10 + spot.y + (spot.h - 14) / 2 - inputScroll;
                if (y < 0 || y > fieldH - 14) return null;
                return (
                  <View key={`pp${i}`} pointerEvents="none" style={[styles.picOnText, { left: x, top: y }]}>
                    {u?.profile?.avatar ? (
                      <ImageFast source={{ uri: u.profile.avatar }} style={StyleSheet.absoluteFill} removeLoading />
                    ) : (
                      <View style={[StyleSheet.absoluteFill, { backgroundColor: u?.profile?.profileColor || "#262626" }]} />
                    )}
                  </View>
                );
              })
            : null}
        </Reanimated.View>

        {state === "idle" && !!recentMedia?.uri
          ? pop(
              "recent",
              // Viral: a photo added to the gallery in the last 10 minutes shows
              // up here — one tap opens it in the sharing preview
              <TouchableOpacity activeOpacity={0.8} onPress={onRecentMediaPress} style={styles.recent} accessibilityLabel="Send your latest photo">
                <GlassSurface fill={FIELD_FILL} />
                <View style={styles.recentPhoto}>
                  <ImageFast source={{ uri: recentMedia.uri }} style={styles.recentImage} removeLoading />
                  <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.recentStroke]} />
                </View>
              </TouchableOpacity>,
            )
          : null}
        {state === "idle" && !recentMedia?.uri ? pop("camera", circle("photo_camera", onCameraPress, "Camera")) : null}
        {state === "idle" ? pop("mic", circle("mic", () => setIsRecording(true), "Record a voice message")) : null}
        {state === "recording"
          ? pop(
              "sendVoice",
              <MetalButton size={SIZE} onPress={() => audioRecorderRef.current?.stopAndSend?.()} accessibilityLabel="Send voice message">
                <Icons family="MaterialSymbolsRounded" name="arrow_upward" size={22} color="#FFFFFF" />
              </MetalButton>,
            )
          : null}
        {state === "typing"
          ? pop(
              "send",
              <MetalButton size={SIZE} onPress={sendMessage} disabled={editUnchanged}>
                <Icons family="MaterialSymbolsRounded" name="arrow_forward" size={22} color="#FFFFFF" />
              </MetalButton>,
            )
          : null}
      </Animated.View>
    </View>
  );
};

export default ChatFooter;

// input field corners: half of one line's height (pill at 40), then fixed
const FIELD_RADIUS = SIZE / 2;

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
  // centred in the typing chip's place, over it while shown
  // (32 alert vs the 24 chip: same centre line, 16 + 12 − 16 = 12 below)
  undoRow: { position: "absolute", left: 0, right: 0, bottom: 12, height: 32, marginBottom: 0, alignItems: "center", zIndex: 2 },
  undoBtn: { marginLeft: 4 },
  hidden: { opacity: 0 },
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
    overflow: "hidden",
    borderLeftWidth: 2,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  footer: {
    paddingTop: 8,
    paddingHorizontal: 12,
    flexDirection: "row",
    // the circles stay on the bottom line while the field grows (client:
    // "the button is at the bottom"; WhatsApp)
    alignItems: "flex-end",
    gap: 8,
    overflow: "hidden",
  },
  field: {
    flex: 1,
    minHeight: SIZE,
    borderRadius: FIELD_RADIUS,
    flexDirection: "row",
    // top-anchored: the self-sizing input never shifts up inside the box
    // while the box catches up with a new line
    alignItems: "flex-start",
    overflow: "hidden",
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
    // wrapped lines ran right up to the edge (client, Dec 2): same 16 as
    // the left side
    paddingRight: 16,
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
    color: "#F3F3F3",
  },
  typedInput: { fontFamily: fonts.regular },
  picSpace: { color: "transparent", letterSpacing: 4 },
  picMeasure: { position: "absolute", left: 0, top: 0, opacity: 0 },
  // same font as the typed text (the names carry their own Medium span)
  measureFont: { fontFamily: fonts.regular, fontSize: 14, letterSpacing: 0, lineHeight: 20 },
  picOnText: {
    position: "absolute",
    width: 14,
    height: 14,
    borderRadius: 2,
    overflow: "hidden",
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
    maxHeight: MAX_FIELD,
  },
});
