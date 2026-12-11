import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import CustomButton from "../../../../components/CustomButton";
import FloatingSheet from "../../../../components/FloatingSheet";
import { InfoLine, InputField } from "../../../../components/FormField";
import { useTheme } from "../../../../contexts/ThemeContext";

/**
 * Figma Chat page "Create-a-new-label" (8981:6892) on the app FloatingSheet
 * (inner pad 12, gap 12): "Create Label" SemiBold 24 −2% · close 32 —
 * LABEL TITLE field (56, r12, white 4%) · 6 · info 12 + "n/27 characters"
 * Regular 12 @48% — "Create Label" gold pill 48 (Medium 17.14 #121212).
 */
export const LABEL_MAX = 27;

const CreateLabelSheet = ({ visible, onDismiss, onCreate, saving }) => {
  const { isDark } = useTheme();
  const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
  const [title, setTitle] = useState("");
  useEffect(() => {
    if (visible) setTitle("");
  }, [visible]);
  const clean = title.trim();

  return (
    <FloatingSheet
      visible={visible}
      onDismiss={onDismiss}
      title="Create Label"
      gap={12}
      closeIconSize={16}
      closeIconColor="muted"
    >
      <View style={styles.field}>
        <InputField
          label="Label title"
          value={title}
          onChangeText={(t) => setTitle(t.slice(0, LABEL_MAX))}
          placeholder="PSC Team"
          maxLength={LABEL_MAX}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={() => clean && onCreate?.(clean)}
        />
        <InfoLine label={`${title.length}/${LABEL_MAX} characters`} color={tint(0.48)} />
      </View>
      <CustomButton
        title="Create Label"
        height={48}
        loading={saving}
        disabled={!clean}
        onPress={() => clean && onCreate?.(clean)}
      />
    </FloatingSheet>
  );
};

export default CreateLabelSheet;

const styles = StyleSheet.create({
  field: {},
});
