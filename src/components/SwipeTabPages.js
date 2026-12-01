import { Children, useCallback, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";

// same spring as the sliding toggle's pill, so pill and pages move as one
const SPRING = { damping: 22, stiffness: 380, mass: 0.5 };
const SWIPE_DISTANCE = 0.2; // of the page width
const SWIPE_VELOCITY = 450;

const clamp = (v, lo, hi) => {
  "worklet";
  return Math.max(lo, Math.min(hi, v));
};

/**
 * Swipeable content under a toggle tab (client, Dec 1: "the content also
 * draggable", like sign-up and Viral). The pages sit side by side and follow
 * the finger; `progress` is the toggle's shared position
 * (SlidingSegmentControl `progress`), so the pill moves with the content and
 * a tap on the toggle slides the content. The frame is as tall as the active
 * page, so a short page doesn't scroll on into the taller one's space.
 *
 *   <SlidingSegmentControl progress={progress} … />
 *   <SwipeTabPages progress={progress} index={i} onChange={setI}>
 *     <PageA /><PageB />
 *   </SwipeTabPages>
 */
const SwipeTabPages = ({ progress, index, onChange, children, style }) => {
  const pages = Children.toArray(children);
  const count = pages.length;
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState({});
  const pageW = useSharedValue(0);
  const start = useSharedValue(0);

  const onPageLayout = useCallback((i, h) => {
    setHeights((p) => (p[i] === h ? p : { ...p, [i]: h }));
  }, []);

  const pan = Gesture.Pan()
    .enabled(count > 1)
    .maxPointers(1)
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .onStart(() => {
      cancelAnimation(progress);
      start.value = progress.value;
    })
    .onUpdate((e) => {
      const unit = pageW.value > 0 ? pageW.value : 1;
      progress.value = clamp(start.value - e.translationX / unit, 0, count - 1);
    })
    .onEnd((e) => {
      const unit = pageW.value > 0 ? pageW.value : 1;
      const from = Math.round(start.value);
      let to = from;
      if (e.translationX < -unit * SWIPE_DISTANCE || e.velocityX < -SWIPE_VELOCITY) to = from + 1;
      else if (e.translationX > unit * SWIPE_DISTANCE || e.velocityX > SWIPE_VELOCITY) to = from - 1;
      to = clamp(to, 0, count - 1);
      progress.value = withSpring(to, SPRING);
      if (to !== from) runOnJS(onChange)(to);
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -progress.value * pageW.value }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <View
        style={[styles.frame, heights[index] != null && { height: heights[index] }, style]}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && w !== width) {
            pageW.value = w;
            setWidth(w);
          }
        }}
      >
        {width === 0 ? (
          // first frame, before the width is known: just the active page
          pages[index]
        ) : (
        <Animated.View style={[styles.row, { width: width * count }, rowStyle]}>
          {pages.map((page, i) => (
            <View
              key={i}
              style={{ width }}
              // the inactive page can't be tapped mid-swipe
              pointerEvents={i === index ? "auto" : "none"}
              onLayout={(e) => onPageLayout(i, Math.ceil(e.nativeEvent.layout.height))}
            >
              {page}
            </View>
          ))}
        </Animated.View>
        )}
      </View>
    </GestureDetector>
  );
};

export default SwipeTabPages;

const styles = StyleSheet.create({
  frame: { overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "flex-start" },
});
