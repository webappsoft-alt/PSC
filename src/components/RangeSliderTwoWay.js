import MultiSlider from "@ptomasroos/react-native-multi-slider";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import fonts from "../assets/fonts";
import { COLORS } from "../utils/COLORS";
import CustomText from "./CustomText";

/**
 * The app's two-thumb range slider, drawn like the Figma Matching › Filters
 * "Distance" seek bar (the one MatchingFilters uses): track 4 tall r2 —
 * picked range white, the rest white 20 % — 12pt white thumbs, values Medium
 * 12 #DEDEDE @60 % under the track, 16 below it. Fills its parent's width.
 *
 * Client (Dec 4): the Events filter's Distance step showed bare outlined
 * circles and no track (old dark-on-dark colours, fixed 320 width).
 *
 * The live value stays local while a thumb is dragged (only this slider
 * re-renders → smooth); `onValuesChange` reports every move (as before) and
 * `onValuesChangeFinish` the released value.
 */
const SEEK_FRAME = 24; // track + thumbs
const LABEL = "rgba(222, 222, 222, 0.6)"; // #DEDEDE @ 60%

const MultiRangeSlider = ({
  min = 0,
  max = 100,
  step = 1,
  initialValues,
  onValuesChange,
  onValuesChangeFinish,
  unit = "km",
  showValue = true,
}) => {
  const [range, setRange] = useState(initialValues || [min, max]);
  const [width, setWidth] = useState(0);

  // follow outside resets (Clear All)
  useEffect(() => {
    if (initialValues) setRange(initialValues);
  }, [initialValues?.[0], initialValues?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View
      style={styles.wrapper}
      onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}
    >
      <View style={styles.seekFrame}>
        {width > 0 ? (
          <MultiSlider
            values={range}
            min={min}
            max={max}
            step={step}
            // thumbs (12) sit inside the frame, so the track spans the width
            sliderLength={width - 12}
            onValuesChange={(v) => {
              setRange(v);
              onValuesChange?.(v);
            }}
            onValuesChangeFinish={(v) => onValuesChangeFinish?.(v)}
            allowOverlap={false}
            containerStyle={styles.sliderContainer}
            trackStyle={styles.track}
            selectedStyle={styles.selected}
            unselectedStyle={styles.unselected}
            customMarker={() => <View style={styles.thumb} />}
            touchDimensions={{ height: 48, width: 48, borderRadius: 24, slipDisplacement: 200 }}
          />
        ) : null}
      </View>
      {showValue ? (
        <View style={styles.labels}>
          <CustomText label={`${range[0]} ${unit}`} fontSize={12} fontFamily={fonts.medium} color={LABEL} />
          <CustomText label={`${range[1]} ${unit}`} fontSize={12} fontFamily={fonts.medium} color={LABEL} />
        </View>
      ) : null}
    </View>
  );
};

export default MultiRangeSlider;

const styles = StyleSheet.create({
  wrapper: { alignSelf: "stretch" },
  seekFrame: {
    height: SEEK_FRAME,
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  sliderContainer: { height: SEEK_FRAME },
  track: { height: 4, borderRadius: 2 },
  selected: { backgroundColor: COLORS.white },
  unselected: { backgroundColor: "rgba(255, 255, 255, 0.2)" },
  thumb: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.white,
  },
  // values: cap top 16 below the track (12pt line box trimmed)
  labels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 16 - (SEEK_FRAME - 4) / 2 - (12 * 1.4 - 9) / 2,
  },
});
