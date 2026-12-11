import {Image, StyleSheet, TouchableOpacity, View} from "react-native";
import React from "react";
import { useMemo } from "react";
import SearchInput from "../../../../components/SearchInput";
import Icons from "../../../../components/Icons";
import GlassBackButton from "../../../../components/GlassBackButton";
import { COLORS } from "../../../../utils/COLORS";
import { useNavigation } from "@react-navigation/native";
import { PNGIcons } from "../../../../assets/images/icons";
import { useTheme } from "../../../../contexts/ThemeContext";
import Text from "../../../../components/ScaledText";
const SearchEventHeader = () => {
  const navigation = useNavigation();
  const { colors, isDark } = useTheme();
  // styles built once per theme (StyleSheet.create ran on every render)
  const styles = useMemo(() => createStyles(colors, isDark), [colors, isDark]);
  return (
    <View style={styles.container}>
      <View style={{ flex: 1 }}>
        <SearchInput
          placeholder={"Search Location..."}
          borderRadius={99}
          isCross
        />
      </View>

      {/* Figma Close-Big-Button: 40 glass, close 20 @64% */}
      <GlassBackButton
        icon="close"
        iconSize={20}
        onPress={() => navigation.goBack()}
        accessibilityLabel="Close"
      />
    </View>
  );
};

export default SearchEventHeader;

const createStyles = (colors, isDark) => StyleSheet.create({
  container: {
    paddingHorizontal: 8,
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
    alignItems: "center",
  },
  iconContainer: {
    borderRadius: 99,
    height: 40,
    width: 40,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceAlt,
  },
});
