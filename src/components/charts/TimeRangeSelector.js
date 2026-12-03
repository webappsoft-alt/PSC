import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import ReactNativeHapticFeedback from "react-native-haptic-feedback";
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import fonts from "../../assets/fonts";
import { SlidingSegmentControl } from "../Auth/SlidingSegmentControl";
import CustomText from "../CustomText";
import Icons from "../Icons";
import { RANGE_CHIPS, RANGE_LABELS, RANGE_PRESETS } from "./timeRanges";

/**
 * Figma Search-Stock-Detail / Poll-Detail-Page "SELECTED TIME RANGE" block
 * (351 × 110, gap 12):
 *  · "SELECTED TIME RANGE" Regular 12 white 64% · gap 4 · value Medium 18
 *    −0.5 white, both centred
 *  · row gap 8: chips track (36, pad 2, gap 2, r100, white 4%; chip 36 × 32
 *    r100, active white 8% SemiBold — the pill slides between chips like
 *    X's selector) + calendar 36 circle white 4% (date_range 16 @64)
 *  · gap 8 · rail 270 × 32: 15 ticks 4 wide r100, 32 / 24 tall alternating,
 *    15 apart — gold up to the selection, white 4% after — and a 20 white
 *    knob on the selected tick. The chips are the presets, the knob makes it
 *    finer (client: 1D 3D 1W 2W 1M 2M 3M 4M 6M 9M 1Y 3Y 5Y 7Y YTD).
 */
const TICK_W = 4;
const TICK_GAP = 15;
const PITCH = TICK_W + TICK_GAP;
const KNOB = 20;
const RAIL_H = 32;
const GOLD = "#A19375";
const W4 = "rgba(255, 255, 255, 0.04)";
const W8 = "rgba(255, 255, 255, 0.08)";
const W64 = "rgba(255, 255, 255, 0.64)";
const X = (fs) => fs * 0.35;
const KNOB_SPRING = { damping: 22, stiffness: 320, mass: 0.7 };
const knobAt = (i) => i * PITCH + TICK_W / 2 - KNOB / 2;
const haptic = () => {
  try {
    ReactNativeHapticFeedback.trigger("selection", { enableVibrateFallback: false, ignoreAndroidSystemSettings: false });
  } catch (e) {
    // no haptics on this device
  }
};

/**
 * One rail tick. Gold while the knob's centre is on or past it, so the fill
 * sweeps with the knob (UI thread) instead of jumping after the screen
 * re-renders — the knob, the fill, the title and the chip pill move as one.
 */
const Tick = ({ i, knob, off }) => {
  const style = useAnimatedStyle(() => ({
    backgroundColor: !off && knob.value + KNOB / 2 >= i * PITCH + TICK_W / 2 - 0.5 ? GOLD : W4,
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.tick,
        { left: i * PITCH, height: i % 2 === 0 ? 32 : 24, top: i % 2 === 0 ? 0 : (RAIL_H - 24) / 2 },
        style,
      ]}
    />
  );
};

const TimeRangeSelector = ({
  value,
  onChange,
  presets = RANGE_PRESETS,
  chips = RANGE_CHIPS,
  labels = RANGE_LABELS,
  onCalendar,
  customLabel,
  // heading alignment: "center" (Poll-Detail-Page) or "left" (Figma
  // Search-Stock-Detail 8760:8480: both texts left-aligned)
  align = "center",
  style,
}) => {
  const railW = TICK_W + PITCH * (presets.length - 1);
  const propIndex = presets.indexOf(value);
  const isCustom = value === "custom";

  // the selection is local first: a tap / drag / chip updates the knob, the
  // fill, the title and the pill in the same frame; the screen hears about
  // it a tick later (its re-render used to hold the bar and the pill back
  // while the knob had already moved — Dec 2 recording)
  const [sel, setSel] = useState(Math.max(0, propIndex));
  const knob = useSharedValue(knobAt(Math.max(0, propIndex)));
  const dragging = useSharedValue(false);
  const lastI = useSharedValue(Math.max(0, propIndex));
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // the screen changed the range itself (first load, calendar, reset)
  useEffect(() => {
    if (propIndex < 0 || dragging.value) return;
    lastI.value = propIndex;
    setSel(propIndex);
    knob.value = withSpring(knobAt(propIndex), KNOB_SPRING);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propIndex]);

  const preview = useCallback(
    (i) => {
      haptic();
      setSel(i);
      onChangeRef.current?.(presets[i], { preview: true });
    },
    [presets],
  );
  const commit = useCallback(
    (i, { fromKnob } = {}) => {
      if (!fromKnob) {
        lastI.value = i;
        knob.value = withSpring(knobAt(i), KNOB_SPRING);
      }
      setSel(i);
      setTimeout(() => onChangeRef.current?.(presets[i], { preview: false }), 0);
    },
    [presets, knob, lastI],
  );
  const tapCommit = useCallback(
    (i) => {
      if (i !== sel || isCustom) haptic();
      commit(i);
    },
    [commit, sel, isCustom],
  );

  // x is the rail's own (GestureDetector) space: the old PanResponder read
  // locationX of whatever child was touched (a 4pt tick, the knob), so a tap
  // on a tick landed on 1D
  const last = presets.length - 1;
  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .activeOffsetX([-3, 3])
      .failOffsetY([-12, 12])
      .onStart(() => {
        dragging.value = true;
      })
      .onUpdate((e) => {
        const x = Math.min(railW, Math.max(0, e.x));
        knob.value = x - KNOB / 2;
        const i = Math.min(last, Math.max(0, Math.round((x - TICK_W / 2) / PITCH)));
        if (i !== lastI.value) {
          lastI.value = i;
          runOnJS(preview)(i);
        }
      })
      .onEnd(() => {
        knob.value = withSpring(knobAt(lastI.value), KNOB_SPRING);
        runOnJS(commit)(lastI.value, { fromKnob: true });
      })
      .onFinalize(() => {
        dragging.value = false;
      });
    const tap = Gesture.Tap()
      .maxDistance(12)
      .onEnd((e, ok) => {
        if (!ok) return;
        const x = Math.min(railW, Math.max(0, e.x));
        const i = Math.min(last, Math.max(0, Math.round((x - TICK_W / 2) / PITCH)));
        runOnJS(tapCommit)(i);
      });
    return Gesture.Exclusive(pan, tap);
  }, [railW, last, knob, lastI, dragging, preview, commit, tapCommit]);

  const index = sel;
  const shownValue = isCustom ? "custom" : presets[sel];
  const knobStyle = useAnimatedStyle(() => ({ transform: [{ translateX: knob.value }] }));

  const chipItems = useMemo(() => chips.map((k) => ({ key: k, label: k })), [chips]);
  // a knob step between two chips (2W) keeps the pill on the chip before it
  const chipKey = useMemo(() => {
    if (isCustom) return null;
    if (chips.includes(shownValue)) return shownValue;
    for (let i = index; i >= 0; i--) if (chips.includes(presets[i])) return presets[i];
    return chips[0];
  }, [chips, shownValue, index, presets, isCustom]);
  const title = isCustom ? customLabel || labels.custom : labels[shownValue] || shownValue;

  return (
    <View style={[styles.wrap, style]}>
      <View style={[styles.heading, align === "left" && styles.headingLeft]}>
        <CustomText
          label="SELECTED TIME RANGE"
          fontSize={12}
          color={W64}
          textAlign={align}
          marginTop={-X(12)}
          marginBottom={-X(12)}
        />
        <CustomText
          label={title}
          fontSize={18}
          fontFamily={fonts.medium}
          // Figma: −0.5 % (of 18)
          letterSpacing={-0.09}
          textAlign={align}
          marginTop={-X(18)}
          marginBottom={-X(18)}
        />
      </View>

      <View style={styles.row}>
        <View style={styles.chipsCol}>
          <SlidingSegmentControl
            items={chipItems}
            selectedKey={chipKey}
            onChange={(k) => tapCommit(Math.max(0, presets.indexOf(k)))}
            trackColor={W4}
            pillColor={W8}
            activeLabelColor="#FFFFFF"
            inactiveLabelColor="#F2F2F2"
            height={36}
            padding={2}
            gap={2}
            labelStyle={styles.segLabel}
            activeLabelStyle={styles.segLabelActive}
          />
          <GestureDetector gesture={gesture}>
            <View style={[styles.rail, { width: railW }]} hitSlop={{ top: 8, bottom: 8, left: 10, right: 10 }}>
              {presets.map((k, i) => (
                <Tick key={k} i={i} knob={knob} off={isCustom} />
              ))}
              <Animated.View
                pointerEvents="none"
                style={[styles.knob, { opacity: isCustom ? 0.48 : 1 }, knobStyle]}
              />
            </View>
          </GestureDetector>
        </View>
        {onCalendar ? (
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={onCalendar}
            style={[styles.calendar, isCustom && { backgroundColor: W8 }]}
          >
            <Icons family="MaterialSymbolsRounded" name="date_range" size={16} color={W64} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
};

export default memo(TimeRangeSelector);

const styles = StyleSheet.create({
  wrap: { gap: 12, alignSelf: "stretch" },
  heading: { gap: 4, alignItems: "center" },
  headingLeft: { alignItems: "flex-start" },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  chipsCol: { flex: 1, gap: 8, alignItems: "center" },
  segLabel: { fontSize: 12, lineHeight: 14, letterSpacing: 0, fontFamily: fonts.regular },
  segLabelActive: { fontFamily: fonts.semiBold },
  rail: { height: RAIL_H, justifyContent: "center" },
  tick: {
    position: "absolute",
    width: TICK_W,
    borderRadius: 100,
  },
  knob: {
    position: "absolute",
    left: 0,
    top: (RAIL_H - KNOB) / 2,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  calendar: {
    width: 36,
    height: 36,
    borderRadius: 100,
    backgroundColor: W4,
    alignItems: "center",
    justifyContent: "center",
  },
});
