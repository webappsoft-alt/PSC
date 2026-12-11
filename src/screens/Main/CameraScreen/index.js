import PscSpinner from "../../../components/PscSpinner";
// import MultiSlider from "@ptomasroos/react-native-multi-slider";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import Reanimated, { Easing as ReEasing, cancelAnimation, useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Svg, { Circle, Path } from "react-native-svg";
import Icon from "react-native-vector-icons/Ionicons";
import Video from "react-native-video";
import { Camera, useCameraDevice } from "react-native-vision-camera";

import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch } from "react-redux";
import fonts from "../../../assets/fonts";
import { Images } from "../../../assets/images";
import Blur from "../../../components/Blur";
import GlassBackButton from "../../../components/GlassBackButton";
import Header from "../../../components/Header";
import CustomButton from "../../../components/CustomButton";
import CapturePreviewFooter, { CAPTURE_FOOTER_HEIGHT } from "../../../components/CapturePreviewFooter";
import RecordGestureArea from "../../../components/RecordGestureArea";
import RecordingAudioGuard from "../../../components/RecordingAudioGuard";
import { TrimProgressBar, VideoTrimmer, useTrimPlayback } from "../../../components/VideoTrimEditor";
import { useTabBarActions } from "../../../navigation/TabStack";
import CustomText from "../../../components/CustomText";
import Icons from "../../../components/Icons";
import ImageFast from "../../../components/ImageFast";
import { post } from "../../../services/ApiRequest";
import { setStoryUploadStatus } from "../../../store/reducer/appSlice";
import { COLORS } from "../../../utils/COLORS";
import { uploadAndGetUrl, uploadFileGetUrl } from "../../../utils/constants";
import { ToastMessage } from "../../../utils/ToastMessage";
import { HELD_MESSAGE, blockedMessage, isHeld } from "../../../utils/moderation";
import { useIsForeground } from "../../../utils/UseIsForground";
// Figma Take-a-Video (3899:1714) glyphs, Material Icons Round vectors
const CAM_FLASH_OFF = "M13.4324 9.58332C13.7574 9.02499 13.3574 8.33332 12.7158 8.33332H11.1574L13.0574 10.2333L13.4324 9.58332ZM13.5658 2.87499C13.8408 2.31666 13.4408 1.66666 12.8158 1.66666H6.66576C6.20742 1.66666 5.83242 2.04166 5.83242 2.49999V3.00832L10.9408 8.11666L13.5658 2.87499ZM15.3658 14.9L3.43242 2.96666C3.10742 2.64166 2.58242 2.64166 2.25742 2.96666C1.93242 3.29166 1.93242 3.81666 2.25742 4.14166L5.83242 7.72499V9.99999C5.83242 10.4583 6.20742 10.8333 6.66576 10.8333H8.33242V16.7917C8.33242 17.2167 8.89075 17.3667 9.10742 17L11.3158 13.2083L14.1824 16.075C14.5074 16.4 15.0324 16.4 15.3574 16.075C15.6908 15.75 15.6908 15.225 15.3658 14.9Z";
const CAM_FLIP = ["M16 7H15L14 6H10L9 7H8C6.9 7 6 7.9 6 9V15C6 16.1 6.9 17 8 17H16C17.1 17 18 16.1 18 15V9C18 7.9 17.1 7 16 7ZM12 14C10.9 14 10 13.1 10 12C10 10.9 10.9 10 12 10C13.1 10 14 10.9 14 12C14 13.1 13.1 14 12 14Z", "M9.45006 0.280018C9.05006 0.360018 8.90006 0.840018 9.19006 1.12002L12.2001 4.13002C12.5201 4.44002 13.0501 4.22002 13.0501 3.78002V2.04002C17.5001 2.48002 21.1101 5.86002 21.8901 10.21C21.9701 10.67 22.3901 10.99 22.8601 10.99C23.4801 10.99 23.9501 10.42 23.8401 9.81002C22.6101 2.89002 15.7901 -1.11998 9.45006 0.280018Z", "M11.8006 19.87C11.4806 19.55 10.9506 19.78 10.9506 20.22V21.96C6.50057 21.52 2.89056 18.14 2.11057 13.79C2.03057 13.33 1.61057 13.01 1.14057 13.01C0.520565 13.01 0.0505653 13.58 0.160565 14.19C1.40057 21.11 8.22056 25.12 14.5606 23.72C14.9506 23.63 15.1106 23.16 14.8206 22.87L11.8006 19.87Z"];
const CAM_LOCK = "M11.9993 5.33335H11.3327V4.00002C11.3327 2.16002 9.83935 0.666687 7.99935 0.666687C6.15935 0.666687 4.66602 2.16002 4.66602 4.00002V5.33335H3.99935C3.26602 5.33335 2.66602 5.93335 2.66602 6.66669V13.3334C2.66602 14.0667 3.26602 14.6667 3.99935 14.6667H11.9993C12.7327 14.6667 13.3327 14.0667 13.3327 13.3334V6.66669C13.3327 5.93335 12.7327 5.33335 11.9993 5.33335ZM7.99935 11.3334C7.26602 11.3334 6.66602 10.7334 6.66602 10C6.66602 9.26669 7.26602 8.66669 7.99935 8.66669C8.73268 8.66669 9.33268 9.26669 9.33268 10C9.33268 10.7334 8.73268 11.3334 7.99935 11.3334ZM5.99935 5.33335V4.00002C5.99935 2.89335 6.89268 2.00002 7.99935 2.00002C9.10602 2.00002 9.99935 2.89335 9.99935 4.00002V5.33335H5.99935Z";
const CAM_GRID_OFF = "M8.00047 3.99998V4.88998L10.0005 6.88998V3.99998H14.0005V7.99998H11.1105L13.1105 9.99998H14.0005V10.89L16.0005 12.89V9.99998H20.0005V14H17.1105L19.1105 16H20.0005V16.89L22.0005 18.89V3.99998C22.0005 2.89999 21.1005 1.99999 20.0005 1.99999H5.11047L7.11047 3.99998H8.00047ZM16.0005 3.99998H19.0005C19.5505 3.99998 20.0005 4.44999 20.0005 4.99998V7.99998H16.0005V3.99998ZM22.1605 21.88L2.12047 1.83999C1.73047 1.44999 1.10047 1.44999 0.710469 1.83999C0.320469 2.22999 0.320469 2.85999 0.710469 3.24999L2.00047 4.54999V20C2.00047 21.1 2.90047 22 4.00047 22H19.4505L20.7505 23.3C21.1405 23.69 21.7705 23.69 22.1605 23.3C22.5505 22.91 22.5505 22.27 22.1605 21.88ZM10.0005 12.55L11.4505 14H10.0005V12.55ZM4.00047 6.54998L5.45047 7.99998H4.00047V6.54998ZM8.00047 20H5.00047C4.45047 20 4.00047 19.55 4.00047 19V16H8.00047V20ZM8.00047 14H4.00047V9.99998H7.45047L8.00047 10.55V14ZM14.0005 20H10.0005V16H13.4505L14.0005 16.55V20ZM16.0005 20V18.55L17.4505 20H16.0005Z";



const ReanimatedCamera = Reanimated.createAnimatedComponent(Camera);
// zoom is driven on the UI thread (pinch + the shutter's slide-up)
Reanimated.addWhitelistedNativeProps({ zoom: true });

// Recording ring (30 s): drawn on the UI thread (Reanimated + SVG). It ran
// a JS-driven Animated.timing on strokeDashoffset for the whole recording
// (and re-created its animated component on every render), which kept the
// JS thread busy while recording — the shutter answered late or "stuck".
const ReanimatedCircle = Reanimated.createAnimatedComponent(Circle);
const RECORD_MS = 30000;

const AnimatedRecordingBorder = memo(({ size = 68, isRecording }) => {
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const p = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(p);
    p.value = 0;
    if (isRecording) {
      p.value = withTiming(1, { duration: RECORD_MS, easing: ReEasing.linear });
    }
  }, [isRecording, p]);

  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - p.value),
  }));

  if (!isRecording) return null;

  return (
    <View style={styles.recordRing} pointerEvents="none">
      <Svg width={size} height={size}>
        <ReanimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={COLORS.red1}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          animatedProps={ringProps}
          strokeLinecap="round"
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
    </View>
  );
});
AnimatedRecordingBorder.displayName = "AnimatedRecordingBorder";

const CameraScreen = ({ isCameraActive = true, onClose }) => {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const isForeground = useIsForeground();
  const cameraRef = useRef(null);
  const videoRef = useRef(null);
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const [cameraPosition, setCameraPosition] = useState("back");
  const [flash, setFlash] = useState("off");
  const [hasPermission, setHasPermission] = useState(null);
  const [isPermissionChecked, setIsPermissionChecked] = useState(false);
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedVideo, setRecordedVideo] = useState(null);
  const [flashOverlay, showFlashOverlay] = useState(null);
  const [isUploadingStory, setIsUploadingStory] = useState(false);
  const [uploadedMediaUri, setUploadedMediaUri] = useState(null);
  const [videoDuration, setVideoDuration] = useState(null);
  const recordingTimerRef = useRef(null);
  // recording state the gesture callbacks can trust (state is a render late)
  const recStateRef = useRef("idle"); // idle | recording | stopping
  const recStartedAtRef = useRef(0);
  // closed mid-recording: the file that still arrives is thrown away
  const discardRecordingRef = useRef(false);

  // preview: loop inside the kept part + the top bar (VideoTrimEditor)
  const trim = useTrimPlayback(videoRef);
  const trimRangeRef = useRef({ start: 0, end: 0 });
  const [clipDuration, setClipDuration] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);

  const device = useCameraDevice(cameraPosition);
  const isActive =
    isFocused &&
    isForeground &&
    !capturedPhoto &&
    !recordedVideo &&
    isCameraActive;

  // Hands-free (Figma Take-a-Video lock 3899:1741 / active 3899:1786) and
  // zoom: pinch anywhere, or slide up while holding the shutter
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
  const pinchStart = useSharedValue(neutralZoom);
  useEffect(() => {
    zoom.value = neutralZoom;
  }, [neutralZoom, zoom]);
  const cameraZoomProps = useAnimatedProps(
    () => ({ zoom: Math.max(minZoom, Math.min(maxZoom, zoom.value)) }),
    [minZoom, maxZoom],
  );
  const pinch = Gesture.Pinch()
    .onStart(() => {
      pinchStart.value = zoom.value;
    })
    .onUpdate((e) => {
      zoom.value = Math.max(minZoom, Math.min(maxZoom, pinchStart.value * e.scale));
    });

  // Request camera permission
  const requestPermission = useCallback(async () => {
    try {
      const cameraPermission = await Camera.requestCameraPermission();
      const microphonePermission = await Camera.requestMicrophonePermission();
      const isGranted =
        cameraPermission === "granted" && microphonePermission === "granted";
      setHasPermission(isGranted);
      setIsPermissionChecked(true);
    } catch (error) {
      console.log("Permission check error:", error);
      setHasPermission(false);
      setIsPermissionChecked(true);
    }
  }, []);

  // Open device settings
  const openSettings = async () => {
    try {
      if (Platform.OS === "ios") {
        const settingsUrl = "app-settings:";
        const canOpen = await Linking.canOpenURL(settingsUrl);
        if (canOpen) {
          await Linking.openURL(settingsUrl);
        } else {
          ToastMessage(
            "Couldn't open Settings",
            "error",
          );
        }
      } else {
        await Linking.openSettings();
      }
    } catch (error) {
      ToastMessage(
        "Couldn't open Settings",
        "error",
      );
    }
  };

  // Capture photo
  const handleCapture = async () => {
    if (!cameraRef.current || isCapturing || recStateRef.current !== "idle") return;

    try {
      setIsCapturing(true);
      const photo = await cameraRef.current.takePhoto({
        flash: flash,
        enableShutterSound: true,
        qualityPrioritization: "quality",
      });

      const photoPath = photo.path.startsWith("file://")
        ? photo.path
        : `file://${photo.path}`;
      setCapturedPhoto(photoPath);
    } catch (error) {
      console.error("Error capturing photo:", error);
      ToastMessage("Failed to capture photo", "error");
    } finally {
      setIsCapturing(false);
    }
  };

  // Start video recording
  const finishRecordingUi = () => {
    recStateRef.current = "idle";
    setIsRecording(false);
    setHandsFree(false);
    zoom.value = withTiming(neutralZoom, { duration: 200 });
    if (recordingTimerRef.current) {
      clearTimeout(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  const startRecording = () => {
    if (!cameraRef.current || recStateRef.current !== "idle") return;
    recStateRef.current = "recording";
    discardRecordingRef.current = false;
    recStartedAtRef.current = Date.now();
    setIsRecording(true);

    // auto-stop at 30 s (through the ref: the closure's state is stale)
    recordingTimerRef.current = setTimeout(() => {
      stopRecordingRef.current?.();
    }, RECORD_MS);

    try {
      cameraRef.current.startRecording({
        flash: flash,
        onRecordingFinished: (video) => {
          if (discardRecordingRef.current) {
            discardRecordingRef.current = false;
            finishRecordingUi();
            return;
          }
          const videoPath = video.path.startsWith("file://")
            ? video.path
            : `file://${video.path}`;
          setRecordedVideo(videoPath.replace("file://file://", "file://"));
          const duration = video?.duration || 30;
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

  // Stop video recording. A very short hold used to call stop before the
  // camera had really started: it threw ("no recording in progress"), the
  // UI went back to idle and the recording kept running underneath — the
  // "stuck" shutter. The stop now waits for a minimum length and retries.
  const stopRecording = () => {
    if (!cameraRef.current || recStateRef.current !== "recording") return;
    recStateRef.current = "stopping";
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

  // lock button: start a hands-free recording, lock the running one, or
  // stop a hands-free one
  const onLockPress = () => {
    if (recStateRef.current === "stopping") return;
    if (recStateRef.current === "recording") {
      if (lockedRef.current) stopRecording();
      else setHandsFree(true);
      return;
    }
    setHandsFree(true);
    startRecording();
  };

  // Toggle camera position
  const toggleCameraPosition = () => {
    setCameraPosition((prev) => (prev === "back" ? "front" : "back"));
  };

  // Toggle flash
  const toggleFlash = () => {
    setFlash((prev) => {
      if (prev === "off") return "on";
      if (prev === "on") return "auto";
      return "off";
    });
  };

  // Toggle grid
  const toggleGrid = () => {
    setShowGrid((prev) => !prev);
  };

  // Retake photo
  const handleRetake = () => {
    setCapturedPhoto(null);
    setRecordedVideo(null);
    setUploadedMediaUri(null);
    setVideoDuration(null);
    setClipDuration(0);
    setIsScrubbing(false);
    trimRangeRef.current = { start: 0, end: 0 };
    trim.onLoad(0);
  };

  // Close camera screen
  // The pager's camera page (onClose) slides back to the Feed and stays
  // mounted, so its preview is cleared here; the pushed screen (Feed header,
  // Story button) goes back to where it came from. Both used to reset the
  // navigator to a new TabStack: every tab page was rebuilt, the Feed
  // reloaded behind its skeleton and lost its scroll, and a screen pushed
  // meanwhile could show instead of the Feed (client recording, Dec 11).
  const handleClose = () => {
    if (onClose) {
      if (recStateRef.current !== "idle") {
        discardRecordingRef.current = true;
        stopRecordingRef.current?.();
      }
      if (capturedPhoto || recordedVideo) handleRetake();
      onClose();
      return;
    }
    if (navigation.canGoBack?.()) {
      navigation.goBack();
      return;
    }
    navigation.reset({
      index: 0,
      routes: [{ name: "TabStack", params: { screen: "Home" } }],
    });
  };

  // Request permission on mount
  useEffect(() => {
    requestPermission();
  }, [requestPermission]);

  // The camera is the first page of the tab pager (and a pushed screen from
  // the Feed header). While recording, or on the preview (trimmer), a
  // horizontal drag must stay with the camera: dragging the trimmer's right
  // handle (or sliding onto the lock) swiped the pager to the Feed.
  const { setPagerScrollEnabled } = useTabBarActions() || {};
  const holdsScreen = isRecording || !!recordedVideo || !!capturedPhoto;
  const lockScreenGestures = useCallback(
    (lock) => {
      if (onClose) setPagerScrollEnabled?.(!lock);
      else navigation.setOptions?.({ gestureEnabled: !lock });
    },
    [setPagerScrollEnabled, navigation, onClose],
  );
  useEffect(() => {
    lockScreenGestures(holdsScreen);
  }, [holdsScreen, lockScreenGestures]);
  useEffect(() => () => setPagerScrollEnabled?.(true), [setPagerScrollEnabled]);

  // Upload captured image or video to server and create story
  const handleStoryUpload = useCallback(
    async ({ uri, type, duration }) => {
      if (!uri || !type) return;
      if (isMounted.current) setIsUploadingStory(true);
      setUploadedMediaUri(null);

      try {
        let uploadedUrl = null;

        if (type === "image") {
          uploadedUrl = await uploadAndGetUrl({ path: uri });
        } else {
          const uploadRes = await uploadFileGetUrl(
            { localUri: uri, name: "story-video.mp4" },
            "video/mp4",
          );
          uploadedUrl =
            uploadRes?.file ||
            uploadRes?.url ||
            uploadRes?.image ||
            (typeof uploadRes === "string" ? uploadRes : null);
        }

        if (!uploadedUrl) {
          throw new Error("No upload url returned");
        }

        setUploadedMediaUri(uploadedUrl);

        const payload = {
          media: {
            url: uploadedUrl,
            type,
            ...(type === "video" && duration ? { duration } : {}),
          },
        };

        const res = await post("stories", payload);
        if (res.data?.success) {
          dispatch(setStoryUploadStatus("success"));
          ToastMessage(isHeld(res) ? HELD_MESSAGE : "Story uploaded", "success");
          // Reset to idle after 5 seconds to clear the success UI
          setTimeout(() => {
            dispatch(setStoryUploadStatus("idle"));
          }, 5000);
        }
      } catch (error) {
        console.log("Story upload failed:", error);
        dispatch(setStoryUploadStatus("error"));
        ToastMessage(blockedMessage(error) || "Failed to upload story", "error");
      } finally {
        if (isMounted.current) setIsUploadingStory(false);
      }
    },
    [dispatch],
  );

  // Trigger upload manually when user click done
  const handleDone = async () => {
    dispatch(setStoryUploadStatus("uploading"));
    handleClose();

    if (capturedPhoto) {
      handleStoryUpload({ uri: capturedPhoto, type: "image" });
    } else if (recordedVideo) {
      const { start, end } = trimRangeRef.current;
      const trimmedDuration = Math.max(0, end - start);
      handleStoryUpload({
        uri: recordedVideo,
        type: "video",
        duration: trimmedDuration.toFixed(2),
      });
    }
  };

  // Handle camera error
  const onError = useCallback((error) => {
    console.log("camera error==>", error);
  }, []);

  // Handle video load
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

  if (!isPermissionChecked) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <PscSpinner size="large" color={COLORS.buttonColor} />
        <CustomText
          label="Loading camera..."
          color={COLORS.white}
          fontSize={16}
          marginTop={16}
        />
      </View>
    );
  }

  // Permission denied state
  if (!hasPermission || device == null) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        {/* below the notch / status bar, same back button as every other header */}
        <View style={{ alignSelf: "stretch", paddingTop: insets.top }}>
          <Header title="Back" onBackPress={handleClose} />
        </View>
        <View style={styles.permissionContainer}>
          <Icon name="camera-outline" size={80} color={COLORS.subtitle} />
          <CustomText
            label="Camera Permission Required"
            color={COLORS.white}
            fontSize={20}
            fontWeight="600"
            marginTop={24}
            textAlign="center"
          />
          <CustomText
            label="Please grant camera permission to use this feature"
            color={COLORS.subtitle}
            fontSize={14}
            marginTop={8}
            textAlign="center"
            paddingHorizontal={40}
          />
          <TouchableOpacity
            style={styles.settingsButton}
            onPress={openSettings}
          >
            <CustomText
              label="Open Settings"
              color={COLORS.white}
              fontSize={16}
              fontWeight="600"
            />
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Video preview state with trimmer
  if (recordedVideo) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <RecordingAudioGuard />
        <Video
          ref={videoRef}
          source={{ uri: uploadedMediaUri || recordedVideo }}
          style={styles.preview}
          resizeMode="cover"
          repeat={true}
          controls={false}
          onProgress={trim.onProgress}
          onLoad={onLoad}
          paused={isScrubbing}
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
          onContinue={handleDone}
          onRetake={handleRetake}
          onDelete={handleClose}
        />

        {isUploadingStory && (
          <View style={styles.uploadOverlay}>
            <View style={styles.uploadCard}>
              <PscSpinner size="small" color={COLORS.white} />
              <CustomText
                label="Uploading your story..."
                color={COLORS.white}
                fontSize={14}
                marginTop={8}
              />
            </View>
          </View>
        )}
      </View>
    );
  }

  // Photo preview state
  if (capturedPhoto) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#000000" />
        <ImageFast
          source={{ uri: uploadedMediaUri || capturedPhoto }}
          style={styles.preview}
        />

        <LinearGradient
          colors={["rgba(18, 18, 18, 0)", "rgba(18, 18, 18, 1)"]}
          style={styles.bottomGradientSuccess}
          pointerEvents="none"
        />

        {/* PSC footer: more options (Retake / Delete) · Continue */}
        <CapturePreviewFooter
          bottom={insets.bottom}
          onContinue={handleDone}
          onRetake={handleRetake}
          onDelete={handleClose}
        />

        {isUploadingStory && (
          <View style={styles.uploadOverlay}>
            <View style={styles.uploadCard}>
              <PscSpinner size="small" color={COLORS.white} />
              <CustomText
                label="Uploading your story..."
                color={COLORS.white}
                fontSize={14}
                marginTop={8}
              />
            </View>
          </View>
        )}
      </View>
    );
  }

  // Camera view
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000000" />
      {/* the microphone stays in the recording (see RecordingAudioGuard) */}
      <RecordingAudioGuard active={isActive || isRecording} />

      <GestureDetector gesture={pinch}>
      <ReanimatedCamera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={isActive}
        photo={true}
        video={true}
        audio={true}
        animatedProps={cameraZoomProps}
        orientation="portrait"
        onError={onError}
        lowLightBoost={device.supportsLowLightBoost}
      />
      </GestureDetector>

      {/* Flash overlay when front camera & flash not off */}
      {cameraPosition === "front" && flash !== "off" && (
        <View style={styles.flashOverlay} pointerEvents="none" />
      )}

      {/* Grid Overlay */}
      {showGrid && (
        <View style={styles.gridOverlay} pointerEvents="none">
          <View style={styles.gridRow}>
            <View style={styles.gridCell} />
            <View style={[styles.gridCell, styles.gridBorderLeft]} />
            <View style={[styles.gridCell, styles.gridBorderLeft]} />
          </View>
          <View style={[styles.gridRow, styles.gridBorderTop]}>
            <View style={styles.gridCell} />
            <View style={[styles.gridCell, styles.gridBorderLeft]} />
            <View style={[styles.gridCell, styles.gridBorderLeft]} />
          </View>
          <View style={[styles.gridRow, styles.gridBorderTop]}>
            <View style={styles.gridCell} />
            <View style={[styles.gridCell, styles.gridBorderLeft]} />
            <View style={[styles.gridCell, styles.gridBorderLeft]} />
          </View>
        </View>
      )}

      <LinearGradient
        colors={["rgba(18, 18, 18, 1)", "rgba(18, 18, 18, 0)"]}
        style={styles.topGradient}
        pointerEvents="none"
      />

      <LinearGradient
        colors={["rgba(18, 18, 18, 0)", "rgba(18, 18, 18, 1)"]}
        style={styles.bottomGradient}
        pointerEvents="none"
      />

      {/* Top controls */}
      {/* same place as every header: 10pt under the status bar */}
      <View style={[styles.topControls, { top: insets.top + 10 }]}>
        <View style={[styles.row, { gap: 12 }]}>
          {/* Figma Take-a-Video: Back-button 40, white 4% + GLASS */}
          <GlassBackButton onPress={handleClose} iconSize={20} />
          <CustomText
            label={"Back"}
            fontFamily={fonts.semiBold}
            fontSize={20}
          />
        </View>

        {/* Figma 3899:1723: 40 glass, flash 20 white */}
        <GlassBackButton
          onPress={toggleFlash}
          iconSize={20}
          fullOpacity
          accessibilityLabel="Flash"
          glyph={
            flash === "off" ? (
              <Svg width={20} height={20} viewBox="0 0 20 20"><Path d={CAM_FLASH_OFF} fill="#FFFFFF" /></Svg>
            ) : (
              <Icons family="MaterialIcons" name={flash === "on" ? "flash-on" : "flash-auto"} size={20} color={COLORS.white} />
            )
          }
        />
      </View>

      {/* Bottom controls */}
      <View style={styles.bottomControls}>
        <View style={styles.captureContainer}>
          {/* Figma 3899:1731: 48 glass, flip camera 24 white */}
          <GlassBackButton
            size={48}
            iconSize={24}
            fullOpacity
            onPress={toggleCameraPosition}
            accessibilityLabel="Flip camera"
            glyph={
              <Svg width={24} height={24} viewBox="0 0 24 24">
                {CAM_FLIP.map((d) => <Path key={d} d={d} fill="#FFFFFF" />)}
              </Svg>
            }
          />
          <View style={styles.row}>
            {/* Figma 3899:1741: 32 glass, lock 16 white */}
            {/* idle: glass + white lock; hands-free: white + #121212 lock
                (Figma 3899:1786). Tap = record hands-free / stop it */}
            <GlassBackButton
              size={32}
              iconSize={16}
              fullOpacity
              fill={locked ? COLORS.white : undefined}
              onPress={onLockPress}
              disabled={isCapturing}
              accessibilityLabel={locked ? "Stop hands-free recording" : "Hands-free recording"}
              glyph={<Svg width={16} height={16} viewBox="0 0 16 16"><Path d={CAM_LOCK} fill={locked ? "#121212" : "#FFFFFF"} /></Svg>}
            />
            <View style={{ position: "relative" }}>
              <AnimatedRecordingBorder size={64} isRecording={isRecording} />
              {/* tap = photo · hold = record · slide up = zoom · slide
                  left onto the lock = hands-free */}
              <RecordGestureArea
                style={[
                  styles.captureButton,
                  (isCapturing || isRecording) && styles.capturingButton,
                  isRecording && { borderWidth: 0 },
                ]}
                disabled={isCapturing}
                startDelay={250}
                onTap={() => {
                  if (recStateRef.current !== "idle") {
                    if (lockedRef.current) stopRecording();
                  } else handleCapture();
                }}
                onStart={startRecording}
                onStop={stopRecording}
                onZoom={(f) => {
                  zoom.value = neutralZoom + f * (maxZoom - neutralZoom);
                }}
                onLock={() => setHandsFree(true)}
                isLocked={() => lockedRef.current}
              >
                {isCapturing ? (
                  <PscSpinner size="small" color={COLORS.white} />
                ) : (
                  <View
                    style={[
                      styles.captureButtonInner,
                      isRecording && styles.recordingButtonInner,
                    ]}
                  />
                )}
              </RecordGestureArea>
            </View>
            {/* Figma row 144: lock 32 · 8 · shutter 64 · 8 · hidden 32 */}
            <View style={{ width: 32 }} />
          </View>

          {/* Figma 3899:1756: 48 glass, grid_off 24 white (grid on: grid_on) */}
          <GlassBackButton
            size={48}
            iconSize={24}
            fullOpacity
            onPress={toggleGrid}
            accessibilityLabel="Grid"
            glyph={
              showGrid ? (
                <Icons family="MaterialIcons" name="grid-on" size={24} color={COLORS.white} />
              ) : (
                <Svg width={24} height={24} viewBox="0 0 24 24"><Path d={CAM_GRID_OFF} fill="#FFFFFF" /></Svg>
              )
            }
          />
        </View>
      </View>

      {isUploadingStory && (
        <View style={styles.uploadOverlay}>
          <View style={styles.uploadCard}>
            <PscSpinner size="small" color={COLORS.white} />
            <CustomText
              label="Uploading your story..."
              color={COLORS.white}
              fontSize={14}
              marginTop={8}
            />
          </View>
        </View>
      )}
    </View>
  );
};

// memo: page 0 of the tab pager — it re-rendered (1,400 lines of hooks and
// views) on every pager state change, e.g. each bottom-bar tap
export default memo(CameraScreen);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
    justifyContent: "center",
    alignItems: "center",
  },
  permissionContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  settingsButton: {
    marginTop: 32,
    paddingHorizontal: 32,
    paddingVertical: 14,
    backgroundColor: COLORS.buttonColor,
    borderRadius: 12,
  },
  closeButton: {
    position: "absolute",
    top: 50,
    left: 20,
    zIndex: 10,
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: 22,
  },
  topControls: {
    position: "absolute",
    top: 50,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    zIndex: 10,
  },
  controlButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: 22,
  },
  bottomControls: {
    position: "absolute",
    bottom: 40,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  captureContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  captureButton: {
    width: 64,
    height: 64,
    borderRadius: 40,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2.5,
    borderColor: COLORS.white,
  },
  capturingButton: {
    opacity: 0.7,
  },
  captureButtonInner: {
    width: 56,
    height: 56,
    borderRadius: 99,
    backgroundColor: COLORS.white,
  },
  recordingButtonInner: {
    width: 28,
    height: 28,
    borderRadius: 4,
    backgroundColor: "#FF0000",
  },
  flipButton: {
    width: 50,
    height: 50,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    borderRadius: 25,
  },
  preview: {
    width: "100%",
    height: "100%",
  },
  previewControls: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    width: "100%",
  },
  previewButton: {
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
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  lockContainer: {
    height: 32,
    width: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 99,
    position: "absolute",
    zIndex: 999,
    right: 70,
  },
  topGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 120,
    zIndex: 1,
  },
  bottomGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 140,
    zIndex: 1,
  },
  gridOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
  },
  gridRow: {
    flex: 1,
    flexDirection: "row",
  },
  gridCell: {
    flex: 1,
  },
  gridBorderLeft: {
    borderLeftWidth: 1,
    borderLeftColor: "rgba(255, 255, 255, 0.3)",
  },
  gridBorderTop: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.3)",
  },
  flashOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#FFFFFF",
  },
  uploadOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 20,
  },
  uploadCard: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: "rgba(0,0,0,0.7)",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 180,
  },
  bottomGradientSuccess: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 200,
  },
  recordRing: {
    position: "absolute",
    top: 0,
    left: 0,
  },
});
