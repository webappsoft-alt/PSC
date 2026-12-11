import moment from "moment";
import { useState } from "react";
import { StyleSheet, Image, TouchableOpacity, View } from "react-native";
import { del, post } from "../../../services/ApiRequest";
import { ToastMessage } from "../../../utils/ToastMessage";
import fonts from "../../../assets/fonts";
import CustomText from "../../../components/CustomText";
import Icons from "../../../components/Icons";
import ImageFast from "../../../components/ImageFast";
import { useTheme } from "../../../contexts/ThemeContext";
import { COLORS } from "../../../utils/COLORS";

const NotificationCard = ({ item, onPress }) => {
  const { colors, isDark } = useTheme();
  const sender = item?.sender || {};
  const profile = sender?.profile || {};
  const username = item?.title || "Notification";
  const desc = item?.message || "";
  const time = moment(item?.createdAt).fromNow();
  const avatar = profile?.avatar;
  const profileColor = profile?.profileColor || COLORS.gray48;
  // Figma Notifications 2352:5556 chips: a follow request is answered right
  // here — Accept (#37B874 on 16%) / Decline (#EE1045 on 16%), 22 tall,
  // pad 7/12, r16, Medium 12, gap 4, 16 under the card's text
  const requesterId = item?.senderId?._id || item?.senderId || sender?._id;
  const [answer, setAnswer] = useState(null); // "accepted" | "declined"
  const [busy, setBusy] = useState(false);
  const respond = async (accept) => {
    if (busy || !requesterId) return;
    setBusy(true);
    try {
      if (accept) await post(`relationships/accept/${requesterId}`);
      else await del(`relationships/reject/${requesterId}`);
      setAnswer(accept ? "accepted" : "declined");
      ToastMessage(accept ? "Request accepted" : "Request declined", "success");
    } catch (e) {
      ToastMessage("This request is no longer pending", "error");
      setAnswer("done");
    } finally {
      setBusy(false);
    }
  };
  const showChips = item?.type === "request" && !answer && !!requesterId;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: isDark ? "#FFFFFF0A" : colors.border,
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <View style={[styles.avatarWrap, { backgroundColor: profileColor }]}>
            {avatar ? (
              <Image source={{ uri: avatar }} style={[styles.avatar]} />
            ) : (
              <Icons
                name="person"
                family="MaterialSymbolsRoundedFilled"
                size={20}
                color={colors.text}
              />
            )}
          </View>
          <CustomText
            label={username}
            fontFamily={fonts.medium}
            fontSize={16}
            lineHeight={16 * 1.4}
            color={colors.text}
          />
        </View>

        {/* Additional Info Below */}
        <CustomText
          label={desc}
          color={colors.textSecondary}
          marginTop={8}
          fontFamily={fonts.medium}
        />
        <CustomText
          label={time}
          fontSize={12}
          color={colors.textSecondary}
          fontFamily={fonts.medium}
        />
        {showChips ? (
          <View style={styles.chips}>
            <TouchableOpacity
              activeOpacity={0.7}
              disabled={busy}
              onPress={() => respond(true)}
              style={[styles.chip, { backgroundColor: "rgba(55, 184, 116, 0.16)" }]}
            >
              <CustomText label="Accept" fontSize={12} fontFamily={fonts.medium} color="#37B874" />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              disabled={busy}
              onPress={() => respond(false)}
              style={[styles.chip, { backgroundColor: "rgba(238, 16, 69, 0.16)" }]}
            >
              <CustomText label="Decline" fontSize={12} fontFamily={fonts.medium} color="#EE1045" />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>

      <Icons
        name="chevron_right"
        family="MaterialSymbolsRounded"
        size={20}
        color={colors.iconMuted}
      />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 16,
    padding: 12,
    marginBottom: 8,
    // borderWidth: 1,
    marginHorizontal: 12,
  },
  avatarWrap: {
    width: 38,
    height: 38,
    borderRadius: 99,
    backgroundColor: COLORS.low,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 99,
  },
  chips: {
    flexDirection: "row",
    gap: 4,
    marginTop: 16,
  },
  chip: {
    height: 22,
    paddingHorizontal: 12,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  arrow: {
    marginLeft: 8,
  },
});

export default NotificationCard;
