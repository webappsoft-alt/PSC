import { StackActions, useNavigation, useRoute } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshControl, StyleSheet, TouchableOpacity, View } from "react-native";
import { useSelector } from "react-redux";

import fonts from "../../../assets/fonts";
import CustomText from "../../../components/CustomText";
import GlassBackButton from "../../../components/GlassBackButton";
import Icons from "../../../components/Icons";
import ScreenWrapper, { ScreenFlatList, ScreenHeaderSpacer } from "../../../components/ScreenWrapper";
import { SkeletonGroup } from "../../../components/Skeleton";
import TopTab from "../../../components/TopTab";
import { openPagerTab } from "../../../navigation/TabStack";
import { del, get, post } from "../../../services/ApiRequest";
import { ToastMessage } from "../../../utils/ToastMessage";
import { accentA } from "../../../utils/profileTier";
import { SearchPill } from "../Career/molecules/CareerUI";
import { PersonRow, RowSkeleton } from "../SearchScreen/molecules/PeopleSearchList";

const X = (fs) => Math.round(fs * 0.35 * 10) / 10;
const INK = "#121212";
const BAND = "#262626";
const W4 = "rgba(255, 255, 255, 0.04)";
const W48 = "rgba(255, 255, 255, 0.48)";
const W64 = "rgba(255, 255, 255, 0.64)";
const GREEN = "#37B874";
const RED = "#EE1045";
const PREVIEW = 3; // rows per section on "All"

const T = ({ fs, ls = 0, ff = fonts.regular, color = "#FFFFFF", ...rest }) => (
  <CustomText fontSize={fs} letterSpacing={ls} fontFamily={ff} color={color} marginTop={-X(fs)} marginBottom={-X(fs)} {...rest} />
);
const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : String(n || 0));

// chip order (Figma: All · Branches · Board · Employees · Requests)
const TABS = [
  { key: null, label: "All" },
  { key: "branches", label: "Branches" },
  { key: "board", label: "Board" },
  { key: "employees", label: "Employees" },
  { key: "requests", label: "Requests", ownerOnly: true },
];

/**
 * Profile › Affiliates (Figma 8873:7043; client, Dec 2026). Same build as
 * Search-People-From-Company (CompanyPeople): search pill + close · chips ·
 * #121212 sections (16 Medium −0.5 title, count + `group` 16 @64 %) 1px apart
 * with 48pt person rows. Requests rows (owner only) carry ✓ (#37B874) and
 * ✕ (#EE1045) 20pt in 40pt white-4 % circles; the other rows the follow
 * button. Sections: Requests · Branches · Board & Executives ·
 * Collaborations · Employees.
 */
const Affiliates = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { userId, accent = GREEN } = route.params || {};
  const me = useSelector((s) => s.users.userData);

  const [data, setData] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState(null);
  const [follow, setFollow] = useState({});
  const [answered, setAnswered] = useState({});
  const req = useRef(0);

  const load = useCallback(
    async (mode) => {
      const id = ++req.current;
      if (mode === "refresh") setRefreshing(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        const r = await get(`career/affiliates/${userId}?${params.toString()}`);
        if (id !== req.current) return;
        setData(r?.data?.data || { sections: [], counts: {} });
      } catch (e) {
        console.log("affiliates error", e);
        if (id === req.current) setData((d) => d || { sections: [], counts: {} });
      } finally {
        if (id === req.current) setRefreshing(false);
      }
    },
    [userId, query],
  );

  useEffect(() => {
    const t = setTimeout(() => load(), query ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, query]);

  const isFollowing = (u) => (follow[u._id] !== undefined ? follow[u._id] : !!u.isFollowing);
  const toggle = async (u) => {
    const now = !isFollowing(u);
    setFollow((f) => ({ ...f, [u._id]: now }));
    try {
      if (now) {
        const res = await post(`relationships/follow/${u._id}`);
        ToastMessage(res?.data?.message || `You are now following ${u.firstName || u.username}`, "success");
      } else {
        await del(`relationships/unfollow/${u._id}`);
        ToastMessage(`Unfollowed ${u.firstName || u.username}`);
      }
    } catch (e) {
      setFollow((f) => ({ ...f, [u._id]: !now }));
    }
  };
  const answer = async (u, action) => {
    const key = `${u._id}:${u.requestId}`;
    setAnswered((a) => ({ ...a, [key]: action }));
    try {
      await post(`career/affiliates/requests/${u._id}/${u.requestId}`, { action });
      const name = u.firstName || u.username;
      ToastMessage(action === "approve" ? `${name} is now verified by your company` : `Declined ${name}'s request`, "success");
      load();
    } catch (e) {
      setAnswered((a) => {
        const next = { ...a };
        delete next[key];
        return next;
      });
    }
  };
  const open = (u) => {
    if (u._id === me?._id) {
      navigation.dispatch(StackActions.popTo("TabStack"));
      openPagerTab("Profile");
      return;
    }
    navigation.navigate("UserProfile", { userId: u._id });
  };

  const isOwner = !!data?.isOwner;
  const tabs = TABS.filter((t) => !t.ownerOnly || isOwner);
  const all = (data?.sections || []).map((s) => ({
    ...s,
    users: s.key === "requests" ? s.users.filter((u) => !answered[`${u._id}:${u.requestId}`]) : s.users,
  }));
  // "All": every non-empty section, 3 rows each; a chip: that section in full
  const visible = tab ? all.filter((s) => s.key === tab) : all.filter((s) => s.users.length > 0);
  const loaded = !!data;

  const RequestButtons = ({ u }) => (
    <View style={styles.answerRow}>
      <TouchableOpacity activeOpacity={0.7} onPress={() => answer(u, "approve")} style={styles.answer} accessibilityLabel="Approve">
        <Icons family="MaterialSymbolsRoundedFilled" name="check" size={20} color={GREEN} />
      </TouchableOpacity>
      <TouchableOpacity activeOpacity={0.7} onPress={() => answer(u, "decline")} style={styles.answer} accessibilityLabel="Decline">
        <Icons family="MaterialSymbolsRoundedFilled" name="close" size={20} color={RED} />
      </TouchableOpacity>
    </View>
  );

  return (
    <ScreenWrapper
      paddingHorizontal={0.1}
      scrollEnabled={false}
      headerBlur
      headerUnScrollable={() => (
        <View style={styles.header}>
          <View style={styles.fieldRow}>
            <View style={styles.grow}>
              <SearchPill
                value={query}
                onChangeText={setQuery}
                placeholder="Search for people or job titles..."
                height={40}
                iconSize={20}
                fontSize={14}
                letterSpacing={-0.28}
                placeholderColor={W64}
                paddingHorizontal={10}
                gap={4}
              />
            </View>
            <GlassBackButton icon="close" iconSize={20} color={W64} onPress={() => navigation.goBack()} accessibilityLabel="Close" />
          </View>
          <TopTab
            rounded
            oval
            tab={tabs.findIndex((t) => t.key === tab)}
            setTab={(i) => setTab(i == null || i < 0 ? null : tabs[i]?.key ?? null)}
            tabNames={tabs.map((t) => t.label)}
            marginTop={0}
            marginBottom={0}
            height={32}
            paddingHorizontal={12}
            borderWidth={1}
            borderColor={accentA(accent, 0.04)}
            activeBorderColor="transparent"
            activeColor={accentA(accent, 0.08)}
            ovalBg={accentA(accent, 0)}
            textColor={accentA(accent, 1)}
            textFontSize={14}
            textLetterSpacing={-0.5}
          />
        </View>
      )}
    >
      <ScreenFlatList
        data={loaded ? visible : []}
        keyExtractor={(s) => s.key}
        renderItem={({ item }) => {
          const rows = tab ? item.users : item.users.slice(0, PREVIEW);
          return (
            <View style={styles.section}>
              <TouchableOpacity
                activeOpacity={0.7}
                disabled={!!tab}
                onPress={() => setTab(item.key)}
                style={styles.groupHead}
              >
                <T fs={16} ls={-0.5} ff={fonts.medium} label={item.title} numberOfLines={1} containerStyle={styles.grow} />
                <View style={styles.count}>
                  <T fs={14} ls={-0.07} ff={fonts.medium} color={W64} label={compact(item.users.length)} />
                  <Icons family="MaterialSymbolsRoundedFilled" name="group" size={16} color={W64} />
                </View>
              </TouchableOpacity>
              {rows.length > 0 ? (
                <View style={styles.rows}>
                  {rows.map((u) => (
                    <PersonRow
                      key={`${item.key}-${u._id}`}
                      user={u}
                      avatarSize={48}
                      companyLayout
                      following={isFollowing(u)}
                      onToggle={() => toggle(u)}
                      onPress={() => open(u)}
                      right={item.key === "requests" ? <RequestButtons u={u} /> : undefined}
                    />
                  ))}
                </View>
              ) : (
                <T
                  fs={14}
                  ls={-0.07}
                  ff={fonts.medium}
                  color={W48}
                  label={item.key === "requests" ? "No pending requests." : `No ${item.title.toLowerCase()} yet.`}
                />
              )}
            </View>
          );
        }}
        ListHeaderComponent={<ScreenHeaderSpacer />}
        ItemSeparatorComponent={() => <View style={styles.band} />}
        ListEmptyComponent={
          loaded ? (
            <View style={styles.empty}>
              <Icons family="MaterialSymbolsRoundedFilled" name="group" size={80} color={W48} />
              <CustomText
                label="No Affiliates"
                fontSize={32}
                fontFamily={fonts.BoldItalic}
                fontStyle="italic"
                color="#FFFFFF"
                marginTop={12}
                textAlign="center"
              />
              <CustomText
                label={query ? "No one matches your search." : "Branches, executives, collaborators and verified employees show here."}
                fontFamily={fonts.medium}
                color={W48}
                textAlign="center"
              />
            </View>
          ) : (
            <SkeletonGroup>
              {[0, 1].map((k) => (
                <View key={k} style={[styles.section, k ? styles.skeletonGap : null]}>
                  <View style={styles.rows}>
                    <RowSkeleton avatarSize={48} />
                    <RowSkeleton avatarSize={48} />
                    <RowSkeleton avatarSize={48} />
                  </View>
                </View>
              ))}
            </SkeletonGroup>
          )
        }
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load("refresh")} tintColor="#FFFFFF" />}
      />
    </ScreenWrapper>
  );
};

export default Affiliates;

const styles = StyleSheet.create({
  grow: { flex: 1 },
  header: { paddingTop: 8, paddingHorizontal: 12, paddingBottom: 8, gap: 12 },
  fieldRow: { flexDirection: "row", alignItems: "center", gap: 8, height: 40 },
  listContent: { flexGrow: 1, backgroundColor: BAND },
  // Figma 8873:7043: #121212 sections (padding 12, gap 12) 1px apart on #262626
  section: { backgroundColor: INK, padding: 12, gap: 12 },
  skeletonGap: { marginTop: 1 },
  band: { height: 1, backgroundColor: BAND },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  count: { flexDirection: "row", alignItems: "center", gap: 4 },
  rows: { gap: 8 },
  answerRow: { flexDirection: "row", gap: 4 },
  answer: { width: 40, height: 40, borderRadius: 100, backgroundColor: W4, alignItems: "center", justifyContent: "center" },
  empty: { flex: 1, justifyContent: "center", alignItems: "center", paddingVertical: 40, paddingHorizontal: 20, minHeight: 320, backgroundColor: INK },
});
