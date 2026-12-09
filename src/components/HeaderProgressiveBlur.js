import { BlurView } from "@react-native-community/blur";
import { memo, useCallback, useState } from "react";
import { Animated, Platform, StyleSheet, View } from "react-native";
import LinearGradient from "react-native-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "../contexts/ThemeContext";

/**
 * Figma "Header" / nav container background — a frosted overlay, never a
 * solid hide (client rule): the content stays visible through it, blurred.
 *
 * Behind the header's own content the blur is full strength (Figma radius
 * 16, plus a light #121212 tint so titles and chips stay readable); past the
 * header's inner edge it eases out over a `fade` band (Figma: progressive
 * blur 16 → 0) that hangs over the content.
 *
 * iOS renders a UIVisualEffectView under a masked parent unblurred (that was
 * the "progressive blur is completely off" bug): on iOS the mask sits on the
 * effect view itself (patches/@react-native-community+blur — props
 * progressiveDirection / progressiveStart). A single masked blur only fades
 * a fully-blurred copy over the sharp content — a smeared double image at
 * the edge (client: "scattered") — so the patched BlurView stacks five blurs
 * whose radii add up to blurAmount and drop out one by one across the band:
 * the blur radius itself ramps to 0. Android steps the band down in thin
 * strips.
 *
 * Client rule: the blur is there only while content sits under the header /
 * footer. Pass `visible` (an Animated 0 → 1 value from useScrollEdgeBlur);
 * without it the blur is always on (headers over full-bleed media).
 */
export const HEADER_BLUR_RADIUS = 16;
// fade band past the header / footer inner edge. Client (Nov 2026): "same
// progressive blur as iOS" — the blur ramps out over a band that hangs into
// the content (iOS folder / nav bars), no hard edge at the header or bar
// (Figma nav container band: 32).
export const EDGE_FADE = 32;
// tint behind the header content: frosted, not a solid fill
export const HEADER_FILL_ALPHA = 0.64;
// strips the fade band is cut into
const BAND_STRIPS = 8;
// screen footers (buttons over content): #121212 0% → 64% over the band.
// The tab-bar nav container (TabStack) follows Figma Home-Feed 7981:4119
// instead: one linear #121212 0% → 100% over its whole band (tintMode
// "linear", fillAlpha 1).
// Figma screen footers (Job-Listing 8005:8778, Publish-A-Post "Frame 10"):
// #121212 0 % → 100 % top → bottom over the 0 → 16 progressive blur, so the
// button sits on an (almost) solid page colour. Client (Dec 3, Add A
// Product): the footer was "not having enough opacity as Figma" (64 %).
export const FOOTER_FILL_ALPHA = 1;

/**
 * Header look (client, Nov 13 — Make It Animated "Instagram header"): instead
 * of a flat frosted bar that eases out over a short band, the blur and the
 * tint ramp down across the whole header, so the content under the circles
 * and pill tabs stays colourful and only the status-bar area is fully
 * frosted. Same masked-blur technique (BlurView + gradient mask) as before;
 * set to "band" to go back to the previous header.
 */
export const HEADER_BLUR_LOOK = "ramp";
// "ramp": full blur and tint over the top RAMP_START of the header, then
// both ease to 0 by its inner edge (+ the overhang band)
const RAMP_START = 0.35;
// Figma "Header" (5744:5232, 7465:9621, 3339:2187 …): fill #121212
// 100 % → 0 % top → bottom across the header, over the 16 → 0 progressive
// blur. Client (Dec 3): the header tint was too weak (64 %) "compared to the
// Figma" — the tint now follows the Figma gradient exactly.
const RAMP_ALPHA = [1, 0];

// ease-in curve (t²·(3−2t) shaped) for "linear" tints, inner edge → outer
const EASED_TINT_LOCATIONS = [0, 0.2, 0.4, 0.6, 0.8, 1];
const EASED_TINT_STOPS = EASED_TINT_LOCATIONS.map((t) => t * t * (3 - 2 * t));

const toRgb = (color, fallback) => {
  if (typeof color !== "string") return fallback;
  const hex = color.replace("#", "");
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ");
  }
  const m = color.match(/rgba?\(([^)]+)\)/);
  return m ? m[1].split(",").slice(0, 3).join(",") : fallback;
};

export const EdgeProgressiveBlur = memo(
  ({
    edge = "top",
    visible,
    color,
    fillAlpha = HEADER_FILL_ALPHA,
    // band (pt) over which the blur eases out at the inner edge
    fade = EDGE_FADE,
    // how far the band hangs past the parent (0 = the band is inside it)
    overhang = fade,
    // "band": tint flat behind the content, fading out over the band
    // (header); "linear": one gradient 0 → fillAlpha across the whole
    // height (Figma nav container); "ramp": blur and tint both ease out
    // from RAMP_START of the height (HEADER_BLUR_LOOK)
    tintMode = "band",
    style,
  }) => {
    const { themeMode, colors } = useTheme();
    const isLight = themeMode === "light";
    const [total, setTotal] = useState(0);
    const onLayout = useCallback((e) => {
      const h = Math.round(e.nativeEvent.layout.height);
      setTotal((prev) => (prev === h ? prev : h));
    }, []);
    const rgb = toRgb(
      color || colors?.background,
      isLight ? "250, 250, 250" : "18, 18, 18",
    );
    // iOS: a plain, tint-free blur (patched BlurView `tintFree`) — every
    // native material washes a dark page grey, which showed as a visible
    // haze band under the header / above the bar even over flat #121212.
    // Figma's background blur has no tint of its own; the tint below is the
    // Figma fill.
    const blurType = isLight ? "light" : "dark";
    const top = edge === "top";
    const ramp = tintMode === "ramp";
    // ramp: the band is everything past RAMP_START of the height
    const band =
      ramp && total > 0 ? total - Math.round(total * RAMP_START) : fade;
    const body = Math.max(0, total - band);
    // outer edge → inner edge: full blur behind the header content, then
    // the band is cut into thin strips whose blur fades out step by step
    // (radius and opacity), so there is no hard edge where it ends. The
    // layers sit side by side (never stacked) so the material tint is even.
    const strip = Math.max(1, Math.round(band / BAND_STRIPS));
    const bodyPx = Math.round(body);
    const layers =
      total > 0
        ? [
            {
              key: "body",
              start: 0,
              height: bodyPx,
              radius: HEADER_BLUR_RADIUS,
              opacity: 1,
            },
            ...Array.from({ length: BAND_STRIPS }, (_, i) => {
              const t = (i + 1) / (BAND_STRIPS + 1);
              return {
                key: `band${i}`,
                // whole points, edge to edge: an overlap reads as a line
                start: bodyPx + strip * i,
                height: strip,
                radius: Math.max(1, Math.round(HEADER_BLUR_RADIUS * (1 - t))),
                opacity: 1 - t,
              };
            }),
          ]
        : [];
    const fadeStart = total > 0 ? body / total : 1;
    const tint = ramp
      ? // Figma: one straight gradient across the whole header
        {
          colors: (top ? RAMP_ALPHA : [...RAMP_ALPHA].reverse()).map(
            (a) => `rgba(${rgb}, ${a})`,
          ),
          locations: [0, 1],
        }
      : tintMode === "plain"
      ? // Figma screen footer: straight 0 → fillAlpha across the height
        {
          colors: top
            ? [`rgba(${rgb}, ${fillAlpha})`, `rgba(${rgb}, 0)`]
            : [`rgba(${rgb}, 0)`, `rgba(${rgb}, ${fillAlpha})`],
          locations: [0, 1],
        }
      : tintMode === "linear"
      ? // eased (ease-in from the inner edge), not a straight line: a linear
        // ramp starts with a visible slope at its inner edge
        {
          colors: (top ? [...EASED_TINT_STOPS].reverse() : EASED_TINT_STOPS).map(
            (k) => `rgba(${rgb}, ${(fillAlpha * k).toFixed(3)})`,
          ),
          locations: EASED_TINT_LOCATIONS,
        }
      : top
      ? {
          colors: [
            `rgba(${rgb}, ${fillAlpha})`,
            `rgba(${rgb}, ${fillAlpha})`,
            `rgba(${rgb}, 0)`,
          ],
          locations: [0, fadeStart, 1],
        }
      : {
          colors: [
            `rgba(${rgb}, 0)`,
            `rgba(${rgb}, ${fillAlpha})`,
            `rgba(${rgb}, ${fillAlpha})`,
          ],
          locations: [0, 1 - fadeStart, 1],
        };

    return (
      <Animated.View
        pointerEvents="none"
        onLayout={onLayout}
        style={[
          styles.fill,
          top ? { bottom: -overhang } : { top: -overhang },
          visible != null ? { opacity: visible } : null,
          style,
        ]}
      >
        {Platform.OS === "ios" ? (
          // iOS: one blur with a gradient mask on the effect view itself
          // (patched @react-native-community/blur): full strength behind the
          // header content, easing to 0 across the band — a true progressive
          // edge, no seams
          <BlurView
            pointerEvents="none"
            style={StyleSheet.absoluteFill}
            blurType={blurType}
            tintFree
            blurAmount={HEADER_BLUR_RADIUS}
            progressiveDirection={edge}
            progressiveStart={total > 0 ? fadeStart : 0.6}
            overlayColor="transparent"
            reducedTransparencyFallbackColor={`rgba(${rgb}, 0.9)`}
          />
        ) : (
          layers.map((layer) => (
            <BlurView
              key={layer.key}
              pointerEvents="none"
              style={[
                styles.layer,
                top ? { top: layer.start } : { bottom: layer.start },
                { height: layer.height, opacity: layer.opacity },
              ]}
              blurType={blurType}
              blurAmount={layer.radius}
              overlayColor="transparent"
              reducedTransparencyFallbackColor={`rgba(${rgb}, 0.9)`}
            />
          ))
        )}
        {fillAlpha > 0 ? (
          <LinearGradient
            pointerEvents="none"
            colors={tint.colors}
            locations={tint.locations}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
      </Animated.View>
    );
  },
);

/** Header background (Figma Header › progressive background blur). */
const HeaderProgressiveBlur = ({ style, color, visible, fade, overhang }) => (
  <EdgeProgressiveBlur
    edge="top"
    visible={visible}
    color={color}
    fade={fade}
    // iOS (client's folder reference): the ramp already eases the blur out
    // across the header itself, reaching 0 at its bottom edge — the content
    // below the header is sharp. A 32pt overhang kept smearing the first
    // row under the header (Profile "Insufficient Data", Nov 26).
    overhang={overhang ?? (HEADER_BLUR_LOOK === "ramp" ? 0 : undefined)}
    tintMode={HEADER_BLUR_LOOK}
    style={style}
  />
);

export default memo(HeaderProgressiveBlur);

/**
 * Footer background: the blur ramps 0 → 16 across the `fade` band above the
 * bar (Figma nav container: 32) and is full under it; tint per `tintMode`.
 */
// iOS-style long ramp above screen footers (buttons over content): 32pt went
// from crisp to fully frosted in less than a heading's height, so large text
// scrolling under a footer read as sliced (Event Detail, Nov 26)
// 40: 64 made footers look far too tall (senior, Nov 26)
// 24 (client, Dec 3: the band above the footer was "too big"): the footer
// plus its band now spans ~the Figma 112pt footer frame
export const FOOTER_EDGE_FADE = 24;
// Figma screen footer ("Frame 10": pad 12 / 12 / 34 / 12 + 48 button = 94).
// The footer blur is never shorter than this, whatever padding a screen's
// own footer content uses, so every button footer in the app gets the same
// blur height and strength (client, Dec 4: Add A Product's footer blur was
// taller than Publish A Post's).
export const FOOTER_STANDARD_HEIGHT = 94;

export const FooterProgressiveBlur = memo(
  ({ style, color, visible, fillAlpha, fade, overhang, tintMode }) => (
    <EdgeProgressiveBlur
      edge="bottom"
      visible={visible}
      color={color}
      fillAlpha={fillAlpha ?? FOOTER_FILL_ALPHA}
      fade={fade ?? FOOTER_EDGE_FADE}
      overhang={overhang ?? fade ?? FOOTER_EDGE_FADE}
      // Figma footers: a straight #121212 0 → 100 % gradient
      tintMode={tintMode ?? "plain"}
      style={style}
    />
  ),
);

/**
 * For screens that don't use ScreenWrapper's header: floats `children` over
 * the content at y 0 (adds the status-bar inset unless `includeStatusBar` is
 * false because the header already handles it) with the progressive blur
 * behind, and reports its total height so the scroll content can start below
 * it (contentContainerStyle paddingTop / progressViewOffset). Pass `visible`
 * from useScrollEdgeBlur so the blur only shows over scrolled content.
 */
export const FloatingBlurHeader = ({
  children,
  onHeightChange,
  includeStatusBar = true,
  style,
  color,
  visible,
}) => {
  const insets = useSafeAreaInsets();
  const onLayout = useCallback(
    (e) => onHeightChange?.(Math.round(e.nativeEvent.layout.height)),
    [onHeightChange],
  );
  return (
    <View
      pointerEvents="box-none"
      onLayout={onLayout}
      style={[
        styles.floating,
        { paddingTop: includeStatusBar ? insets.top : 0 },
        style,
      ]}
    >
      <HeaderProgressiveBlur color={color} visible={visible} />
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  fill: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  layer: {
    position: "absolute",
    left: 0,
    right: 0,
  },
  floating: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 999,
  },
});
