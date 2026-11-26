import { Animated, Easing } from "react-native";

/**
 * Bottom nav + floating "+" on the Home feed — driven by the feed's native
 * scroll offset, not by JS state (client: "it should be instant, not after
 * 3 seconds"). The bar follows the finger: it slides away while scrolling
 * down and comes back the moment the scroll reverses, entirely on the UI
 * thread, so a busy JS thread can never delay it.
 *
 * Module singletons so the tab bar (TabStack), the radio mini player
 * (PlayerCard, mounted outside the provider) and the Home feed share them.
 */

// feed contentOffset.y — the Home list's native Animated.event writes it
export const FEED_SCROLL_Y = new Animated.Value(0);

// scroll distance over which the bar fully hides / shows
// ≈ the bar's own travel (container ~100pt + shadow), so the bar moves at
// about the finger's speed (Safari toolbar) instead of popping in/out
export const NAV_HIDE_DISTANCE = 100;

// offset the hide is measured from — reset (setValue) when the feed is
// (re)focused so the bar always comes back on a fresh entry
const HOME_HIDE_BASE = new Animated.Value(0);

// 1 while the Home feed page is the one on screen, else 0: the other pager
// pages hide the bar with their own state, the feed's value must not leak
export const HOME_HIDE_GATE = new Animated.Value(1);

// 0 at the very top of the feed → 1 once scrolled past NAV_HIDE_DISTANCE.
// The diffClamp alone keeps whatever state it accumulated (a stale native
// node, an iOS bounce, a momentum that ended near the top), which left the
// bar half cut-off and the "+" shrunk while the feed rested at the top
// (device recording, Nov 26). At the top the bar is now always fully shown.
const TOP_RAMP = FEED_SCROLL_Y.interpolate({
  inputRange: [0, NAV_HIDE_DISTANCE],
  outputRange: [0, 1],
  extrapolate: "clamp",
});

/** 0 = bar shown … 1 = bar fully hidden (Home feed only, gated) */
export const HOME_NAV_HIDE = Animated.multiply(
  Animated.diffClamp(
    Animated.subtract(FEED_SCROLL_Y, HOME_HIDE_BASE),
    0,
    NAV_HIDE_DISTANCE,
  ).interpolate({
    inputRange: [0, NAV_HIDE_DISTANCE],
    outputRange: [0, 1],
    extrapolate: "clamp",
  }),
  Animated.multiply(HOME_HIDE_GATE, TOP_RAMP),
);

// JS mirror of the native diffClamp (0..NAV_HIDE_DISTANCE) — only used to
// decide how far to snap when a scroll ends; the bar itself never waits on it
let baseJs = 0;
let hideJs = 0; // current hidden amount, 0..NAV_HIDE_DISTANCE
let prevValueJs = null;
let lastOffsetJs = 0;
let gateOn = true;

/** feed the offset of every scroll event (JS listener) */
export const trackHomeNavScroll = (offset) => {
  const y = Number(offset) || 0;
  lastOffsetJs = y;
  const value = y - baseJs;
  if (prevValueJs == null) prevValueJs = value;
  hideJs = Math.min(NAV_HIDE_DISTANCE, Math.max(0, hideJs + (value - prevValueJs)));
  prevValueJs = value;
};

/** Show the bar again from the feed's current offset (focus, top, refresh). */
export const resetHomeNavHide = (currentOffset = 0) => {
  // moving the base to the current offset drops the clamped delta to 0
  baseJs = Math.max(0, Number(currentOffset) || 0) + NAV_HIDE_DISTANCE;
  hideJs = 0;
  prevValueJs = (Number(currentOffset) || 0) - baseJs;
  HOME_HIDE_BASE.setValue(baseJs);
};

/**
 * The bar follows the finger, so a scroll that stops half-way left it (and
 * the floating "+", which scales with it) half hidden — a tiny "+" and a
 * cut-off bar (client screenshot). When a scroll ends, finish the motion:
 * hidden if more than half hidden, shown otherwise; always shown near the
 * top. Runs natively (the base value is moved, the clamp follows).
 */
export const snapHomeNavHide = () => {
  if (!gateOn) return;
  // near the top the bar must end fully shown, even if the clamp says
  // "fully hidden" (the top ramp would otherwise leave it part-way)
  const nearTop = lastOffsetJs <= NAV_HIDE_DISTANCE;
  if (hideJs <= 0.5) return;
  if (!nearTop && hideJs >= NAV_HIDE_DISTANCE - 0.5) return;
  const toHide = !nearTop && hideJs >= NAV_HIDE_DISTANCE / 2;
  // base +d lowers the clamped delta by d (bar shows); base −d raises it
  const delta = toHide ? -(NAV_HIDE_DISTANCE - hideJs) : hideJs;
  const from = baseJs;
  baseJs += delta;
  prevValueJs = lastOffsetJs - baseJs;
  hideJs = toHide ? NAV_HIDE_DISTANCE : 0;
  HOME_HIDE_BASE.setValue(from);
  Animated.timing(HOME_HIDE_BASE, {
    toValue: baseJs,
    duration: 260,
    easing: Easing.out(Easing.cubic),
    useNativeDriver: true,
  }).start();
};

export const setHomeNavGate = (on) => {
  gateOn = !!on;
  HOME_HIDE_GATE.setValue(on ? 1 : 0);
};

/**
 * Combine a JS-state 0..1 "hidden" value with the native feed one and clamp,
 * so either source can hide the bar and neither can push it past hidden.
 */
export const combineNavHide = (stateHide01) =>
  Animated.add(stateHide01, HOME_NAV_HIDE).interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
