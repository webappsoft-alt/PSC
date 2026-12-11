import { useState } from "react";
import { StyleSheet, View } from "react-native";
import CustomButton from "./CustomButton";
import FloatingSheet, { SheetOptionRow } from "./FloatingSheet";
import GlassBackButton from "./GlassBackButton";
import { COLORS } from "../utils/COLORS";

/**
 * Footer of the camera's record / photo preview (Story camera, Short
 * camera): 48 glass "more options" button · 8 · white Continue — the more
 * button opens the shared option sheet with Retake and Delete (client,
 * Dec 10: "the button for more options should enable delete at least").
 * One component for every capture preview.
 */
export const CAPTURE_FOOTER_HEIGHT = 48;

const CapturePreviewFooter = ({
  bottom = 0,
  onContinue,
  onRetake,
  onDelete,
  continueLabel = "Continue",
  loading = false,
  disabled = false,
}) => {
  const [menu, setMenu] = useState(false);
  const [pending, setPending] = useState(null);
  return (
    <>
      <View style={[styles.row, { bottom }]}>
        <GlassBackButton
          size={48}
          icon="more_horiz"
          iconSize={24}
          fullOpacity
          disabled={disabled}
          onPress={() => setMenu(true)}
          accessibilityLabel="More options"
        />
        <View style={styles.flex}>
          <CustomButton
            title={continueLabel}
            backgroundColor={COLORS.white}
            color={COLORS.black}
            height={48}
            onPress={onContinue}
            loading={loading}
            disabled={disabled}
          />
        </View>
      </View>
      <FloatingSheet
        visible={menu}
        onDismiss={() => setMenu(false)}
        title="More Options"
        titleSize="sm"
        gap={16}
        // run the action once the sheet and its backdrop are gone
        onClosed={() => {
          const fn = pending;
          setPending(null);
          fn?.();
        }}
      >
        <View>
          <SheetOptionRow
            icon="replay"
            title="Retake"
            subtitle="Discard this one and record again"
            trailing="none"
            onPress={() => {
              setPending(() => onRetake);
              setMenu(false);
            }}
          />
          <SheetOptionRow
            icon="delete"
            title="Delete"
            subtitle="Delete it and close the camera"
            trailing="none"
            danger
            onPress={() => {
              setPending(() => onDelete);
              setMenu(false);
            }}
          />
        </View>
      </FloatingSheet>
    </>
  );
};

export default CapturePreviewFooter;

const styles = StyleSheet.create({
  row: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    zIndex: 20,
  },
  flex: { flex: 1 },
});
