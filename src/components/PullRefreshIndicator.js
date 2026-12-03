import { useCallback, useMemo, useRef } from "react";
import { Animated, Platform, StyleSheet } from "react-native";
import PscLoader from "./PscLoader";

/**
 * iOS draws the RefreshControl spinner at the very top of the list, under a
 * floating (blurred) header, so it can't be seen. Same fix as the Home feed:
 * the RefreshControl gets `tintColor="transparent"` on iOS and this spinner
 * is drawn just below the header, fading in with the pull and staying while
 * refreshing.
 *   const pull = usePullScroll();
 *   <List onScroll={pull.onScroll} refreshControl={<RefreshControl tintColor={PULL_TINT} … />} />
 *   <PullRefreshIndicator scrollY={pull.scrollY} refreshing={refreshing} top={headerInset} />
 */
export const PULL_TINT = Platform.OS === "ios" ? "transparent" : undefined;

export const usePullScroll = () => {
  const scrollY = useRef(new Animated.Value(0)).current;
  const onScroll = useCallback((e) => scrollY.setValue(e.nativeEvent.contentOffset.y), [scrollY]);
  return { scrollY, onScroll };
};

const PullRefreshIndicator = ({ scrollY, refreshing, top = 0, color = "#FFFFFF" }) => {
  // built once (a per-render interpolation froze on Fabric). The loader rides
  // 12pt above the list's top edge, inside the gap the pull opens, so it
  // never sits on the content; it shows once the gap fits it.
  const opacity = useMemo(
    () => scrollY.interpolate({ inputRange: [-56, -44], outputRange: [1, 0], extrapolate: "clamp" }),
    [scrollY],
  );
  const shift = useMemo(
    () => scrollY.interpolate({ inputRange: [-200, 0], outputRange: [200 - 44, -44], extrapolate: "clamp" }),
    [scrollY],
  );
  if (Platform.OS !== "ios") return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wrap,
        {
          // Figma Home-Feed: the 32pt PSC loader, 12 above the content
          top,
          opacity,
          transform: [{ translateY: shift }],
        },
      ]}
    >
      <PscLoader color={color} />
    </Animated.View>
  );
};

export default PullRefreshIndicator;

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center", zIndex: 5 },
});
