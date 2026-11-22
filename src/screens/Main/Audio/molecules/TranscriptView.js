import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import { buildSubtitleLines, captionWords } from "../../../../utils/subtitles";
import {
  AUDIO,
  TITLE_BASELINE,
  TITLE_CAP_TOP,
  TITLE_LINE,
  ls,
} from "./audioLayout";

/**
 * Live transcript (Figma "Frame 2085663879", gap 32): the phrase being
 * spoken in SemiBold 24 −4% white, the next phrase below it at white 4%.
 * Phrases come from the same subtitles method as feed videos
 * (utils/subtitles: Whisper words grouped ≤ 5 words, broken at pauses).
 */
const LEAD_MS = 150;

const currentIndex = (lines, positionMs) => {
  let index = 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (positionMs >= lines[i].startMs - LEAD_MS) index = i;
    else break;
  }
  return index;
};

// Figma: SemiBold 24 / 125% / −4%
const Line = ({ label, color, numberOfLines }) => (
  <CustomText
    label={label}
    fontFamily={fonts.semiBold}
    fontSize={24}
    lineHeight={TITLE_LINE}
    letterSpacing={ls(24, -4)}
    color={color}
    numberOfLines={numberOfLines}
  />
);

/**
 * shadcn "Blur Text" (client): each word comes in from above, out of a blur —
 * defaults of the reference: by word, 200 ms apart, two 0.35 s steps
 * {blur 10, opacity 0, y −50} → {blur 5, opacity 0.5, y 5} → {blur 0, 1, 0}.
 * RN has no text blur filter, so the blur is a glow copy of the word
 * (transparent glyphs + text shadow) that fades out as the sharp word fades in.
 */
const BLUR_WORD_DELAY = 200;
const BLUR_STEP = 350;
const BlurWord = ({ word, index, color, textStyle }) => {
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    p.setValue(0);
    const a = Animated.timing(p, {
      toValue: 1,
      duration: BLUR_STEP * 2,
      delay: index * BLUR_WORD_DELAY,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [p, index, word]);
  const translateY = p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-50, 5, 0] });
  return (
    <Animated.View style={{ transform: [{ translateY }] }}>
      <Animated.Text
        style={[
          textStyle,
          { color, opacity: p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.25, 1] }) },
        ]}
      >
        {word}
      </Animated.Text>
      <Animated.Text
        pointerEvents="none"
        style={[
          textStyle,
          StyleSheet.absoluteFill,
          {
            color: "transparent",
            textShadowColor: color,
            textShadowOffset: { width: 0, height: 0 },
            textShadowRadius: 10,
            opacity: p.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.5, 0] }),
          },
        ]}
      >
        {word}
      </Animated.Text>
    </Animated.View>
  );
};

const BlurLine = ({ label, color }) => {
  const words = String(label || "").split(/\s+/).filter(Boolean);
  const textStyle = {
    fontFamily: fonts.semiBold,
    fontSize: 24,
    lineHeight: TITLE_LINE,
    letterSpacing: ls(24, -4),
  };
  return (
    <View style={styles.blurLine}>
      {words.map((w, i) => (
        <BlurWord
          key={`${i}-${w}`}
          word={i < words.length - 1 ? `${w} ` : w}
          index={i}
          color={color}
          textStyle={textStyle}
        />
      ))}
    </View>
  );
};

const TranscriptView = ({ source, positionMs = 0, placeholder }) => {
  const lines = useMemo(
    () => buildSubtitleLines(captionWords(source, source?.durationMs || 0)),
    [source],
  );
  const index = lines.length ? currentIndex(lines, positionMs) : -1;
  const current = index >= 0 ? lines[index]?.text : placeholder;
  const next = index >= 0 ? lines[index + 1]?.text : null;

  if (!current) return null;
  return (
    // the view starts at the first line's cap top (Figma trimmed box)
    <View style={styles.wrap}>
      {/* key: a new phrase replays the blur-in */}
      <BlurLine key={`${index}-${current}`} label={current} color={AUDIO.white} />
      {next ? (
        <View style={styles.next}>
          <Line label={next} color={AUDIO.white04} numberOfLines={2} />
        </View>
      ) : null}
    </View>
  );
};

export default TranscriptView;

/**
 * While recording (Figma 7593:3533): the phrase being spoken, live from the
 * device's speech recognition, in the transcript style. Words are grouped
 * like the editor's transcript — at most 5 to a phrase and a new phrase
 * after a pause (`pause` is set on the first word recognised after ≥ 600 ms
 * of silence on the microphone) — and the current phrase is shown.
 */
const LIVE_MAX_WORDS = 5;
export const LiveTranscript = ({ bus }) => {
  const words = useSyncExternalStore(bus.subscribe, bus.get);
  const list = Array.isArray(words) ? words : [];
  let phrase = [];
  for (const w of list) {
    if (phrase.length >= LIVE_MAX_WORDS || (w.pause && phrase.length)) phrase = [];
    phrase.push(w.word);
  }
  const current = phrase.join(" ");
  if (!current) return null;
  return (
    <View style={styles.wrap}>
      <Line label={current} color={AUDIO.white} numberOfLines={2} />
    </View>
  );
};

const styles = StyleSheet.create({
  blurLine: { flexDirection: "row", flexWrap: "wrap" },
  wrap: { marginTop: TITLE_CAP_TOP, marginBottom: TITLE_BASELINE },
  // Figma gap 32 between the two cap-trimmed lines
  next: { marginTop: 32 + TITLE_BASELINE + TITLE_CAP_TOP },
});
