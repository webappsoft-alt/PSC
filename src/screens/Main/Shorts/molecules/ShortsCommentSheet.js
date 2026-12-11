import { createContext, memo, useCallback, useContext, useMemo, useRef, useState } from "react";
import { Dimensions, Keyboard, StyleSheet, TouchableOpacity, View } from "react-native";
import { BottomSheetFooter, BottomSheetTextInput } from "@gorhom/bottom-sheet";
import { BlurView } from "@react-native-community/blur";
import LottieView from "lottie-react-native";

import BottomSheetComponent from "../../../../components/BottomSheetComponent";
import CommentComposerBar from "../../../../components/CommentComposerBar";
import CustomText from "../../../../components/CustomText";
import Icons from "../../../../components/Icons";
import { useTheme } from "../../../../contexts/ThemeContext";
import CommentModal from "../../CommentScreen/molecules/CommentModal";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const SNAP_POINTS = ["70%", "100%"];
// CommentComposerBar: 12 · input 40 · 12 · emoji row 24 · 34
const COMPOSER_HEIGHT = 122;

/**
 * The Shorts comments sheet (Shorts tab + a Short opened by id): the Figma
 * comments list (CommentModal) with the ONE comment footer
 * (CommentComposerBar) pinned to the bottom of the sheet.
 *
 * The footer is the sheet's own @gorhom footer: it slides in and out WITH
 * the sheet and rides the keyboard on the UI thread (BottomSheetTextInput +
 * keyboardBehavior "extend"). Before, the composer floated over the Short
 * from the moment of the tap (before the sheet arrived), followed the
 * keyboard through a JS-driven margin animation and snapped the sheet by
 * hand — the lag and the jumping sheet in the client recording.
 *
 * The footer component handed to @gorhom must keep the same identity across
 * renders (a new one each keystroke would remount the field and drop the
 * keyboard), so it reads the live composer props from a context.
 */
const ComposerContext = createContext(null);

const ReplyIndicator = ({ replyingTo, onCancel }) => {
  const { colors, isDark } = useTheme();
  const isEmoji = replyingTo?.comment?.startsWith?.("https://fonts.gstatic.com/s/e/notoemoji/latest/");
  return (
    <BlurView
      style={styles.replyBlur}
      blurType={isDark ? "extraDark" : "light"}
      blurAmount={3}
      reducedTransparencyFallbackColor={isDark ? "rgba(255, 255, 255, 0.1)" : "rgba(0, 0, 0, 0.1)"}
    >
      <View style={[styles.replyIndicator, { backgroundColor: colors.surfaceAlt }]}>
        <View style={styles.replyIndicatorLeft}>
          <Icons name="corner-down-right" family="Feather" size={14} color={colors.textSecondary} />
          <CustomText label="Replying to " fontSize={12} color={colors.textSecondary} marginLeft={6} />
          {isEmoji ? (
            <LottieView source={{ uri: replyingTo.comment }} autoPlay loop style={styles.replyEmoji} />
          ) : (
            <CustomText
              label={replyingTo?.comment || "user"}
              fontSize={12}
              color={colors.textSecondary}
              numberOfLines={1}
              containerStyle={styles.replyText}
            />
          )}
        </View>
        <TouchableOpacity onPress={onCancel} hitSlop={10} accessibilityLabel="Cancel reply">
          <Icons name="x" family="Feather" size={16} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
    </BlurView>
  );
};

const ComposerFooter = memo(({ animatedFooterPosition }) => {
  const c = useContext(ComposerContext);
  if (!c?.visible) return null;
  return (
    <BottomSheetFooter animatedFooterPosition={animatedFooterPosition}>
      <CommentComposerBar
        InputComponent={BottomSheetTextInput}
        fieldKey={c.fieldKey}
        inputRef={c.inputRef}
        value={c.text}
        onChangeText={c.onChangeText}
        placeholder="Type message"
        selectedImageUrl={c.selectedImageUrl}
        onRemoveImage={c.onRemoveImage}
        onPickImage={c.onPickImage}
        isUploadingImage={c.isUploadingImage}
        isSubmitting={c.isSubmitting}
        onSend={c.onSend}
        emojis={c.emojis}
        onEmojiPress={c.onEmojiPress}
      >
        {c.replyingTo ? <ReplyIndicator replyingTo={c.replyingTo} onCancel={c.onCancelReply} /> : null}
      </CommentComposerBar>
    </BottomSheetFooter>
  );
});
ComposerFooter.displayName = "ShortsComposerFooter";

const ShortsCommentSheet = ({
  sheetRef,
  // sheet
  onChange,
  onClose,
  // list (CommentModal)
  comments,
  loading,
  post,
  sortBy,
  onSortChange,
  onReply,
  onLike,
  userData,
  // composer (CommentComposerBar)
  composerVisible,
  inputRef,
  text,
  onChangeText,
  isSubmitting,
  selectedImageUrl,
  onRemoveImage,
  onPickImage,
  isUploadingImage,
  onSend,
  emojis,
  onEmojiPress,
  replyingTo,
  onCancelReply,
}) => {
  const { colors } = useTheme();

  // "After commenting, the search bar does not empty" (client, Dec 11):
  // the field kept the sent text on screen and sent it back through
  // onChangeText (iOS predictive text / the native text winning over the
  // cleared value). After a send the field now starts fresh (new native
  // view), and a late echo of the sent text is ignored.
  const [fieldKey, setFieldKey] = useState(0);
  const sentRef = useRef(null);
  const handleSend = useCallback(() => {
    sentRef.current = { text: (text || "").trim(), at: Date.now() };
    onSend?.();
    setFieldKey((k) => k + 1);
    Keyboard.dismiss();
  }, [text, onSend]);
  const handleChangeText = useCallback(
    (value) => {
      const sent = sentRef.current;
      if (sent && Date.now() - sent.at < 1500 && value && value.trim() === sent.text) return;
      onChangeText?.(value);
    },
    [onChangeText],
  );

  // the author turned comments off: the comments stay readable, without
  // the composer (as on the post detail)
  const canComment = post?.privacy?.comment !== false;
  const showComposer = !!composerVisible && canComment;

  const composer = useMemo(
    () => ({
      visible: showComposer,
      fieldKey,
      inputRef,
      text,
      onChangeText: handleChangeText,
      isSubmitting,
      selectedImageUrl,
      onRemoveImage,
      onPickImage,
      isUploadingImage,
      onSend: handleSend,
      emojis,
      onEmojiPress,
      replyingTo,
      onCancelReply,
    }),
    [
      showComposer,
      fieldKey,
      inputRef,
      text,
      handleChangeText,
      isSubmitting,
      selectedImageUrl,
      onRemoveImage,
      onPickImage,
      isUploadingImage,
      handleSend,
      emojis,
      onEmojiPress,
      replyingTo,
      onCancelReply,
    ],
  );

  // the list ends on the composer (the reply chip floats over the last
  // row, blurred — changing the list height under an open sheet made it
  // re-measure and draw under the composer)
  const listBottom = canComment ? COMPOSER_HEIGHT : 34;

  return (
    <View pointerEvents="box-none" style={styles.host}>
      <ComposerContext.Provider value={composer}>
        <BottomSheetComponent
          ref={sheetRef}
          snapPoints={SNAP_POINTS}
          enableScrollView={false}
          enableDynamicSizing={false}
          initialIndex={-1}
          enablePanDownToClose
          keyboardBehavior="extend"
          keyboardBlurBehavior="restore"
          android_keyboardInputMode="adjustResize"
          footerComponent={ComposerFooter}
          onChange={onChange}
          onClose={onClose}
        >
          <View style={[styles.content, { paddingBottom: listBottom, backgroundColor: colors.background }]}>
            <CommentModal
              // the Short's own count until its comments arrive
              count={loading && !comments?.length ? post?.commentsCount || post?.stats?.comments || 0 : comments?.length || 0}
              onClose={() => sheetRef.current?.close()}
              onSortChange={onSortChange}
              onTabChange={onSortChange}
              comments={comments}
              loading={loading}
              post={post}
              onReply={onReply}
              onLike={onLike}
              userData={userData}
              currentSort={sortBy}
            />
          </View>
        </BottomSheetComponent>
      </ComposerContext.Provider>
    </View>
  );
};

export default memo(ShortsCommentSheet);

const styles = StyleSheet.create({
  // the sheet's 100% stops a tenth of the screen under the top, below the
  // status bar and the Short's top row
  host: {
    height: SCREEN_HEIGHT / 1.1,
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 12,
  },
  content: {
    flex: 1,
  },
  replyBlur: {
    backgroundColor: "transparent",
    borderRadius: 12,
    marginBottom: 8,
    marginHorizontal: 12,
    overflow: "hidden",
  },
  replyIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  replyIndicatorLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  replyText: {
    flexShrink: 1,
  },
  replyEmoji: {
    width: 20,
    height: 20,
    marginLeft: 4,
  },
});
