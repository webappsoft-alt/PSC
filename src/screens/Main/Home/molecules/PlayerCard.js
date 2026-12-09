import PscSpinner from "../../../../components/PscSpinner";
import { useEffect, useMemo, useRef, useState } from "react";
import { combineNavHide } from "../../../../utils/navBarMotion";
import {
  ActivityIndicator,
  Animated,
  AppState,
  Easing,
  Image,
  NativeEventEmitter,
  NativeModules,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Video from "react-native-video";
import {
  radioPlayback,
  useRadioPlayback,
} from "../../../../utils/radioPlayback";
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Path,
  Stop,
} from "react-native-svg";
import { useDispatch, useSelector } from "react-redux";
import fonts from "../../../../assets/fonts";
import { Images } from "../../../../assets/images";
import CustomText from "../../../../components/CustomText";
import PscChannelLogo, { isPscOfficial } from "../../../../components/PscChannelLogo";
import { useTheme } from "../../../../contexts/ThemeContext";
import {
  setAudioUrl,
  setLoading,
  setPlaying,
  setPlayingRadioData,
  setPlayerSuppressed,
  setPlayingRadioId,
  setShowRadioPlayer,
  resetRadioPlayback,
  requestRadioPlay,
} from "../../../../store/reducer/playerSlice";
import { playRadio } from "../../../../services/radioApi";

// lock-screen previous / next (ios/PrivateSocialClub/NowPlayingCommands.m).
// Absent until the app is rebuilt natively — then the lock screen simply
// keeps react-native-video's ±10 s buttons.
const NowPlayingCommands = NativeModules.NowPlayingCommands;
const nowPlayingEvents = NowPlayingCommands
  ? new NativeEventEmitter(NowPlayingCommands)
  : null;
import { COLORS } from "../../../../utils/COLORS";
import Blur from "../../../../components/Blur";
import moment from "moment";
import {
  activeSubtitleLine,
  buildSubtitleLines,
  captionWords,
} from "../../../../utils/subtitles";

/** One line of the mini player: a new phrase fades / slides in. */
const LiveLine = ({ label, color }) => {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [v]);
  return (
    <Animated.View
      style={{
        flexShrink: 1,
        opacity: v,
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [6, 0] }) },
        ],
      }}
    >
      <CustomText
        label={label}
        fontFamily={fonts.medium}
        letterSpacing={-0.07}
        color={color}
        numberOfLines={1}
      />
    </Animated.View>
  );
};

// builds a closed SVG path: wavy top edge -> filled down to the bottom
const buildWavePath = (width, height, amplitude, waveLength) => {
  const baseline = height * 0.55;
  let d = `M0,${height} L0,${baseline}`;
  const halfWave = waveLength / 2;
  let x = 0;
  let direction = 1;

  while (x < width) {
    const cpX = x + halfWave / 2;
    const cpY = baseline - direction * amplitude;
    const endX = x + halfWave;
    const endY = baseline;
    d += ` C${cpX},${cpY} ${cpX},${cpY} ${endX},${endY}`;
    x = endX;
    direction *= -1;
  }

  d += ` L${width},${height} Z`;
  return d;
};

const WAVE_HEIGHT = 35;
const WAVE_AMPLITUDE = 8;
const WAVE_CYCLES = 3; // full waves visible across one card width
const WAVE_DURATION = 2400; // ms for one full horizontal loop

// once per JS runtime (launch / reload), not per mount (account switch)
let playbackSessionStarted = false;

const PlayerCard = () => {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const showRadioPlayer = useSelector((state) => state.player.showRadioPlayer);
  const isTabBarVisible = useSelector((state) => state.player.isTabBarVisible);
  const audioUrl = useSelector((state) => state.player.audioUrl);
  const isPlaying = useSelector((state) => state.player.isPlaying);
  const isLoading = useSelector((state) => state.player.isLoading);
  const playingRadioData = useSelector(
    (state) => state.player.playingRadioData,
  );
  const isPlayerSuppressed = useSelector(
    (state) => state.player.isPlayerSuppressed,
  );
  const playRequest = useSelector((state) => state.player.playRequest);
  const playingRadioId = useSelector((state) => state.player.playingRadioId);
  const radioQueue = useSelector((state) => state.player.radioQueue);
  const { colors, isDark } = useTheme();

  // Lock screen like the client's reference (Apple Music): previous / next
  // instead of the ±10 s seek buttons, moving through the radios the
  // playing one was started from
  const queueIndex = Array.isArray(radioQueue)
    ? radioQueue.findIndex((r) => r?._id === playingRadioId)
    : -1;
  const hasPrevRadio = queueIndex > 0;
  const hasNextRadio = queueIndex >= 0 && queueIndex < radioQueue.length - 1;
  const radioActive = !!(showRadioPlayer && audioUrl);
  useEffect(() => {
    if (!NowPlayingCommands) return;
    if (radioActive) {
      NowPlayingCommands.enableTrackCommands(hasPrevRadio, hasNextRadio);
    } else {
      NowPlayingCommands.disableTrackCommands();
    }
  }, [radioActive, hasPrevRadio, hasNextRadio, playRequest]);
  const queueRef = useRef({ radioQueue, queueIndex });
  queueRef.current = { radioQueue, queueIndex };
  useEffect(() => {
    if (!nowPlayingEvents) return undefined;
    const go = (offset) => {
      const { radioQueue: q, queueIndex: i } = queueRef.current;
      const target = i >= 0 ? q?.[i + offset] : null;
      if (!target?._id || !target?.audio) return;
      dispatch(requestRadioPlay(target));
      dispatch(setPlaying(true));
      playRadio(target._id).catch(() => {});
    };
    const subs = [
      nowPlayingEvents.addListener("nowPlayingNext", () => go(1)),
      nowPlayingEvents.addListener("nowPlayingPrevious", () => go(-1)),
    ];
    return () => subs.forEach((sub) => sub.remove());
  }, [dispatch]);

  const animValue = useRef(new Animated.Value(isTabBarVisible ? 1 : 0)).current;
  // Bottom nav geometry (TabStack): offset = max(12, safe area − 4); the
  // bar (60 tall) sits in a container with 10 padding + 10 margin, so its
  // top edge is offset + 50; the floating "+" (60) sits on `offset`, top
  // edge offset + 60. The mini player stays 8 above the higher of the two
  // (was a hardcoded 90 + safe area → it floated ~26pt above the bar).
  const navOffset = Math.max(12, (insets.bottom ?? 0) - 4);
  const navBottom = 0;
  const PLAYER_GAP = 8;
  const aboveBar = navOffset + 50 + PLAYER_GAP; // bar showing
  const aboveFab = navOffset + 60 + PLAYER_GAP; // bar hidden, "+" showing
  const mountedRef = useRef(true);

  // sound-wave animation state
  const [waveWidth, setWaveWidth] = useState(0);
  const waveTranslate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    mountedRef.current = true;
    if (!playbackSessionStarted) {
      // first mount since the app (re)started: the persisted player slice
      // still says a radio is playing, but nothing is loaded
      playbackSessionStarted = true;
      dispatch(resetRadioPlayback());
      radioPlayback.reset();
    } else {
      // the player slice is persisted — never start hidden by a stale flag
      dispatch(setPlayerSuppressed(false));
    }
    return () => {
      mountedRef.current = false;
    };
  }, [dispatch]);

  useEffect(() => {
    Animated.timing(animValue, {
      toValue: isTabBarVisible ? 1 : 0,
      duration: 250,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [isTabBarVisible, animValue]);

  // 8 above the bar while it shows; when the bar hides on scroll the
  // floating "+" takes that row and the player used to land on top of it
  // (client screenshot) — then it stays 8 above the "+".
  // the Home feed hides the bar natively from its scroll offset
  // (utils/navBarMotion) — the player follows the same value, so it moves
  // in step with the bar and the "+"
  const navHide = useMemo(
    () => combineNavHide(Animated.subtract(1, animValue)),
    [animValue],
  );
  const translateY = navHide.interpolate({
    inputRange: [0, 1],
    outputRange: [-aboveBar, -aboveFab],
  });

  // drive the traveling wave while playing
  useEffect(() => {
    let loop;
    if (isPlaying && waveWidth > 0) {
      waveTranslate.setValue(0);
      loop = Animated.loop(
        Animated.timing(waveTranslate, {
          toValue: -waveWidth,
          duration: WAVE_DURATION,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
      loop.start();
    } else {
      waveTranslate.stopAnimation();
      Animated.timing(waveTranslate, {
        toValue: 0,
        duration: 200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    }

    return () => {
      if (loop) loop.stop();
    };
  }, [isPlaying, waveWidth, waveTranslate]);

  const wavePathD = useMemo(() => {
    if (!waveWidth) return "";
    const waveLength = waveWidth / WAVE_CYCLES;
    return buildWavePath(
      waveWidth * 2,
      WAVE_HEIGHT,
      WAVE_AMPLITUDE,
      waveLength,
    );
  }, [waveWidth]);

  // ─── the radio engine ───────────────────────────────────────────────────
  // One react-native-video player (audio only) for every radio / Audio
  // Post, the same engine as the feed videos. It takes part in their shared
  // iOS audio session, so a muted feed video mounting / unmounting can no
  // longer switch the radio's sound off (react-native-sound-player was
  // outside that session and kept being silenced). `playRequest` remounts it
  // so the same radio opened again starts from the beginning.
  const videoRef = useRef(null);
  const { muted, positionMs } = useRadioPlayback();
  // the phrase being spoken (Whisper words, same lines as the radio detail
  // transcript); the title when the radio has no transcript yet
  const liveLines = useMemo(
    () =>
      buildSubtitleLines(
        captionWords(playingRadioData, playingRadioData?.durationMs || 0),
      ),
    [playingRadioData],
  );
  const liveLine = isPlaying ? activeSubtitleLine(liveLines, positionMs) : null;
  useEffect(() => {
    radioPlayback.attach(videoRef);
    return () => radioPlayback.detach(videoRef);
  }, []);
  useEffect(() => {
    if (!audioUrl || !showRadioPlayer) return;
    radioPlayback.reset();
    dispatch(setLoading(true));
    dispatch(setPlaying(true));
  }, [audioUrl, showRadioPlayer, playRequest, dispatch]);

  const onRadioLoad = ({ duration }) => {
    radioPlayback.progress(0, (Number(duration) || 0) * 1000);
    dispatch(setLoading(false));
  };
  const onRadioProgress = ({
    currentTime,
    seekableDuration,
    playableDuration,
  }) => {
    const dur = Number(seekableDuration) || Number(playableDuration) || 0;
    radioPlayback.progress((Number(currentTime) || 0) * 1000, dur * 1000);
  };
  const onRadioEnd = () => {
    radioPlayback.reset();
    dispatch(setPlaying(false));
    dispatch(setLoading(false));
    dispatch(setShowRadioPlayer(false));
    dispatch(setAudioUrl(null));
    dispatch(setPlayingRadioId(null));
    dispatch(setPlayingRadioData(null));
  };
  const onRadioError = (e) => {
    console.log("Radio playback error", e?.error || e);
    dispatch(setLoading(false));
    dispatch(setPlaying(false));
  };

  const engine =
    showRadioPlayer && audioUrl ? (
      <Video
        key={`${audioUrl}-${playRequest}`}
        ref={videoRef}
        source={{
          uri: audioUrl,
          // lock screen / Control Center "Now Playing" card (client: like
          // Apple Music) — title, author, artwork
          metadata: {
            title: playingRadioData?.title || "PSC Radio",
            artist:
              `${playingRadioData?.userId?.firstName || ""} ${playingRadioData?.userId?.lastName || ""}`.trim() ||
              playingRadioData?.userId?.username ||
              "PSC",
            imageUri:
              playingRadioData?.images?.[0] ||
              playingRadioData?.userId?.profile?.avatar ||
              undefined,
          },
        }}
        audioOnly
        paused={!isPlaying}
        muted={muted}
        ignoreSilentSwitch="ignore"
        // keeps playing with the screen off / locked (needs UIBackgroundModes
        // "audio" in Info.plist) and shows the lock screen controls
        playInBackground
        playWhenInactive
        showNotificationControls
        progressUpdateInterval={250}
        onLoad={onRadioLoad}
        onProgress={onRadioProgress}
        onEnd={onRadioEnd}
        onError={onRadioError}
        // play / pause pressed on the lock screen or Control Center: keep the
        // app's state in step (only while the app isn't in front — in the
        // app, our own buttons drive playback and buffering reports
        // "not playing" for a moment)
        onPlaybackStateChanged={({ isPlaying: nowPlaying }) => {
          if (AppState.currentState !== "active" && nowPlaying !== isPlaying) {
            dispatch(setPlaying(!!nowPlaying));
          }
        }}
        style={styles.engine}
      />
    ) : null;

  const handleStop = () => {
    radioPlayback.reset();
    dispatch(setPlaying(false));
    dispatch(setLoading(false));
    dispatch(setShowRadioPlayer(false));
    dispatch(setAudioUrl(null));
    dispatch(setPlayingRadioId(null));
    dispatch(setPlayingRadioData(null));
  };

  // the engine keeps the same place in the tree whether or not the card
  // shows, so hiding the card (detail page open) never restarts playback
  const cardVisible = showRadioPlayer && !isPlayerSuppressed;

  return (
    <>
      {engine}
      {cardVisible && (
        <Animated.View
          style={[
            styles.playerContainer,
            {
              bottom: navBottom,
              overflow: "hidden",
              transform: [{ translateY }],
            },
          ]}
        >
          <Blur blurType={isDark ? "dark" : "light"} />
          <View
            style={[
              styles.cardInner,
              { backgroundColor: isDark ? COLORS.black : colors.surface },
            ]}
          >
            <View
              style={styles.bottomGradient}
              onLayout={(e) => {
                const w = e.nativeEvent.layout.width;
                if (w > 0 && Math.round(w) !== Math.round(waveWidth)) {
                  setWaveWidth(w);
                }
              }}
            >
              {waveWidth > 0 && (
                <Animated.View
                  style={{
                    width: waveWidth * 2,
                    height: WAVE_HEIGHT,
                    transform: [{ translateX: waveTranslate }],
                  }}
                >
                  <Svg
                    width={waveWidth * 2}
                    height={WAVE_HEIGHT}
                    viewBox={`0 0 ${waveWidth * 2} ${WAVE_HEIGHT}`}
                  >
                    <Defs>
                      <SvgLinearGradient
                        id="waveGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <Stop offset="0" stopColor="#06632D" stopOpacity="0" />
                        <Stop offset="1" stopColor="#06632D" stopOpacity="1" />
                      </SvgLinearGradient>
                    </Defs>
                    <Path d={wavePathD} fill="url(#waveGrad)" />
                  </Svg>
                </Animated.View>
              )}
            </View>
            {/* poster's profile picture (PSC account included); the PSC
                mark only when that account has no picture */}
            {playingRadioData?.userId?.profile?.avatar ? (
              <Image
                source={{
                  uri: playingRadioData?.userId?.profile?.avatar,
                }}
                style={styles.image}
              />
            ) : isPscOfficial(playingRadioData?.userId) ? (
              <PscChannelLogo size={38} borderRadius={8} />
            ) : (
              <View
                style={{
                  height: 38,
                  width: 38,
                  borderRadius: 8,
                  backgroundColor:
                    playingRadioData?.userId?.profile?.profileColor ||
                    colors.primaryColor,
                }}
              />
            )}

            <View style={styles.infoSection}>
              <View style={styles.row}>
                <Image
                  source={Images.friendGray}
                  style={[
                    styles.smallIcon,
                    { tintColor: isDark ? colors.white : COLORS.black },
                  ]}
                />
                <CustomText
                  label={`${playingRadioData?.play?.length || 0} listener${
                    (playingRadioData?.play?.length || 0) !== 1 ? "s" : ""
                  }`}
                  fontSize={10}
                  fontFamily={fonts.medium}
                  color={isDark ? COLORS.gray48 : colors.textSecondary}
                />
                <View
                  style={[
                    styles.dot,
                    {
                      backgroundColor: isDark
                        ? COLORS.white16
                        : "rgba(18, 18, 18, 0.16)",
                    },
                  ]}
                />
                <CustomText
                  label={moment(playingRadioData?.createdAt).fromNow()}
                  fontSize={10}
                  fontFamily={fonts.medium}
                  color={isDark ? COLORS.gray48 : colors.textSecondary}
                />
              </View>

              <View style={styles.row}>
                {/* one line like the TOP RADIOS card (Figma 14 Medium −0.5%);
                    a wrapped title overflowed the 56 card onto the wave */}
                {/* key: a new phrase replays the fade-in */}
                <LiveLine
                  key={liveLine ? `line-${liveLine.text}` : "title"}
                  label={liveLine?.text || playingRadioData?.title || "Untitled"}
                  color={colors.text}
                />
              </View>
            </View>

            {/* <ImageFast source={Images.playerVolume} style={styles.radioIcon} /> */}

            {isLoading ? (
              <View style={styles.loaderContainer}>
                <PscSpinner color={COLORS.buttonColor} size="small" />
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleStop}
                style={{ overflow: "hidden", borderRadius: 99 }}
              >
                <Blur blurType={isDark ? "dark" : "light"} />
                <Image
                  source={Images.playerStop}
                  style={[
                    styles.playIcon,
                    { tintColor: isDark ? COLORS.white : COLORS.black },
                  ]}
                />
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>
      )}
    </>
  );
};

export default PlayerCard;

const styles = StyleSheet.create({
  engine: { position: "absolute", width: 0, height: 0, opacity: 0 },
  playerContainer: {
    position: "absolute",
    // centred with the bar's 16 gutters (was 90% wide + 16 left: off-centre)
    left: 16,
    right: 16,
    height: 64,
    padding: 4,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
    overflow: "hidden",
  },
  cardInner: {
    height: 56,
    width: "100%",
    backgroundColor: COLORS.black,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    padding: 8,
    gap: 8,
  },
  image: {
    height: 38,
    width: 38,
    borderRadius: 8,
  },
  infoSection: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  smallIcon: {
    height: 12,
    width: 12,
  },
  verifiedIcon: {
    height: 14,
    width: 14,
  },
  radioIcon: {
    height: 40,
    width: 40,
  },
  playIcon: {
    height: 40,
    width: 40,
  },
  loaderContainer: {
    height: 40,
    width: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  bottomGradient: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 35,
    borderRadius: 16,
    overflow: "hidden",
  },
  dot: {
    height: 4,
    width: 4,
    borderRadius: 99,
    marginHorizontal: 2,
  },
});
