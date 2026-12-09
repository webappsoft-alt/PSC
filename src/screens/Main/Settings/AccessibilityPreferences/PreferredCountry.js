import { useEffect, useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { CommonActions, useNavigation, useRoute } from "@react-navigation/native";
import { useDispatch, useSelector } from "react-redux";

import fonts from "../../../../assets/fonts";
import CustomText from "../../../../components/CustomText";
import FlagImage from "../../../../components/FlagImage";
import Header from "../../../../components/Header";
import Icons from "../../../../components/Icons";
import ScreenWrapper from "../../../../components/ScreenWrapper";
import useSettingsAccent from "../../../../hooks/useSettingsAccent";
import { updateProfilePreference } from "../../../../utils/updateProfilePreference";

const WHITE_4 = "rgba(255, 255, 255, 0.04)";
const WHITE_32 = "rgba(255, 255, 255, 0.32)";
const WHITE_48 = "rgba(255, 255, 255, 0.48)";
const WHITE_64 = "rgba(255, 255, 255, 0.64)";

/**
 * Figma "Preferred Currency" (2268:3483) — the same list as App-language:
 * body padding 12, info row (16 icon · 4 · Regular 14 −3% white 48%), 8, then
 * the list at padding 14/0 with rows split by a 1pt white 4% rule 16 above and
 * below — 16 round flag · 8 · Medium 16 −0.5 · 10 · Regular 12 white 48% ·
 * 24 radio (white 32% / the plan accent when picked).
 *
 * Client rule: the flag is always a 1:1 fully-rounded image, never emoji.
 */
const COUNTRIES = [
  {
    name: "United States of America",
    code: "US",
    currency: "USD",
    symbol: "$",
  },
  { name: "United Kingdom", code: "GB", currency: "GBP", symbol: "£" },
  { name: "Canada", code: "CA", currency: "CAD", symbol: "$" },
  { name: "Australia", code: "AU", currency: "AUD", symbol: "$" },
  { name: "Switzerland", code: "CH", currency: "CHF", symbol: "Fr" },
  { name: "Germany", code: "DE", currency: "EUR", symbol: "€" },
  { name: "France", code: "FR", currency: "EUR", symbol: "€" },
  { name: "United Arab Emirates", code: "AE", currency: "AED", symbol: "د.إ" },
  { name: "Saudi Arabia", code: "SA", currency: "SAR", symbol: "﷼" },
  { name: "Pakistan", code: "PK", currency: "PKR", symbol: "₨" },
  { name: "India", code: "IN", currency: "INR", symbol: "₹" },
  { name: "China", code: "CN", currency: "CNY", symbol: "¥" },
  { name: "Japan", code: "JP", currency: "JPY", symbol: "¥" },
  { name: "Singapore", code: "SG", currency: "SGD", symbol: "$" },
  { name: "Brazil", code: "BR", currency: "BRL", symbol: "R$" },
  { name: "Mexico", code: "MX", currency: "MXN", symbol: "$" },
  { name: "Spain", code: "ES", currency: "EUR", symbol: "€" },
  { name: "Italy", code: "IT", currency: "EUR", symbol: "€" },
  { name: "Turkey", code: "TR", currency: "TRY", symbol: "₺" },
  { name: "South Africa", code: "ZA", currency: "ZAR", symbol: "R" },
];

/**
 * Also the app's full-screen currency picker (client, Dec 7: "We use the full
 * screen for preferred country currencies … it's the same"):
 *   navigate("PreferredCountry", { pick: { options: [{ value, label, flag,
 *     symbol }], value, title, info, returnKey, param } })
 * picking a row sets `{ [param]: value }` on the screen whose key is
 * `returnKey` and goes back to it; nothing is saved to the profile in this mode.
 */
const PreferredCountry = () => {
  const dispatch = useDispatch();
  const navigation = useNavigation();
  const pick = useRoute()?.params?.pick || null;
  const accent = useSettingsAccent();
  const { userData } = useSelector((state) => state.users);
  const [selected, setSelected] = useState(pick ? pick.value : "United States of America");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (pick) return;
    if (userData?.profile?.prefferedCountry) {
      setSelected(userData.profile.prefferedCountry);
    } else if (userData?.profile?.country) {
      setSelected(userData.profile.country);
    }
  }, [userData]);

  const rows = pick
    ? (pick.options || []).map((o) => ({
        key: o.value,
        name: o.label,
        code: String(o.flag || "").toUpperCase(),
        sub: `${o.value} (${String(o.symbol || "").trim()})`,
      }))
    : COUNTRIES.map((c) => ({ key: c.name, name: c.name, code: c.code, sub: `${c.currency} (${c.symbol})` }));

  const choose = async (name) => {
    if (pick) {
      setSelected(name);
      // hand the value to the screen that opened the list, then go back to
      // it (navigate() pushed a second copy when it sits in another stack)
      if (pick.returnKey) {
        navigation.dispatch({
          ...CommonActions.setParams({ [pick.param || "picked"]: name }),
          source: pick.returnKey,
        });
      }
      navigation.goBack();
      return;
    }
    if (loading || selected === name) return;
    setSelected(name);
    setLoading(true);
    await updateProfilePreference(
      dispatch,
      userData,
      { prefferedCountry: name },
      "Preferred currency updated successfully",
    );
    setLoading(false);
  };

  return (
    <ScreenWrapper
      headerUnScrollable={() => <Header title={pick?.title || "Preferred Currency"} textTransform="none" />}
      scrollEnabled
      paddingHorizontal={12}
    >
      <View style={styles.body}>
        <View style={styles.info}>
          <Icons
            family="MaterialSymbolsRounded"
            name="language"
            size={16}
            color={WHITE_48}
          />
          <CustomText
            label={pick?.info || "Select your preferred app currency"}
            fontSize={14}
            letterSpacing={-0.42}
            color={WHITE_48}
            marginTop={(16 - 19.6) / 2}
            marginBottom={(16 - 19.6) / 2}
          />
        </View>
        <View style={styles.list}>
          {rows.map((country, index) => {
            const on = selected === country.key;
            return (
              <View key={country.key} style={styles.item}>
                {index > 0 ? <View style={styles.separator} /> : null}
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => choose(country.key)}
                  style={styles.row}
                >
                  <View style={styles.column}>
                    <View style={styles.nameRow}>
                      <FlagImage code={country.code} size={16} />
                      <CustomText
                        label={country.name}
                        fontSize={16}
                        letterSpacing={-0.5}
                        fontFamily={fonts.medium}
                        color={on ? "#FFFFFF" : WHITE_64}
                        numberOfLines={1}
                        marginTop={(16 - 22.4) / 2}
                        marginBottom={(16 - 22.4) / 2}
                      />
                    </View>
                    <CustomText
                      label={country.sub}
                      fontSize={12}
                      color={WHITE_48}
                      numberOfLines={1}
                      marginTop={(8 - 16.8) / 2}
                      marginBottom={(8 - 16.8) / 2}
                    />
                  </View>
                  <Icons
                    family="MaterialSymbolsRounded"
                    name={
                      on ? "radio_button_checked" : "radio_button_unchecked"
                    }
                    size={24}
                    color={on ? accent : WHITE_32}
                  />
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
      </View>
    </ScreenWrapper>
  );
};

export default PreferredCountry;

const styles = StyleSheet.create({
  body: { paddingTop: 24, paddingBottom: 106, gap: 8 },
  info: { flexDirection: "row", alignItems: "center", gap: 4, height: 16 },
  list: { paddingVertical: 14, gap: 16 },
  item: { gap: 16 },
  separator: { height: 1, backgroundColor: WHITE_4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 54,
  },
  column: { flex: 1, gap: 10 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8, height: 16 },
});
