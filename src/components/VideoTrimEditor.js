import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Dimensions, Easing, Image, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Reanimated, { runOnJS, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { createThumbnail } from "react-native-create-thumbnail";
import RNFS from "react-native-fs";
import Video from "react-native-video";

import fonts from "../assets/fonts";
import { COLORS } from "../utils/COLORS";
import CustomText from "./CustomText";

/**
 * The capture preview's trim tools — ONE implementation for the Story camera
 * (CameraScreen) and the Short camera (CreateShort), which carried two copies:
 *
 *  · useTrimPlayback(videoRef): loops the player inside the kept part and
 *    drives the top progress bar as ONE linear native-driver run to the end
 *    of the kept part (UI thread). The player's progress events only
 *    re-anchor it when it drifts (seek, loop, buffering). Before, every
 *    event (each 16 ms!) set the bar's width from JS AND a currentTime state
 *    that re-rendered the whole camera screen — the bar jumped / stopped and
 *    the shutter / trimmer lagged behind the busy JS thread.
 *  · <TrimProgressBar>: the bar (transform only).
 *  · <VideoTrimmer>: thumbnails + the two handles. The handles move on the
 *    UI thread (RNGH + Reanimated); only the trimmer's own time labels
 *    update while dragging, the screen hears the result on release.
 */

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const TRIMMER_WIDTH = SCREEN_WIDTH - 32;
const HANDLE_WIDTH = 10;
const THUMB_COUNT = 10;
const MIN_GAP = 50; // px between the handles
const THUMB_WIDTH = TRIMMER_WIDTH / THUMB_COUNT;

export const useTrimPlayback = (videoRef) => {
  const progress = useRef(new Animated.Value(0)).current;
  const rangeRef = useRef({ start: 0, end: 0 });
  const anchorRef = useRef(null); // { time, wall } of the running run

  const stop = useCallback(() => {
    anchorRef.current = null;
    progress.stopAnimation();
  }, [progress]);

  const runFrom = useCallback(
    (time) => {
      const { start, end } = rangeRef.current;
      const span = end - start;
      if (!(span > 0)) return;
      const t = Math.min(Math.max(time, start), end);
      progress.stopAnimation();
      progress.setValue((t - start) / span);
      anchorRef.current = { time: t, wall: Date.now() };
      Animated.timing(progress, {
        toValue: 1,
        duration: Math.max(0, (end - t) * 1000),
        easing: Easing.linear,
        useNativeDriver: true,
      }).start();
    },
    [progress],
  );

  const onLoad = useCallback(
    (duration) => {
      rangeRef.current = { start: 0, end: duration || 0 };
      anchorRef.current = null;
      progress.stopAnimation();
      progress.setValue(0);
    },
    [progress],
  );

  const onProgress = useCallback(
    (data) => {
      const t = data?.currentTime ?? 0;
      const { start, end } = rangeRef.current;
      if (!(end > start)) return;
      // loop inside the kept part (the player itself loops the whole clip)
      if (t >= end - 0.03 || t < start - 0.1) {
        anchorRef.current = null;
        progress.stopAnimation();
        progress.setValue(0);
        videoRef.current?.seek(start);
        return;
      }
      const a = anchorRef.current;
      const expected = a ? a.time + (Date.now() - a.wall) / 1000 : null;
      if (expected == null || Math.abs(expected - t) > 0.25) runFrom(t);
    },
    [progress, runFrom, videoRef],
  );

  const setRange = useCallback(
    (start, end) => {
      rangeRef.current = { start, end };
      anchorRef.current = null;
      progress.stopAnimation();
      progress.setValue(0);
    },
    [progress],
  );

  return { progress, onLoad, onProgress, setRange, stop, rangeRef };
};

export const TrimProgressBar = memo(({ progress, top }) => {
  const [width, setWidth] = useState(0);
  return (
    <View pointerEvents="none" style={[styles.progressBarContainer, { top }]}>
      <View
        style={styles.progressBarBackground}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          setWidth((prev) => (prev === w ? prev : w));
        }}
      >
        <Animated.View
          style={[
            styles.progressBarForeground,
            {
              width,
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-width, 0],
                    extrapolate: "clamp",
                  }),
                },
              ],
            },
          ]}
        />
      </View>
    </View>
  );
});
TrimProgressBar.displayName = "TrimProgressBar";

const formatTime = (secs) => {
  const v = Math.max(0, secs || 0);
  const m = Math.floor(v / 60);
  const s = v % 60;
  if (m > 0) return `${m}:${s.toFixed(1).padStart(4, "0")}`;
  return `${v.toFixed(1)}s`;
};

const moveToStablePath = async (uri) => {
  const dest = `${RNFS.CachesDirectoryPath}/video_${Date.now()}.mp4`;
  await RNFS.copyFile(uri.replace("file://", ""), dest);
  return `file://${dest}`;
};

/**
 * onScrubStart() — a handle is grabbed (pause the preview)
 * onScrub(time) — the frame under the moving handle (seek, throttled here)
 * onChange(start, end) — released: the kept part, in seconds
 *
 * Dec 11 (client, real iPhone: "dragging is jumping, not smooth"): the
 * handles were PanResponder + JS setValue on `left` / `width` — every move
 * went through the JS thread, which was also busy with the scrub seeks and
 * the label re-renders, so the handle trailed the finger in jumps. The drag
 * now runs on the UI thread (RNGH pan + Reanimated shared values, the
 * handles move by transform); JS only hears throttled seeks / labels.
 */
const RIGHT_MAX = TRIMMER_WIDTH - HANDLE_WIDTH;
const SEEK_EVERY_MS = 90;
const LABEL_EVERY_MS = 60;

// the three time labels re-render on their own (the strip stays still)
const TrimTimeRow = memo(({ setterRef, initialEnd }) => {
  const [labels, setLabels] = useState({ start: 0, end: initialEnd || 0 });
  useEffect(() => {
    setterRef.current = setLabels;
    return () => {
      if (setterRef.current === setLabels) setterRef.current = null;
    };
  }, [setterRef]);
  return (
    <View style={styles.timeRow}>
      <CustomText label={formatTime(labels.start)} color={COLORS.white} fontSize={12} fontFamily={fonts.medium} />
      <CustomText label={formatTime(labels.end - labels.start)} color={COLORS.white} fontSize={12} fontFamily={fonts.medium} />
      <CustomText label={formatTime(labels.end)} color={COLORS.white} fontSize={12} fontFamily={fonts.medium} />
    </View>
  );
});
TrimTimeRow.displayName = "TrimTimeRow";

export const VideoTrimmer = memo(({ uri, duration, bottom, onScrubStart, onScrub, onChange }) => {
  const [thumbnails, setThumbnails] = useState([]);
  const left = useSharedValue(0);
  const right = useSharedValue(RIGHT_MAX);
  const grabX = useSharedValue(0);
  const dur = useSharedValue(duration || 0);
  const lastSeekAt = useSharedValue(0);
  const lastLabelAt = useSharedValue(0);
  const labelSetter = useRef(null);

  // the gestures are built once: hand them the latest callbacks
  const cb = useRef({}).current;
  cb.onScrubStart = onScrubStart;
  cb.onScrub = onScrub;
  cb.onChange = onChange;

  useEffect(() => {
    dur.value = duration || 0;
  }, [duration, dur]);

  // a new clip: handles back to the full length
  useEffect(() => {
    left.value = 0;
    right.value = RIGHT_MAX;
    labelSetter.current?.({ start: 0, end: duration || 0 });
  }, [uri, duration, left, right]);

  // thumbnail strip
  useEffect(() => {
    if (!uri || !(duration > 0)) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const safeUri = await moveToStablePath(uri);
        const thumbs = [];
        for (let i = 0; i < THUMB_COUNT; i++) {
          try {
            const res = await createThumbnail({
              url: safeUri,
              timeStamp: Math.floor(((duration / THUMB_COUNT) * i) * 1000),
            });
            if (res?.path) thumbs.push(res.path);
          } catch (err) {
            // one missing frame keeps the others
          }
        }
        if (!cancelled) setThumbnails(thumbs);
      } catch (e) {
        if (!cancelled) setThumbnails([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uri, duration]);

  const jsScrubStart = useCallback(() => cb.onScrubStart?.(), [cb]);
  const jsScrub = useCallback((t) => cb.onScrub?.(t), [cb]);
  const jsLabels = useCallback((start, end) => labelSetter.current?.({ start, end }), []);
  const jsFinish = useCallback(
    (start, end) => {
      labelSetter.current?.({ start, end });
      cb.onChange?.(start, end);
    },
    [cb],
  );

  const makePan = useCallback(
    (side) =>
      Gesture.Pan()
        .minDistance(0)
        .shouldCancelWhenOutside(false)
        .hitSlop(
          side === "left"
            ? { top: 12, bottom: 12, left: 16, right: 12 }
            : { top: 12, bottom: 12, left: 12, right: 16 },
        )
        .onBegin(() => {
          "worklet";
          grabX.value = side === "left" ? left.value : right.value;
          lastSeekAt.value = 0;
          lastLabelAt.value = 0;
          runOnJS(jsScrubStart)();
        })
        .onUpdate((e) => {
          "worklet";
          const d = dur.value;
          let x = grabX.value + e.translationX;
          let t;
          if (side === "left") {
            x = Math.max(0, Math.min(x, right.value - MIN_GAP));
            left.value = x;
            t = (x / TRIMMER_WIDTH) * d;
          } else {
            x = Math.min(RIGHT_MAX, Math.max(x, left.value + MIN_GAP));
            right.value = x;
            t = ((x + HANDLE_WIDTH) / TRIMMER_WIDTH) * d;
          }
          const now = Date.now();
          if (now - lastSeekAt.value >= SEEK_EVERY_MS) {
            lastSeekAt.value = now;
            runOnJS(jsScrub)(t);
          }
          if (now - lastLabelAt.value >= LABEL_EVERY_MS) {
            lastLabelAt.value = now;
            runOnJS(jsLabels)(
              (left.value / TRIMMER_WIDTH) * d,
              ((right.value + HANDLE_WIDTH) / TRIMMER_WIDTH) * d,
            );
          }
        })
        .onFinalize(() => {
          "worklet";
          const d = dur.value;
          runOnJS(jsFinish)(
            (left.value / TRIMMER_WIDTH) * d,
            ((right.value + HANDLE_WIDTH) / TRIMMER_WIDTH) * d,
          );
        }),
    [dur, grabX, lastLabelAt, lastSeekAt, left, right, jsFinish, jsLabels, jsScrub, jsScrubStart],
  );
  const leftPan = useMemo(() => makePan("left"), [makePan]);
  const rightPan = useMemo(() => makePan("right"), [makePan]);

  const leftHandleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: left.value }],
  }));
  const rightHandleStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: right.value }],
  }));
  const dimLeftStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: left.value - TRIMMER_WIDTH }],
  }));
  const dimRightStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: right.value + HANDLE_WIDTH }],
  }));
  const borderStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: left.value }],
    width: right.value + HANDLE_WIDTH - left.value,
  }));

  return (
    <View style={[styles.trimmerContainer, { bottom }]}>
      <View style={styles.trimmerWrapper}>
        <View style={styles.trimmerTrack}>
          <View style={styles.thumbnailsContainer}>
            {thumbnails.length ? (
              thumbnails.map((item, i) => (
                <View key={i} style={[styles.thumb, { width: THUMB_WIDTH }]}>
                  <Image source={{ uri: item }} style={styles.thumbImage} resizeMode="cover" />
                </View>
              ))
            ) : (
              // first frame until the strip is ready
              <Video source={{ uri }} style={styles.timelineVideo} resizeMode="cover" paused muted />
            )}
            <Reanimated.View pointerEvents="none" style={[styles.dimOverlay, dimLeftStyle]} />
            <Reanimated.View pointerEvents="none" style={[styles.dimOverlay, dimRightStyle]} />
          </View>

          <Reanimated.View pointerEvents="none" style={[styles.selectedBorder, borderStyle]} />

          <GestureDetector gesture={leftPan}>
            <Reanimated.View style={[styles.handle, styles.handleLeft, leftHandleStyle]}>
              <View style={[styles.handleBar, { marginRight: 1.5 }]} />
            </Reanimated.View>
          </GestureDetector>
          <GestureDetector gesture={rightPan}>
            <Reanimated.View style={[styles.handle, styles.handleRight, rightHandleStyle]}>
              <View style={[styles.handleBar, { marginLeft: 1.5 }]} />
            </Reanimated.View>
          </GestureDetector>
        </View>
      </View>

      <TrimTimeRow setterRef={labelSetter} initialEnd={duration} />
    </View>
  );
});
VideoTrimmer.displayName = "VideoTrimmer";

const styles = StyleSheet.create({
  trimmerContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 15,
  },
  timeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginTop: 10,
  },
  trimmerWrapper: {
    paddingHorizontal: 16,
  },
  trimmerTrack: {
    height: 44,
    position: "relative",
  },
  thumbnailsContainer: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#333",
    flexDirection: "row",
  },
  thumb: {
    height: 60,
    overflow: "hidden",
    backgroundColor: "#222",
  },
  thumbImage: {
    width: THUMB_WIDTH,
    height: 60,
  },
  dimOverlay: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: TRIMMER_WIDTH,
    backgroundColor: "rgba(0,0,0,0.55)",
    zIndex: 2,
  },
  selectedBorder: {
    position: "absolute",
    left: 0,
    top: -4,
    bottom: -4,
    borderWidth: 3,
    borderColor: "#fff",
    borderRadius: 8,
    zIndex: 3,
  },
  handle: {
    position: "absolute",
    left: 0,
    top: -2,
    bottom: -2,
    width: HANDLE_WIDTH,
    backgroundColor: "#fff",
    zIndex: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  handleLeft: {
    borderTopLeftRadius: 8,
    borderBottomLeftRadius: 8,
  },
  handleRight: {
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
  },
  handleBar: {
    width: 2,
    height: 16,
    backgroundColor: COLORS.black,
    borderRadius: 2,
  },
  timelineVideo: {
    height: 60,
    width: "100%",
  },
  progressBarContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    paddingHorizontal: 10,
    paddingTop: 8,
    zIndex: 20,
  },
  progressBarBackground: {
    height: 4,
    borderRadius: 99,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    overflow: "hidden",
  },
  progressBarForeground: {
    height: "100%",
    backgroundColor: COLORS.white,
  },
});
