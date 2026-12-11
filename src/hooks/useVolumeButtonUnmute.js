import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { useDispatch, useStore } from "react-redux";
import { setDeviceSilent, setVideoMuted } from "../store/reducer/playerSlice";

/** Volume values from the OS are 0–1 floats; treat anything this low as 0. */
const SILENT_VOLUME = 0.001;

// react-native-volume-manager is a native module: it needs
// `yarn add react-native-volume-manager` + `pod install` + a rebuild. Until
// then the app must not crash, so it is loaded lazily and the hook simply
// keeps the mute state the user set.
let VolumeManager = null;
try {
  // eslint-disable-next-line global-require
  VolumeManager = require("react-native-volume-manager").VolumeManager || null;
} catch (e) {
  VolumeManager = null;
}

/**
 * Ported from Viral (`hooks/useVolumeButtonUnmute.ts`, client recording,
 * 6 Oct — Instagram behaviour):
 * - On launch, post videos start muted if the phone volume is 0, unmuted
 *   otherwise (the persisted mute state is not carried over).
 * - While videos are muted, one press of the hardware volume-up button
 *   unmutes them. Volume-down leaves the mute state alone.
 * - Publishes `player.deviceSilent` (volume is 0).
 * Mounted once at the app root; reads `player.videoMuted` through the store
 * so volume changes never re-render anything.
 */
export function useVolumeButtonUnmute() {
  const dispatch = useDispatch();
  const store = useStore();
  const lastVolumeRef = useRef(null);

  useEffect(() => {
    if (!VolumeManager || Platform.OS === "web") return undefined;
    let cancelled = false;

    VolumeManager.getVolume()
      .then((result) => {
        if (cancelled) return;
        const volume = typeof result === "number" ? result : result?.volume;
        if (typeof volume !== "number") return;
        if (lastVolumeRef.current === null) lastVolumeRef.current = volume;
        const silent = volume <= SILENT_VOLUME;
        dispatch(setDeviceSilent(silent));
        dispatch(setVideoMuted(silent));
      })
      .catch(() => {});

    // iOS only reports volume-button changes while the app's audio session
    // is active; a muted player never activates it, so do it ourselves
    // (and again on every foreground).
    const activateSession = () => {
      if (Platform.OS !== "ios") return;
      try {
        VolumeManager.setActive?.(true, true)?.catch?.(() => {});
      } catch (e) {}
    };
    const activateTimer = setTimeout(activateSession, 1000);
    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") activateSession();
    });

    const handleVolume = (volume) => {
      if (typeof volume !== "number") return;
      const previous = lastVolumeRef.current;
      if (previous !== null && Math.abs(volume - previous) < 0.001) return;
      lastVolumeRef.current = volume;
      const silent = volume <= SILENT_VOLUME;
      if (store.getState()?.player?.deviceSilent !== silent) {
        dispatch(setDeviceSilent(silent));
      }
      if (previous === null || volume <= previous) return;
      if (store.getState()?.player?.videoMuted) dispatch(setVideoMuted(false));
    };

    let subscription = null;
    try {
      subscription = VolumeManager.addVolumeListener((e) =>
        handleVolume(typeof e === "number" ? e : e?.volume),
      );
    } catch (e) {}

    // Backup for the event: iOS doesn't always send volume-change events
    // (never on the Simulator, and not while the audio session is inactive).
    // Perf: a native call every 500ms for the whole session; once a second
    // is plenty for a backup (the listener above reacts at once).
    const pollTimer = setInterval(() => {
      if (AppState.currentState !== "active") return;
      VolumeManager.getVolume()
        .then((result) => {
          if (!cancelled) {
            handleVolume(typeof result === "number" ? result : result?.volume);
          }
        })
        .catch(() => {});
    }, 1000);

    return () => {
      cancelled = true;
      clearTimeout(activateTimer);
      clearInterval(pollTimer);
      appStateSub.remove();
      subscription?.remove?.();
    };
  }, [dispatch, store]);
}

export default useVolumeButtonUnmute;
