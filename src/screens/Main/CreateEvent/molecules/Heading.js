import { Image, StyleSheet } from "react-native";

import { Images } from "../../../../assets/images";
import SectionTitle from "../../../../components/SectionTitle";
import { useTheme } from "../../../../contexts/ThemeContext";

/** Events form section heading — the one shared SectionTitle (16 above / below). */
const Heading = ({ lable, showIcon = false }) => {
  const { colors } = useTheme();
  return (
    <SectionTitle
      label={lable}
      iconNode={showIcon ? <Image source={Images.LocationPin} style={[styles.icon, { tintColor: colors.text }]} /> : undefined}
      style={styles.container}
    />
  );
};

export default Heading;

const styles = StyleSheet.create({
  container: { marginVertical: 16 },
  icon: { height: 16, width: 16, resizeMode: "contain" },
});
