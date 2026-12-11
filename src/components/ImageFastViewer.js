import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Easing,
  Image,
  PanResponder,
  Platform,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import FastImage from "react-native-fast-image";

import CustomText from "./CustomText";
import { Modal, Clipboard, Share } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { ToastMessage } from "../utils/ToastMessage";

import { BlurView } from "@react-native-community/blur";
import { Images } from "../assets/images";
import PscChannelLogo from "./PscChannelLogo";
import fonts from "../assets/fonts";
import GlassBackButton, { GlassSurface } from "./GlassBackButton";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const { width, height } = Dimensions.get("window");

// Figma View-Pic glyphs (Material Icons Round), 28 box
const VP_FOLLOW = ["M21.0002 15.1667H15.1668V21C15.1668 21.6417 14.6418 22.1667 14.0002 22.1667C13.3585 22.1667 12.8335 21.6417 12.8335 21V15.1667H7.00016C6.3585 15.1667 5.8335 14.6417 5.8335 14C5.8335 13.3583 6.3585 12.8333 7.00016 12.8333H12.8335V7.00001C12.8335 6.35834 13.3585 5.83334 14.0002 5.83334C14.6418 5.83334 15.1668 6.35834 15.1668 7.00001V12.8333H21.0002C21.6418 12.8333 22.1668 13.3583 22.1668 14C22.1668 14.6417 21.6418 15.1667 21.0002 15.1667Z"];
const VP_QR = ["M5.83333 12.8333H10.5C11.7833 12.8333 12.8333 11.7833 12.8333 10.5V5.83333C12.8333 4.55 11.7833 3.5 10.5 3.5H5.83333C4.55 3.5 3.5 4.55 3.5 5.83333V10.5C3.5 11.7833 4.55 12.8333 5.83333 12.8333ZM5.83333 5.83333H10.5V10.5H5.83333V5.83333Z", "M5.83333 24.5H10.5C11.7833 24.5 12.8333 23.45 12.8333 22.1667V17.5C12.8333 16.2167 11.7833 15.1667 10.5 15.1667H5.83333C4.55 15.1667 3.5 16.2167 3.5 17.5V22.1667C3.5 23.45 4.55 24.5 5.83333 24.5ZM5.83333 17.5H10.5V22.1667H5.83333V17.5Z", "M15.1665 5.83333V10.5C15.1665 11.7833 16.2165 12.8333 17.4998 12.8333H22.1665C23.4498 12.8333 24.4998 11.7833 24.4998 10.5V5.83333C24.4998 4.55 23.4498 3.5 22.1665 3.5H17.4998C16.2165 3.5 15.1665 4.55 15.1665 5.83333ZM22.1665 10.5H17.4998V5.83333H22.1665V10.5Z", "M24.4998 23.9167V22.75C24.4998 22.4233 24.2432 22.1667 23.9165 22.1667H22.7498C22.4232 22.1667 22.1665 22.4233 22.1665 22.75V23.9167C22.1665 24.2433 22.4232 24.5 22.7498 24.5H23.9165C24.2432 24.5 24.4998 24.2433 24.4998 23.9167Z", "M15.1665 15.75V16.9167C15.1665 17.2433 15.4232 17.5 15.7498 17.5H16.9165C17.2432 17.5 17.4998 17.2433 17.4998 16.9167V15.75C17.4998 15.4233 17.2432 15.1667 16.9165 15.1667H15.7498C15.4232 15.1667 15.1665 15.4233 15.1665 15.75Z", "M19.25 17.5H18.0833C17.7567 17.5 17.5 17.7567 17.5 18.0833V19.25C17.5 19.5767 17.7567 19.8333 18.0833 19.8333H19.25C19.5767 19.8333 19.8333 19.5767 19.8333 19.25V18.0833C19.8333 17.7567 19.5767 17.5 19.25 17.5Z", "M15.1665 20.4167V21.5833C15.1665 21.91 15.4232 22.1667 15.7498 22.1667H16.9165C17.2432 22.1667 17.4998 21.91 17.4998 21.5833V20.4167C17.4998 20.09 17.2432 19.8333 16.9165 19.8333H15.7498C15.4232 19.8333 15.1665 20.09 15.1665 20.4167Z", "M18.0833 24.5H19.25C19.5767 24.5 19.8333 24.2433 19.8333 23.9167V22.75C19.8333 22.4233 19.5767 22.1667 19.25 22.1667H18.0833C17.7567 22.1667 17.5 22.4233 17.5 22.75V23.9167C17.5 24.2433 17.7567 24.5 18.0833 24.5Z", "M20.4168 22.1667H21.5835C21.9102 22.1667 22.1668 21.91 22.1668 21.5833V20.4167C22.1668 20.09 21.9102 19.8333 21.5835 19.8333H20.4168C20.0902 19.8333 19.8335 20.09 19.8335 20.4167V21.5833C19.8335 21.91 20.0902 22.1667 20.4168 22.1667Z", "M21.5835 15.1667H20.4168C20.0902 15.1667 19.8335 15.4233 19.8335 15.75V16.9167C19.8335 17.2433 20.0902 17.5 20.4168 17.5H21.5835C21.9102 17.5 22.1668 17.2433 22.1668 16.9167V15.75C22.1668 15.4233 21.9102 15.1667 21.5835 15.1667Z", "M22.7498 19.8333H23.9165C24.2432 19.8333 24.4998 19.5767 24.4998 19.25V18.0833C24.4998 17.7567 24.2432 17.5 23.9165 17.5H22.7498C22.4232 17.5 22.1665 17.7567 22.1665 18.0833V19.25C22.1665 19.5767 22.4232 19.8333 22.7498 19.8333Z"];
const VP_COPY = ["M17.5 23.3333H5.83333V8.16668C5.83333 7.52501 5.30833 7.00001 4.66667 7.00001C4.025 7.00001 3.5 7.52501 3.5 8.16668V23.3333C3.5 24.6167 4.55 25.6667 5.83333 25.6667H17.5C18.1417 25.6667 18.6667 25.1417 18.6667 24.5C18.6667 23.8583 18.1417 23.3333 17.5 23.3333ZM23.3333 18.6667V4.66668C23.3333 3.38334 22.2833 2.33334 21 2.33334H10.5C9.21667 2.33334 8.16667 3.38334 8.16667 4.66668V18.6667C8.16667 19.95 9.21667 21 10.5 21H21C22.2833 21 23.3333 19.95 23.3333 18.6667ZM21 18.6667H10.5V4.66668H21V18.6667Z"];
const VP_SHARE = ["M20.9998 9.33331H18.6665C18.0248 9.33331 17.4998 9.85831 17.4998 10.5C17.4998 11.1416 18.0248 11.6666 18.6665 11.6666H20.9998V24.5H6.99984V11.6666H9.33317C9.97484 11.6666 10.4998 11.1416 10.4998 10.5C10.4998 9.85831 9.97484 9.33331 9.33317 9.33331H6.99984C5.7165 9.33331 4.6665 10.3833 4.6665 11.6666V24.5C4.6665 25.7833 5.7165 26.8333 6.99984 26.8333H20.9998C22.2832 26.8333 23.3332 25.7833 23.3332 24.5V11.6666C23.3332 10.3833 22.2832 9.33331 20.9998 9.33331Z", "M14 18.6667C14.6416 18.6667 15.1666 18.1417 15.1666 17.5V5.83332H17.255C17.78 5.83332 18.0366 5.20332 17.6633 4.84165L14.4083 1.58665C14.175 1.35332 13.8133 1.35332 13.58 1.58665L10.325 4.84165C9.9633 5.20332 10.22 5.83332 10.745 5.83332H12.8333V17.5C12.8333 18.1417 13.3583 18.6667 14 18.6667Z"];

const ViewPicAction = ({ paths, label, onPress }) => (
  <TouchableOpacity activeOpacity={0.8} onPress={onPress} style={styles.vpAction} accessibilityLabel={label}>
    <View style={styles.vpCircle}>
      <GlassSurface fill="rgba(255, 255, 255, 0.16)" width={56} height={56} />
      <Svg width={28} height={28} viewBox="0 0 28 28">
        {paths.map((d) => (
          <Path key={d} d={d} fill="#FFFFFF" />
        ))}
      </Svg>
    </View>
    <CustomText label={label} fontFamily={fonts.medium} letterSpacing={-0.07} color="rgba(255, 255, 255, 0.64)" />
  </TouchableOpacity>
);

const ImageFastViewer = ({
  source,
  style,
  resizeMode,
  isView,
  loading,
  children,
  onPress,
  hitSlop,
  removeLoading,
  tintColor,
  profile,
  name,
  profileTitle = "Profile",
  user,
  isOtherUser,
  followText = "Follow",
  onFollowPress,
}) => {
  const [isImageLoading, setIsImageLoading] = useState(false);
  const [isViewModal, setIsViewModal] = useState(false);

  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  // Figma View-Pic "Back-Profile-Picture": the big picture is a coin — the
  // back side is the PSC star on gold. A horizontal swipe spins it and,
  // whatever the swipe intensity, it always settles back on the profile
  // picture, fast (client, Nov 2026).
  const flipAnim = useRef(new Animated.Value(0)).current;
  const flipBase = useRef(0);
  const settleFlip = (gestureDx) => {
    const current = flipBase.current + gestureDx * 0.6;
    // nearest full turn = front face; a committed swipe that would land
    // back where it started still completes one full spin
    let target = Math.round(current / 360) * 360;
    if (target === flipBase.current && Math.abs(gestureDx) > 40) {
      target += gestureDx > 0 ? 360 : -360;
    }
    Animated.timing(flipAnim, {
      toValue: target,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      flipBase.current = target;
    });
  };
  const flipPan = useRef(
    PanResponder.create({
      // claim the touch as soon as it lands on the coin so the flip always
      // responds (a tap spins it once, a drag turns it with the finger)
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 4 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderMove: (_, g) =>
        flipAnim.setValue(flipBase.current + g.dx * 0.6),
      onPanResponderRelease: (_, g) => {
        if (Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8) {
          // tap: one full coin spin, back to the picture
          const target = flipBase.current + 360;
          Animated.timing(flipAnim, {
            toValue: target,
            duration: 650,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start(() => {
            flipBase.current = target;
          });
          return;
        }
        settleFlip(g.dx);
      },
      onPanResponderTerminate: (_, g) => settleFlip(g.dx),
    }),
  ).current;
  const frontRot = flipAnim.interpolate({
    inputRange: [-36000, 36000],
    outputRange: ["-36000deg", "36000deg"],
  });
  const backRot = Animated.add(flipAnim, 180).interpolate({
    inputRange: [-36000, 36000],
    outputRange: ["-36000deg", "36000deg"],
  });

  const handleCopyLink = () => {
    if (!user?._id) return;
    const userProfileLink = `psc://user/${user._id}`;
    Clipboard.setString(userProfileLink);
    ToastMessage("Link copied to clipboard", "success");
    setIsViewModal(false);
  };

  const handleShareLink = async () => {
    if (!user?._id) return;
    const userProfileLink = `psc://user/${user._id}`;
    try {
      await Share.share({
        message: `Check out my profile on Private Social Club: ${userProfileLink}`,
        url: userProfileLink,
      });
      setIsViewModal(false);
    } catch (error) {
      console.log("Error sharing:", error);
    }
  };

  const handleQrPress = () => {
    setIsViewModal(false);
    navigation.navigate("QrScreen", { user });
  };

  const SkeletonLoader = () => {
    const animatedValue = useRef(new Animated.Value(0)).current;
    useEffect(() => {
      // the loop is stopped on unmount: a started-and-forgotten loop keeps
      // running (JS timers + native animated nodes) after the view is gone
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
      <Animated.View
        style={[styles.skeleton, { backgroundColor: interpolatedBackground }]}
      />
    );
  };

  const renderProfileModalContent = () => (
    <View style={styles.modalContainer}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top,
          },
        ]}
      >
        {/* the ONE shared back button, stock (Figma View-Pic 3718:2585:
            40, white 4% + background blur, chevron white 64%) — never a
            pure-white full-opacity glyph (movebysola) */}
        <GlassBackButton onPress={() => setIsViewModal(false)} />

        <CustomText
          style={styles.headerTitle}
          fontSize={20}
          fontFamily={fonts.semiBold}
          label={profileTitle}
        />

        <View style={styles.backButton} />
      </View>

      {/* Center Image — coin flip: front = profile picture, back = PSC logo */}
      <View style={styles.centerContent}>
        <View {...flipPan.panHandlers} style={styles.coin}>
          <Animated.View
            style={{
              backfaceVisibility: "hidden",
              transform: [{ perspective: 1000 }, { rotateY: frontRot }],
            }}
          >
            <FastImage
              onLoadStart={() => setIsImageLoading(true)}
              onLoadEnd={() => setIsImageLoading(false)}
              source={source}
              resizeMode="cover"
              style={styles.profileImage}
            />
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.coinBack,
              {
                backfaceVisibility: "hidden",
                transform: [{ perspective: 1000 }, { rotateY: backRot }],
              },
            ]}
          >
            <PscChannelLogo
              size={208}
              borderRadius={104}
              starRatio={0.5}
              starColor="#141414"
            />
          </Animated.View>
        </View>

        {name && (
          <CustomText
            style={styles.profileName}
            fontSize={24}
            fontFamily={fonts.semiBold}
            label={name}
            marginTop={16}
          />
        )}
      </View>

      {/* Bottom Icons */}
      <View
        style={[
          styles.bottomSection,
          {
            paddingBottom: 52 - 0.35 * 14, // Figma 52 under the label (trimmed box)
          },
        ]}
      >
        {/* Figma View-Pic (3718:2440) bar: pad 8/12/52/12, 4 equal columns
            — 56 circle white 16% + GLASS, 28 glyph white · 16 · label
            Medium 14 −0.5% @64% */}
        <View style={styles.iconsContainer}>
          {isOtherUser && (
            <ViewPicAction paths={VP_FOLLOW} label={followText} onPress={onFollowPress} />
          )}
          <ViewPicAction paths={VP_QR} label="QR Code" onPress={handleQrPress} />
          <ViewPicAction paths={VP_COPY} label="Copy Link" onPress={handleCopyLink} />
          <ViewPicAction paths={VP_SHARE} label="Share" onPress={handleShareLink} />
        </View>
      </View>
    </View>
  );

  return (
    <TouchableOpacity
      hitSlop={hitSlop}
      onPress={isView ? () => setIsViewModal(true) : onPress}
      activeOpacity={0.6}
      disabled={!isView && !onPress}
      style={style}
    >
      {isViewModal && (
        <Modal
          visible={isViewModal}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setIsViewModal(false)}
        >
          <BlurView style={styles.modalBlur} blurType="light" blurAmount={20}>
            {renderProfileModalContent()}
          </BlurView>
        </Modal>
      )}
      <FastImage
        onLoadStart={removeLoading ? undefined : () => setIsImageLoading(true)}
        onLoadEnd={removeLoading ? undefined : () => setIsImageLoading(false)}
        source={source}
        resizeMode={resizeMode}
        style={[
          { width: "100%", height: "100%", borderRadius: 99 },
          tintColor && { tintColor },
        ]}
      >
        {children}
      </FastImage>
      {(loading || isImageLoading) && (
        <View style={styles.loaderContainer}>
          <SkeletonLoader />
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  modalBlur: {
    flex: 1,
  },
  loaderContainer: {
    position: "absolute",
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  skeleton: {
    width: "100%",
    height: "100%",
  },

  // Modal Layout
  modalContainer: {
    flex: 1,
    backgroundColor: "transparent",
  },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    // justifyContent: "space-between",
    paddingHorizontal: 20,
    // paddingTop: Platform.OS === "ios" ? 60 : 40,
    paddingBottom: 20,
    gap: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  headerTitle: {
    color: "#000",
  },

  // Center Content
  centerContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  profileImage: {
    width: 208,
    height: 208,
    borderRadius: 104,
    backgroundColor: "#f5f5f5",
  },
  coin: {
    width: 208,
    height: 208,
  },
  coinBack: {
    alignItems: "center",
    justifyContent: "center",
  },
  profileName: {
    color: "#000",
    marginTop: 16,
  },

  // Bottom Section
  bottomSection: {
    // paddingBottom: Platform.OS === "ios" ? 40 : 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  iconsContainer: {
    flexDirection: "row",
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  vpAction: { flex: 1, alignItems: "center" },
  // 56 circle · 16 · label (Figma label box is trimmed: 16 − 5.6 above)
  vpCircle: {
    width: 56,
    height: 56,
    borderRadius: 100,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16 - 0.353 * 14,
  },
  iconButton: {
    // width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.05)",
  },
  icon: {
    width: 56,
    height: 56,
    marginBottom: 8,
  },
});

export default ImageFastViewer;
