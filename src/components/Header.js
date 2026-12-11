import { useNavigation } from "@react-navigation/native";
import { Image, StyleSheet, TouchableOpacity, View } from "react-native";

import CustomText from "./CustomText";
import Icons from "./Icons";

import fonts from "../assets/fonts";
import { PNGIcons } from "../assets/images/icons";
import { COLORS } from "../utils/COLORS";
import { useTheme } from "../contexts/ThemeContext";
import GlassBackButton from "./GlassBackButton";

/**
 * Figma Header title (31 of 37 header frames): Poppins SemiBold 20, −0.5%,
 * one line, 16 after the back button.
 */
export const HeaderTitle = ({ label, color, fontFamily, textTransform, textAlign }) => {
  const { colors } = useTheme();
  return (
    <CustomText
      label={label}
      color={color || colors.text}
      fontFamily={fontFamily || fonts.semiBold}
      textTransform={textTransform || "capitalize"}
      textAlign={textAlign}
      fontSize={20}
      letterSpacing={-0.1}
      numberOfLines={1}
      containerStyle={styles.titleBox}
    />
  );
};

/**
 * The header row without the outer padding (for headers that carry their
 * own container, blur or extra rows): back 40 · 16 · title · right.
 */
export const HeaderRow = ({ title, onBack, right, backFill, backColor, titleColor, titleAccessory }) => {
  const navigation = useNavigation();
  return (
    <View style={styles.headerRow}>
      <View style={styles.left}>
        <GlassBackButton
          onPress={onBack || (() => navigation.goBack())}
          fill={backFill}
          color={backColor}
          style={styles.backIcon}
        />
        <HeaderTitle label={title} color={titleColor} />
        {titleAccessory ? <View style={styles.accessory}>{titleAccessory}</View> : null}
      </View>
      {right || null}
    </View>
  );
};

const Header = ({
  title,
  hideBackArrow,
  onBackPress,
  textColor,
  backgroundColor,
  marginTop,
  fontFamily,
  marginBottom,
  textAlign,
  isClear,
  onClearPress,
  onHelpPress,
  rightIcon,
  borderWidth,
  borderColor,
  iconBackgroundColor,
  isImage,
  onCartPress,
  paddingTop,
  search,
  textTransform,
  // space between the back button and the title (Figma: 16 on most
  // headers, 12 on e.g. Chat › Add-Label)
  titleGap,
}) => {
  const navigation = useNavigation();
  const { colors } = useTheme();

  const canGoBack = () => {
    try {
      return navigation.canGoBack();
    } catch (error) {
      console.log("canGoBack error:", error);
      return false;
    }
  };

  const handleGoBack = () => {
    try {
      if (canGoBack()) {
        navigation.goBack();
      }
    } catch (error) {
      console.log("goBack error:", error);
    }
  };

  return (
    <View
      style={[
        styles.mainContainer,
        {
          backgroundColor,
          marginTop,
          marginBottom,
          // Figma Header: 52 / 12 / 8 / 12 (status bar 44 + 8)
          paddingTop: paddingTop || 8,
        },
      ]}
    >
      <View style={styles.left}>
        {hideBackArrow ? null : (
          <GlassBackButton
            onPress={onBackPress ? onBackPress : handleGoBack}
            fill={iconBackgroundColor}
            color={textColor}
            style={[
              styles.backIcon,
              titleGap != null ? { marginRight: titleGap } : null,
              borderWidth ? { borderWidth, borderColor: borderColor || colors.surfaceAlt } : null,
            ]}
          />
        )}
        {isImage && (
          <Image
            source={isImage}
            style={{
              width: 40,
              height: 40,
              borderRadius: 100,
              marginRight: 16,
            }}
          />
        )}
        <HeaderTitle label={title} color={textColor} fontFamily={fontFamily} textTransform={textTransform} textAlign={textAlign} />
      </View>
      <View style={styles.row}>
        {onHelpPress ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={onHelpPress}
            style={[styles.help, { backgroundColor: colors.surfaceAlt }]}
          >
            <CustomText
              label="Help"
              fontFamily={fonts.medium}
              fontSize={16}
              marginRight={6}
            />
            <Icons
              name="help-circle"
              family="Feather"
              size={18}
              color={colors.text}
            />
          </TouchableOpacity>
        ) : onCartPress ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={onCartPress}
            style={styles.cart}
          >
            <CustomText
              label="My Cart"
              fontWeight={500}
              color={COLORS.black}
              fontFamily={fonts.semiBold}
            />
            <Image
              source={PNGIcons.bag}
              tintColor={COLORS.black}
              style={{ width: 20, height: 20 }}
            />
          </TouchableOpacity>
        ) : null}
        {isClear ? (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={onClearPress}
            style={styles.clear}
          >
            <CustomText
              label="Clear All"
              color={COLORS.white}
              fontFamily={fonts.medium}
              fontSize={14}
            />
          </TouchableOpacity>
        ) : null}
        {rightIcon}
      </View>
    </View>
  );
};

export default Header;

const styles = StyleSheet.create({
  // flexGrow: fills the width when the parent is a row (CareerHeader, modal
  // rows); without it the row shrank to 0 and `right` slid over the back button
  headerRow: { height: 40, flexDirection: "row", alignItems: "center", gap: 12, flexGrow: 1, flexShrink: 1 },
  mainContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    paddingHorizontal: 12,
    paddingBottom: 8,
    gap: 12,
  },
  backIcon: {
    marginRight: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  left: { flexGrow: 1, flexShrink: 1, minWidth: 0, flexDirection: "row", alignItems: "center" },
  titleBox: { flexShrink: 1 },
  accessory: { marginLeft: 8 },
  icon: {
    width: 24,
    height: 24,
    marginLeft: 10,
  },
  help: {
    flexDirection: "row",
    alignContent: "center",
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: COLORS.inputBg,
    borderRadius: 100,
  },
  cart: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    padding: 10,
    backgroundColor: COLORS.inputBg,
    borderRadius: 100,
  },

  clear: {
    backgroundColor: COLORS.black,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    borderRadius: 100,
    height: 32,
  },
});
