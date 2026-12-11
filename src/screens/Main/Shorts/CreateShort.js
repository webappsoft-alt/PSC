import PscSpinner from "../../../components/PscSpinner";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Pressable,
  Platform,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { openPicker } from "react-native-image-crop-picker";
import LinearGradient from "react-native-linear-gradient";
import Reanimated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  cancelAnimation,
  useAnimatedProps,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle } from "react-native-svg";
import Video from "react-native-video";
import { Camera, useCameraDevice } from "react-native-vision-camera";

import fonts from "../../../assets/fonts";
import { Images } from "../../../assets/images";
import Blur from "../../../components/Blur";
import GlassBackButton from "../../../components/GlassBackButton";
import CustomButton from "../../../components/CustomButton";
import CapturePreviewFooter, { CAPTURE_FOOTER_HEIGHT } from "../../../components/CapturePreviewFooter";
import RecordGestureArea from "../../../components/RecordGestureArea";
import RecordingAudioGuard from "../../../components/RecordingAudioGuard";
import { TrimProgressBar, VideoTrimmer, useTrimPlayback } from "../../../components/VideoTrimEditor";
import CustomText from "../../../components/CustomText";
import Icons from "../../../components/Icons";
import ImageFast from "../../../components/ImageFast";
import { useUpload } from "../../../contexts/UploadContext";
import { COLORS } from "../../../utils/COLORS";
import { ToastMessage } from "../../../utils/ToastMessage";
import { useIsForeground } from "../../../utils/UseIsForground";

const { height: screenHeight, width: screenWidth } = Dimensions.get("window");
const ReanimatedCamera = Reanimated.createAnimatedComponent(Camera);
// the shutter's slide-up zoom drives the camera zoom on the UI thread
Reanimated.addWhitelistedNativeProps({ zoom: true });

// ─── Constants for Camera Button ──────────────────────────────────────────────
const MAX_RECORDING_DURATION = 60000;
const BUTTON_SIZE = 80;
const RING_RADIUS = 46;
const RING_STROKE = 5;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const SVG_SIZE = (RING_RADIUS + RING_STROKE) * 2 + 4;

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);

// ─── Progress Ring ─────────────────────────────────────────────────────────────
const ProgressRing = ({ progress, visible }) => {
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: CIRCUMFERENCE * (1 - progress.value),
  }));

  if (!visible) return null;

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: SVG_SIZE,
        height: SVG_SIZE,
      }}
      pointerEvents="none"
    >
      <Svg
        width={SVG_SIZE}
        height={SVG_SIZE}
        viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
      >
        <Circle
          cx={SVG_SIZE / 2}
          cy={SVG_SIZE / 2}
          r={RING_RADIUS}
          stroke="rgba(255,255,255,0.25)"
          strokeWidth={RING_STROKE}
          fill="none"
        />

        <AnimatedCircle
          cx={SVG_SIZE / 2}
          cy={SVG_SIZE / 2}
          r={RING_RADIUS}
          stroke="#FF3B30"
          strokeWidth={RING_STROKE}
          fill="none"
          strokeDasharray={CIRCUMFERENCE}
          animatedProps={animatedProps}
          strokeLinecap="round"
          rotation="-90"
          origin={`${SVG_SIZE / 2}, ${SVG_SIZE / 2}`}
        />
      </Svg>
    </View>
  );
};

const CreateShort = () => {
  const navigation = useNavigation();
  const { startUpload, completeUpload, failUpload } = useUpload();
  const isFocused = useIsFocused();
  const isForeground = useIsForeground();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef(null);
  const videoRef = useRef(null);
  const recordingTimerRef = useRef(null);
  // recording state the gesture callbacks can trust (state is a render late)
  const recStateRef = useRef("idle"); // idle | recording | stopping
  const recStartedAtRef = useRef(0);

  const [cameraPosition, setCameraPosition] = useState("back");
  const [flash, setFlash] = useState("off");
  const [hasPermission, setHasPermission] = useState(null);
  const [isPermissionChecked, setIsPermissionChecked] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedVideo, setRecordedVideo] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [caption, setCaption] = useState("");
  const [isEditingCaption, setIsEditingCaption] = useState(false);
  const [videoDuration, setVideoDuration] = useState(null);

  // preview: loop inside the kept part + the top bar (VideoTrimEditor)
  const trim = useTrimPlayback(videoRef);
  const trimRangeRef = useRef({ start: 0, end: 0 });
  const [clipDuration, setClipDuration] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);

  // Reanimated shared values for camera button
  const progress = useSharedValue(0);
  const buttonScale = useSharedValue(1);
  const innerScale = useSharedValue(1);

  const device = useCameraDevice(cameraPosition);
  const isActive = isFocused && isForeground && !recordedVideo;

  // Hands-free (Figma Take-a-Video lock) + slide-up zoom
  const [locked, setLocked] = useState(false);
  const lockedRef = useRef(false);
  const setHandsFree = (on) => {
    lockedRef.current = on;
    setLocked(on);
  };
  const minZoom = device?.minZoom ?? 1;
  const neutralZoom = device?.neutralZoom ?? 1;
  const maxZoom = Math.min(device?.maxZoom ?? 1, 10);
  const zoom = useSharedValue(neutralZoom);
  useEffect(() => {
    zoom.value = neutralZoom;
  }, [neutralZoom, zoom]);
  const cameraZoomProps = useAnimatedProps(
    () => ({ zoom: Math.max(minZoom, Math.min(maxZoom, zoom.value)) }),
    [minZoom, maxZoom],
  );
  const onShutterStart = () => {
    // a tap on the shutter stops a hands-free recording
    if (recStateRef.current !== "idle") {
      if (lockedRef.current) stopRecording();
      return;
    }
    startRecording();
  };
  const onShutterZoom = (f) => {
    zoom.value = neutralZoom + f * (maxZoom - neutralZoom);
  };
  const onLockPress = () => {
    if (isUploading || recStateRef.current === "stopping") return;
    if (recStateRef.current === "recording") {
      // already locked: the lock button stops it
      if (lockedRef.current) stopRecording();
      else setHandsFree(true);
      return;
    }
    setHandsFree(true);
    startRecording();
  };

  // ── Animated styles for camera button ────────────────────────────────────
  const outerRingStyle = useAnimatedStyle(() => ({
    transform: [{ scale: buttonScale.value }],
  }));

  const innerDotStyle = useAnimatedStyle(() => ({
    transform: [{ scale: innerScale.value }],
    borderRadius: innerScale.value < 0.7 ? 8 : BUTTON_SIZE / 2,
  }));

  // Permissions
  const requestPermission = useCallback(async () => {
    try {
      const cameraPermission = await Camera.requestCameraPermission();
      const microphonePermission = await Camera.requestMicrophonePermission();
      const isGranted =
        cameraPermission === "granted" && microphonePermission === "granted";
      setHasPermission(isGranted);
      setIsPermissionChecked(true);
    } catch (error) {
      setHasPermission(false);
      setIsPermissionChecked(true);
    }
  }, []);

  useEffect(() => {
    requestPermission();
  }, [requestPermission]);

  // Intercept hardware back press when video preview is shown
  // so that sliding the trimmer doesn't accidentally trigger navigation back
  useEffect(() => {
    const unsubscribe = navigation.addListener("beforeRemove", (e) => {
      if (allowBackRef.current) return; // allow manual back

      e.preventDefault(); // block everything else
    });

    return unsubscribe;
  }, [navigation]);

  const allowBackRef = useRef(false);

  const handleClose = () => {
    allowBackRef.current = true;
    navigation.goBack();
  };

  // Video Recording Logic
  const finishRecordingUi = () => {
    recStateRef.current = "idle";
    setIsRecording(false);
    resetAnimations();
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  const startRecording = () => {
    if (!cameraRef.current || recStateRef.current !== "idle") return;
    recStateRef.current = "recording";
    recStartedAtRef.current = Date.now();
    setIsRecording(true);

    buttonScale.value = withSpring(1.18, { damping: 12 });
    innerScale.value = withSpring(0.58, { damping: 12 });
    progress.value = 0;
    progress.value = withTiming(1, {
      duration: MAX_RECORDING_DURATION,
      easing: Easing.linear,
    });

    // auto-stop at the limit (through the ref: the closure's state is stale
    // — the old `isRecording` check here never let it stop)
    recordingTimerRef.current = setTimeout(() => {
      stopRecordingRef.current?.();
    }, MAX_RECORDING_DURATION);

    try {
      cameraRef.current.startRecording({
        flash: flash === "on" ? "on" : "off",
        onRecordingFinished: (video) => {
          const videoPath = video.path.startsWith("file://")
            ? video.path
            : `file://${video.path}`;
          setRecordedVideo(videoPath.replace("file://file://", "file://"));
          const duration = video?.duration || 60;
          setVideoDuration(duration.toFixed(2));
          finishRecordingUi();
        },
        onRecordingError: (error) => {
          console.error("Recording error:", error);
          ToastMessage("Failed to record video", "error");
          finishRecordingUi();
        },
      });
    } catch (error) {
      console.error("Error starting recording:", error);
      ToastMessage("Failed to start recording", "error");
      finishRecordingUi();
    }
  };

  // A very short hold called stop before the camera had really started: it
  // threw, the UI went back to idle and the recording kept running — the
  // "stuck" shutter. The stop now waits for a minimum length and retries.
  const stopRecording = () => {
    if (!cameraRef.current || recStateRef.current !== "recording") return;
    recStateRef.current = "stopping";
    // the button eases back at once; the file arrives in onRecordingFinished
    resetAnimations();
    const wait = Math.max(0, 600 - (Date.now() - recStartedAtRef.current));
    const attempt = async (left) => {
      try {
        await cameraRef.current?.stopRecording();
      } catch (error) {
        if (left > 0) setTimeout(() => attempt(left - 1), 300);
        else {
          console.error("Error stopping recording:", error);
          finishRecordingUi();
        }
      }
    };
    setTimeout(() => attempt(3), wait);
  };
  const stopRecordingRef = useRef(null);
  stopRecordingRef.current = stopRecording;

  const resetAnimations = useCallback(() => {
    lockedRef.current = false;
    setLocked(false);
    zoom.value = withTiming(neutralZoom, { duration: 200 });
    cancelAnimation(progress);
    progress.value = withTiming(0, {
      duration: 250,
      easing: Easing.out(Easing.ease),
    });
    buttonScale.value = withSpring(1, { damping: 14 });
    innerScale.value = withSpring(1, { damping: 14 });
  }, [buttonScale, innerScale, progress, zoom, neutralZoom]);

  const handleGalleryPicker = async () => {
    try {
      const result = await openPicker({
        mediaType: "video",
      });
      if (result) {
        setRecordedVideo(result.path);
      }
    } catch (error) {
      console.log("Gallery error", error);
    }
  };

  const handleRetake = () => {
    setRecordedVideo(null);
    setCaption("");
    setIsEditingCaption(false);
    setVideoDuration(null);
    setClipDuration(0);
    setIsScrubbing(false);
    trimRangeRef.current = { start: 0, end: 0 };
    trim.onLoad(0);
  };

  // const handleClose = () => {
  //   navigation.goBack();
  // };

  const onLoad = (data) => {
    const dur = data?.duration || 0;
    if (!videoDuration) setVideoDuration(dur.toFixed(2));
    trimRangeRef.current = { start: 0, end: dur };
    trim.onLoad(dur);
    setClipDuration(dur);
  };

  // trimmer: pause while a handle is held, show the frame under it, then
  // loop the kept part
  const onTrimStart = useCallback(() => {
    trim.stop();
    setIsScrubbing(true);
  }, [trim]);
  // scrub seeks may land on the nearest keyframe (0.1 s): exact seeks made
  // the player decode frame by frame on every move; the release seek is exact
  const onTrimScrub = useCallback((t) => videoRef.current?.seek(t, 0.1), []);
  const onTrimChange = useCallback(
    (start, end) => {
      trimRangeRef.current = { start, end };
      trim.setRange(start, end);
      setIsScrubbing(false);
      // after the player has left the scrub seeks (a seek sent while the
      // last scrub seek was still running was dropped: the clip carried on
      // from the end frame instead of the start of the kept part)
      setTimeout(() => videoRef.current?.seek(start), 120);
    },
    [trim],
  );

  // while recording or on the preview (trimmer) a horizontal drag stays on
  // this screen: no iOS swipe-back
  const holdsScreen = isRecording || !!recordedVideo;
  useEffect(() => {
    navigation.setOptions?.({ gestureEnabled: !holdsScreen });
  }, [holdsScreen, navigation]);

  const handlePost = () => {
    if (!recordedVideo) return;
    const { start, end } = trimRangeRef.current;
    const trimmedDuration = Math.max(0, end - start);

    navigation.navigate("PublishShort", {
      videoUri: recordedVideo,
      duration: trimmedDuration.toFixed(2),
      startTime: start,
      endTime: end,
    });
  };

  if (!isPermissionChecked)
    return (
      <View style={styles.container}>
        <PscSpinner color={COLORS.buttonColor} />
      </View>
    );

  if (recordedVideo) {
    return (
      <View style={styles.container}>
        <StatusBar
          barStyle="light-content"
          translucent
          backgroundColor="transparent"
        />
        <RecordingAudioGuard />
        <Video
          ref={videoRef}
          source={{ uri: recordedVideo }}
          style={styles.preview}
          resizeMode="cover"
          repeat
          onLoad={onLoad}
          onProgress={trim.onProgress}
          paused={!isFocused || isScrubbing}
          progressUpdateInterval={50}
        />

        <LinearGradient
          colors={["rgba(18, 18, 18, 0)", "rgba(18, 18, 18, 1)"]}
          style={styles.bottomGradientSuccess}
          pointerEvents="none"
        />

        {/* Progress bar at the top */}
        <TrimProgressBar progress={trim.progress} top={insets.top} />

        {/* Video Timeline Trimmer */}
        <VideoTrimmer
          uri={recordedVideo}
          duration={clipDuration}
          bottom={insets.bottom + CAPTURE_FOOTER_HEIGHT + 16}
          onScrubStart={onTrimStart}
          onScrub={onTrimScrub}
          onChange={onTrimChange}
        />

        {/* PSC footer: more options (Retake / Delete) · Continue */}
        <CapturePreviewFooter
          bottom={insets.bottom}
          onContinue={handlePost}
          onRetake={handleRetake}
          onDelete={handleClose}
          loading={isUploading}
          disabled={isUploading}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        translucent
        backgroundColor="transparent"
      />
      {/* the microphone stays in the recording (see RecordingAudioGuard) */}
      <RecordingAudioGuard />
      {device && (
        <ReanimatedCamera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={isActive}
          video={true}
          audio={true}
          orientation="portrait"
          animatedProps={cameraZoomProps}
        />
      )}

      <LinearGradient
        colors={["rgba(0,0,0,0.6)", "transparent"]}
        style={styles.topGradient}
      />
      <LinearGradient
        colors={["transparent", "rgba(0,0,0,0.6)"]}
        style={styles.bottomGradient}
      />

      {/* Top Controls */}
      <View style={[styles.topControls, { top: insets.top + 10 }]}>
        <GlassBackButton
          onPress={handleClose}
          disabled={isRecording || isUploading}
          fill="rgba(0,0,0,0.3)"
          iconSize={22}
        />

        <TouchableOpacity
          style={styles.iconBtn}
          onPress={() => setFlash((f) => (f === "off" ? "on" : "off"))}
          disabled={isRecording || isUploading}
        >
          <Blur />
          <Icons
            family="MaterialIcons"
            name={flash === "off" ? "flash-off" : "flash-on"}
            size={20}
            color="white"
          />
        </TouchableOpacity>
      </View>

      {/* Bottom Controls */}
      <View style={styles.bottomControls}>
        <TouchableOpacity
          style={[
            styles.galleryBtn,
            {
              borderRadius: 24,
              overflow: "hidden",
            },
          ]}
          onPress={handleGalleryPicker}
          disabled={isRecording || isUploading}
        >
          <Blur />
          <Image source={Images.gallery} style={styles.navIcon} />
        </TouchableOpacity>

        <View>
        <Reanimated.View style={[styles.buttonWrapper, outerRingStyle]}>
          <ProgressRing progress={progress} visible={isRecording} />

          {/* hold = record · slide up = zoom · slide left = hands-free */}
          <RecordGestureArea
            style={styles.pressable}
            disabled={isUploading}
            onStart={onShutterStart}
            onStop={stopRecording}
            onZoom={onShutterZoom}
            onLock={() => setHandsFree(true)}
            isLocked={() => lockedRef.current}
          >
            <View style={styles.outerRing}>
              <Reanimated.View style={[styles.innerDot, innerDotStyle]} />
            </View>
          </RecordGestureArea>
        </Reanimated.View>
          {/* Figma Take-a-Video lock (32, 8 left of the shutter): glass
              idle, white + #121212 lock while hands-free */}
          <View style={styles.lockSlot}>
            <GlassBackButton
              size={32}
              icon="lock"
              iconFamily="MaterialSymbolsRoundedFilled"
              iconSize={16}
              fullOpacity
              fill={locked ? COLORS.white : undefined}
              color={locked ? "#121212" : COLORS.white}
              onPress={onLockPress}
              disabled={isUploading}
              accessibilityLabel={locked ? "Stop hands-free recording" : "Hands-free recording"}
            />
          </View>
        </View>

        <TouchableOpacity
          style={styles.galleryBtn}
          onPress={() =>
            setCameraPosition((p) => (p === "back" ? "front" : "back"))
          }
          disabled={isRecording || isUploading}
        >
          <Blur />
          <Image source={Images.CameraFlip} style={styles.navIcon} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default CreateShort;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
    justifyContent: "center",
    alignItems: "center",
  },
  preview: {
    width: "100%",
    height: "100%",
  },
  topGradient: {
    position: "absolute",
    top: 0,
    width: "100%",
    height: 120,
  },
  bottomGradient: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    height: 150,
  },
  topControls: {
    position: "absolute",
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    zIndex: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  navIcon: {
    width: 22,
    height: 22,
    tintColor: "#FFF",
  },
  bottomControls: {
    position: "absolute",
    bottom: 50,
    flexDirection: "row",
    alignItems: "center",
    width: "100%",
    justifyContent: "space-evenly",
    zIndex: 10,
  },
  captureButton: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: "#FFF",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.2)",
    overflow: "hidden",
  },
  recordingButton: {
    borderColor: "#FF0000",
  },
  captureInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#FFF",
  },
  recordingInner: {
    width: 30,
    height: 30,
    borderRadius: 4,
    backgroundColor: "#FF0000",
  },
  galleryBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.3)",
  },
  previewControls: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 15,
    width: "100%",
    zIndex: 20,
  },
  previewButtonIcon: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: COLORS.white,
    borderRadius: 99,
    height: 52,
    width: 52,
    overflow: "hidden",
  },
  previewButtonInner: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
    borderRadius: 99,
    height: 44,
    width: 44,
    overflow: "hidden",
  },
  bottomGradientSuccess: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 200,
    zIndex: 1,
  },
  captionOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "center",
    alignItems: "center",
    // paddingHorizontal: 40,
  },
  captionInput: {
    color: "#FFF",
    fontSize: 24,
    fontFamily: fonts.medium,
    textAlign: "center",
    width: "100%",
  },
  captionText: {
    textShadowColor: "rgba(0, 0, 0, 0.75)",
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 10,
  },
  editCaptionContainer: {
    flex: 1,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 99,
  },
  closeCaptionBtn: {
    position: "absolute",
    left: 20,
    zIndex: 100,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  timelineVideo: {
    height: 60,
    width: "100%",
  },
  buttonWrapper: {
    width: SVG_SIZE,
    height: SVG_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  // lock 32, 8 to the left of the shutter, vertically centred on it
  lockSlot: {
    position: "absolute",
    left: (SVG_SIZE - BUTTON_SIZE) / 2 - 8 - 32,
    top: (SVG_SIZE - 32) / 2,
  },
  pressable: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  outerRing: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    borderWidth: 3,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  innerDot: {
    width: BUTTON_SIZE - 18,
    height: BUTTON_SIZE - 18,
    backgroundColor: "#fff",
    borderRadius: (BUTTON_SIZE - 18) / 2,
  },
});
