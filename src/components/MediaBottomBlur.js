import { BlurView } from "@react-native-community/blur";
import MaskedView from "@react-native-masked-view/masked-view";
import { getSegmentsAverageColor } from "@somesoap/react-native-image-palette";
import { memo, useEffect, useState } from "react";
import { Image, Platform, StyleSheet, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";

/**
 * Figma post media — bottom controls frame (367 × 56, pad 16/8/8/8):
 * progressive "Background blur" + "Linear" fill at 16%.
 *
 * The Figma blur keeps the media's own colours (no white/grey wash) and
 * grows stronger towards the bottom edge. A UIBlurEffect always adds a tint,
 * so for images we blur the image itself (Image.blurRadius = pure Gaussian)
 * and reveal it through an eased gradient mask — the same masking idea as
 * Viral's ProgressiveBlur. Videos can't be re-drawn blurred, so they use the
 * thinnest native material through the same mask.
 */
const STEPS = 20;
const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
// mask alpha: 0 at the top of the band → 1 at the bottom edge
const MASK_COLORS = [];
const MASK_LOCATIONS = [];
for (let i = 0; i <= STEPS; i += 1) {
  const p = i / STEPS;
  MASK_COLORS.push(`rgba(0, 0, 0, ${easeInOutCubic(p).toFixed(3)})`);
  MASK_LOCATIONS.push(p);
}
// `edge="top"`: the same band mirrored (strongest at the top edge), e.g. the
// Shows "Create An Episode" preview's top frame
const MASK_COLORS_TOP = [...MASK_COLORS].reverse();

export const MEDIA_BLUR_BAND = 56;

// Client (Nov 26): "the progressive blur here you can adapt to dynamic color
// based on the image" — the band's fill takes the average colour of the
// image's own bottom strip (Apple Music / lock-screen look), darkened a
// little so the white controls on it stay readable. Cached per image + band.
const ADAPTIVE_DARKEN = 0.72;
const adaptiveCache = new Map();
const toRgbString = (hex) => {
  const m = /^#?([0-9a-f]{6})/i.exec(String(hex || ""));
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    .map((c) => Math.round(c * ADAPTIVE_DARKEN))
    .join(", ");
};
const useAdaptiveTint = (uri, enabled, fromY, toY) => {
  const key = enabled && uri ? `${uri}|${fromY}|${toY}` : null;
  const [rgb, setRgb] = useState(() => (key ? adaptiveCache.get(key) || null : null));
  useEffect(() => {
    if (!key) {
      setRgb(null);
      return undefined;
    }
    if (adaptiveCache.has(key)) {
      setRgb(adaptiveCache.get(key));
      return undefined;
    }
    let alive = true;
    getSegmentsAverageColor(uri, [{ fromX: 0, toX: 100, fromY, toY }])
      .then((colors) => {
        const value = toRgbString(colors?.[0]);
        if (!value) return;
        adaptiveCache.set(key, value);
        if (alive) setRgb(value);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key, uri, fromY, toY]);
  return rgb;
};

const MediaBottomBlur = ({
  uri,
  isVideo = false,
  width,
  mediaHeight,
  height = MEDIA_BLUR_BAND,
  // Figma "Background blur" 16 — Figma's radius is twice the Gaussian sigma
  // (Figma 16 = CSS backdrop-filter blur(8px)); the 3× export shows a mild
  // blur with the belt / text still readable, so sigma 8 here
  blurRadius = 8,
  borderBottomLeftRadius = 8,
  borderBottomRightRadius = 8,
  edge = "bottom",
  // Figma "Linear" fill colour (#121212 on the Shows preview, black on posts)
  tint = "0, 0, 0",
  // Figma "Linear" fill layer opacity (16% on posts / Shows preview)
  fillOpacity = 0.16,
  // feed posts: fill with the image's own colour (see useAdaptiveTint)
  adaptiveTint = false,
  // fill opacity at the outer edge when the adaptive colour is used
  adaptiveFillOpacity = 0.56,
}) => {
  const top = edge === "top";
  // the strip of the image this band covers, in % of the image height
  const bandPct =
    mediaHeight > 0 ? Math.min(100, Math.round((height / mediaHeight) * 100)) : 35;
  const adaptiveRgb = useAdaptiveTint(
    uri,
    adaptiveTint && !isVideo,
    top ? 0 : 100 - bandPct,
    top ? bandPct : 100,
  );
  const fillRgb = adaptiveRgb || tint;
  const fillA = adaptiveRgb ? adaptiveFillOpacity : fillOpacity;
  const radii = top
    ? { borderTopLeftRadius: borderBottomLeftRadius, borderTopRightRadius: borderBottomRightRadius }
    : { borderBottomLeftRadius, borderBottomRightRadius };
  const mask = (
    <LinearGradient
      colors={top ? MASK_COLORS_TOP : MASK_COLORS}
      locations={MASK_LOCATIONS}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
  );

  let blurred = null;
  if (Platform.OS === "ios") {
    // iOS, images and videos alike: the system variable blur (patched
    // BlurView, progressiveDirection) — the radius itself ramps from
    // blurRadius at the outer edge to 0 at the inner one, exactly like
    // iOS's own progressive blur (client, Nov 2026: "same progressive blur
    // as iOS" on post images). tintFree keeps the media's own colours (the
    // Figma fill below is the only tint). No MaskedView around it — a
    // masked ancestor makes a UIVisualEffectView render unblurred.
    blurred = (
      <BlurView
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
        blurType="dark"
        tintFree
        // Figma "Background blur" 16 = Gaussian sigma 8 (blurRadius)
        blurAmount={blurRadius * 2}
        progressiveDirection={edge}
        progressiveStart={0}
        overlayColor="transparent"
        reducedTransparencyFallbackColor="rgba(18, 18, 18, 0.4)"
      />
    );
  } else if (!isVideo && uri) {
    // Android images: a pure Gaussian copy of the image revealed through
    // the eased mask (no variable blur there)
    blurred = (
      <MaskedView style={StyleSheet.absoluteFill} maskElement={mask}>
        <Image
          source={{ uri }}
          blurRadius={blurRadius}
          resizeMode="cover"
          style={{
            position: "absolute",
            left: 0,
            top: top ? 0 : -(mediaHeight - height),
            width,
            height: mediaHeight,
          }}
        />
      </MaskedView>
    );
  }

  return (
    <View
      pointerEvents="none"
      style={[styles.band, top ? styles.bandTop : styles.bandBottom, { height }, radii]}
    >
      {blurred}
      {/* Figma "Linear" fill (@fillOpacity): clear at the inner edge → dark at the outer */}
      <LinearGradient
        colors={
          top
            ? [`rgba(${fillRgb}, ${fillA})`, `rgba(${fillRgb}, 0)`]
            : [`rgba(${fillRgb}, 0)`, `rgba(${fillRgb}, ${fillA})`]
        }
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
};

export default memo(MediaBottomBlur);

const styles = StyleSheet.create({
  band: {
    position: "absolute",
    left: 0,
    right: 0,
    overflow: "hidden",
    zIndex: 1,
  },
  bandBottom: {
    bottom: 0,
  },
  bandTop: {
    top: 0,
  },
});
