import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

/**
 * Swipeable profile tab content (client, Dec 1 — "like the profile tabs in
 * Viral"; ported from Viral's useProfileTabPager).
 *
 * Every mounted page is placed from ITS OWN index relative to `restIndex`
 * (the page at x = 0 when `dragX` is 0):
 *   translateX = clamp(index − restIndex, −1, 1) · pageWidth + dragX
 * so React catching up late can never put two tabs on the same spot. On a
 * commit the UI thread re-bases in one step (restIndex += dir, dragX +=
 * dir · pageWidth — nothing moves on screen) and springs dragX to 0; React
 * only swaps which page is in the layout flow.
 *
 * Only the active tab and, while dragging / settling, ONE neighbour are
 * mounted. `position` is the continuous tab index the tab bars follow.
 *
 * Profile is the last page of the app's horizontal pager: the pager is
 * locked while a content drag is possible, except a right swipe on the
 * first tab, which still goes back to the previous app page.
 */

export const TAB_SWITCH_TIMING = { duration: 270, easing: Easing.out(Easing.cubic) };
const SWIPE_DISTANCE = 48;
const SWIPE_VELOCITY = 380;
const SNAP_SPRING = {
  damping: 26,
  stiffness: 260,
  mass: 0.7,
  overshootClamping: true,
  restDisplacementThreshold: 0.5,
  restSpeedThreshold: 0.5,
};

export default function useProfileTabPager({ count, tab, pageWidth, onChangeTab, setPagerScrollEnabled }) {
  const restIndex = useSharedValue(tab);
  const dragX = useSharedValue(0);
  const indicatorBase = useSharedValue(tab);
  const indicatorSpan = useSharedValue(1);
  const neighborSide = useSharedValue(0);
  const panActive = useSharedValue(0);
  const touchX = useSharedValue(0);
  const touchY = useSharedValue(0);
  const dragOrigin = useSharedValue(0);
  const dragStart = useSharedValue(0);
  const width = useSharedValue(pageWidth);
  useEffect(() => {
    width.value = pageWidth;
  }, [pageWidth, width]);

  const [neighbor, setNeighbor] = useState(null);
  const restJs = useRef(tab);
  const slidePending = useRef(false);
  const onChangeRef = useRef(onChangeTab);
  onChangeRef.current = onChangeTab;
  const lockRef = useRef(setPagerScrollEnabled);
  lockRef.current = setPagerScrollEnabled;

  const position = useDerivedValue(
    () => indicatorBase.value - (dragX.value / (width.value || 1)) * indicatorSpan.value,
  );

  const lockPager = useCallback((locked) => {
    lockRef.current?.(!locked);
  }, []);

  const showNeighbor = useCallback((i) => {
    if (i >= 0 && i < count) setNeighbor(i);
  }, [count]);

  const commitSwipe = useCallback((next, prev) => {
    restJs.current = next;
    // the outgoing page stays mounted while it slides away
    setNeighbor(prev);
    onChangeRef.current(next);
  }, []);

  const releaseNeighbor = useCallback(() => {
    if (panActive.value || Math.abs(dragX.value) > 0.5) return;
    neighborSide.value = 0;
    setNeighbor(null);
  }, [dragX, neighborSide, panActive]);

  // tab changed some other way (initial state / programmatic)
  useEffect(() => {
    if (tab === restJs.current) return;
    restJs.current = tab;
    cancelAnimation(dragX);
    restIndex.value = tab;
    dragX.value = 0;
    neighborSide.value = 0;
    indicatorSpan.value = 1;
    indicatorBase.value = withTiming(tab, TAB_SWITCH_TIMING);
    setNeighbor(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  /** A tab tap: the content slides one page towards it (X / Viral). */
  const slideToTab = useCallback(
    (next) => {
      const prev = restJs.current;
      if (next < 0 || next >= count || next === prev) return;
      const dir = next > prev ? 1 : -1;
      restJs.current = next;
      cancelAnimation(dragX);
      restIndex.value = next;
      dragX.value = dir * width.value;
      indicatorBase.value = next;
      indicatorSpan.value = Math.abs(next - prev);
      neighborSide.value = -dir;
      slidePending.current = true;
      setNeighbor(prev);
      onChangeRef.current(next);
    },
    [count, dragX, indicatorBase, indicatorSpan, neighborSide, restIndex, width],
  );

  // start the tap slide once the new page is mounted, so it never slides in empty
  useLayoutEffect(() => {
    if (!slidePending.current) return;
    slidePending.current = false;
    dragX.value = withTiming(0, TAB_SWITCH_TIMING, (finished) => {
      "worklet";
      if (finished) {
        indicatorSpan.value = 1;
        runOnJS(releaseNeighbor)();
      }
    });
  }, [tab, dragX, indicatorSpan, releaseNeighbor]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .manualActivation(true)
        .maxPointers(1)
        .onTouchesDown((e) => {
          "worklet";
          const t = e.allTouches[0];
          touchX.value = t?.x ?? 0;
          touchY.value = t?.y ?? 0;
          // past the first tab every horizontal drag is ours
          if (restIndex.value > 0) runOnJS(lockPager)(true);
        })
        .onTouchesMove((e, manager) => {
          "worklet";
          if (panActive.value) return;
          const t = e.allTouches[0] ?? e.changedTouches[0];
          if (!t) return;
          const dx = Math.abs(t.x - touchX.value);
          const dy = Math.abs(t.y - touchY.value);
          if (dy >= 10 && dy > dx) {
            manager.fail();
            return;
          }
          const atFirst = restIndex.value <= 0;
          const atLast = restIndex.value >= count - 1;
          if (dx >= 4) {
            // first tab + finger moving right → the app pager's swipe
            if (atFirst && t.x >= touchX.value + 3) {
              manager.fail();
              return;
            }
            if (atLast && t.x <= touchX.value - 3) {
              manager.fail();
              return;
            }
            if (atFirst) runOnJS(lockPager)(true);
          }
          if (dx < 14 || dx < dy * 1.5) return;
          // grab the pages wherever they are, even mid-settle
          cancelAnimation(dragX);
          dragStart.value = dragX.value;
          dragOrigin.value = t.x - touchX.value;
          if (indicatorSpan.value !== 1) {
            indicatorBase.value = indicatorBase.value - (dragX.value / (width.value || 1)) * (indicatorSpan.value - 1);
            indicatorSpan.value = 1;
          }
          panActive.value = 1;
          manager.activate();
        })
        // the app pager is never left locked, whatever state the pan ends in
        .onTouchesUp((e) => {
          "worklet";
          if (e.numberOfTouches === 0) runOnJS(lockPager)(false);
        })
        .onTouchesCancelled(() => {
          "worklet";
          runOnJS(lockPager)(false);
        })
        .onUpdate((e) => {
          "worklet";
          if (!panActive.value) return;
          const w = width.value;
          const rest = restIndex.value;
          let x = dragStart.value + e.translationX - dragOrigin.value;
          if (rest <= 0 && x > 0) x = 0;
          if (rest >= count - 1 && x < 0) x = 0;
          x = Math.max(-w, Math.min(w, x));
          dragX.value = x;
          const side = x < 0 ? 1 : x > 0 ? -1 : 0;
          if (side !== 0 && side !== neighborSide.value) {
            neighborSide.value = side;
            runOnJS(showNeighbor)(rest + side);
          }
        })
        .onEnd((e, success) => {
          "worklet";
          if (!panActive.value) return;
          panActive.value = 0;
          const w = width.value;
          const x = dragX.value;
          const v = e.velocityX;
          const rest = restIndex.value;
          let dir = 0;
          if (success) {
            if (x < 0 && rest < count - 1 && (x < -SWIPE_DISTANCE || v < -SWIPE_VELOCITY) && v <= SWIPE_VELOCITY) dir = 1;
            else if (x > 0 && rest > 0 && (x > SWIPE_DISTANCE || v > SWIPE_VELOCITY) && v >= -SWIPE_VELOCITY) dir = -1;
          }
          if (dir !== 0) {
            restIndex.value = rest + dir;
            dragX.value = x + dir * w;
            indicatorBase.value = indicatorBase.value + dir;
            neighborSide.value = -dir;
            runOnJS(commitSwipe)(rest + dir, rest);
          }
          dragX.value = withSpring(0, { ...SNAP_SPRING, velocity: v }, (finished) => {
            "worklet";
            if (finished) {
              indicatorBase.value = restIndex.value;
              runOnJS(releaseNeighbor)();
            }
          });
        })
        .onFinalize(() => {
          "worklet";
          runOnJS(lockPager)(false);
          if (!panActive.value) return;
          panActive.value = 0;
          dragX.value = withSpring(0, SNAP_SPRING, (finished) => {
            "worklet";
            if (finished) runOnJS(releaseNeighbor)();
          });
        }),
    [commitSwipe, count, dragOrigin, dragStart, dragX, indicatorBase, indicatorSpan, lockPager, neighborSide, panActive, releaseNeighbor, restIndex, showNeighbor, touchX, touchY, width],
  );

  const mounted = useMemo(
    () => (neighbor != null && neighbor !== tab ? [tab, neighbor].sort((a, b) => a - b) : [tab]),
    [tab, neighbor],
  );

  return { panGesture, position, slideToTab, mounted, restIndex, dragX, width };
}

/** One page of the pager. Render one per `mounted` entry, keyed by its tab. */
export function ProfileTabPage({ index, isActive, restIndex, dragX, width, children }) {
  const style = useAnimatedStyle(() => {
    const rel = Math.max(-1, Math.min(1, index - restIndex.value));
    return { transform: [{ translateX: rel * width.value + dragX.value }] };
  });
  return (
    <Animated.View pointerEvents={isActive ? "auto" : "none"} style={[isActive ? null : pageStyles.inactive, style]}>
      {children}
    </Animated.View>
  );
}

const pageStyles = StyleSheet.create({
  inactive: { position: "absolute", top: 0, left: 0, right: 0 },
});
