import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { RichCaptionText, renderRichText } from "../../../../components/RichCaption";
import fonts from "../../../../assets/fonts";
import FloatingSheet, {
  SheetCloseButton,
  SheetOptionRow,
  SheetUserHeader,
} from "../../../../components/FloatingSheet";
import { useTheme } from "../../../../contexts/ThemeContext";
import { COLORS } from "../../../../utils/COLORS";

/**
 * Figma "Post-more-options" (other user's post) and
 * "Schedule-post-more-options" (own post):
 * glass sheet · user header (32 avatar) · caption (Regular 16 / 125% @64%)
 * · 1px line · option rows (48, gap 6).
 */
const EditModal = ({
  isVisible,
  onClose,
  displayName = "Display Name",
  username = "username",
  postCaption = [],
  isOwner = false,
  onEditPress,
  // false once the post's 15-minute edit window is over
  canEdit = true,
  onReschedulePress,
  onDeletePress,
  onHidePost,
  onHideUserPosts,
  user,
  // false → owner sees only Delete (Radios / Audio Posts have no edit flow)
  showEditActions = true,
  deleteTitle = "Delete post",
  reportTitle = "Report this post",
  // false → no "Hide User's posts" row (not available for Radios)
  showHideUser = true,
  // optional: a real report action (posts keep hiding via onHidePost)
  onReport,
  // fires once the sheet has fully left the screen
  onClosed,
}) => {
  const { colors } = useTheme();
  const [selectedOption, setSelectedOption] = useState(null);

  const captionRaw = Array.isArray(postCaption)
    ? postCaption[0]
    : postCaption;
  const caption = captionRaw || "Caption goes here.";
  // client: the person's name, never "User" — Figma Post-more-options shows
  // "Hide Viktor's post" (first name; display name / username as fallback)
  const personName =
    user?.firstName?.trim() ||
    (displayName && displayName !== "Display Name" ? displayName : "") ||
    user?.username ||
    username;

  const handleReport = () => {
    Alert.alert(
      "Report Post",
      "this post will be hidden and reported to admin",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: () => {
            if (onReport) onReport();
            else if (onHidePost) onHidePost();
            onClose();
          },
        },
      ],
    );
  };

  return (
    <FloatingSheet
      visible={isVisible}
      onDismiss={onClose}
      onClosed={onClosed}
      // Figma inner gap 20 with tight text boxes: caption centre 41.5 below the
      // header centre, line 25.5 below that, options 20 below the line.
      gap={14}
      header={
        <SheetUserHeader
          avatar={user?.profile?.avatar}
          profileColor={user?.profile?.profileColor}
          displayName={displayName}
          username={username}
          role={user?.role}
          user={user}
          right={<SheetCloseButton onPress={onClose} />}
        />
      }
    >
      {/* Figma: caption Regular 16 / 125% / −0.5px @64%, 2 lines max —
          with the caption effects drawn (as on the post), not the raw
          ==markers== (client, Nov 30) */}
      <RichCaptionText
        text={caption}
        fontSize={16}
        letterSpacing={-0.5}
        color={COLORS.gray64}
        numberOfLines={2}
        render={(t) =>
          renderRichText(t, {
            textStyle: { fontSize: 16, letterSpacing: -0.5, fontFamily: fonts.regular, color: COLORS.gray64 },
            color: colors.text,
          })
        }
      />
      <View style={[styles.divider, { backgroundColor: colors.surfaceAlt }]} />

      <View style={styles.options}>
        {isOwner ? (
          <>
            {showEditActions ? (
              <>
                {canEdit ? (
                  <SheetOptionRow
                    icon="edit"
                    iconFamily="MaterialSymbolsRoundedFilled"
                    title="Edit Post"
                    subtitle="Fine tune before publishing"
                    onPress={onEditPress}
                  />
                ) : null}
                <SheetOptionRow
                  icon="schedule"
                  title="Reschedule"
                  subtitle="Edit date & time"
                  onPress={onReschedulePress}
                />
              </>
            ) : null}
            <SheetOptionRow
              icon="error"
              iconFamily="MaterialSymbolsRoundedFilled"
              danger
              title={deleteTitle}
              subtitle="Cannot recover after deletion"
              onPress={onDeletePress}
            />
          </>
        ) : (
          <>
            <SheetOptionRow
              icon="visibility_off"
              iconFamily="MaterialSymbolsRoundedFilled"
              title="Hide this post"
              subtitle={`Hide ${personName}’s post`}
              trailing="radio"
              selected={selectedOption === "hidePost"}
              onPress={() => {
                setSelectedOption("hidePost");
                onHidePost && onHidePost();
                onClose();
              }}
            />
{showHideUser ? (
            <SheetOptionRow
              icon="visibility_off"
              iconFamily="MaterialSymbolsRoundedFilled"
              title={`Hide ${personName}’s posts`}
              subtitle={`Hide ${personName}’s future posts`}
              trailing="radio"
              selected={selectedOption === "hideUser"}
              onPress={() => {
                setSelectedOption("hideUser");
                onHideUserPosts && onHideUserPosts();
                onClose();
              }}
            />
            ) : null}
            <SheetOptionRow
              icon="error"
              iconFamily="MaterialSymbolsRoundedFilled"
              danger
              title={reportTitle}
              subtitle="Reports are anonymous"
              onPress={handleReport}
            />
          </>
        )}
      </View>
    </FloatingSheet>
  );
};

export default EditModal;

const styles = StyleSheet.create({
  divider: { height: 1, width: "100%", marginTop: 1 },
  options: { gap: 6, marginTop: 6 },
});
