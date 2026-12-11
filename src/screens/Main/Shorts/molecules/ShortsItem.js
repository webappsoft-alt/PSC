import PscSpinner from "../../../../components/PscSpinner";
import React, { memo, useRef, useEffect, useState, useCallback } from "react";
import {
  View,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  StyleSheet,
  Image,
  Dimensions,
  PanResponder,
  Easing,
} from "react-native";
import Video from "react-native-video";
import LinearGradient from "react-native-linear-gradient";
import ImageFast from "../../../../components/ImageFast";
import CustomText from "../../../../components/CustomText";
import { GlassSurface } from "../../../../components/GlassBackButton";
import FigmaIcon from "../../../../components/FigmaIcon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Images } from "../../../../assets/images";
import fonts from "../../../../assets/fonts";
import { COLORS } from "../../../../utils/COLORS";
import { ToastMessage } from "../../../../utils/ToastMessage";
import LeftBottomOverlay from "./LeftBottomOverlay";
import RightBottomOverlay from "./RightBottomOverlay";

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get("window");

const ShortsItem = ({
  item,
  index,
  currentIndex,
  activeFocus,
  navigation,
  onCommentPress,
  onSharePress,
  localCommentCount,
  insetsBottom,
  overlayAnim,
  overlayVisible,
  toggleOverlay,
}) => {
  const isCurrentVideo = index === currentIndex;
  const insets = useSafeAreaInsets();
  // Figma footer "Frame 48097590": pad 12 / 12 / 34 (home indicator) / 12,
  // input 48 · 8 · progress row 24
  const footerHeight = 12 + 48 + 8 + 24 + Math.max(insetsBottom || 0, 12);
  const itemId = item._id || item.id;
  const videoUri = item.video || item.uri;
  const shouldPause = !isCurrentVideo || !activeFocus;

  const [isLoading, setIsLoading] = useState(false);
  const [isRepeatEnabled, setIsRepeatEnabled] = useState(true);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const isScrubbingRef = useRef(false);

  const videoRef = useRef(null);
  // 0..100 progress, driven on the native thread (transforms only) so the
  // 10 updates/s while a short plays never touch the JS/Fabric commit path.
  const progressAnim = useRef(new Animated.Value(0)).current;
  const scrubberWidthRef = useRef(0);
  const [scrubberWidth, setScrubberWidth] = useState(0);
  const durationRef = useRef(0);

  // ── progress bar ──────────────────────────────────────────────────────
  // One linear native-driver run from the current position to the end of
  // the clip (UI thread, 60/120 fps). The player's progress events only
  // re-anchor it when it drifts (seek, loop, buffering, pause) — before,
  // every event restarted a 100 ms tween from JS, so any JS hiccup made the
  // bar stop and jump.
  const anchorRef = useRef(null); // { time, wall } of the running run

  const stopProgressRun = useCallback(() => {
    anchorRef.current = null;
    progressAnim.stopAnimation();
  }, [progressAnim]);

  const setProgress = useCallback(
    (progress) => {
      anchorRef.current = null;
      progressAnim.stopAnimation();
      progressAnim.setValue(progress);
    },
    [progressAnim],
  );

  const runProgressFrom = useCallback(
    (time) => {
      const d = durationRef.current;
      if (!(d > 0)) return;
      const t = Math.min(Math.max(time, 0), d);
      progressAnim.stopAnimation();
      progressAnim.setValue((t / d) * 100);
      anchorRef.current = { time: t, wall: Date.now() };
      Animated.timing(progressAnim, {
        toValue: 100,
        duration: Math.max(0, (d - t) * 1000),
        easing: Easing.linear,
        useNativeDriver: true,
      }).start();
    },
    [progressAnim],
  );

  const handleProgress = useCallback(
    (data) => {
      if (isScrubbingRef.current || !(durationRef.current > 0)) return;
      const now = data?.currentTime || 0;
      const a = anchorRef.current;
      const expected = a ? a.time + (Date.now() - a.wall) / 1000 : null;
      // re-anchor only when the run is off by more than a few frames
      if (expected == null || Math.abs(expected - now) > 0.25) {
        runProgressFrom(now);
      }
    },
    [runProgressFrom],
  );

  const handleLoad = useCallback((data) => {
    setIsLoading(false);
    const d = typeof data?.duration === "number" ? data.duration : 0;
    if (d > 0) {
      durationRef.current = d;
    }
  }, []);

  const handleLoadStart = useCallback(() => {
    setIsLoading(true);
  }, []);

  const handleToggleRepeat = useCallback(() => {
    setIsRepeatEnabled((prev) => !prev);
  }, []);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        isScrubbingRef.current = true;
        setIsScrubbing(true);
        if (scrubberWidthRef.current > 0 && durationRef.current > 0) {
          const touchX = evt.nativeEvent.locationX;
          const clampedX = Math.max(
            0,
            Math.min(touchX, scrubberWidthRef.current),
          );
          const progress = (clampedX / scrubberWidthRef.current) * 100;
          setProgress(progress);
        }
      },
      onPanResponderMove: (evt) => {
        if (scrubberWidthRef.current > 0 && durationRef.current > 0) {
          const touchX = evt.nativeEvent.locationX;
          const clampedX = Math.max(
            0,
            Math.min(touchX, scrubberWidthRef.current),
          );
          const progress = (clampedX / scrubberWidthRef.current) * 100;
          const seekTime =
            (clampedX / scrubberWidthRef.current) * durationRef.current;
          setProgress(progress);
          if (videoRef.current) {
            videoRef.current.seek(seekTime);
          }
        }
      },
      onPanResponderRelease: (evt) => {
        if (scrubberWidthRef.current > 0 && durationRef.current > 0) {
          const touchX = evt.nativeEvent.locationX;
          const clampedX = Math.max(
            0,
            Math.min(touchX, scrubberWidthRef.current),
          );
          const seekTime =
            (clampedX / scrubberWidthRef.current) * durationRef.current;
          if (videoRef.current) {
            videoRef.current.seek(seekTime);
          }
          // carry on from the released spot
          if (!shouldPauseRef.current) runProgressFromRef.current(seekTime);
        }
        isScrubbingRef.current = false;
        setIsScrubbing(false);
      },
      onPanResponderTerminate: () => {
        isScrubbingRef.current = false;
        setIsScrubbing(false);
      },
    }),
  ).current;

  // the pan responder is created once: give it the latest values
  const shouldPauseRef = useRef(shouldPause);
  shouldPauseRef.current = shouldPause;
  const runProgressFromRef = useRef(runProgressFrom);
  runProgressFromRef.current = runProgressFrom;

  // Reset progress when index changes
  useEffect(() => {
    if (isCurrentVideo) {
      setProgress(0);
    }
  }, [isCurrentVideo, setProgress]);

  // paused (page left, other short, app sheet…): freeze the bar where it
  // is; the next progress event re-anchors it when playback resumes
  useEffect(() => {
    if (shouldPause) stopProgressRun();
  }, [shouldPause, stopProgressRun]);

  return (
    <View style={styles.videoContainer}>
      <TouchableOpacity
        activeOpacity={1}
        onPress={toggleOverlay}
        style={styles.videoTouchable}
      >
        <Video
          ref={videoRef}
          source={{ uri: videoUri }}
          style={styles.video}
          resizeMode={item?.size == "16:9 ratio" ? "cover" : "contain"}
          repeat={isRepeatEnabled}
          paused={shouldPause}
          onLoadStart={handleLoadStart}
          onLoad={handleLoad}
          onProgress={handleProgress}
          onBuffer={({ isBuffering }) => {
            if (isBuffering) stopProgressRun();
          }}
          onEnd={() => {
            if (!isRepeatEnabled) setProgress(100);
          }}
          progressUpdateInterval={250} // only re-anchors the native progress run
          onError={(error) => {
            console.error("Video Error:", error);
            setIsLoading(false);
          }}
          playInBackground={false}
          playWhenInactive={false}
          ignoreSilentSwitch="obey"
          bufferConfig={{
            minBufferMs: 2500,
            maxBufferMs: 10000,
            bufferForPlaybackMs: 1000,
            bufferForPlaybackAfterRebufferMs: 1500,
          }}
          poster={item.thumbnail}
          posterResizeMode="cover"
          shutterColor="transparent"
        />
      </TouchableOpacity>

      {/* ── Username tag (top-right) ── */}
      <Animated.View
        style={[
          styles.usernameTag,
          // Figma: 15 under the chips row (chips end at 136, tag at 151).
          // The app's Feed/Shorts header (location row + title row + chips)
          // ends 120 under the status bar → tag at inset + 135.
          { top: insets.top + 135, opacity: overlayAnim },
        ]}
        pointerEvents={overlayVisible ? "auto" : "none"}
      >
        <ImageFast
          source={Images.linked}
          style={styles.linkedIcon}
          onPress={() => navigation.navigate("SearchScreen")}
        />
        <CustomText
          label={item?.author?.username || ""}
          fontSize={12}
          letterSpacing={-0.06}
          color={COLORS.white}
          fontFamily={fonts.medium}
          onPress={() =>
            navigation.navigate("UserProfile", {
              userId: item?.author?._id,
            })
          }
        />
      </Animated.View>

      {/* ── Overlays ── */}
      {/* full-size box: the overlays are absolute, and in a zero-height
          wrapper (as before) iOS never hit-tested them — the comment /
          heart / repost / share buttons and Follow did nothing */}
      <Animated.View
        style={[StyleSheet.absoluteFill, { opacity: overlayAnim }]}
        pointerEvents={overlayVisible ? "box-none" : "none"}
      >
        <LeftBottomOverlay item={item} bottomOffset={footerHeight} />
        <RightBottomOverlay
          item={item}
          bottomOffset={footerHeight}
          onCommentPress={onCommentPress}
          localCommentCount={localCommentCount}
          onSharePress={onSharePress}
          onVoteUpdate={() => {}}
        />
      </Animated.View>

      <LinearGradient
        colors={["rgba(18, 18, 18, 1)", "rgba(18, 18, 18, 0)"]}
        style={styles.topGradient}
        pointerEvents="none"
      />

      <LinearGradient
        colors={["rgba(60, 61, 55, 0)", "rgba(18, 18, 18, 1)"]}
        style={styles.bottomGradient}
        pointerEvents="none"
      />

      {/* ── Footer (Figma "Frame 48097590") ── */}
      <Animated.View
        style={[
          styles.inPutContainer,
          { paddingBottom: Math.max(insetsBottom || 0, 12) },
          { opacity: overlayAnim },
        ]}
        pointerEvents={overlayVisible ? "auto" : "none"}
      >
        {/* input 48: glass (frost + white 4% + glass edge, the app's one
            glass surface), r100, pad L16 R12, gap 8 — "Type message"
            Medium 16 / −1% @48% · send 22 @48% */}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={
            // the author turned comments off: nothing to type into (the
            // comment button still opens the comments to read)
            item?.privacy?.comment === false
              ? () => ToastMessage("User has disabled comment on this post", "error")
              : onCommentPress
          }
          style={styles.commentInputPlaceholder}
        >
          <GlassSurface fill="rgba(255, 255, 255, 0.04)" />
          <CustomText
            label={"Type message"}
            fontFamily={fonts.medium}
            fontSize={16}
            letterSpacing={-0.16}
            color={COLORS.gray48}
            containerStyle={{ flex: 1 }}
          />
          <FigmaIcon name="send" size={22} color={COLORS.gray48} />
        </TouchableOpacity>
        <View style={styles.rowOnly}>
          <TouchableOpacity onPress={handleToggleRepeat} hitSlop={8}>
            <FigmaIcon
              name="replay"
              size={24}
              color={COLORS.white}
              style={{ opacity: isRepeatEnabled ? 1 : 0.48 }}
            />
          </TouchableOpacity>

          {/* Custom Video Scrubber */}
          <View
            style={styles.scrubberContainer}
            onLayout={(e) => {
              const w = e.nativeEvent.layout.width;
              scrubberWidthRef.current = w;
              setScrubberWidth((prev) => (prev === w ? prev : w));
            }}
          >
            <View
              style={[
                styles.scrubberTrack,
                isScrubbing && styles.scrubberTrackScrubbing,
              ]}
            >
              <View
                style={[
                  styles.scrubberProgressClip,
                  isScrubbing && styles.scrubberProgressScrubbing,
                ]}
              >
                <Animated.View
                  style={[
                    styles.scrubberProgress,
                    isScrubbing && styles.scrubberProgressScrubbing,
                    {
                      width: scrubberWidth,
                      transform: [
                        {
                          translateX: progressAnim.interpolate({
                            inputRange: [0, 100],
                            outputRange: [-scrubberWidth, 0],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </View>
              <View pointerEvents="none" style={styles.scrubberThumbLayer}>
                <Animated.View
                  style={[
                    styles.scrubberThumb,
                    isScrubbing && styles.scrubberThumbVisible,
                    {
                      transform: [
                        {
                          translateX: progressAnim.interpolate({
                            inputRange: [0, 100],
                            outputRange: [0, scrubberWidth],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </View>
            </View>
            {/* the whole 24-tall row takes the drag (the old area hung
                outside the 4pt track, where iOS did not hit-test it) */}
            <View
              style={styles.scrubberTouchArea}
              hitSlop={{ top: 8, bottom: 8 }}
              {...panResponder.panHandlers}
            />
          </View>
        </View>
      </Animated.View>

      {isLoading && isCurrentVideo && (
        <View style={styles.loaderContainer}>
          <PscSpinner size="large" color={COLORS.white} />
        </View>
      )}
    </View>
  );
};

const areEqual = (prevProps, nextProps) => {
  return (
    prevProps.item?._id === nextProps.item?._id &&
    // only the item leaving / entering the "current" slot needs a re-render
    // when the user swipes; the other mounted shorts stay as they are
    prevProps.index === nextProps.index &&
    (prevProps.index === prevProps.currentIndex) ===
      (nextProps.index === nextProps.currentIndex) &&
    prevProps.activeFocus === nextProps.activeFocus &&
    prevProps.localCommentCount === nextProps.localCommentCount &&
    prevProps.overlayVisible === nextProps.overlayVisible &&
    prevProps.overlayAnim === nextProps.overlayAnim
  );
};

export default memo(ShortsItem, areEqual);

const styles = StyleSheet.create({
  videoContainer: {
    height: SCREEN_HEIGHT,
    width: SCREEN_WIDTH,
    backgroundColor: COLORS.black,
    position: "relative",
  },
  videoTouchable: {
    flex: 1,
  },
  video: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  usernameTag: {
    gap: 4,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-end",
    marginRight: 12,
    position: "absolute",
    zIndex: 100,
    right: 0,
  },
  linkedIcon: {
    height: 16,
    width: 16,
  },
  topGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 140,
    zIndex: 1,
  },
  bottomGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 150,
    zIndex: 1,
  },
  inPutContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    paddingHorizontal: 12,
    gap: 8,
    zIndex: 999,
  },
  commentInputPlaceholder: {
    height: 48,
    borderRadius: 100,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 16,
    paddingRight: 12,
    overflow: "hidden",
  },
  rowOnly: {
    height: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  reloadIcon: {
    height: 24,
    width: 24,
  },
  scrubberContainer: {
    flex: 1,
    justifyContent: "center",
    height: 24,
  },
  scrubberTrack: {
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: 2,
    position: "relative",
    overflow: "visible",
  },
  scrubberTrackScrubbing: {
    height: 8,
    borderRadius: 4,
  },
  scrubberProgressClip: {
    height: 4,
    borderRadius: 2,
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    overflow: "hidden",
  },
  scrubberProgress: {
    height: 4,
    backgroundColor: COLORS.white,
    borderRadius: 2,
    position: "absolute",
    left: 0,
    top: 0,
  },
  scrubberProgressScrubbing: {
    height: 8,
    borderRadius: 4,
  },
  scrubberTouchArea: {
    ...StyleSheet.absoluteFillObject,
  },
  scrubberThumbLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  scrubberThumb: {
    width: 0,
    height: 0,
    borderRadius: 6,
    backgroundColor: COLORS.white,
    position: "absolute",
    left: 0,
    top: "50%",
    marginTop: -6,
    marginLeft: -6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 5,
  },
  scrubberThumbVisible: {
    width: 12,
    height: 12,
  },
  loaderContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 999,
  },
});
