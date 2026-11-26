import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { Animated, PanResponder, StyleSheet, TouchableOpacity, View } from "react-native";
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

const TimeRangeSelector = ({
  value,
  onChange,
  presets = RANGE_PRESETS,
  chips = RANGE_CHIPS,
  labels = RANGE_LABELS,
  onCalendar,
  customLabel,
  style,
}) => {
  const railW = TICK_W + PITCH * (presets.length - 1);
  const index = Math.max(0, presets.indexOf(value));
  const isCustom = value === "custom";

  // knob: centred on the selected tick; springs between ticks, follows the
  // finger while dragging and snaps to the nearest tick on release
  const knobX = useRef(new Animated.Value(index * PITCH + TICK_W / 2 - KNOB / 2)).current;
  const dragging = useRef(false);
  const liveIndex = useRef(index);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const target = (i) => i * PITCH + TICK_W / 2 - KNOB / 2;
  useEffect(() => {
    if (dragging.current) return;
    liveIndex.current = index;
    Animated.spring(knobX, {
      toValue: target(index),
      useNativeDriver: true,
      stiffness: 260,
      damping: 24,
      mass: 0.8,
    }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          dragging.current = true;
          const x = e.nativeEvent.locationX;
          const i = Math.round((x - TICK_W / 2) / PITCH);
          liveIndex.current = Math.min(presets.length - 1, Math.max(0, i));
          knobX.setValue(target(liveIndex.current));
        },
        onPanResponderMove: (e, g) => {
          // the rail's own x (the finger may leave the rail vertically)
          const x = Math.min(railW, Math.max(0, e.nativeEvent.locationX));
          knobX.setValue(Math.min(railW - KNOB / 2, Math.max(-KNOB / 2, x - KNOB / 2)));
          const i = Math.min(presets.length - 1, Math.max(0, Math.round((x - TICK_W / 2) / PITCH)));
          if (i !== liveIndex.current) {
            liveIndex.current = i;
            // live preview of the preset under the knob
            onChangeRef.current?.(presets[i], { preview: true });
          }
        },
        onPanResponderRelease: () => finish(),
        onPanResponderTerminate: () => finish(),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [presets, railW],
  );
  const finish = useCallback(() => {
    dragging.current = false;
    const i = liveIndex.current;
    Animated.spring(knobX, {
      toValue: target(i),
      useNativeDriver: true,
      stiffness: 260,
      damping: 24,
      mass: 0.8,
    }).start();
    onChangeRef.current?.(presets[i], { preview: false });
  }, [knobX, presets]);

  const chipItems = useMemo(() => chips.map((k) => ({ key: k, label: k })), [chips]);
  // a knob step between two chips (2W) keeps the pill on the chip before it
  const chipKey = useMemo(() => {
    if (isCustom) return null;
    if (chips.includes(value)) return value;
    for (let i = index; i >= 0; i--) if (chips.includes(presets[i])) return presets[i];
    return chips[0];
  }, [chips, value, index, presets, isCustom]);
  const title = isCustom ? customLabel || labels.custom : labels[value] || value;

  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.heading}>
        <CustomText
          label="SELECTED TIME RANGE"
          fontSize={12}
          color={W64}
          textAlign="center"
          marginTop={-X(12)}
          marginBottom={-X(12)}
        />
        <CustomText
          label={title}
          fontSize={18}
          fontFamily={fonts.medium}
          letterSpacing={-0.5}
          textAlign="center"
          marginTop={-X(18)}
          marginBottom={-X(18)}
        />
      </View>

      <View style={styles.row}>
        <View style={styles.chipsCol}>
          <SlidingSegmentControl
            items={chipItems}
            selectedKey={chipKey}
            onChange={(k) => onChange?.(k, { preview: false })}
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
          <View style={[styles.rail, { width: railW }]} {...pan.panHandlers}>
            {presets.map((k, i) => (
              <View
                key={k}
                style={[
                  styles.tick,
                  {
                    left: i * PITCH,
                    height: i % 2 === 0 ? 32 : 24,
                    top: i % 2 === 0 ? 0 : (RAIL_H - 24) / 2,
                    backgroundColor: !isCustom && i <= index ? GOLD : W4,
                  },
                ]}
              />
            ))}
            <Animated.View
              style={[
                styles.knob,
                { opacity: isCustom ? 0.48 : 1, transform: [{ translateX: knobX }] },
              ]}
            />
          </View>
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
