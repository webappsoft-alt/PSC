import { memo } from "react";
import PscLoader from "./PscLoader";

/**
 * Drop-in for ActivityIndicator (client, Dec 7: "If you use the loading
 * animation put the PSC logo again for all"): same props, renders the PSC
 * star loader (single line traced around the outline).
 * size: "small" → 20 (iOS small spinner box), "large" → 32 (Figma loader),
 * or a number.
 */
const PscSpinner = ({ size = "small", color = "#FFFFFF", style, animating = true, testID }) => {
  if (animating === false) return null;
  const px = typeof size === "number" ? size : size === "large" ? 32 : 20;
  return <PscLoader size={px} color={color || "#FFFFFF"} style={style} testID={testID} />;
};

export default memo(PscSpinner);
