import { useRef } from "react";
import { PanResponder, View } from "react-native";

/**
 * The shutter's touch area (Story camera, Short camera) — Instagram-style
 * recording controls (client, Dec 10: "lock hands-free and zoom, recording
 * a video is difficult"):
 *  · hold → record (after `startDelay`; 0 = at once),
 *  · while holding, slide up → zoom (0 → 1 over ZOOM_TRAVEL pt),
 *  · while holding, slide left onto the lock → hands-free (keeps recording
 *    after the finger lifts; a tap on the shutter then stops it),
 *  · a quick tap → onTap (photo, or stop a hands-free recording).
 *
 * Hold vs tap is decided on the touches' own (native) timestamps, not only
 * on the JS timer: right after the camera opens the JS thread is busy, the
 * timer fired after the release had already been handled, and a long press
 * took a photo instead of recording (client recording, Dec 11).
 */
const ZOOM_TRAVEL = 260;
const LOCK_SLIDE = 48;

const RecordGestureArea = ({
  children,
  style,
  disabled,
  startDelay = 0,
  onStart,
  onStop,
  onTap,
  onZoom,
  onLock,
  // read at release: a locked recording keeps going
  isLocked,
  // finger down / up on the shutter (e.g. lock the pager for the hold)
  onTouchBegin,
  onTouchEnd,
}) => {
  const h = useRef({}).current;
  h.props = { disabled, startDelay, onStart, onStop, onTap, onZoom, onLock, isLocked, onTouchBegin, onTouchEnd };

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => !h.props.disabled,
      onMoveShouldSetPanResponder: () => !h.props.disabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        h.started = false;
        h.locked = false;
        h.downAt = e?.nativeEvent?.timestamp;
        h.props.onTouchBegin?.();
        const begin = () => {
          h.timer = null;
          h.started = true;
          h.props.onStart?.();
        };
        if (h.props.startDelay > 0) h.timer = setTimeout(begin, h.props.startDelay);
        else begin();
      },
      onPanResponderMove: (e, g) => {
        if (!h.started) {
          // the finger has been down long enough, the timer is just late
          if (h.timer && heldFor(e) >= h.props.startDelay) {
            clearTimeout(h.timer);
            h.timer = null;
            h.started = true;
            h.props.onStart?.();
          }
          return;
        }
        // up = zoom in (finger above the shutter)
        const f = Math.max(0, Math.min(1, -g.dy / ZOOM_TRAVEL));
        h.props.onZoom?.(f);
        if (!h.locked && g.dx < -LOCK_SLIDE && Math.abs(g.dy) < 80) {
          h.locked = true;
          h.props.onLock?.();
        }
      },
      onPanResponderRelease: (e) => end(e),
      onPanResponderTerminate: (e) => end(e),
    }),
  ).current;

  function heldFor(e) {
    const now = e?.nativeEvent?.timestamp;
    if (typeof now !== "number" || typeof h.downAt !== "number") return 0;
    return now - h.downAt;
  }

  function end(e) {
    h.props.onTouchEnd?.();
    if (h.timer) {
      clearTimeout(h.timer);
      h.timer = null;
      // a hold the busy JS thread never got to start is not a tap: no photo
      if (h.props.startDelay > 0 && heldFor(e) >= h.props.startDelay + 100) return;
      h.props.onTap?.();
      return;
    }
    if (!h.started) return;
    h.started = false;
    const locked = h.locked || h.props.isLocked?.();
    if (!locked) h.props.onStop?.();
  }

  return (
    <View style={style} {...responder.panHandlers}>
      {children}
    </View>
  );
};

export default RecordGestureArea;
