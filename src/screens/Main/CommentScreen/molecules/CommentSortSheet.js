import { useEffect, useState } from "react";
import { View } from "react-native";
import FloatingSheet, {
  SheetActions,
  SheetRadioRow,
  SheetSectionLabel,
} from "../../../../components/FloatingSheet";

/**
 * Figma "Filters-Sorting-Comments" (9004:11077): the comments sheet's sort
 * button. SORTING BY + TIME PERIOD, Reset All / Confirm.
 *
 * The value travels as the comments query string (`sort=<key>&period=<p>`
 * after `?sort=`), so every screen keeps its own `posts/:id/comment?sort=`
 * fetch: `toCommentSortQuery({ sort, period })` → "mostDownvoted&period=7d".
 */
export const COMMENT_SORTS = [
  { value: "mostRecent", label: "Most Recent", short: "Most Recent" },
  { value: "oldest", label: "Oldest", short: "Oldest" },
  { value: "mostDiscussed", label: "Most Discussed", short: "Most Discussed" },
  { value: "mostUpvoted", label: "Most Upvotes", short: "Most Upvoted" },
  { value: "mostDownvoted", label: "Most Downvotes", short: "Most Downvoted" },
  { value: "following", label: "Following", short: "Following" },
];
export const COMMENT_PERIODS = [
  { value: "all", label: "All" },
  { value: "today", label: "Today" },
  { value: "3d", label: "Last 3 Days" },
  { value: "7d", label: "Last 7 Days" },
];
export const DEFAULT_COMMENT_SORT = { sort: "mostRecent", period: "all" };

export const toCommentSortQuery = ({ sort, period } = {}) => {
  const s = sort || DEFAULT_COMMENT_SORT.sort;
  return period && period !== "all" ? `${s}&period=${period}` : s;
};

export const parseCommentSortQuery = (query) => {
  const raw = typeof query === "string" ? query : "";
  const [sortPart, ...rest] = raw.split("&");
  // legacy values from the old tabs
  const legacy = { mostLiked: "mostUpvoted", "": "mostDiscussed" };
  const sort =
    legacy[sortPart] ??
    (COMMENT_SORTS.some((o) => o.value === sortPart)
      ? sortPart
      : DEFAULT_COMMENT_SORT.sort);
  const periodPart = rest.find((p) => p.startsWith("period="));
  const period = periodPart ? periodPart.slice(7) : "all";
  return {
    sort,
    period: COMMENT_PERIODS.some((o) => o.value === period) ? period : "all",
  };
};

/** Header subtitle under "N Comments" (Figma: "Most Upvoted"). */
export const commentSortLabel = (query) => {
  const { sort, period } = parseCommentSortQuery(query);
  const s = COMMENT_SORTS.find((o) => o.value === sort)?.short || "Most Recent";
  const p = COMMENT_PERIODS.find((o) => o.value === period);
  return period !== "all" && p ? `${s} · ${p.label}` : s;
};

const CommentSortSheet = ({ visible, onDismiss, value, onApply }) => {
  const [draft, setDraft] = useState(() => parseCommentSortQuery(value));

  useEffect(() => {
    if (visible) setDraft(parseCommentSortQuery(value));
  }, [visible, value]);

  return (
    <FloatingSheet
      visible={visible}
      onDismiss={onDismiss}
      title="Filters"
      subtitle="Search according to you taste."
    >
      <View>
        <SheetSectionLabel label="SORTING BY" />
        {COMMENT_SORTS.map((o) => (
          <SheetRadioRow
            key={o.value}
            label={o.label}
            selected={draft.sort === o.value}
            onPress={() => setDraft((d) => ({ ...d, sort: o.value }))}
          />
        ))}
      </View>
      <View>
        <SheetSectionLabel label="TIME PERIOD" />
        {COMMENT_PERIODS.map((o) => (
          <SheetRadioRow
            key={o.value}
            label={o.label}
            selected={draft.period === o.value}
            onPress={() => setDraft((d) => ({ ...d, period: o.value }))}
          />
        ))}
      </View>
      <SheetActions
        onReset={() => setDraft(DEFAULT_COMMENT_SORT)}
        onConfirm={() => {
          onApply?.(toCommentSortQuery(draft));
          onDismiss?.();
        }}
      />
    </FloatingSheet>
  );
};

export default CommentSortSheet;
