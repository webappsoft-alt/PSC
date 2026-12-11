import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Dimensions,
  Image,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import FastImage from "react-native-fast-image";

import CustomModal from "./CustomModal";
import GlassBackButton from "./GlassBackButton";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BlurView } from "@react-native-community/blur";
import { Images } from "../assets/images";

const { width, height } = Dimensions.get("window");

// Perf: this was declared INSIDE ImageFast's render — a new component type
// on every render, so the placeholder remounted and started another
// never-stopped shimmer loop each time a loading image's parent re-rendered.
// One module-level component; the loop stops when the placeholder leaves.
const SkeletonLoader = () => {
  const animatedValue = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(animatedValue, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(animatedValue, {
          toValue: 0,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animatedValue]);

  const interpolatedBackground = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["#e0e0e0", "#c0c0e0"],
  });

  return (
    <View style={styles.skeletonContainer}>
      <Animated.View
        style={[
          styles.skeleton,
          { backgroundColor: interpolatedBackground },
        ]}
      />
      <Animated.View
        style={[
          styles.skeleton,
          styles.skeletonShort,
          { backgroundColor: interpolatedBackground },
        ]}
      />
      <Animated.View
        style={[
          styles.skeleton,
          { backgroundColor: interpolatedBackground },
        ]}
      />
    </View>
  );
};

const ImageFast = forwardRef(
  (
    {
      source,
      style,
      resizeMode,
      isView,
      onLongPress,
      loading,
      children,
      onPress,
      hitSlop,
      removeLoading,
      tintColor, // optional tint
    },
    ref,
  ) => {
    const [isImageLoading, setIsImageLoading] = useState(false);
    const [isViewModal, setIsViewModal] = useState(false);
    const insets = useSafeAreaInsets();

    useImperativeHandle(ref, () => ({
      showModal: () => setIsViewModal(true),
      hideModal: () => setIsViewModal(false),
    }));

    return (
      <TouchableOpacity
        hitSlop={hitSlop}
        onPress={isView ? () => setIsViewModal(true) : onPress}
        onLongPress={onLongPress}
        delayLongPress={280}
        activeOpacity={0.6}
        disabled={!isView && !onPress}
        style={[
          style,
          { overflow: "hidden" },
          (loading || isImageLoading) && styles.centered,
        ]}
      >
        {isViewModal && (
          <CustomModal
            isBlur
            isVisible={isViewModal}
            onDisable={() => setIsViewModal(false)}
          >
            {/* app close button: Figma Close-Big-Button (40 glass, close 20 @64%) */}
            <View style={[styles.viewerClose, { top: insets.top + 10 }]}>
              <GlassBackButton
                icon="close"
                iconSize={20}
                onPress={() => setIsViewModal(false)}
                accessibilityLabel="Close"
              />
            </View>

            <FastImage
              onLoadStart={() => setIsImageLoading(true)}
              onLoadEnd={() => setIsImageLoading(false)}
              source={source}
              resizeMode="contain"
              style={{ width: width, height: height - 70 }}
            />
          </CustomModal>
        )}
        <FastImage
          onLoadStart={
            removeLoading ? undefined : () => setIsImageLoading(true)
          }
          onLoadEnd={removeLoading ? undefined : () => setIsImageLoading(false)}
          source={source}
          resizeMode={resizeMode}
          style={[
            { width: "100%", height: "100%" },
            tintColor ? { tintColor } : null,
          ]}
        >
          <View style={styles.absoluteFill}>{children}</View>
        </FastImage>
        {loading || isImageLoading ? (
          <View style={styles.absoluteFill}>
            <SkeletonLoader />
          </View>
        ) : null}
      </TouchableOpacity>
    );
  },
);

const styles = StyleSheet.create({
  centered: {
    justifyContent: "center",
    alignItems: "center",
  },
  absoluteFill: {
    width: "100%",
    height: "100%",
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  viewerClose: {
    position: "absolute",
    right: 12,
    zIndex: 999,
  },
  icon: {
    alignSelf: "flex-end",
    marginBottom: -50,
    marginRight: 10,
    top: Platform.OS === "ios" ? 50 : 0,
    zIndex: 999,
  },
  skeletonContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    width: "100%",
    height: "100%",
  },
  skeleton: {
    width: "100%",
    height: "100%",
  },
  skeletonShort: {
    width: "100%",
    height: "100%",
  },
});

export default ImageFast;
