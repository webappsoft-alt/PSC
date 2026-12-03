import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet, TouchableOpacity, View } from "react-native";
import FastImage from "react-native-fast-image";
import fonts from "../../../../assets/fonts";
import TrendChart from "./TrendChart";
import TimeRangeSelector from "../../../../components/charts/TimeRangeSelector";
import { RANGE_LABELS, RANGE_LABELS_FR, RANGE_PRESETS } from "../../../../components/charts/timeRanges";
import {
  EL,
  Fit,
  GlassFill,
  Glyph,
  MS,
  Section,
  SectionSubtitle,
  SectionTitle,
  Txt,
  changeChip,
  colorOf,
  formatCount,
  formatPercent,
  withAlpha,
} from "./electionLayout";
import InitialsFill from "../../../../components/InitialsFill";
import EmptyState from "../../../../components/EmptyState";

/**
 * Figma "Évolutions des intentions de votes" (8169:1110): pad 12 · gap 24 —
 * header, range chips + calendar, top-5 candidates (client: "vote count
 * based of our users"), Show more, trend chart (client: "graph with
 * candidates colors").
 */
export const RANGES = RANGE_PRESETS;
const RANGE_FR = RANGE_LABELS_FR;
const VISIBLE = 5;
const CHANGE_CELL = 48;

/** candidate row (Frame 2085664242): 40 · r12 · gap 2 */
// Client (Nov 2026): "It's not for voting on the detail page, these are
// results" — a plain row, no press
const CandidateRow = ({ result, maxPercent, voted }) => {
  const color = colorOf(result);
  const chip = changeChip(result?.change);
  const uri = result?.user?.profile?.avatar;
  const party = result?.party;
  const ratio = maxPercent > 0 ? Math.min(1, (Number(result?.percent) || 0) / maxPercent) : 0;
  return (
    <View style={styles.candidate}>
      <View style={styles.candidateMain}>
        <GlassFill fill={EL.white04} borderRadius={0} />
        <View style={styles.candidateBody}>
          <View
            style={[
              styles.candidateFill,
              { width: `${ratio * 100}%`, backgroundColor: withAlpha(color, 0.16) },
            ]}
          />
          <View style={[styles.candidateContent, { paddingHorizontal: party ? 8 : 12 }]}>
            <View style={[styles.avatar, { backgroundColor: withAlpha(color, 0.48) }]}>
              {uri ? (
                <FastImage source={{ uri }} style={StyleSheet.absoluteFill} />
              ) : (
                <InitialsFill user={result?.user} name={result?.name} size={24} />
              )}
            </View>
            {party ? (
              <View style={[styles.shrink, { gap: 6 }]}>
                <Txt
                  size={12}
                  label={result?.name || ""}
                  fontFamily={fonts.medium}
                  color={EL.white}
                  numberOfLines={1}
                />
                <Txt size={10} label={party} color={EL.white64} numberOfLines={1} />
              </View>
            ) : (
              <Fit
                size={14}
                box={10}
                label={result?.name || ""}
                fontFamily={fonts.medium}
                color={EL.white}
                containerStyle={styles.shrink}
              />
            )}
            {voted ? <Glyph family={MS} name="check" size={14} color={EL.white} /> : null}
          </View>
        </View>
        <View style={styles.pctCell}>
          <Fit
            size={14}
            box={10}
            label={formatPercent(result?.percent)}
            fontFamily={fonts.medium}
            color={EL.white}
          />
        </View>
      </View>
      <View style={styles.changeCell}>
        <GlassFill fill={chip.fill} borderRadius={0} />
        <Fit size={14} box={10} label={chip.label} fontFamily={fonts.medium} color={chip.color} />
      </View>
    </View>
  );
};

export const CandidateSkeletonRows = ({ opacity }) => (
  <View style={{ gap: 6 }}>
    {Array.from({ length: VISIBLE }).map((_, i) => (
      <Animated.View key={i} style={[styles.candidate, { backgroundColor: EL.white04, opacity }]} />
    ))}
  </View>
);

const VoteEvolution = ({
  results,
  totalVotes,
  range,
  onRange,
  trend,
  myVote,
  loadingRange,
  isRangeCached,
  skeletonOpacity,
  onLayout,
}) => {
  const [expanded, setExpanded] = useState(false);
  // a range change keeps the rows and dims them until the new figures land
  // (they were swapped for skeleton rows, and the page jumped)
  const dim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(dim, {
      toValue: loadingRange ? 0.4 : 1,
      duration: loadingRange ? 180 : 260,
      useNativeDriver: true,
    }).start();
  }, [loadingRange, dim]);
  const list = Array.isArray(results) ? results : [];
  const shown = expanded ? list : list.slice(0, VISIBLE);
  const hidden = Math.max(0, list.length - VISIBLE);
  const maxPercent = list.reduce((m, r) => Math.max(m, Number(r?.percent) || 0), 0);
  return (
    <Section gap={24} onLayout={onLayout}>
      <View style={{ gap: 12 }}>
        <SectionTitle label="Évolutions des intentions de votes" box={18} />
        <View style={{ gap: 8 }}>
          <SectionSubtitle label={`Pourcentage moyenne mobile sur ${RANGE_FR[range] || "1 mois"}.`} />
          <SectionSubtitle label={`Sondé sur ${formatCount(totalVotes)} personnes sur PSC.`} />
        </View>
      </View>


      {list.length ? (
        <Animated.View style={[styles.list, { opacity: dim }]}>
          <View style={{ gap: 6, alignSelf: "stretch" }}>
            {shown.map((r) => (
              <CandidateRow
                key={String(r.optionId)}
                result={r}
                maxPercent={maxPercent}
                voted={!!myVote && String(myVote) === String(r.optionId)}
              />
            ))}
          </View>
          {Number(totalVotes) > 0 ? null : (
            <Txt
              size={12}
              label="No votes yet."
              color={EL.white64}
              textAlign="center"
            />
          )}
          {hidden > 0 ? (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setExpanded((v) => !v)}
              style={styles.showMore}
            >
              <Fit
                size={14}
                box={10}
                label={expanded ? "Show less" : `Show more (${hidden})`}
                fontFamily={fonts.medium}
                color={EL.white64}
              />
            </TouchableOpacity>
          ) : null}
        </Animated.View>
      ) : (
        <EmptyState compact icon="how_to_vote" title="No Candidates Yet" subtitle="Candidates appear here once they are added." />
      )}

      {/* Figma Poll-Detail-Page: the "SELECTED TIME RANGE" block — chips +
          the finer knob (client: 15 presets, same on every graph) */}
      <TimeRangeSelector
        value={range}
        labels={RANGE_LABELS}
        onChange={(k, meta) => {
          // the knob previews ranges that are already loaded
          if (meta?.preview && !isRangeCached?.(k)) return;
          onRange?.(k);
        }}
      />

      <TrendChart
        trend={trend}
        results={list}
        totalVotes={totalVotes}
        loading={loadingRange}
        skeletonOpacity={skeletonOpacity}
      />
    </Section>
  );
};

export default VoteEvolution;

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  list: { gap: 8, alignItems: "center" },
  candidate: {
    height: 40,
    borderRadius: 12,
    overflow: "hidden",
    flexDirection: "row",
    gap: 2,
  },
  candidateMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  candidateBody: { flex: 1, height: 40, justifyContent: "center" },
  candidateFill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
  },
  candidateContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  avatar: { width: 24, height: 24, borderRadius: 12, overflow: "hidden" },
  // Figma Frame 2085663806: hugs its text, pad 0/12 — "100%" never truncates
  pctCell: {
    height: 40,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  changeCell: {
    width: CHANGE_CELL,
    height: 40,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  showMore: {
    height: 28,
    paddingHorizontal: 12,
    borderRadius: 100,
    borderWidth: 1,
    borderColor: EL.white04,
    alignItems: "center",
    justifyContent: "center",
  },
});
