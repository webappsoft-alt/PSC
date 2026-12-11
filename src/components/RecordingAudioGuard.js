import { Platform, StyleSheet } from "react-native";
import Video from "react-native-video";

/**
 * Keeps the microphone in recorded videos (iOS).
 *
 * Dec 11 (client, real iPhone: "the recorded video has no audio"):
 * vision-camera switches the shared AVAudioSession to playAndRecord when a
 * recording starts. That category change fires a route-change notification,
 * and react-native-video's AudioSessionManager (active whenever ANY player
 * is mounted — the Feed / Shorts pages stay mounted behind the camera)
 * answered it by setting the category straight back to `.playback`, which
 * has no input: the clip got a silent audio track.
 *
 * react-native-video skips its session management while any mounted player
 * has `disableAudioSessionManagement`. This invisible, source-less player
 * carries it while a camera screen needs the microphone; when it unmounts,
 * the players manage the session again (silent switch etc.).
 */
const RecordingAudioGuard = ({ active = true }) => {
  if (!active || Platform.OS !== "ios") return null;
  return (
    <Video
      disableAudioSessionManagement
      paused
      muted
      pointerEvents="none"
      style={styles.hidden}
    />
  );
};

const styles = StyleSheet.create({
  hidden: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0,
  },
});

export default RecordingAudioGuard;
