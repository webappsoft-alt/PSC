import PscSpinner from "./PscSpinner";
import { ActivityIndicator, StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import LottieView from "lottie-react-native";

import fonts from "../assets/fonts";
import { useTheme } from "../contexts/ThemeContext";
import GlassBackButton, { GlassSurface } from "./GlassBackButton";
import Icons from "./Icons";
import ImageFast from "./ImageFast";
import ProgressiveBlur from "./ProgressiveBlur";

/**
 * The ONE comment footer (client, Nov 27: "this is the correct footer for
 * the comments") — Figma Detail-page "Frame 44" 8808:4736 / typing state
 * 3276:1434, fixed at the bottom of the post detail (collapsed and extended
 * sheet), the comment screen and the shorts comments:
 *
 *   bar: progressive background blur 0 → 16 (top → bottom), 1pt white 4%
 *        top line, 12 · input row · 12 · emoji row · 34 (home indicator)
 *   input row (pad 0/12, gap 8):
 *     Input 40, pad 10/16, gap 8, r100, white 4% + 1pt #121212 4% inside +
 *     GLASS; "What is your opinion...?" Regular 16 / 20 / −4% @48% (typed:
 *     Medium 16 white); gif_box + photo_camera 20 @48%
 *     send (only with something to send): Frame 1332 — 40, white 16% +
 *     1pt white 48% inside + GLASS, arrow_forward 20 white
 *   emoji row: 7 emoji 24 × 24, pad 0/32, space-between
 */
const CommentComposerBar = ({
  inputRef,
  value,
  onChangeText,
  editable = true,
  onFocus,
  placeholder = "What is your opinion...?",
  selectedImageUrl,
  onRemoveImage,
  onPickImage,
  isUploadingImage,
  isSubmitting,
  onSend,
  emojis = [],
  onEmojiPress,
  children, // reply / edit indicators, drawn above the input row
  // the text field component: a @gorhom sheet footer passes
  // BottomSheetTextInput so the sheet follows the keyboard on the UI thread
  InputComponent = TextInput,
  // bump to start the field fresh (empty native text) — after a send
  fieldKey,
}) => {
  const { colors, isDark } = useTheme();
  const muted = isDark ? "rgba(255, 255, 255, 0.48)" : "rgba(18, 18, 18, 0.48)";
  const canSend = !!value?.trim() || !!selectedImageUrl;
  // The progressive blur covers the bar itself (12 · input 40 · 12 · emoji
  // row 24 · 34) at a FIXED height from the bottom. A reply / edit chip
  // makes the bar taller, and a native progressive blur that grows keeps
  // the gradient of its first size: the new bottom strip had no blur (the
  // comments showed through, sharp, under the emoji row). The chip carries
  // its own blur.
  const blurHeight = 12 + 40 + (emojis.length > 0 ? 12 + 24 : 0) + 34;

  return (
    <View style={styles.bar}>
      <ProgressiveBlur
        pointerEvents="none"
        direction="bottom"
        intensity={16}
        tint={isDark ? "dark" : "light"}
        borderRadius={0}
        height={blurHeight}
        style={styles.blur}
      />
      {children}
      <View style={styles.inputRow}>
        <View style={styles.inputWrapper}>
          <GlassSurface fill={isDark ? "rgba(255, 255, 255, 0.04)" : undefined} />
          <InputComponent
            key={fieldKey}
            ref={inputRef}
            value={value}
            style={[styles.input, { color: colors.text }, !!value && { fontFamily: fonts.medium }]}
            placeholder={placeholder}
            placeholderTextColor={muted}
            onChangeText={onChangeText}
            multiline
            maxLength={500}
            // never locked while a comment is being sent: on iOS (Fabric) a
            // field that turns read-only in the same update that clears it
            // keeps its old text on screen — the sent comment stayed in the
            // box (client, Dec 11). The send button already blocks a second
            // send while one is in flight.
            editable={editable || !!isSubmitting}
            onFocus={onFocus}
          />
          {selectedImageUrl ? (
            <View>
              <ImageFast source={{ uri: selectedImageUrl }} style={styles.preview} isView />
              <TouchableOpacity onPress={onRemoveImage} style={styles.removeImage} accessibilityLabel="Remove image">
                <Icons name="close" family="MaterialSymbolsRounded" size={10} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          ) : isUploadingImage ? (
            <PscSpinner size="small" color={colors.text} />
          ) : (
            <View style={styles.icons}>
              <TouchableOpacity onPress={onPickImage} hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }} accessibilityLabel="Add a GIF">
                <Icons family="MaterialSymbolsRounded" name="gif_box" size={20} color={muted} />
              </TouchableOpacity>
              <TouchableOpacity onPress={onPickImage} hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }} accessibilityLabel="Add a photo">
                <Icons family="MaterialSymbolsRounded" name="photo_camera" size={20} color={muted} />
              </TouchableOpacity>
            </View>
          )}
        </View>
        {(canSend || isSubmitting) &&
          (isSubmitting ? (
            <View style={styles.sendBusy}>
              <GlassSurface fill="rgba(255, 255, 255, 0.16)" />
              <PscSpinner size="small" color="#FFFFFF" />
            </View>
          ) : (
            <GlassBackButton
              icon="arrow_forward"
              iconSize={20}
              fill="rgba(255, 255, 255, 0.16)"
              stroke="rgba(255, 255, 255, 0.48)"
              color="#FFFFFF"
              fullOpacity
              onPress={onSend}
              accessibilityLabel="Send"
            />
          ))}
      </View>
      {emojis.length > 0 && (
        <View style={styles.emojiRow}>
          {emojis.slice(0, 7).map((emoji, index) => (
            <TouchableOpacity
              key={index.toString()}
              style={styles.emoji}
              onPress={() => onEmojiPress?.(emoji.char)}
              activeOpacity={0.7}
            >
              <LottieView source={{ uri: emoji.url }} autoPlay loop style={styles.emoji} />
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

export default CommentComposerBar;

const styles = StyleSheet.create({
  bar: {
    width: "100%",
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.04)",
    paddingTop: 12,
    paddingBottom: 34,
  },
  blur: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    height: 40,
    borderRadius: 100,
    paddingHorizontal: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(18, 18, 18, 0.04)",
    overflow: "hidden",
  },
  input: {
    flex: 1,
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: -0.64,
    fontFamily: fonts.regular,
    padding: 0,
  },
  icons: { flexDirection: "row", alignItems: "center", gap: 8 },
  preview: { width: 32, height: 32, borderRadius: 8 },
  removeImage: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  sendBusy: {
    width: 40,
    height: 40,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.48)",
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  emojiRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 32,
    marginTop: 12,
    height: 24,
  },
  emoji: { width: 24, height: 24 },
});
