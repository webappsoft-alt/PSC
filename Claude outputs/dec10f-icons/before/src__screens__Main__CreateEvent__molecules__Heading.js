import { StyleSheet } from "react-native";

import SectionTitle from "../../../../components/SectionTitle";

/** Events form section heading — the one shared SectionTitle (16 above / below). */
const Heading = ({ lable, showIcon = false }) => (
  <SectionTitle label={lable} icon={showIcon ? "location_on" : undefined} style={styles.container} />
);

export default Heading;

const styles = StyleSheet.create({
  container: { marginVertical: 16 },
});
