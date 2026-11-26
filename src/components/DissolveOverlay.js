import { memo, useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";

/**
 * "Token reduction" dissolve (client reference, Nov 2026): the card fades
 * while a cloud of small particles lifts off it, drifts away and dies out.
 * Used when a post is deleted.
 *
 * One native-driven progress value drives every particle (each one maps it
 * through its own random drift / lifetime), so ~160 views cost one
 * animation. Place it absolutely over the element to dissolve.
 */
const COLS = 12;
const ROWS = 14;
const COUNT = COLS * ROWS;

const rand = (min, max) => min + Math.random() * (max - min);

const DissolveOverlay = ({
  active,
  width,
  height,
  color = "#D6FF4F",
  duration = 900,
  onDone,
  style,
}) => {
  const progress = useRef(new Animated.Value(0)).current;
  const doneRef = useRef(false);

  // one random drift / life per particle, fixed for this overlay's life
  const particles = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        return {
          x: ((col + rand(0.1, 0.9)) / COLS) * (width || 1),
          y: ((row + rand(0.1, 0.9)) / ROWS) * (height || 1),
          dx: rand(-70, 70),
          dy: rand(-140, -20),
          size: rand(2, 4.5),
          // particle i starts leaving at `start` and is gone at `end`
          start: rand(0, 0.45),
          end: rand(0.7, 1),
        };
      }),
    [width, height],
  );

  useEffect(() => {
    if (!active) return undefined;
    doneRef.current = false;
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished && !doneRef.current) {
        doneRef.current = true;
        onDone?.();
      }
    });
    return () => anim.stop();
  }, [active, duration, onDone, progress]);

  if (!active || !width || !height) return null;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {particles.map((p, i) => {
        const inputRange = [0, p.start, p.end, 1];
        return (
          <Animated.View
            key={i}
            style={{
              position: "absolute",
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
              borderRadius: p.size / 2,
              backgroundColor: color,
              opacity: progress.interpolate({
                inputRange,
                outputRange: [0, 1, 0, 0],
              }),
              transform: [
                {
                  translateX: progress.interpolate({
                    inputRange,
                    outputRange: [0, 0, p.dx, p.dx],
                  }),
                },
                {
                  translateY: progress.interpolate({
                    inputRange,
                    outputRange: [0, 0, p.dy, p.dy],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
};

export default memo(DissolveOverlay);
