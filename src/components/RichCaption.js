import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import fonts from "../assets/fonts";

/**
 * Caption text effects (client, Nov 2026 — WhatsApp-style syntax):
 *   *bold*  _italic_  ~strikethrough~  __underline__
 *   ==highlight==   rounded box that sweeps in (shadcn highlight-text) —
 *                   client (Nov 2026): white text on a white-opacity box,
 *                   no colour for "encapsulated" text
 *   ^circle^        hand-drawn white circle drawn around the words
 *   %%colourful%%   every letter its own colour (client reference)
 *   #tag            hashtag (gold, opens the tag's posts)
 *   @username       mention (SemiBold, opens the profile)
 * Returns children for a <Text>; nesting works (*bold _italic_*).
 */

// client (Nov 2026): the highlight box and the circle stay white — the box
// is white at 16% behind white text, the loop a white stroke
export const HIGHLIGHT_YELLOW = "rgba(255, 255, 255, 0.16)";
export const CIRCLE_RED = "#FFFFFF";
export const HASHTAG_GOLD = "#A19375";
// "colourful" (client reference): letters cycle through this palette
export const RAINBOW = [
  "#3B9DFF",
  "#FF6AC2",
  "#FFD43B",
  "#28D1E9",
  "#B57BFF",
  "#FF4DA3",
  "#43E27D",
  "#4F7CFF",
  "#FF7BB0",
];

const TOKEN =
  /__([^_\n]+?)__|==([^=\n]+?)==|\^([^^\n]+?)\^|\*([^*\n]+?)\*|~([^~\n]+?)~|_([^_\n]+?)_|#([A-Za-z0-9_À-ɏ]+)|@([A-Za-z0-9_.]+)|%%([^%\n]+?)%%/g;

/** each visible character in its own colour (spaces keep none) */
const rainbowChars = (str, keyPrefix, extraStyle) => {
  let k = 0;
  return Array.from(str).map((ch, i) => (
    <Text
      key={`${keyPrefix}-${i}`}
      style={[extraStyle, /\S/.test(ch) ? { color: RAINBOW[k++ % RAINBOW.length] } : null]}
    >
      {ch}
    </Text>
  ));
};
const WORD = /[A-Za-z0-9À-ɏ]/;

const AnimatedPath = Animated.createAnimatedComponent(Path);
// padding glyph: a transparent "i" (~0.24 em). Not a space — iOS leaves
// trailing whitespace out of a line's measured width, which shifted the
// circle / box and cut the "F" of "Friday" (Nov 22 test).
const PAD = "i";
// measured effect positions, kept across mounts (refresh, feed → detail):
// key = text | font size | window width → { ends, widths }
const measureCache = new Map();

/**
 * @param text       caption text
 * @param opts.textStyle  the caption's own text style (inline boxes repeat it)
 * @param opts.color      emphasis colour (bold / mentions)
 * @param opts.onHashtag  (tag) => void
 * @param opts.onMention  (username) => void
 */
export function renderRichText(text, opts = {}, keyPrefix = "r") {
  if (!text) return [];
  const { textStyle, color = "#FFFFFF", onHashtag, onMention } = opts;
  const out = [];
  let last = 0;
  let m;
  const re = new RegExp(TOKEN.source, "g");
  const push = (s) => {
    if (s) out.push(s);
  };
  while ((m = re.exec(text)) !== null) {
    const start = m.index;
    const key = `${keyPrefix}-${start}`;
    const [whole, under, mark, circle, bold, strike, italic, tag, user, rainbow] = m;
    // _italic_ only at word edges (snake_case stays as typed)
    if (italic !== undefined) {
      const before = text[start - 1];
      const after = text[start + whole.length];
      if ((before && WORD.test(before)) || (after && WORD.test(after))) {
        re.lastIndex = start + 1;
        continue;
      }
    }
    // #tag / @user must start a word
    if ((tag !== undefined || user !== undefined) && start > 0 && WORD.test(text[start - 1])) {
      re.lastIndex = start + 1;
      continue;
    }
    push(text.slice(last, start));
    const inner = (s) => renderRichText(s, opts, key);
    if (under !== undefined) {
      out.push(<Text key={key} style={styles.underline}>{inner(under)}</Text>);
    } else if (mark !== undefined) {
      // the yellow box is drawn behind by RichCaptionText (measured)
      // thin spaces inside the box: room between the words and its edges
      out.push(
        <Text key={key} style={styles.markText}>
          <Text style={styles.pad}>{PAD}</Text>
          {inner(mark)}
          <Text style={styles.pad}>{PAD}</Text>
        </Text>,
      );
    } else if (circle !== undefined) {
      // the loop is drawn over by RichCaptionText (measured)
      // room inside the loop, so it doesn't touch the word or its neighbours
      out.push(
        <Text key={key}>
          <Text style={styles.pad}>{PAD + PAD}</Text>
          {inner(circle)}
          <Text style={styles.pad}>{PAD + PAD}</Text>
        </Text>,
      );
    } else if (bold !== undefined) {
      out.push(<Text key={key} style={{ fontFamily: fonts.bold, color }}>{inner(bold)}</Text>);
    } else if (strike !== undefined) {
      out.push(<Text key={key} style={styles.strike}>{inner(strike)}</Text>);
    } else if (italic !== undefined) {
      out.push(<Text key={key} style={styles.italic}>{inner(italic)}</Text>);
    } else if (tag !== undefined) {
      out.push(
        <Text
          key={key}
          suppressHighlighting
          onPress={onHashtag ? () => onHashtag(tag.toLowerCase()) : undefined}
          style={{ color: HASHTAG_GOLD, fontFamily: fonts.medium }}
        >
          {`#${tag}`}
        </Text>,
      );
    } else if (user !== undefined) {
      out.push(
        <Text
          key={key}
          suppressHighlighting
          onPress={onMention ? () => onMention(user) : undefined}
          style={{ color, fontFamily: fonts.semiBold }}
        >
          {user}
        </Text>,
      );
    } else if (rainbow !== undefined) {
      out.push(<Text key={key}>{rainbowChars(rainbow, key, null)}</Text>);
    }
    last = start + whole.length;
  }
  push(text.slice(last));
  return out;
}

/** caption text with the effect markers removed (probes, previews, share) */
export const stripRichMarkers = (text) =>
  String(text || "")
    .replace(/__([^_\n]+?)__/g, "$1")
    .replace(/==([^=\n]+?)==/g, "$1")
    .replace(/\^([^^\n]+?)\^/g, "$1")
    .replace(/\*([^*\n]+?)\*/g, "$1")
    .replace(/%%([^%\n]+?)%%/g, "$1")
    .replace(/~([^~\n]+?)~/g, "$1")
    .replace(/(^|[^A-Za-z0-9])_([^_\n]+?)_(?![A-Za-z0-9])/g, "$1$2");

const styles = StyleSheet.create({
  markText: { color: "#FFFFFF" },
  pad: { color: "transparent" },
  layer: { position: "absolute", left: 0, right: 0, top: 0 },
  hidden: { position: "absolute", left: 0, right: 0, top: 0, opacity: 0 },
  wide: { position: "absolute", left: 0, top: 0, width: 4000, opacity: 0 },
  underline: { textDecorationLine: "underline" },
  strike: { textDecorationLine: "line-through" },
  italic: { fontFamily: fonts.italic, fontStyle: "italic" },
});

const MARKER_DIM = "rgba(255, 255, 255, 0.4)";
const EDIT_LEN = { under: 2, mark: 2, circle: 1, bold: 1, strike: 1, italic: 1, rainbow: 2 };
const EDIT_STYLE = {
  under: { textDecorationLine: "underline" },
  mark: { backgroundColor: HIGHLIGHT_YELLOW, color: "#FFFFFF" },
  circle: { textDecorationLine: "underline", textDecorationStyle: "dotted" },
  bold: { fontFamily: fonts.bold },
  strike: { textDecorationLine: "line-through" },
  italic: { fontFamily: fonts.italic, fontStyle: "italic" },
};

/**
 * Live formatting while typing (WhatsApp-style): every character is kept —
 * markers stay visible but dimmed, the text between them takes the effect
 * (highlight = yellow background, circle = red text), #tags turn gold.
 * Returns [{ text, style }] spans whose texts join back to `text` exactly,
 * so they can be a TextInput's children. @mentions are left to the caller.
 */
export function richEditSpans(text) {
  const spans = [];
  if (!text) return spans;
  const re = new RegExp(TOKEN.source, "g");
  let last = 0;
  let m;
  while ((m = re.exec(text)) !== null) {
    const start = m.index;
    const [whole, under, mark, circle, bold, strike, italic, tag, user, rainbow] = m;
    if (user !== undefined) continue;
    if (italic !== undefined) {
      const before = text[start - 1];
      const after = text[start + whole.length];
      if ((before && WORD.test(before)) || (after && WORD.test(after))) {
        re.lastIndex = start + 1;
        continue;
      }
    }
    if (tag !== undefined && start > 0 && WORD.test(text[start - 1])) {
      re.lastIndex = start + 1;
      continue;
    }
    if (start > last) spans.push({ text: text.slice(last, start), style: null });
    if (tag !== undefined) {
      spans.push({ text: whole, style: { color: HASHTAG_GOLD } });
    } else if (rainbow !== undefined) {
      // markers dimmed, then one span per character in its colour
      spans.push({ text: "%%", style: { color: MARKER_DIM } });
      let k = 0;
      for (const ch of Array.from(rainbow)) {
        spans.push({
          text: ch,
          style: /\S/.test(ch) ? { color: RAINBOW[k++ % RAINBOW.length] } : null,
        });
      }
      spans.push({ text: "%%", style: { color: MARKER_DIM } });
    } else {
      const kind =
        under !== undefined ? "under"
        : mark !== undefined ? "mark"
        : circle !== undefined ? "circle"
        : bold !== undefined ? "bold"
        : strike !== undefined ? "strike"
        : "italic";
      const n = EDIT_LEN[kind];
      spans.push({ text: whole.slice(0, n), style: { color: MARKER_DIM } });
      spans.push({ text: whole.slice(n, whole.length - n), style: EDIT_STYLE[kind] });
      spans.push({ text: whole.slice(whole.length - n), style: { color: MARKER_DIM } });
    }
    last = start + whole.length;
  }
  if (last < text.length) spans.push({ text: text.slice(last), style: null });
  return spans;
}

// a loose, slightly overshooting loop (viewBox 100 × 40, stretched to the words)
const LOOP =
  "M10 26 C4 14 26 4 52 4 C80 4 98 12 96 22 C94 34 70 38 46 37 C22 36 4 31 6 20 C8 12 22 8 34 7";
const LOOP_LENGTH = 300;

/** ==…== / ^…^ tokens at the top level of the caption, with raw positions */
const findEffects = (text) => {
  const list = [];
  const re = new RegExp(TOKEN.source, "g");
  let m;
  while ((m = re.exec(text)) !== null) {
    const [whole, , mark, circle, , , italic, tag, user] = m;
    const start = m.index;
    if (italic !== undefined) {
      const before = text[start - 1];
      const after = text[start + whole.length];
      if ((before && WORD.test(before)) || (after && WORD.test(after))) {
        re.lastIndex = start + 1;
        continue;
      }
    }
    if ((tag !== undefined || user !== undefined) && start > 0 && WORD.test(text[start - 1])) {
      re.lastIndex = start + 1;
      continue;
    }
    if (mark !== undefined || circle !== undefined) {
      list.push({ kind: mark !== undefined ? "mark" : "circle", start, end: start + whole.length, whole });
    }
  }
  return list;
};

const HighlightBox = ({ rect, animate }) => {
  const grow = useRef(new Animated.Value(animate ? 0 : 1)).current;
  useEffect(() => {
    if (!animate) return;
    Animated.timing(grow, {
      toValue: 1,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [grow, animate]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: rect.x,
        top: rect.y,
        height: rect.h,
        width: grow.interpolate({ inputRange: [0, 1], outputRange: [0, rect.w] }),
        borderRadius: 4,
        backgroundColor: HIGHLIGHT_YELLOW,
      }}
    />
  );
};

const CircleLoop = ({ rect, animate }) => {
  const draw = useRef(new Animated.Value(animate ? 0 : 1)).current;
  useEffect(() => {
    if (!animate) return;
    Animated.timing(draw, {
      toValue: 1,
      duration: 600,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [draw, animate]);
  return (
    <Svg
      pointerEvents="none"
      // 3pt outside the padded span each side: the loop's own curve sits
      // inside its box, so the ends need that much room (Nov 22 check)
      style={{ position: "absolute", left: rect.x - 3, top: rect.y - 3, width: rect.w + 6, height: rect.h + 6 }}
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
    >
      <AnimatedPath
        d={LOOP}
        stroke={CIRCLE_RED}
        strokeWidth={1.5}
        strokeLinecap="round"
        fill="none"
        vectorEffect="non-scaling-stroke"
        strokeDasharray={`${LOOP_LENGTH} ${LOOP_LENGTH}`}
        strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [LOOP_LENGTH, 0] })}
      />
    </Svg>
  );
};

/**
 * Caption with the ==highlight== box and ^circle^ loop. RN can't draw a
 * rounded box or a loop inside a paragraph (inline Views break the line
 * layout — Nov 20 test), so the words stay ordinary text and the effects
 * are drawn under / over them at measured positions: for each effect a
 * hidden copy of the caption up to the effect's end gives the line and end
 * x, and a one-line copy of the effect gives its width.
 *
 * `render(slice)` returns the formatted children for any slice of `text`.
 */
export const RichCaptionText = ({
  text = "",
  render,
  fontSize = 14,
  letterSpacing = 0,
  fontFamily = fonts.regular,
  color = "#FFFFFF",
  numberOfLines,
  marginTop,
  marginBottom,
  // the box sweeps in / the loop draws itself as soon as it is placed
  animate = true,
}) => {
  const effects = useMemo(() => findEffects(text), [text]);
  const { width: windowWidth } = useWindowDimensions();
  const cacheKey = `${fontSize}|${letterSpacing}|${windowWidth}|${text}`;
  const cached = measureCache.get(cacheKey);
  // measurements belong to one key (text + size); a new text starts empty
  const [measured, setMeasured] = useState(() => (cached ? { [cacheKey]: cached } : {}));
  const current = measured[cacheKey] || cached || { ends: {}, widths: {} };
  const { ends, widths } = current;
  // onTextLayout can fire on every layout pass: only store a change, or the
  // set-state → re-layout → onTextLayout cycle keeps the JS thread busy
  const same = (a, b) =>
    a && b && ["line", "lineX", "x", "y", "h"].every((k) => Math.abs((a[k] || 0) - (b[k] || 0)) < 0.5);
  const putEnd = (i, v) =>
    setMeasured((p) => {
      const c = p[cacheKey] || { ends: {}, widths: {} };
      if (same(c.ends[i], v)) return p;
      return { [cacheKey]: { ends: { ...c.ends, [i]: v }, widths: c.widths } };
    });
  const putWidth = (i, v) =>
    setMeasured((p) => {
      const c = p[cacheKey] || { ends: {}, widths: {} };
      if (c.widths[i] != null && Math.abs(c.widths[i] - v) < 0.5) return p;
      return { [cacheKey]: { ends: c.ends, widths: { ...c.widths, [i]: v } } };
    });
  const complete =
    effects.length > 0 &&
    effects.every((_, i) => ends[i] && widths[i] != null);
  useEffect(() => {
    if (complete && !measureCache.has(cacheKey)) {
      measureCache.set(cacheKey, { ends, widths });
    }
  }, [complete, cacheKey, ends, widths]);
  const lineHeight = fontSize * 1.4;
  const base = { fontSize, letterSpacing, fontFamily, color, lineHeight };
  const boxH = fontSize * 1.25;

  const rects = effects.map((e, i) => {
    const end = ends[i];
    const w = widths[i];
    if (!end || w == null) return null;
    if (numberOfLines && end.line >= numberOfLines) return null;
    const x = Math.max(end.lineX, end.x - w);
    return { kind: e.kind, x, w: end.x - x, y: end.y + (end.h - boxH) / 2, h: boxH };
  });

  return (
    <View style={{ marginTop, marginBottom }}>
      {rects.map((r, i) => (r && r.kind === "mark" ? <HighlightBox key={`h${i}`} rect={r} animate={animate} /> : null))}
      <Text style={base} numberOfLines={numberOfLines || undefined}>
        {render(text)}
      </Text>
      {rects.map((r, i) => (r && r.kind === "circle" ? <CircleLoop key={`c${i}`} rect={r} animate={animate} /> : null))}
      {!cached && effects.map((e, i) => (
        <View key={`m${i}-${e.start}`} pointerEvents="none" style={styles.hidden}>
          <Text
            style={base}
            onTextLayout={(ev) => {
              const lines = ev.nativeEvent.lines || [];
              const last = lines[lines.length - 1];
              if (!last) return;
              putEnd(i, { line: lines.length - 1, lineX: last.x, x: last.x + last.width, y: last.y, h: last.height });
            }}
          >
            {render(text.slice(0, e.end))}
          </Text>
        </View>
      ))}
      {!cached && effects.map((e, i) => (
        <View key={`w${i}-${e.start}`} pointerEvents="none" style={styles.wide}>
          <Text
            style={base}
            numberOfLines={1}
            onTextLayout={(ev) => {
              const l = ev.nativeEvent.lines?.[0];
              if (l) putWidth(i, l.width);
            }}
          >
            {render(e.whole)}
          </Text>
        </View>
      ))}
    </View>
  );
};
