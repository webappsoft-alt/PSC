import { useNavigation } from "@react-navigation/native";
import { useEffect, useState } from "react";
import {
  Image,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import fonts from "../assets/fonts";
import { Images } from "../assets/images";
import { COLORS } from "../utils/COLORS";
import CustomText from "./CustomText";
import Icons from "./Icons";
import ImageFast from "./ImageFast";
import { useTheme } from "../contexts/ThemeContext";
import Blur from "./Blur";
import GlassBackButton, { GlassSurface } from "./GlassBackButton";

const SearchInput = ({
  placeholder,
  value,
  onChangeText,
  maxLength,
  marginBottom,
  isFocus,
  isBlur,
  autoFocus,
  ref,
  marginTop,
  isBack,
  onPress,
  editable,
  elevation,
  withLabel,
  isCross,
  CrossPress,
  CrossPressBack,
  isChange, // 🔹 new prop
  CameraPress, // 🔹 optional handler
  isHi = false,
  width,
  source,
  height,
  // optional node drawn instead of the PNG circle (e.g. the shared glass
  // `tune` button) — keeps the isCross clear-× behaviour
  rightAccessory,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const navigation = useNavigation();
  const { colors, isDark } = useTheme();

  const handleFocus = () => {
    setIsFocused(true);
    isFocus?.();
  };

  const handleBlur = () => {
    setIsFocused(false);
    isBlur?.();
  };

  const showCross = isCross && value?.trim().length > 0;
  // Figma Search-bar / Bar-de-recherche (e.g. 8276:9617): 40 tall, r100,
  // white 4% + GLASS, pad 0/10, gap 4: search 20 @64% · Medium 14 (@48%
  // placeholder) · cancel 20 @48%; Close-Big-Button glass 40 beside it
  const tint = (o) => (isDark ? `rgba(255, 255, 255, ${o})` : `rgba(18, 18, 18, ${o})`);

  return (
    <View style={{ flexDirection: "row", alignItems: "center", width, gap: 8 }}>
      {withLabel && (
        <CustomText
          label={withLabel}
          fontFamily={fonts.medium}
          fontSize={18}
          marginBottom={4}
        />
      )}
      <View
        style={[
          styles.mainContainer,
          {
            marginBottom,
            marginTop,
            elevation,
            height: height || 40,
          },
        ]}
      >
        <GlassSurface />
        {isBack && (
          <Icons
            family="Ionicons"
            name="arrow-back-outline"
            color={colors.text}
            size={25}
            style={{ marginRight: 10 }}
            onPress={() => navigation.goBack()}
          />
        )}

        {/* Search Icon */}
        <TouchableOpacity
          disabled
          style={[
            styles.searchIcon,
            isChange && {
              // backgroundColor: COLORS.inputBg,
              width: 36,
              height: 44,
              borderRadius: 99,
              marginRight: 5,
              marginLeft: -5,
            },
          ]}
          activeOpacity={0.6}
          onPress={onPress}
        >
          {isHi ? (
            <Image source={Images.hi} style={{ height: 16, width: 16 }} />
          ) : (
            <Icons family="MaterialSymbolsRounded" name="search" color={tint(0.64)} size={20} />
          )}
        </TouchableOpacity>

        {/* Input */}
        <TextInput
          ref={ref}
          placeholder={placeholder}
          style={[styles.input, { color: colors.text }]}
          selectionColor="#A19375"
          onFocus={handleFocus}
          onBlur={handleBlur}
          cursorColor={COLORS.buttonColor}
          value={value}
          onChangeText={onChangeText}
          maxLength={maxLength}
          placeholderTextColor={tint(0.48)}
          autoFocus={autoFocus}
          editable={editable}
        />

        {/* If isChange is true → show Cross + Camera inside */}
        {showCross && (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            {/* {isCross   && ( */}
            <TouchableOpacity activeOpacity={0.6} onPress={CrossPress} hitSlop={8}>
              <Icons family="MaterialSymbolsRoundedFilled" name="cancel" size={20} color={tint(0.48)} />
            </TouchableOpacity>
            {/* )} */}
            {/* <TouchableOpacity
              onPress={CameraPress}
              style={styles.inlineIcon}
              activeOpacity={0.6}
            >
              <Icons
                family="Feather"
                name="camera"
                size={22}
                color={COLORS.gray1}
              />
            </TouchableOpacity> */}
          </View>
        )}
      </View>
      {isCross && rightAccessory ? rightAccessory : null}
      {isCross && !rightAccessory && (
        <GlassBackButton onPress={CrossPressBack} icon="close" iconSize={20} accessibilityLabel="Close" />
      )}
    </View>
  );
};

export default SearchInput;

const styles = StyleSheet.create({
  mainContainer: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    gap: 4,
    height: 40,
    borderRadius: 100,
    flex: 1,
  },
  input: {
    flex: 1,
    height: "100%",
    padding: 0,
    margin: 0,
    fontFamily: fonts.medium,
    fontSize: 14,
    color: COLORS.white,
  },
  searchIcon: {
    width: 20,
    height: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  inlineIcon: {
    marginLeft: 5,
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.lightGray,
  },
});
