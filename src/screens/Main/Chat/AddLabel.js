import { useRoute } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import fonts from "../../../assets/fonts";
import CustomText from "../../../components/CustomText";
import Header from "../../../components/Header";
import Icons from "../../../components/Icons";
import ScreenWrapper, { ScreenHeaderSpacer, ScreenScrollView } from "../../../components/ScreenWrapper";
import { Bone, SkeletonGroup } from "../../../components/Skeleton";
import { useTheme } from "../../../contexts/ThemeContext";
import {
  createChatLabel,
  deleteChatLabel,
  getChatLabels,
  updateConversationSettings,
} from "../../../services/ChatService";
import { ToastMessage } from "../../../utils/ToastMessage";
import CreateLabelSheet from "./molecules/CreateLabelSheet";

/**
 * Figma Chat page "Add-Label" (8981:6774), from Conversation settings ›
 * Add a label. Header (#121212, pad 52/12/8/12): back 40 · 12 · "Add Label"
 * SemiBold 20 −0.5%; 1pt gap; list #121212: rows 64 (pad 16, gap 12) —
 * title Medium 16 −0.5 white · radio 24 (white 48%, picked #A19375), 1px
 * white 4% separators. Own labels carry a delete 24 (#EE1045) 8 before
 * the radio. Last row "Create a New Label" + add 24 white → Create Label.
 *
 * One label per chat (radio); tapping the picked label again removes it.
 * The chat then shows under that label's tab in the Inbox header.
 * params: settingsId (other user id or Group / Circle id), labelId.
 */
const GOLD = "#A19375";
const RED = "#EE1045";

const AddLabel = () => {
  const route = useRoute();
  const { colors, isDark } = useTheme();
  const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);
  const settingsId = route?.params?.settingsId;
  const [labels, setLabels] = useState(null); // null → loading
  const [picked, setPicked] = useState(route?.params?.labelId || null);
  const [saving, setSaving] = useState(false);
  const [createVisible, setCreateVisible] = useState(false);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await getChatLabels();
      setLabels(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (e) {
      setLabels((l) => l || []);
      ToastMessage("Could not load your labels", "error");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const assign = async (labelId) => {
    if (saving || !settingsId) return;
    const before = picked;
    setPicked(labelId);
    setSaving(true);
    try {
      const res = await updateConversationSettings(settingsId, { settings: { labelId } });
      if (!res?.data?.success) throw new Error("failed");
      // counts drive which labels show as Inbox tabs
      setLabels((list) =>
        (list || []).map((l) => ({
          ...l,
          count: Math.max(0, (l.count || 0) + (l._id === labelId ? 1 : 0) - (l._id === before ? 1 : 0)),
        })),
      );
    } catch (e) {
      setPicked(before);
      ToastMessage(e?.data?.error || "Could not update the label", "error");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (label) => {
    const before = labels;
    setLabels((list) => (list || []).filter((l) => l._id !== label._id));
    if (picked === label._id) setPicked(null);
    try {
      const res = await deleteChatLabel(label._id);
      if (!res?.data?.success) throw new Error("failed");
      ToastMessage(`Label "${label.title}" deleted`);
    } catch (e) {
      setLabels(before);
      if (picked === label._id) setPicked(label._id);
      ToastMessage(e?.data?.error || "Could not delete the label", "error");
    }
  };

  const create = async (title) => {
    if (creating) return;
    setCreating(true);
    try {
      const res = await createChatLabel(title);
      const label = res?.data?.data;
      if (!res?.data?.success || !label?._id) throw new Error("failed");
      setLabels((list) => [...(list || []), label]);
      setCreateVisible(false);
      // created from this chat's settings: put the chat under it
      assign(label._id);
    } catch (e) {
      ToastMessage(e?.data?.error || "Could not create the label", "error");
    } finally {
      setCreating(false);
    }
  };

  const Separator = () => <View style={[styles.separator, { backgroundColor: tint(0.04) }]} />;

  return (
    // own plain ScrollView under the blurred header: the wrapper's
    // keyboard-aware scroll view reacted to the Create Label keyboard (in
    // the sheet's modal) and scrolled the list away behind it
    <ScreenWrapper
      headerUnScrollable={() => <Header title="Add Label" textTransform="none" titleGap={12} />}
      headerBlur
      paddingHorizontal={0}
    >
      <ScreenScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <ScreenHeaderSpacer />
      {/* Figma: the list starts 1pt under the header (page #262626) */}
      <View style={[styles.gap, { backgroundColor: isDark ? "#262626" : colors.surfaceAlt }]} />
      <View style={[styles.list, { backgroundColor: colors.background }]}>
        {labels === null ? (
          <SkeletonGroup>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <View key={i}>
                {i > 0 && <Separator />}
                <View style={styles.row}>
                  <Bone width={90 + ((i * 37) % 80)} height={14} />
                  <Bone width={24} height={24} radius={12} />
                </View>
              </View>
            ))}
          </SkeletonGroup>
        ) : (
          labels.map((label, i) => {
            const on = picked === label._id;
            return (
              <View key={label._id}>
                {i > 0 && <Separator />}
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => assign(on ? null : label._id)}
                  style={styles.row}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                >
                  <CustomText
                    label={label.title}
                    fontSize={16}
                    fontFamily={fonts.medium}
                    letterSpacing={-0.5}
                    color={colors.text}
                    numberOfLines={1}
                    containerStyle={styles.flex}
                  />
                  <View style={styles.right}>
                    {!label.isDefault && (
                      <TouchableOpacity
                        hitSlop={8}
                        activeOpacity={0.7}
                        onPress={() => remove(label)}
                        accessibilityLabel={`Delete label ${label.title}`}
                      >
                        <Icons family="MaterialSymbolsRoundedFilled" name="delete_forever" size={24} color={RED} />
                      </TouchableOpacity>
                    )}
                    <Icons
                      family="MaterialSymbolsRounded"
                      name={on ? "radio_button_checked" : "radio_button_unchecked"}
                      size={24}
                      color={on ? GOLD : tint(0.48)}
                    />
                  </View>
                </TouchableOpacity>
              </View>
            );
          })
        )}
        {labels !== null && (
          <>
            {labels.length > 0 && <Separator />}
            <TouchableOpacity activeOpacity={0.7} onPress={() => setCreateVisible(true)} style={styles.row}>
              <CustomText
                label="Create a New Label"
                fontSize={16}
                fontFamily={fonts.medium}
                letterSpacing={-0.5}
                color={colors.text}
                containerStyle={styles.flex}
              />
              <Icons family="MaterialSymbolsRounded" name="add" size={24} color={colors.text} />
            </TouchableOpacity>
          </>
        )}
      </View>
      </ScreenScrollView>

      <CreateLabelSheet
        visible={createVisible}
        saving={creating}
        onDismiss={() => setCreateVisible(false)}
        onCreate={create}
      />
    </ScreenWrapper>
  );
};

export default AddLabel;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gap: { height: 1 },
  list: {
    paddingBottom: 40,
  },
  row: {
    height: 64,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  separator: {
    height: 1,
  },
});
