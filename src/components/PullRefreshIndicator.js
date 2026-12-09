import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Platform, StyleSheet } from "react-native";
import ReactNativeHapticFeedback from "react-native-haptic-feedback";
import PscLoader from "./PscLoader";

/**
 * PSC pull-to-refresh (Figma Social Feed › Home-Feed › Refresh-section:
 * 375 × 56, the 32pt PSC loader 12 below the content edge), X-style:
 *  · the loader rides in the 56pt gap above the first item, moved by the
 *    NATIVE scroll offset (UI thread) — it can't show late, lag behind the
 *    finger or sit on top of the posts (the old one followed a JS value)
 *  · pulling: the dim outline fades in (driven by a native scroll value)
 *  · past 56pt the hold is set while the finger is still down, so letting
 *    go settles the list 56pt down and a white line traces the outline
 *    round and round until the reload is done (PscLoader "trace"); then it
 *    is drawn full for a beat and the list settles back up
 *  · a reload that never reports back (API failure, a screen that forgets
 *    to reset `refreshing`) is released after MAX_HOLD_MS — the loader
 *    can't get stuck
 * iOS only (Android keeps its native RefreshControl).
 *
 *   const pr = usePscPullRefresh({ refreshing, onRefresh });
 *   pr.listener.current = myOnScrollFn;           // optional, JS side
 *   <Animated.FlatList ref={pr.setScroller} onScroll={pr.onScroll}
 *     onScrollBeginDrag={pr.onBeginDrag} onScrollEndDrag={pr.onEndDrag}
 *     {...pr.insetProps}
 *     refreshControl={pr.active ? undefined : <RefreshControl …/>}
 *   />
 *   <PullRefreshSlot pull={pr} top={headerHeight} />   // sibling, after the list
 *
 * `refreshing` is the screen's own flag; `onRefresh` may return a promise.
 * The pull is done when that promise has settled AND `refreshing` is off
 * (either alone is enough for screens that only provide one of them). A
 * background reload (`refreshing` on without a pull) never blocks a pull.
 */
export const PULL_TRIGGER = 56; // Figma Refresh-section height
export const PULL_HOLD = 56; // 12 · loader 32 · 12
export const PULL_TINT = Platform.OS === "ios" ? "transparent" : undefined;

const MIN_TRACE_MS = 600; // a reload that is instant still shows the trace
const FULL_BEAT_MS = 300; // drawn full before the list settles back up
const SETTLE_MS = 320; // the scroll back to the top (animated)
const MAX_HOLD_MS = 8000; // safety release

const scrollListTo = (s, y) => {
  if (!s) return;
  const t = typeof s.getNode === "function" ? s.getNode() : s;
  if (typeof t.scrollToOffset === "function") t.scrollToOffset({ offset: y, animated: true });
  else if (typeof t.scrollToPosition === "function") t.scrollToPosition(0, y, true);
  else if (typeof t.scrollTo === "function") t.scrollTo({ y, animated: true });
  else t.getScrollResponder?.()?.scrollTo?.({ y, animated: true });
};

// The hold inset, straight onto the native scroll view. React applies the
// same value through the `contentInset` prop, but a state update from a
// scroll event renders at default priority — on a busy screen the prop can
// land after the finger has lifted, and the bounce then ends on 0 instead
// of the hold (the loader "disappeared, then came back on its own").
const setInsetNative = (s, top) => {
  if (!s) return;
  try {
    const t = typeof s.getNode === "function" ? s.getNode() : s;
    const target = typeof t.setNativeProps === "function" ? t : t.getScrollResponder?.();
    target?.setNativeProps?.({ contentInset: { top } });
  } catch (_e) {
    // the prop still follows from React state
  }
};

/** Calls a screen's own onScroll: a function, or a JS-driven Animated.event. */
export const callOnScroll = (own, e) => {
  if (!own) return;
  if (typeof own === "function") own(e);
  else if (!own.__isNative && typeof own.__getHandler === "function") own.__getHandler()(e);
};

const haptic = () =>
  ReactNativeHapticFeedback.trigger("impactLight", {
    enableVibrateFallback: true,
    ignoreAndroidSystemSettings: false,
  });

// A scroll offset value for the native driver, native from the start: the
// loader's animated style attaches to it on mount, before the list has
// attached its scroll event — made native then, the style is connected to
// the UI thread from the first pull (otherwise the first pull on a screen
// showed nothing until something re-rendered the loader).
const useNativeScrollValue = () => {
  const ref = useRef(null);
  if (!ref.current) {
    const v = new Animated.Value(0);
    if (Platform.OS === "ios") {
      try {
        v.__makeNative();
      } catch (_e) {
        // no native driver (tests) — the JS value still works
      }
    }
    ref.current = v;
  }
  return ref.current;
};

export const usePscPullRefresh = ({ refreshing = false, onRefresh, enabled = true } = {}) => {
  const active = Platform.OS === "ios" && enabled && typeof onRefresh === "function";
  const pullY = useNativeScrollValue();
  const yRef = useRef(0);
  const scrollerRef = useRef(null);
  const listener = useRef(null); // the screen's own JS onScroll
  // hold: the 56pt content inset while the loader is in its gap
  // busy: this pull's reload is running (trace)
  const [hold, setHold] = useState(0);
  const [busy, setBusy] = useState(false);
  const holdRef = useRef(0);
  const busyRef = useRef(false);
  const draggingRef = useRef(false);
  const armedRef = useRef(false); // hold set during the drag, reload on release
  const settledRef = useRef(true); // onRefresh's promise (or none) settled
  const startedAtRef = useRef(0);
  const timers = useRef({});
  const refreshingRef = useRef(refreshing);
  refreshingRef.current = refreshing;
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const clearTimer = (k) => {
    if (timers.current[k]) {
      clearTimeout(timers.current[k]);
      timers.current[k] = null;
    }
  };
  useEffect(() => () => Object.keys(timers.current).forEach(clearTimer), []);

  // the reload is done: drawn full for a beat, scroll back up, drop the hold
  const finish = useCallback(() => {
    if (!busyRef.current) return;
    busyRef.current = false;
    setBusy(false);
    clearTimer("cap");
    clearTimer("done");
    clearTimer("full");
    timers.current.full = setTimeout(() => {
      timers.current.full = null;
      if (draggingRef.current) {
        // the finger is on the list again: leave the hold to the next release
        return;
      }
      holdRef.current = 0;
      if (yRef.current < 0) scrollListTo(scrollerRef.current, 0);
      clearTimer("settle");
      timers.current.settle = setTimeout(() => {
        timers.current.settle = null;
        setInsetNative(scrollerRef.current, 0);
        setHold(0);
      }, SETTLE_MS);
    }, FULL_BEAT_MS);
  }, []);

  // the moment the pull is released past the trigger: start the reload
  const startRefresh = useCallback(() => {
    if (busyRef.current) return;
    busyRef.current = true;
    settledRef.current = false;
    startedAtRef.current = Date.now();
    setBusy(true);
    clearTimer("cap");
    timers.current.cap = setTimeout(finish, MAX_HOLD_MS);
    let result;
    try {
      result = onRefreshRef.current?.();
    } catch (_e) {
      result = null;
    }
    const settle = () => {
      settledRef.current = true;
      maybeFinishRef.current?.();
    };
    if (result && typeof result.then === "function") {
      result.then(settle, settle);
    } else {
      // not a promise: the screen's `refreshing` flag (if any) is the signal
      settledRef.current = true;
    }
  }, [finish]);

  // completion: the promise settled and the screen's flag is off; never
  // shorter than MIN_TRACE_MS so a cached reload still shows the trace
  const maybeFinishRef = useRef(null);
  maybeFinishRef.current = () => {
    if (!busyRef.current || !settledRef.current || refreshingRef.current) return;
    clearTimer("done");
    const wait = Math.max(0, MIN_TRACE_MS - (Date.now() - startedAtRef.current));
    timers.current.done = setTimeout(finish, wait);
  };
  useEffect(() => {
    if (!busy) return;
    if (refreshing) {
      clearTimer("done");
      return;
    }
    maybeFinishRef.current?.();
  }, [busy, refreshing]);

  // Arm while the finger is still down: crossing 56pt sets the hold inset
  // right away, so by the time the finger lifts the list already settles at
  // the hold (the loader stays in its gap). Waiting for the end-drag event
  // let the bounce reach 0 first when the JS thread was busy — the loader
  // vanished, then the hold "jumped in on its own" a moment later.
  const arm = useCallback((y) => {
    if (!draggingRef.current || busyRef.current) return;
    if (y <= -PULL_TRIGGER && !holdRef.current) {
      armedRef.current = true;
      holdRef.current = PULL_HOLD;
      setInsetNative(scrollerRef.current, PULL_HOLD);
      setHold(PULL_HOLD);
      haptic();
    } else if (y > -PULL_TRIGGER + 8 && armedRef.current) {
      // pulled back up before letting go: no reload
      armedRef.current = false;
      holdRef.current = 0;
      setInsetNative(scrollerRef.current, 0);
      setHold(0);
    }
  }, []);

  // native-driven offset for the loader + the screen's handler as listener
  const onScroll = useMemo(
    () =>
      Animated.event([{ nativeEvent: { contentOffset: { y: pullY } } }], {
        useNativeDriver: true,
        listener: (e) => {
          yRef.current = e?.nativeEvent?.contentOffset?.y ?? 0;
          arm(yRef.current);
          listener.current?.(e);
        },
      }),
    [pullY, arm],
  );

  // for lists that already drive their own native offset: keep the hook's
  // idea of the offset current from their JS listener (pass their value as
  // the slot's pullY instead of using pr.onScroll). Takes the scroll event
  // or the offset itself.
  const track = useCallback(
    (e) => {
      yRef.current = typeof e === "number" ? e : (e?.nativeEvent?.contentOffset?.y ?? 0);
      arm(yRef.current);
    },
    [arm],
  );

  const setScroller = useCallback((r) => {
    scrollerRef.current = r;
  }, []);

  // scroll to the hold position, and re-check after the bounce has settled
  const settleAtHold = useCallback(() => {
    requestAnimationFrame(() => {
      if (holdRef.current) scrollListTo(scrollerRef.current, -PULL_HOLD);
    });
    clearTimer("land");
    timers.current.land = setTimeout(() => {
      timers.current.land = null;
      if (holdRef.current && !draggingRef.current && yRef.current > -PULL_HOLD + 2) {
        scrollListTo(scrollerRef.current, -PULL_HOLD);
      }
    }, 420);
  }, []);

  const onBeginDrag = useCallback(() => {
    draggingRef.current = true;
  }, []);

  const onEndDrag = useCallback(
    (e) => {
      draggingRef.current = false;
      if (!active) return;
      const y = e?.nativeEvent?.contentOffset?.y ?? 0;
      yRef.current = y;
      if (armedRef.current) {
        // the hold inset is in place (set by arm), so the release settles at
        // the hold by itself — unless that inset reached the native view
        // after the finger lifted (busy main thread): the bounce then lands
        // on 0 and the gap closes. Send the list to the hold explicitly, and
        // once more after the bounce if it still isn't there.
        armedRef.current = false;
        settleAtHold();
        startRefresh();
        return;
      }
      if (y <= -PULL_TRIGGER && !busyRef.current && !holdRef.current) {
        // arm() never saw the pull (a very fast flick): hold now
        haptic();
        holdRef.current = PULL_HOLD;
        setInsetNative(scrollerRef.current, PULL_HOLD);
        setHold(PULL_HOLD);
        // the bounce already heading for 0 ignores the new inset
        settleAtHold();
        startRefresh();
      } else if (holdRef.current && !busyRef.current) {
        // the finger interrupted the settle: finish it now
        holdRef.current = 0;
        if (y < 0) scrollListTo(scrollerRef.current, 0);
        clearTimer("settle");
        timers.current.settle = setTimeout(() => {
          timers.current.settle = null;
          setInsetNative(scrollerRef.current, 0);
          setHold(0);
        }, SETTLE_MS);
      }
    },
    [active, startRefresh, settleAtHold],
  );

  return {
    active,
    hold: active ? hold : 0,
    refreshing: active && busy,
    insetProps: active && hold ? { contentInset: { top: hold } } : null,
    pullY,
    onScroll,
    listener,
    track,
    setScroller,
    scrollerRef,
    onBeginDrag,
    onEndDrag,
    mode: active && busy ? "trace" : active && hold > 0 ? "full" : "idle",
  };
};

/**
 * The loader in the gap the pull opens above the first item. Drawn over the
 * list (sibling of the scroll view, under the floating header) and moved by
 * the NATIVE scroll offset — exactly with the content, on the UI thread —
 * so it always sits in the gap: never late, never over the posts.
 * `top` = where the content starts on screen at rest (the header height).
 */
export const PullRefreshSlot = ({ pull, top = 0, color = "#FFFFFF" }) => {
  // visible as soon as the gap is a few points tall, fully at 24pt
  const opacity = useMemo(
    () => pull.pullY.interpolate({ inputRange: [-24, -6], outputRange: [1, 0], extrapolate: "clamp" }),
    [pull.pullY],
  );
  // centred in the gap as it opens: loader top = top + (gap − 32) / 2 with
  // gap = −offset → 12 · 32 · 12 at the 56pt hold. Linear in the native
  // offset, so it runs on the UI thread with the content.
  const translateY = useMemo(
    () => pull.pullY.interpolate({ inputRange: [-1000, 1000], outputRange: [500 - 16, -500 - 16] }),
    [pull.pullY],
  );
  // Belt and braces for the first pull on a screen: one re-render right
  // after mount re-attaches the animated style to the (by now native)
  // offset. A style attached before the list's scroll event existed was
  // seen to sit still on the first pull until something re-rendered it.
  const [, reconnect] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => reconnect((n) => n + 1));
    return () => cancelAnimationFrame(id);
  }, [pull.pullY, pull.active]);
  if (!pull.active) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.slot, { top, opacity, transform: [{ translateY }] }]}
    >
      <PscLoader color={color} mode={pull.mode} />
    </Animated.View>
  );
};

export default PullRefreshSlot;

const styles = StyleSheet.create({
  slot: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 32,
    alignItems: "center",
    zIndex: 5,
  },
});
