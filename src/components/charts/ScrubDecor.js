import { Defs, G, Line, LinearGradient, Rect, Stop, ClipPath } from "react-native-svg";

/**
 * Chart scrub design (client reference, Nov 2026): while the finger is on
 * the graph, everything after the finger is greyscale (the "future"), the
 * vertical marker is dashed above the point and a colour → transparent
 * gradient bar below it, and the horizontal level line continues dashed and
 * grey into the future area. Pure SVG children — drop them inside the
 * chart's <Svg> around the coloured / grey copies of the line.
 *
 * Usage:
 *   <Svg>
 *     <ScrubDefs id="stock" color={UP} x={tip?.x} plotW={plotW} plotH={PLOT_H} />
 *     <G clipPath={tip ? "url(#stock-past)" : undefined}>…coloured line + area…</G>
 *     {tip && <G clipPath="url(#stock-future)">…same line + area in grey…</G>}
 *     {tip && <ScrubMarker id="stock" color={UP} x={tip.x} y={tip.y} plotW={plotW} plotH={plotH} />}
 *   </Svg>
 */
export const GREY_LINE = "rgba(255, 255, 255, 0.32)";
export const GREY_AREA = "rgba(255, 255, 255, 0.12)";

export const ScrubDefs = ({ id, color, x, plotW, plotH }) => {
  const px = Number.isFinite(x) ? Math.max(0, Math.min(plotW, x)) : plotW;
  return (
    <Defs>
      <ClipPath id={`${id}-past`}>
        <Rect x={0} y={0} width={Math.max(0, px)} height={plotH} />
      </ClipPath>
      <ClipPath id={`${id}-future`}>
        <Rect x={px} y={0} width={Math.max(0, plotW - px)} height={plotH} />
      </ClipPath>
      <LinearGradient id={`${id}-bar`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={color} stopOpacity={0.9} />
        <Stop offset="1" stopColor={color} stopOpacity={0} />
      </LinearGradient>
      <LinearGradient id={`${id}-grey-area`} x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.16} />
        <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
      </LinearGradient>
    </Defs>
  );
};

export const ScrubMarker = ({ id, color, x, y, plotW, plotH }) => (
  <G pointerEvents="none">
    {/* dashed above the point */}
    <Line x1={x} x2={x} y1={0} y2={Math.max(0, y - 6)} stroke={color} strokeWidth={1} strokeDasharray="4 4" />
    {/* gradient bar below the point */}
    <Rect x={x - 1} y={y + 6} width={2} height={Math.max(0, plotH - y - 6)} fill={`url(#${id}-bar)`} />
    {/* level line, dashed and grey over the future */}
    <Line x1={x + 6} x2={plotW} y1={y} y2={y} stroke={GREY_LINE} strokeWidth={1} strokeDasharray="4 4" />
    {/* the point: colour with a white ring */}
    <Rect x={x - 5} y={y - 5} width={10} height={10} rx={5} fill="#FFFFFF" />
    <Rect x={x - 3.5} y={y - 3.5} width={7} height={7} rx={3.5} fill={color} />
  </G>
);
