import { useIsFocused, useNavigation } from "@react-navigation/native";
import React, { useCallback, useEffect, useState } from "react";
import {
  Image,
  ImageBackground,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSelector } from "react-redux";
import fonts from "../../../../assets/fonts";
import CustomButton from "../../../../components/CustomButton";
import CustomText from "../../../../components/CustomText";
import { titleCase } from "../../../../utils/career";
import Icons from "../../../../components/Icons";
import { useTheme } from "../../../../contexts/ThemeContext";
import { del, get, post } from "../../../../services/ApiRequest";
import { COLORS } from "../../../../utils/COLORS";
import { ToastMessage } from "../../../../utils/ToastMessage";
import LogoAvatar, { isLogoAvatar } from "../../../../components/LogoAvatar";

// Figma text boxes are cap-trimmed: CustomText's 1.4 line box − 0.35 × fs per side
const X = (fs) => Math.round(fs * 0.35 * 10) / 10;

const TrendingIndividual = () => {
  const isFocus = useIsFocused();
  const navigation = useNavigation();
  const { colors } = useTheme();
  const userData = useSelector((state) => state.users.userData);

  const [individual, setIndividual] = useState([]);
  const [localFollowState, setLocalFollowState] = useState({});

  const getIndividual = useCallback(async () => {
    try {
      const res = await get("relationships/recommended");
      setIndividual(res.data.data.users);
    } catch (error) {}
  }, []);

  useEffect(() => {
    if (isFocus) {
      getIndividual();
    }
  }, [getIndividual, isFocus]);

  const handleFollow = async (userId, name = "User") => {
    try {
      setLocalFollowState((prev) => ({ ...prev, [userId]: true }));
      await post(`relationships/follow/${userId}`);
      ToastMessage(`You are now following ${name}`, "success");
    } catch (error) {
      console.error("Error following user:", error);
      setLocalFollowState((prev) => ({ ...prev, [userId]: false }));
    }
  };

  const handleUnfollow = async (userId, name = "User") => {
    try {
      setLocalFollowState((prev) => ({ ...prev, [userId]: false }));
      await del(`relationships/unfollow/${userId}`);
      ToastMessage(`Unfollowed ${name}`);
    } catch (error) {
      console.error("Error unfollowing user:", error);
      setLocalFollowState((prev) => ({ ...prev, [userId]: true }));
    }
  };

  const isFollowing = (user) => {
    const userId = user?._id;
    if (localFollowState[userId] !== undefined) {
      return localFollowState[userId];
    }
    return user?.stats?.followers?.includes(userData?._id) || false;
  };

  if (!individual?.length) return null;

  return (
    <>
      {/* Figma "Trending Individuals" (Home-Feed 375 × 242): pad H12 V12,
          title row → cards gap 16 */}
      <View style={[styles.section, { backgroundColor: colors.background }]}>
        <View style={styles.rowBetween}>
          <CustomText
            label={"Trending Individuals"}
            fontFamily={fonts.medium}
            fontSize={18}
            letterSpacing={-0.5}
          />
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.seeMore}
            onPress={() =>
              navigation.navigate("SearchScreen", { tab: "people" })
            }
          >
            {/* Figma: "See more" SemiBold 12 white 48% · 16 circle white 4%
                with a gold (#A19375) chevron */}
            <CustomText
              label={"SEE MORE"}
              fontSize={12}
              fontFamily={fonts.semiBold}
              color={COLORS.gray48}
            />
            <View style={[styles.seeMoreIcon, { backgroundColor: colors.surface }]}>
              <Icons
                family="MaterialSymbolsRounded"
                name="chevron_right"
                size={12}
                color={COLORS.gray48}
              />
            </View>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.cardsScroll}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cards}
          // client (Nov 2026): carousels snap card by card — no card rests
          // cropped at the screen edge (140 card + 8 gap)
          snapToInterval={148}
          snapToAlignment="start"
          decelerationRate="fast"
        >
          {individual?.map((item, index) => {
            const following = isFollowing(item);
            const logo = isLogoAvatar(item);
            const avatar = item?.profile?.avatar;
            // Figma: the person's photo fills the card — their cover, else
            // their photo. A company logo is never stretched over the card
            // (client: "see how bad"): logos keep the dark card.
            const bg = item?.profile?.cover || (!logo && avatar) || null;
            const followers =
              item?.followersCount ?? (Array.isArray(item?.stats?.followers) ? item.stats.followers.length : 0);
            const topics = (Array.isArray(item?.industry) ? item.industry : [])
              .filter(Boolean)
              .slice(0, 3)
              .map(titleCase);
            const name =
              `${item?.firstName || ""} ${item?.lastName || ""}`.trim() || item?.username || "";

            return (
              <TouchableOpacity
                key={item?._id || index}
                activeOpacity={0.8}
                onPress={() => {
                  navigation.navigate("UserProfile", {
                    item: item,
                    userId: item._id,
                  });
                }}
              >
                {/* Figma Follow-Suggestions (3624:1495): 140 × 186, r8, pad 8,
                    gap 6, content bottom-aligned, image + #121212 32% */}
                <ImageBackground
                  source={bg ? { uri: bg } : null}
                  style={[styles.card, { backgroundColor: colors.surfaceAlt }]}
                  imageStyle={styles.cardImage}
                  resizeMode="cover"
                >
                  {bg ? <View style={styles.cardOverlay} /> : null}

                  {/* avatar 64 r100 · 8 · name / followers (gap 6) */}
                  <View style={styles.cardInfo}>
                    {avatar && logo ? (
                      <LogoAvatar uri={avatar} size={64} />
                    ) : avatar ? (
                      <Image source={{ uri: avatar }} style={styles.profileIcon} />
                    ) : (
                      <View
                        style={[
                          styles.profileIcon,
                          styles.initials,
                          { backgroundColor: item?.profile?.profileColor || colors.surface },
                        ]}
                      >
                        <CustomText
                          label={(name[0] || "?").toUpperCase()}
                          fontSize={24}
                          fontFamily={fonts.semiBold}
                          color={COLORS.white}
                        />
                      </View>
                    )}
                    <View style={styles.cardText}>
                      {/* Medium 14 −1% */}
                      <CustomText
                        label={name}
                        numberOfLines={1}
                        fontFamily={fonts.medium}
                        fontSize={14}
                        letterSpacing={-0.14}
                        textAlign="center"
                        marginTop={-X(14)}
                        marginBottom={-X(14)}
                      />
                      {/* "2.4M" Medium 12 · 2 · "Followers" Regular 12 @48% (−0.5%) */}
                      <View style={styles.followersRow}>
                        <CustomText
                          label={formatCount(followers)}
                          fontSize={12}
                          fontFamily={fonts.medium}
                          letterSpacing={-0.06}
                          marginTop={-X(12)}
                          marginBottom={-X(12)}
                        />
                        <CustomText
                          label="Followers"
                          fontSize={12}
                          letterSpacing={-0.06}
                          color={COLORS.gray48}
                          marginTop={-X(12)}
                          marginBottom={-X(12)}
                        />
                      </View>
                    </View>
                  </View>

                  {/* topics: Regular 8 −0.5% white, 3pt dots white 64%, gap 3,
                      centred, up to two lines */}
                  {topics.length > 0 && (
                    <View style={styles.topics}>
                      {topics.map((t, i) => (
                        <View key={`${t}-${i}`} style={styles.topic}>
                          {i > 0 && <View style={styles.topicDot} />}
                          <CustomText
                            label={t}
                            fontSize={8}
                            letterSpacing={-0.04}
                            color={COLORS.white}
                            numberOfLines={1}
                          />
                        </View>
                      ))}
                    </View>
                  )}

                  {/* Follow 124 × 32 r4 white, Medium 14 −0.5% #121212 */}
                  <CustomButton
                    title={following ? "Following" : "Follow"}
                    height={32}
                    width="100%"
                    backgroundColor={following ? "transparent" : COLORS.white}
                    color={following ? COLORS.white : "#121212"}
                    borderWidth={following ? 1 : 0}
                    borderColor={following ? COLORS.white : undefined}
                    borderRadius={4}
                    fontSize={14}
                    fontFamily={fonts.medium}
                    onPress={() => {
                      if (following) {
                        handleUnfollow(item._id, name);
                      } else {
                        handleFollow(item._id, name);
                      }
                    }}
                  />
                </ImageBackground>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
      {/* Section's own 1px feed separator — rendered only when the section
          is, so an empty section never leaves a doubled line behind */}
      <View style={{ height: 1, backgroundColor: COLORS.authHeader }} />
    </>
  );
};

// 2400 → "2.4K", 2400000 → "2.4M" (Figma shows "2.4M Followers")
const formatCount = (n) => {
  const v = Number(n) || 0;
  if (v >= 1000000) return `${(v / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return `${v}`;
};

export default React.memo(TrendingIndividual);

const styles = StyleSheet.create({
  section: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  // Figma: "See more" #A19375 + 16 circle (white 4%) with a 48% chevron, gap 4
  seeMore: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  seeMoreIcon: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  // bleed the row to the screen edges (section pads 12) so cards scroll off
  // the edge instead of being clipped 12pt in; first / last card keep the 12
  cardsScroll: { marginHorizontal: -12 },
  cards: { gap: 8, paddingHorizontal: 12 },
  card: {
    width: 140,
    height: 186,
    borderRadius: 8,
    padding: 8,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
    overflow: "hidden",
  },
  // the photo itself is clipped to the card's r8 (iOS ignores the parent's
  // overflow for the background image)
  cardImage: { borderRadius: 8 },
  initials: { alignItems: "center", justifyContent: "center" },
  followersRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  topics: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    columnGap: 3,
    maxHeight: 24,
    overflow: "hidden",
  },
  topic: { flexDirection: "row", alignItems: "center", gap: 3 },
  topicDot: { width: 3, height: 3, borderRadius: 100, backgroundColor: COLORS.gray64 },
  cardOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(18, 18, 18, 0.32)",
  },
  // Figma render (measured): avatar bottom → name caps 12, name baseline →
  // followers caps 7, followers baseline → button 15. With CustomText's
  // 1.4 line boxes that is avatar → 8 → name → 0 → followers → 12 → button
  cardInfo: {
    alignItems: "center",
    gap: 8,
  },
  cardText: {
    alignItems: "center",
    gap: 6,
  },
  profileIcon: {
    height: 64,
    width: 64,
    borderRadius: 100,
    overflow: "hidden",
  },
});
